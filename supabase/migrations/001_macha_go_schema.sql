-- ==============================================================================
-- MACHA.GO LOYALTY CLUB — SUPABASE POSTGRESQL SCHEMA & SECURITY POLICIES
-- ==============================================================================
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ADMINS ALLOWLIST TABLE (Server-side enforcement)
CREATE TABLE IF NOT EXISTS public.admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT DEFAULT 'macha.go Administrator',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed the ONLY authorized administrator email
INSERT INTO public.admins (email, full_name, is_active)
VALUES ('averylcallystaa@gmail.com', 'Avery Callysta', TRUE)
ON CONFLICT (email) DO UPDATE SET is_active = TRUE;

-- Helper function: verifies JWT email matches active admin in DB
CREATE OR REPLACE FUNCTION public.is_authorized_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admins
    WHERE LOWER(email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
      AND is_active = TRUE
  );
$$;

-- 2. CUSTOMERS TABLE
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  whatsapp_number TEXT UNIQUE NOT NULL,
  email TEXT,
  pin_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_whatsapp ON public.customers(whatsapp_number);
CREATE INDEX IF NOT EXISTS idx_customers_membership_id ON public.customers(membership_id);

-- 3. LOYALTY CARDS TABLE
CREATE TABLE IF NOT EXISTS public.loyalty_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID UNIQUE NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  current_stamps INT NOT NULL DEFAULT 0 CHECK (current_stamps >= 0),
  lifetime_stamps INT NOT NULL DEFAULT 0 CHECK (lifetime_stamps >= 0),
  rewards_redeemed_count INT NOT NULL DEFAULT 0 CHECK (rewards_redeemed_count >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. REWARDS TABLE
CREATE TABLE IF NOT EXISTS public.rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  required_stamps INT NOT NULL DEFAULT 10 CHECK (required_stamps > 0),
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  valid_from DATE,
  valid_until DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.rewards (name, description, required_stamps, is_active)
VALUES (
  'FREE MATCHA',
  'Redeem your stamps for one complimentary ceremonial or signature matcha drink.',
  10,
  TRUE
);

-- 5. PURCHASE SUBMISSIONS TABLE
CREATE TABLE IF NOT EXISTS public.purchase_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  purchase_platform TEXT NOT NULL,
  purchase_date DATE NOT NULL,
  evidence_path TEXT NOT NULL,
  image_sha256 TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT,
  -- AI / OCR extracted metadata
  ai_status TEXT NOT NULL DEFAULT 'unconfigured' CHECK (ai_status IN ('verified', 'flagged', 'unconfigured', 'error')),
  ocr_merchant TEXT,
  ocr_transaction_date TEXT,
  ocr_products TEXT,
  ocr_amount TEXT,
  ocr_order_id TEXT,
  ocr_confidence NUMERIC(4,3),
  ocr_raw_json JSONB,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_submissions_customer ON public.purchase_submissions(customer_id);
CREATE INDEX IF NOT EXISTS idx_submissions_sha256 ON public.purchase_submissions(image_sha256);
CREATE INDEX IF NOT EXISTS idx_submissions_order_id ON public.purchase_submissions(ocr_order_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON public.purchase_submissions(status);

-- 6. STAMP TRANSACTIONS TABLE
CREATE TABLE IF NOT EXISTS public.stamp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  submission_id UUID REFERENCES public.purchase_submissions(id) ON DELETE SET NULL,
  delta INT NOT NULL,
  previous_balance INT NOT NULL,
  new_balance INT NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('purchase_auto', 'purchase_admin_approve', 'manual_adjustment', 'reward_redemption')),
  reason TEXT NOT NULL,
  performed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stamp_tx_customer ON public.stamp_transactions(customer_id);

-- 7. REWARD REDEMPTIONS TABLE
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  reward_id UUID REFERENCES public.rewards(id) ON DELETE SET NULL,
  reward_name TEXT NOT NULL,
  stamps_used INT NOT NULL,
  redemption_code TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'fulfilled')),
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fulfilled_at TIMESTAMPTZ
);

-- 8. APP SETTINGS TABLE (Single row customization config)
CREATE TABLE IF NOT EXISTS public.app_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  card_title TEXT NOT NULL DEFAULT 'macha.go',
  card_subtitle TEXT NOT NULL DEFAULT 'Ceremonial & Everyday Matcha Club',
  logo_url TEXT DEFAULT '',
  bg_color TEXT NOT NULL DEFAULT '#F2E4CA',
  card_color TEXT NOT NULL DEFAULT '#21472E',
  primary_text_color TEXT NOT NULL DEFAULT '#2C2324',
  stamp_icon TEXT NOT NULL DEFAULT 'whisk',
  stamp_bg_color TEXT NOT NULL DEFAULT '#8EAF68',
  stamp_target INT NOT NULL DEFAULT 10 CHECK (stamp_target BETWEEN 1 AND 30),
  reward_name TEXT NOT NULL DEFAULT 'FREE MATCHA',
  reward_description TEXT NOT NULL DEFAULT 'Redeem your stamps for one complimentary matcha drink.',
  reward_image_url TEXT DEFAULT '',
  stamp_animation_style TEXT NOT NULL DEFAULT 'ink-press',
  welcome_message TEXT NOT NULL DEFAULT 'Welcome to macha.go Loyalty Club.',
  welcome_subtitle TEXT NOT NULL DEFAULT 'Every cup brings you closer to something special.',
  cta_button_text TEXT NOT NULL DEFAULT 'Join Loyalty Club',
  permanent_qr_url TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 9. AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stamp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read access ONLY for safe brand appearance & active rewards
CREATE POLICY "Public can read app_settings"
  ON public.app_settings FOR SELECT
  USING (true);

CREATE POLICY "Public can read active rewards"
  ON public.rewards FOR SELECT
  USING (is_active = true);

-- Admin full access across all tables (enforced via server-side JWT email check)
CREATE POLICY "Authorized admin full access on admins"
  ON public.admins FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on customers"
  ON public.customers FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on loyalty_cards"
  ON public.loyalty_cards FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on rewards"
  ON public.rewards FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on purchase_submissions"
  ON public.purchase_submissions FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on stamp_transactions"
  ON public.stamp_transactions FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on reward_redemptions"
  ON public.reward_redemptions FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on app_settings"
  ON public.app_settings FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

CREATE POLICY "Authorized admin full access on audit_logs"
  ON public.audit_logs FOR ALL
  USING (public.is_authorized_admin())
  WITH CHECK (public.is_authorized_admin());

-- ==============================================================================
-- STORAGE BUCKET SETUP FOR RECEIPTS & BRAND ASSETS
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('purchase-evidence', 'purchase-evidence', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('brand-assets', 'brand-assets', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Admin can read all purchase evidence"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'purchase-evidence' AND public.is_authorized_admin());

CREATE POLICY "Public can read brand assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'brand-assets');

CREATE POLICY "Admin can upload brand assets"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'brand-assets' AND public.is_authorized_admin());
