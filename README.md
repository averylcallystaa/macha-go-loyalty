# macha.go — Full-Stack Digital Loyalty Card Application (GitHub Pages + Supabase)

A production-ready, mobile-first digital loyalty card web application built for **macha.go**, designed for static frontend deployment exclusively on **GitHub Pages** backed by **Supabase** (PostgreSQL, Auth, Row Level Security, Storage, and Edge Functions).

---

## Architecture & Security Highlights

- **Frontend Hosting (100% GitHub Pages)**: Built with React 19, Vite, TypeScript, Tailwind CSS, and Framer Motion (`Motion for React`). Uses `HashRouter` + `404.html` SPA fallback so page refreshes and QR scans never break on GitHub Pages.
- **Database & RLS (Supabase PostgreSQL)**: Complete relational schema (`admins`, `customers`, `loyalty_cards`, `purchase_submissions`, `stamp_transactions`, `rewards`, `reward_redemptions`, `app_settings`, `audit_logs`) protected by Row Level Security.
- **Zero Customer Data Leakage**: Customers authenticate using their normalized Indonesian WhatsApp number (`+628...`) and a 4-digit Member PIN via the `customer-portal` Edge Function—no customer list or other member records are ever exposed to the frontend.
- **Server-Side AI OCR & Duplicate Guard**: Uploaded receipts/screenshots are hashed (`SHA-256`), stored in a private Supabase Storage bucket, and analyzed inside the `verify-purchase` Edge Function using `gemini-2.5-flash`. Duplicate images and duplicate Order IDs are automatically rejected. If `GEMINI_API_KEY` is not yet configured, uploads enter a `pending` queue for manual admin review without faking verification.
- **Strictly Locked Admin Dashboard**: Accessible **only** to `averylcallystaa@gmail.com` via Supabase Authentication and enforced server-side via `public.is_authorized_admin()` in PostgreSQL RLS.

---

## Step 1: Create & Configure Your Supabase Project

1. Go to [https://supabase.com](https://supabase.com) and click **New Project**.
2. Open **SQL Editor** in your Supabase Dashboard, paste the entire contents of `supabase/migrations/001_macha_go_schema.sql`, and click **Run**.
   - This creates all 9 tables, Row Level Security policies, private `purchase-evidence` storage bucket, public `brand-assets` bucket, and seeds `averylcallystaa@gmail.com` in `public.admins`.
3. Create the authorized Admin user account:
   - Go to **Authentication → Users → Add user → Create new user**.
   - Email: `averylcallystaa@gmail.com`
   - Set a strong password and check **Auto Confirm User**.
4. Copy your public credentials from **Project Settings → API**:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`

---

## Step 2: Deploy Supabase Edge Functions & Configure OCR AI

Install the [Supabase CLI](https://supabase.com/docs/guides/cli) and run:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF

# Deploy customer registration/login/redemption & AI purchase verification functions
supabase functions deploy customer-portal --no-verify-jwt
supabase functions deploy verify-purchase --no-verify-jwt
```

### Configure Server-Side AI OCR Key (Optional / Recommended)
Keep your AI vision API key strictly on Supabase's servers (never in GitHub or frontend `.env`):

```bash
supabase secrets set GEMINI_API_KEY=your_google_gemini_api_key
```
*(If `GEMINI_API_KEY` is omitted, receipt uploads still save securely and automatically queue in `pending` status for admin approval.)*

---

## Step 3: Push to GitHub & Enable GitHub Pages

1. Create a new repository on GitHub (e.g., `macha-go-loyalty`).
2. Push this project to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial macha.go digital loyalty application"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/macha-go-loyalty.git
   git push -u origin main
   ```
3. Configure GitHub Actions Secrets:
   - Open your GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**.
   - Add:
     - `VITE_SUPABASE_URL`: Your Supabase Project URL
     - `VITE_SUPABASE_ANON_KEY`: Your Supabase `anon` public key
     - `VITE_PUBLIC_APP_URL`: `https://YOUR_USERNAME.github.io/macha-go-loyalty/`
4. Enable GitHub Pages:
   - Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
5. Every push to `main` automatically runs `.github/workflows/deploy.yml` and publishes your live site to `https://YOUR_USERNAME.github.io/macha-go-loyalty/`.

---

## Step 4: Testing the End-to-End Loyalty Workflow

1. **Permanent QR Code**: Log into `#/admin` as `averylcallystaa@gmail.com` and download the **Sticker PNG** or **Vector SVG** QR code.
2. **Customer Registration**: Open the GitHub Pages URL, tap **Join Loyalty Club**, enter a name, Indonesian WhatsApp number (`0812...`), and 4-digit PIN.
3. **Purchase Verification**: Tap **Upload Purchase Proof**, upload a receipt or delivery screenshot, and verify that `gemini-2.5-flash` extracts receipt details or queues it in Admin → **Submissions**.
4. **Duplicate Protection**: Re-uploading the same image or Order ID is blocked with a duplicate error.
5. **Reward Redemption**: Once 10 stamps are collected, tap **Redeem Reward Now** to issue a single-use `RDM-XXXXXX` voucher code.
