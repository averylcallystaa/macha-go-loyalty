import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sha256Bytes(buffer: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256String(input: string): Promise<string> {
  return sha256Bytes(new TextEncoder().encode(input).buffer);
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

    const {
      whatsapp_number,
      pin,
      purchase_platform,
      purchase_date,
      notes,
      image_base64,
      mime_type,
    } = await req.json();

    // 1. Authenticate customer via WhatsApp + PIN
    const pinHash = await sha256String(`${whatsapp_number}:${pin}`);
    const { data: customer } = await supabaseAdmin
      .from("customers")
      .select("id, full_name, is_active")
      .eq("whatsapp_number", whatsapp_number)
      .eq("pin_hash", pinHash)
      .maybeSingle();

    if (!customer || !customer.is_active) {
      return new Response(JSON.stringify({ error: "Invalid customer session." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Decode image and compute SHA-256 image fingerprint
    const cleanBase64 = image_base64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    const binaryStr = atob(cleanBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const imageSha256 = await sha256Bytes(bytes.buffer);

    // 3. Duplicate Image Check
    const { data: duplicateImg } = await supabaseAdmin
      .from("purchase_submissions")
      .select("id")
      .eq("image_sha256", imageSha256)
      .maybeSingle();

    if (duplicateImg) {
      return new Response(
        JSON.stringify({
          error: "Duplicate receipt detected. This exact image has already been submitted.",
        }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. Upload evidence securely to private Supabase Storage bucket
    const ext = mime_type === "image/png" ? "png" : mime_type === "image/webp" ? "webp" : "jpg";
    const filePath = `${customer.id}/${Date.now()}_${imageSha256.slice(0, 12)}.${ext}`;

    const { error: uploadErr } = await supabaseAdmin.storage
      .from("purchase-evidence")
      .upload(filePath, bytes, { contentType: mime_type || "image/jpeg", upsert: false });

    if (uploadErr) throw uploadErr;

    // 5. Server-Side AI Vision & OCR Verification (Gemini API Key kept strictly in Edge Function secrets)
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
    let aiStatus: "verified" | "flagged" | "unconfigured" | "error" = "unconfigured";
    let submissionStatus: "approved" | "pending" = "pending";
    let ocrData: Record<string, any> = {
      merchant: null,
      transaction_date: null,
      products: null,
      amount: null,
      order_id: null,
      is_macha_go: false,
      is_genuine_purchase: false,
      confidence: 0,
      reason: "AI OCR provider not configured yet — queued for manual admin review.",
    };

    if (geminiApiKey) {
      try {
        const prompt = `Analyze this purchase receipt, delivery screenshot (GoFood/GrabFood/ShopeeFood), WhatsApp payment confirmation, or product photo for the matcha beverage shop "macha.go".
Return strictly valid JSON with these keys:
- merchant: string or null (detected store/merchant name)
- transaction_date: string or null (YYYY-MM-DD if visible)
- products: string or null (summary of items purchased)
- amount: string or null (total price paid)
- order_id: string or null (order number, receipt number, or reference ID)
- is_macha_go: boolean (true if clearly associated with macha.go or a matcha beverage purchase)
- is_genuine_purchase: boolean (true if this is authentic purchase evidence, false if blurry, fake, or unrelated)
- confidence: number between 0 and 1
- reason: short explanation`;

        const aiResp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: prompt },
                    {
                      inline_data: {
                        mime_type: mime_type || "image/jpeg",
                        data: cleanBase64,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                responseMimeType: "application/json",
              },
            }),
          }
        );

        const aiJson = await aiResp.json();
        const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          ocrData = JSON.parse(rawText);

          // Check duplicate Order ID if extracted
          if (ocrData.order_id) {
            const { data: dupOrder } = await supabaseAdmin
              .from("purchase_submissions")
              .select("id")
              .eq("ocr_order_id", String(ocrData.order_id).trim())
              .neq("status", "rejected")
              .maybeSingle();

            if (dupOrder) {
              return new Response(
                JSON.stringify({
                  error: `Order ID ${ocrData.order_id} has already been claimed for a loyalty stamp.`,
                }),
                { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
          }

          if (
            ocrData.is_macha_go === true &&
            ocrData.is_genuine_purchase === true &&
            Number(ocrData.confidence) >= 0.8
          ) {
            aiStatus = "verified";
            submissionStatus = "approved";
          } else {
            aiStatus = "flagged";
            submissionStatus = "pending";
          }
        } else {
          aiStatus = "error";
        }
      } catch (aiErr: any) {
        aiStatus = "error";
        ocrData.reason = aiErr?.message || "AI vision service error; queued for admin review.";
      }
    }

    // 6. Save purchase submission record
    const { data: submission, error: subErr } = await supabaseAdmin
      .from("purchase_submissions")
      .insert({
        customer_id: customer.id,
        purchase_platform,
        purchase_date,
        evidence_path: filePath,
        image_sha256: imageSha256,
        notes: notes || null,
        status: submissionStatus,
        ai_status: aiStatus,
        ocr_merchant: ocrData.merchant,
        ocr_transaction_date: ocrData.transaction_date,
        ocr_products: ocrData.products,
        ocr_amount: ocrData.amount,
        ocr_order_id: ocrData.order_id ? String(ocrData.order_id).trim() : null,
        ocr_confidence: ocrData.confidence ?? 0,
        ocr_raw_json: ocrData,
        reviewed_by: submissionStatus === "approved" ? "AI Auto-Verifier" : null,
        reviewed_at: submissionStatus === "approved" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (subErr) throw subErr;

    // 7. If automatically approved by AI, award +1 stamp immediately and log transaction
    let newStampBalance: number | null = null;
    if (submissionStatus === "approved") {
      const { data: card } = await supabaseAdmin
        .from("loyalty_cards")
        .select("*")
        .eq("customer_id", customer.id)
        .single();

      const prev = card?.current_stamps ?? 0;
      const next = prev + 1;
      newStampBalance = next;

      await supabaseAdmin
        .from("loyalty_cards")
        .update({
          current_stamps: next,
          lifetime_stamps: (card?.lifetime_stamps ?? 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("customer_id", customer.id);

      await supabaseAdmin.from("stamp_transactions").insert({
        customer_id: customer.id,
        submission_id: submission.id,
        delta: 1,
        previous_balance: prev,
        new_balance: next,
        transaction_type: "purchase_auto",
        reason: `Verified purchase (${purchase_platform})`,
        performed_by: "AI Auto-Verifier",
      });
    }

    await supabaseAdmin
      .from("customers")
      .update({ last_activity_at: new Date().toISOString() })
      .eq("id", customer.id);

    return new Response(
      JSON.stringify({
        submission,
        awarded: submissionStatus === "approved",
        new_stamps: newStampBalance,
        message:
          submissionStatus === "approved"
            ? "Purchase verified! +1 matcha stamp has been added to your card."
            : aiStatus === "unconfigured"
            ? "Evidence uploaded! Automatic AI verification is not configured yet, so your submission is pending admin review."
            : "Evidence uploaded and queued for quick admin verification.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message || "Submission failed" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
