import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Camera,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowRight,
  Sparkles,
  LogOut,
  Receipt,
  Ticket,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ChevronLeft,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  AppSettings,
  CustomerProfile,
  LoyaltyCard,
  PurchaseSubmission,
  RewardRedemption,
} from '../types/loyalty';
import { supabase, isSupabaseConfigured, normalizeIndonesianWhatsApp } from '../lib/supabase';
import { MachaLogo } from '../components/BrandMark';
import { DigitalLoyaltyCard } from '../components/DigitalLoyaltyCard';

interface Props {
  settings: AppSettings;
}

type ViewStep = 'landing' | 'register' | 'login' | 'dashboard';
type DashboardTab = 'card' | 'submit' | 'history' | 'rewards';

export function CustomerPortal({ settings }: Props) {
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<ViewStep>('landing');
  const [tab, setTab] = useState<DashboardTab>('card');

  // Session held strictly in React state (never storing secrets/PINs in localStorage)
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [card, setCard] = useState<LoyaltyCard | null>(null);
  const [submissions, setSubmissions] = useState<PurchaseSubmission[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [sessionPin, setSessionPin] = useState<string>('');

  // Form states
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [justStamped, setJustStamped] = useState(false);

  // Purchase submission form
  const [platform, setPlatform] = useState('In-Store / Walk-in');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidencePreview, setEvidencePreview] = useState<string | null>(null);
  const [submittingEvidence, setSubmittingEvidence] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const normalized = normalizeIndonesianWhatsApp(whatsapp);
    if (!normalized) {
      setErrorMsg('Please enter a valid Indonesian WhatsApp number (e.g., 081234567890).');
      return;
    }
    if (!/^[0-9]{4}$/.test(pin)) {
      setErrorMsg('Please create a 4-digit PIN so only you can access your card.');
      return;
    }
    if (!isSupabaseConfigured) {
      setErrorMsg('Backend connection is not configured yet. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('customer-portal', {
        body: {
          action: 'register',
          full_name: fullName.trim(),
          whatsapp_number: normalized,
          email: email.trim() || null,
          pin,
        },
      });
      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Registration failed.');
      }
      setCustomer(data.customer);
      setCard(data.card);
      setSubmissions([]);
      setRedemptions([]);
      setSessionPin(pin);
      setBannerMsg('Welcome to macha.go! Your digital loyalty card is ready.');
      setStep('dashboard');
      setTab('card');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const normalized = normalizeIndonesianWhatsApp(whatsapp);
    if (!normalized) {
      setErrorMsg('Please enter a valid Indonesian WhatsApp number.');
      return;
    }
    if (!isSupabaseConfigured) {
      setErrorMsg('Backend connection is not configured yet.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('customer-portal', {
        body: {
          action: 'login',
          whatsapp_number: normalized,
          pin,
        },
      });
      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Could not retrieve card.');
      }
      setCustomer(data.customer);
      setCard(data.card);
      setSubmissions(data.submissions || []);
      setRedemptions(data.redemptions || []);
      setSessionPin(pin);
      setStep('dashboard');
      setTab('card');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const refreshMemberData = async () => {
    if (!customer || !sessionPin) return;
    const { data } = await supabase.functions.invoke('customer-portal', {
      body: {
        action: 'login',
        whatsapp_number: customer.whatsapp_number,
        pin: sessionPin,
      },
    });
    if (data && !data.error) {
      setCard(data.card);
      setSubmissions(data.submissions || []);
      setRedemptions(data.redemptions || []);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrorMsg('Only JPG, JPEG, PNG, and WEBP images are supported.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Image must be smaller than 6 MB.');
      return;
    }
    setErrorMsg(null);
    setEvidenceFile(file);
    const reader = new FileReader();
    reader.onload = () => setEvidencePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer || !evidenceFile || !evidencePreview) {
      setErrorMsg('Please attach a photo or screenshot of your macha.go purchase.');
      return;
    }
    setErrorMsg(null);
    setBannerMsg(null);
    setSubmittingEvidence(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-purchase', {
        body: {
          whatsapp_number: customer.whatsapp_number,
          pin: sessionPin,
          purchase_platform: platform,
          purchase_date: purchaseDate,
          notes,
          image_base64: evidencePreview,
          mime_type: evidenceFile.type,
        },
      });
      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Verification failed.');
      }

      setBannerMsg(data.message);
      setEvidenceFile(null);
      setEvidencePreview(null);
      setNotes('');
      await refreshMemberData();

      if (data.awarded) {
        setJustStamped(true);
        setTab('card');
        setTimeout(() => setJustStamped(false), 2600);
      } else {
        setTab('history');
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmittingEvidence(false);
    }
  };

  const handleRedeemReward = async () => {
    if (!customer || !sessionPin) return;
    setRedeeming(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke('customer-portal', {
        body: {
          action: 'redeem',
          whatsapp_number: customer.whatsapp_number,
          pin: sessionPin,
        },
      });
      if (error || data?.error) {
        throw new Error(data?.error || error?.message || 'Redemption failed.');
      }
      setBannerMsg(`Reward redeemed! Your single-use code is ${data.redemption.redemption_code}`);
      await refreshMemberData();
      setTab('rewards');
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setRedeeming(false);
    }
  };

  const logoutCustomer = () => {
    setCustomer(null);
    setCard(null);
    setSessionPin('');
    setPin('');
    setBannerMsg(null);
    setErrorMsg(null);
    setStep('landing');
  };

  return (
    <div
      style={{ backgroundColor: settings.bg_color || '#F2E4CA', color: settings.primary_text_color || '#2C2324' }}
      className="min-h-screen flex flex-col justify-between relative overflow-x-hidden"
    >
      {/* Subtle floating matcha leaf accents */}
      {!prefersReducedMotion && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-16 -left-16 w-72 h-72 rounded-full bg-[#8EAF68]/15 blur-2xl"
          />
          <motion.div
            animate={{ y: [0, 12, 0] }}
            transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute bottom-10 -right-20 w-80 h-80 rounded-full bg-[#F9DCF2]/40 blur-2xl"
          />
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="relative z-10 max-w-lg w-full mx-auto px-5 pt-6 pb-2 flex items-center justify-between">
        <button
          onClick={() => {
            if (!customer) setStep('landing');
          }}
          className="cursor-pointer"
        >
          <MachaLogo logoUrl={settings.logo_url} size="sm" />
        </button>

        {customer ? (
          <button
            onClick={logoutCustomer}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-[#2C2324]/8 hover:bg-[#2C2324]/15 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        ) : (
          <Link
            to="/admin"
            className="text-[11px] font-medium text-[#2C2324]/45 hover:text-[#21472E] transition"
          >
            Staff Portal
          </Link>
        )}
      </header>

      {/* Main Container */}
      <main className="relative z-10 flex-1 max-w-lg w-full mx-auto px-5 py-6 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {/* ==================== 1. LANDING PAGE ==================== */}
          {step === 'landing' && (
            <motion.div
              key="landing"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.4 }}
              className="text-center space-y-7 py-4"
            >
              <motion.div
                initial={prefersReducedMotion ? false : { scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5 }}
                className="flex justify-center"
              >
                <div className="p-4 rounded-[32px] bg-white/60 backdrop-blur-sm border border-[#2C2324]/10 shadow-sm">
                  <MachaLogo logoUrl={settings.logo_url} size="lg" />
                </div>
              </motion.div>

              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-[#8EAF68]/25 text-[#21472E]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Japanese-Inspired Matcha Membership
                </span>
                <h1 className="font-serif-editorial text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#2C2324]">
                  {settings.welcome_message}
                </h1>
                <p className="text-base text-[#2C2324]/75 max-w-sm mx-auto leading-relaxed">
                  {settings.welcome_subtitle}
                </p>
              </div>

              {/* Preview Card Teaser */}
              <div className="rounded-3xl bg-[#21472E] text-[#F2E4CA] p-5 text-left shadow-lg border border-[#F2E4CA]/15">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#8EAF68] font-semibold">
                      Member Perk
                    </p>
                    <p className="font-serif-editorial text-2xl font-bold mt-0.5">
                      Collect {settings.stamp_target} Stamps → {settings.reward_name}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-[#F9DCF2] text-[#21472E] flex items-center justify-center font-serif-editorial font-bold text-lg shrink-0">
                    {settings.stamp_target}×
                  </div>
                </div>
                <p className="text-xs text-[#F2E4CA]/75 mt-2">
                  Earn stamps from in-store cups, GoFood, GrabFood, ShopeeFood, or WhatsApp orders.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                <motion.button
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.015 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                  onClick={() => {
                    setErrorMsg(null);
                    setStep('register');
                  }}
                  className="w-full py-4 px-6 rounded-2xl bg-[#21472E] text-[#F2E4CA] font-semibold text-base shadow-md hover:bg-[#21472E]/92 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {settings.cta_button_text}
                  <ArrowRight className="w-4 h-4" />
                </motion.button>

                <motion.button
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.01 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                  onClick={() => {
                    setErrorMsg(null);
                    setStep('login');
                  }}
                  className="w-full py-3.5 px-6 rounded-2xl bg-white/75 text-[#2C2324] font-semibold text-sm border border-[#2C2324]/15 hover:bg-white transition cursor-pointer"
                >
                  Already a Member? Open My Card
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* ==================== 2. CUSTOMER REGISTRATION ==================== */}
          {step === 'register' && (
            <motion.div
              key="register"
              initial={prefersReducedMotion ? false : { opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.35 }}
              className="bg-white/80 backdrop-blur-md rounded-[30px] p-6 sm:p-8 border border-[#2C2324]/10 shadow-sm"
            >
              <button
                onClick={() => setStep('landing')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2C2324]/65 hover:text-[#2C2324] mb-4 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>

              <h2 className="font-serif-editorial text-3xl font-bold text-[#2C2324]">
                Join Loyalty Club
              </h2>
              <p className="text-sm text-[#2C2324]/70 mt-1">
                No password or app download required—just your WhatsApp number and a 4-digit PIN.
              </p>

              {errorMsg && (
                <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleRegister} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Nadya Putri"
                    className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/45 border border-[#2C2324]/15 focus:outline-none focus:border-[#21472E] focus:ring-2 focus:ring-[#8EAF68]/30 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1.5">
                    WhatsApp Number (Indonesia) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812 3456 7890"
                    className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/45 border border-[#2C2324]/15 focus:outline-none focus:border-[#21472E] focus:ring-2 focus:ring-[#8EAF68]/30 text-sm"
                  />
                  <p className="text-[11px] text-[#2C2324]/55 mt-1">
                    Automatically normalized to +62 format. One card per number.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1.5">
                    4-Digit Member PIN *
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="••••"
                    className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/45 border border-[#2C2324]/15 focus:outline-none focus:border-[#21472E] focus:ring-2 focus:ring-[#8EAF68]/30 text-sm tracking-[0.4em] font-mono"
                  />
                  <p className="text-[11px] text-[#2C2324]/55 mt-1">
                    Used to verify your identity when reopening your loyalty card.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1.5">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nadya@example.com"
                    className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/45 border border-[#2C2324]/15 focus:outline-none focus:border-[#21472E] focus:ring-2 focus:ring-[#8EAF68]/30 text-sm"
                  />
                </div>

                <motion.button
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#21472E] text-[#F2E4CA] font-semibold text-sm shadow-md hover:bg-[#21472E]/92 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Creating Your Card...
                    </>
                  ) : (
                    'Create My Digital Loyalty Card'
                  )}
                </motion.button>
              </form>
            </motion.div>
          )}

          {/* ==================== 3. EXISTING MEMBER LOOKUP ==================== */}
          {step === 'login' && (
            <motion.div
              key="login"
              initial={prefersReducedMotion ? false : { opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.35 }}
              className="bg-white/80 backdrop-blur-md rounded-[30px] p-6 sm:p-8 border border-[#2C2324]/10 shadow-sm"
            >
              <button
                onClick={() => setStep('landing')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2C2324]/65 hover:text-[#2C2324] mb-4 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>

              <h2 className="font-serif-editorial text-3xl font-bold text-[#2C2324]">
                Access Your Card
              </h2>
              <p className="text-sm text-[#2C2324]/70 mt-1">
                Enter your registered WhatsApp number and 4-digit Member PIN.
              </p>

              {errorMsg && (
                <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1.5">
                    WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812 3456 7890"
                    className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/45 border border-[#2C2324]/15 focus:outline-none focus:border-[#21472E] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1.5">
                    4-Digit Member PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="••••"
                    className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/45 border border-[#2C2324]/15 focus:outline-none focus:border-[#21472E] text-sm tracking-[0.4em] font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#21472E] text-[#F2E4CA] font-semibold text-sm shadow-md hover:bg-[#21472E]/92 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Verifying...
                    </>
                  ) : (
                    'Open Loyalty Card'
                  )}
                </button>
              </form>
            </motion.div>
          )}

          {/* ==================== 4. CUSTOMER LOYALTY DASHBOARD ==================== */}
          {step === 'dashboard' && customer && card && (
            <motion.div
              key="dashboard"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-5"
            >
              {/* Notification Toast Banner */}
              <AnimatePresence>
                {bannerMsg && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="p-3.5 rounded-2xl bg-[#8EAF68]/30 border border-[#21472E]/25 text-[#21472E] text-xs font-medium flex items-start justify-between gap-2"
                  >
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{bannerMsg}</span>
                    </div>
                    <button
                      onClick={() => setBannerMsg(null)}
                      className="text-[#21472E]/60 hover:text-[#21472E] font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Navigation Pills */}
              <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white/70 border border-[#2C2324]/10">
                {[
                  { id: 'card', label: 'My Card' },
                  { id: 'submit', label: '+ Stamp' },
                  { id: 'history', label: `History (${submissions.length})` },
                  { id: 'rewards', label: `Vouchers (${redemptions.length})` },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setErrorMsg(null);
                      setTab(item.id as DashboardTab);
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      tab === item.id
                        ? 'bg-[#21472E] text-[#F2E4CA] shadow-sm'
                        : 'text-[#2C2324]/70 hover:text-[#2C2324]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* TAB A: DIGITAL LOYALTY CARD */}
              {tab === 'card' && (
                <div className="space-y-4">
                  <DigitalLoyaltyCard
                    customer={customer}
                    card={card}
                    settings={settings}
                    justStamped={justStamped}
                    onRedeemClick={handleRedeemReward}
                    redeeming={redeeming}
                  />

                  <motion.button
                    whileHover={prefersReducedMotion ? undefined : { scale: 1.01 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                    onClick={() => setTab('submit')}
                    className="w-full py-4 px-5 rounded-2xl bg-[#21472E] text-[#F2E4CA] font-semibold text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#8EAF68]" />
                    Upload Purchase Proof for +1 Stamp
                  </motion.button>
                </div>
              )}

              {/* TAB B: PURCHASE SUBMISSION & OCR VERIFICATION */}
              {tab === 'submit' && (
                <div className="bg-white/85 backdrop-blur-md rounded-[28px] p-6 border border-[#2C2324]/10 shadow-sm">
                  <h3 className="font-serif-editorial text-2xl font-bold text-[#2C2324]">
                    Claim Your Matcha Stamp
                  </h3>
                  <p className="text-xs text-[#2C2324]/70 mt-1">
                    Upload a clear receipt, GoFood / GrabFood / ShopeeFood screenshot, WhatsApp order confirmation, or cup photo.
                  </p>

                  <form onSubmit={handleSubmitPurchase} className="mt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2C2324]/60 mb-1">
                          Member Name
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={customer.full_name}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#2C2324]/5 text-xs font-medium text-[#2C2324]/80"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2C2324]/60 mb-1">
                          WhatsApp
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={customer.whatsapp_number}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#2C2324]/5 text-xs font-mono text-[#2C2324]/80"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1">
                          Purchase Platform *
                        </label>
                        <select
                          value={platform}
                          onChange={(e) => setPlatform(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs font-medium focus:outline-none focus:border-[#21472E]"
                        >
                          <option value="In-Store / Walk-in">In-Store / Paper Receipt</option>
                          <option value="GoFood">GoFood</option>
                          <option value="GrabFood">GrabFood</option>
                          <option value="ShopeeFood">ShopeeFood</option>
                          <option value="WhatsApp Order">WhatsApp Order</option>
                          <option value="Product Photo">Matcha Cup Photo</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1">
                          Purchase Date *
                        </label>
                        <input
                          type="date"
                          required
                          max={new Date().toISOString().split('T')[0]}
                          value={purchaseDate}
                          onChange={(e) => setPurchaseDate(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs font-medium focus:outline-none focus:border-[#21472E]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1.5">
                        Upload Proof of Purchase (JPG, PNG, WEBP) *
                      </label>
                      <label className="flex flex-col items-center justify-center w-full min-h-[140px] rounded-2xl border-2 border-dashed border-[#21472E]/35 bg-[#F2E4CA]/35 hover:bg-[#F2E4CA]/55 transition cursor-pointer p-4 text-center">
                        {evidencePreview ? (
                          <img
                            src={evidencePreview}
                            alt="Receipt preview"
                            className="max-h-48 rounded-xl object-contain shadow-sm"
                          />
                        ) : (
                          <>
                            <Camera className="w-7 h-7 text-[#21472E] mb-2" />
                            <span className="text-xs font-semibold text-[#2C2324]">
                              Tap to take photo or choose receipt screenshot
                            </span>
                            <span className="text-[11px] text-[#2C2324]/55 mt-0.5">
                              AI OCR verifies merchant name, date, and order ID automatically
                            </span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={handleFileSelect}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#2C2324]/75 mb-1">
                        Additional Notes (Optional)
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g., Iced Ceremonial Matcha Latte at Surabaya pop-up"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs focus:outline-none focus:border-[#21472E]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingEvidence || !evidenceFile}
                      className="w-full py-3.5 px-5 rounded-2xl bg-[#21472E] text-[#F2E4CA] font-semibold text-sm shadow-md hover:bg-[#21472E]/92 disabled:opacity-55 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {submittingEvidence ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Analyzing Receipt & Checking Duplicates...
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4 text-[#8EAF68]" />
                          Submit & Verify Purchase
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* TAB C: PURCHASE HISTORY */}
              {tab === 'history' && (
                <div className="bg-white/85 backdrop-blur-md rounded-[28px] p-6 border border-[#2C2324]/10 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-serif-editorial text-2xl font-bold text-[#2C2324]">
                        Purchase History
                      </h3>
                      <p className="text-xs text-[#2C2324]/65">
                        Total stamps collected: <strong>{card.lifetime_stamps}</strong>
                      </p>
                    </div>
                    <Receipt className="w-5 h-5 text-[#21472E]" />
                  </div>

                  {submissions.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <p className="text-sm font-medium text-[#2C2324]/70">No submissions yet.</p>
                      <p className="text-xs text-[#2C2324]/55">
                        Upload your first macha.go receipt to earn a stamp!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="p-4 rounded-2xl bg-[#F2E4CA]/45 border border-[#2C2324]/10 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#2C2324]">
                                {sub.purchase_platform}
                              </span>
                              {sub.ocr_order_id && (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#2C2324]/8 text-[#2C2324]/75">
                                  #{sub.ocr_order_id}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#2C2324]/65">
                              Purchased: {sub.purchase_date} • Submitted:{' '}
                              {new Date(sub.created_at).toLocaleDateString()}
                            </p>
                            {sub.status === 'rejected' && sub.rejection_reason && (
                              <p className="text-xs text-red-700 bg-red-50 px-2.5 py-1 rounded-lg mt-1">
                                Reason: {sub.rejection_reason}
                              </p>
                            )}
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                              sub.status === 'approved'
                                ? 'bg-[#8EAF68]/30 text-[#21472E]'
                                : sub.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-[#F2E4CA] text-[#2C2324] border border-[#2C2324]/15'
                            }`}
                          >
                            {sub.status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                            {sub.status === 'pending' && <Clock className="w-3 h-3" />}
                            {sub.status === 'rejected' && <XCircle className="w-3 h-3" />}
                            {sub.status.charAt(0).toUpperCase() + sub.status.slice(1)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB D: REDEEMED REWARD VOUCHERS */}
              {tab === 'rewards' && (
                <div className="bg-white/85 backdrop-blur-md rounded-[28px] p-6 border border-[#2C2324]/10 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-serif-editorial text-2xl font-bold text-[#2C2324]">
                        Your Reward Vouchers
                      </h3>
                      <p className="text-xs text-[#2C2324]/65">
                        Present your unique code to the barista to claim your drink.
                      </p>
                    </div>
                    <Ticket className="w-5 h-5 text-[#21472E]" />
                  </div>

                  {redemptions.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <p className="text-sm font-medium text-[#2C2324]/70">No redeemed rewards yet.</p>
                      <p className="text-xs text-[#2C2324]/55">
                        Collect {settings.stamp_target} stamps to unlock {settings.reward_name}.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {redemptions.map((r) => (
                        <div
                          key={r.id}
                          className="p-4 rounded-2xl bg-[#F9DCF2]/55 border border-[#2C2324]/15 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-[#21472E]">
                              {r.reward_name}
                            </p>
                            <p className="text-lg font-mono font-bold text-[#2C2324] mt-0.5">
                              {r.redemption_code}
                            </p>
                            <p className="text-[11px] text-[#2C2324]/65">
                              Redeemed {new Date(r.redeemed_at).toLocaleDateString()} ({r.stamps_used} stamps)
                            </p>
                          </div>
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#21472E] text-[#F2E4CA]">
                            {r.status === 'fulfilled' ? 'Used' : 'Valid'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="relative z-10 text-center py-5 px-4 text-[11px] text-[#2C2324]/55">
        macha.go Specialty Matcha • Hand-whisked to order
      </footer>
    </div>
  );
}
