import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function normalizeIndonesianPhone(raw: string): string | null {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("08") && digits.length >= 10 && digits.length <= 14) {
    return "+62" + digits.slice(1);
  }
  if (digits.startsWith("628") && digits.length >= 11 && digits.length <= 15) {
    return "+" + digits;
  }
  if (digits.startsWith("8") && digits.length >= 9 && digits.length <= 13) {
    return "+62" + digits;
  }
  return null;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const body = await req.json();
    const { action } = body;

    if (action === "register") {
      const { full_name, whatsapp_number, email, pin } = body;
      const normalized = normalizeIndonesianPhone(whatsapp_number || "");
      if (!normalized) {
        return new Response(
          JSON.stringify({ error: "Please enter a valid Indonesian WhatsApp number (e.g., 081234567890)." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (!full_name || full_name.trim().length < 2) {
        return new Response(
          JSON.stringify({ error: "Please enter your full name." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (!pin || !/^[0-9]{4}$/.test(pin)) {
        return new Response(
          JSON.stringify({ error: "Please choose a 4-digit Member PIN to protect your card." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check duplicate WhatsApp number
      const { data: existing } = await supabaseAdmin
        .from("customers")
        .select("id")
        .eq("whatsapp_number", normalized)
        .maybeSingle();

      if (existing) {
        return new Response(
          JSON.stringify({ error: "This WhatsApp number is already registered. Please sign in to your card." }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const membershipId = "MG-" + Math.floor(10000 + Math.random() * 90000).toString();
      const pinHash = await sha256Hex(`${normalized}:${pin}`);

      const { data: customer, error: custErr } = await supabaseAdmin
        .from("customers")
        .insert({
          membership_id: membershipId,
          full_name: full_name.trim(),
          whatsapp_number: normalized,
          email: email?.trim() || null,
          pin_hash: pinHash,
        })
        .select("id, membership_id, full_name, whatsapp_number, email, is_active, created_at")
        .single();

      if (custErr) throw custErr;

      const { data: card, error: cardErr } = await supabaseAdmin
        .from("loyalty_cards")
        .insert({
          customer_id: customer.id,
          current_stamps: 0,
          lifetime_stamps: 0,
        })
        .select("*")
        .single();

      if (cardErr) throw cardErr;

      return new Response(
        JSON.stringify({ customer, card, submissions: [], redemptions: [] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "login") {
      const { whatsapp_number, pin } = body;
      const normalized = normalizeIndonesianPhone(whatsapp_number || "");
      if (!normalized || !pin) {
        return new Response(
          JSON.stringify({ error: "Enter your registered WhatsApp number and 4-digit PIN." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const pinHash = await sha256Hex(`${normalized}:${pin}`);
      const { data: customer } = await supabaseAdmin
        .from("customers")
        .select("id, membership_id, full_name, whatsapp_number, email, is_active, created_at")
        .eq("whatsapp_number", normalized)
        .eq("pin_hash", pinHash)
        .maybeSingle();

      if (!customer) {
        return new Response(
          JSON.stringify({ error: "Invalid WhatsApp number or 4-digit Member PIN." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!customer.is_active) {
        return new Response(
          JSON.stringify({ error: "This membership has been suspended. Please contact macha.go support." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const [{ data: card }, { data: submissions }, { data: redemptions }] = await Promise.all([
        supabaseAdmin.from("loyalty_cards").select("*").eq("customer_id", customer.id).single(),
        supabaseAdmin
          .from("purchase_submissions")
          .select("id, purchase_platform, purchase_date, status, rejection_reason, ai_status, ocr_order_id, created_at, evidence_path")
          .eq("customer_id", customer.id)
          .order("created_at", { ascending: false }),
        supabaseAdmin
          .from("reward_redemptions")
          .select("*")
          .eq("customer_id", customer.id)
          .order("redeemed_at", { ascending: false }),
      ]);

      return new Response(
        JSON.stringify({ customer, card, submissions: submissions ?? [], redemptions: redemptions ?? [] }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "redeem") {
      const { whatsapp_number, pin } = body;
      const normalized = normalizeIndonesianPhone(whatsapp_number || "");
      const pinHash = await sha256Hex(`${normalized}:${pin}`);

      const { data: customer } = await supabaseAdmin
        .from("customers")
        .select("id, full_name, is_active")
        .eq("whatsapp_number", normalized)
        .eq("pin_hash", pinHash)
        .maybeSingle();

      if (!customer || !customer.is_active) {
        return new Response(
          JSON.stringify({ error: "Unauthorized redemption request." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const [{ data: settings }, { data: card }] = await Promise.all([
        supabaseAdmin.from("app_settings").select("*").eq("id", 1).single(),
        supabaseAdmin.from("loyalty_cards").select("*").eq("customer_id", customer.id).single(),
      ]);

      const target = settings?.stamp_target ?? 10;
      if (!card || card.current_stamps < target) {
        return new Response(
          JSON.stringify({ error: `You need ${target} stamps to redeem this reward.` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const newBalance = card.current_stamps - target;
      const redemptionCode = "RDM-" + Math.random().toString(36).substring(2, 8).toUpperCase();

      await supabaseAdmin
        .from("loyalty_cards")
        .update({
          current_stamps: newBalance,
          rewards_redeemed_count: card.rewards_redeemed_count + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("customer_id", customer.id);

      const { data: redemption } = await supabaseAdmin
        .from("reward_redemptions")
        .insert({
          customer_id: customer.id,
          reward_name: settings?.reward_name ?? "FREE MATCHA",
          stamps_used: target,
          redemption_code: redemptionCode,
        })
        .select("*")
        .single();

      await supabaseAdmin.from("stamp_transactions").insert({
        customer_id: customer.id,
        delta: -target,
        previous_balance: card.current_stamps,
        new_balance: newBalance,
        transaction_type: "reward_redemption",
        reason: `Redeemed reward: ${settings?.reward_name ?? "FREE MATCHA"} (${redemptionCode})`,
        performed_by: customer.full_name,
      });

      return new Response(
        JSON.stringify({ redemption, new_stamps: newBalance }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message || "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
