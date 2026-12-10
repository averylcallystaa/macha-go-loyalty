import React, { useEffect, useState, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard,
  Users,
  Receipt,
  Palette,
  Gift,
  BarChart3,
  ShieldAlert,
  LogOut,
  CheckCircle2,
  XCircle,
  Search,
  Download,
  Plus,
  Minus,
  Flame,
  Eye,
  Save,
  Lock,
  Loader2,
  History,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  supabase,
  AUTHORIZED_ADMIN_EMAIL,
  isSupabaseConfigured,
} from '../lib/supabase';
import {
  AppSettings,
  CustomerProfile,
  LoyaltyCard,
  PurchaseSubmission,
  RewardItem,
  RewardRedemption,
  StampTransaction,
} from '../types/loyalty';
import { MachaLogo } from '../components/BrandMark';
import { DigitalLoyaltyCard } from '../components/DigitalLoyaltyCard';
import { PermanentQRGenerator } from '../components/PermanentQRModal';

interface Props {
  settings: AppSettings;
  onSettingsUpdated: (next: AppSettings) => void;
}

type AdminSection =
  | 'overview'
  | 'almost-there'
  | 'submissions'
  | 'customers'
  | 'customize'
  | 'rewards'
  | 'analytics'
  | 'audit';

interface CustomerWithCard extends CustomerProfile {
  loyalty_cards: LoyaltyCard | LoyaltyCard[] | null;
}

const BRAND_PRESETS = [
  { label: 'Deep Matcha', hex: '#21472E' },
  { label: 'Dark Chocolate', hex: '#2C2324' },
  { label: 'Fresh Matcha', hex: '#8EAF68' },
  { label: 'Cream Beige', hex: '#F2E4CA' },
  { label: 'Soft Sakura', hex: '#F9DCF2' },
];

export function AdminDashboard({ settings, onSettingsUpdated }: Props) {
  const prefersReducedMotion = useReducedMotion();

  // Supabase Auth state
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState(AUTHORIZED_ADMIN_EMAIL);
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard navigation & data
  const [section, setSection] = useState<AdminSection>('overview');
  const [customers, setCustomers] = useState<CustomerWithCard[]>([]);
  const [submissions, setSubmissions] = useState<PurchaseSubmission[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [transactions, setTransactions] = useState<StampTransaction[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [progressFilter, setProgressFilter] = useState<'all' | 'close' | 'eligible'>('all');
  const [submissionFilter, setSubmissionFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Lightbox / Evidence Modal
  const [selectedSub, setSelectedSub] = useState<PurchaseSubmission | null>(null);
  const [signedEvidenceUrl, setSignedEvidenceUrl] = useState<string | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');

  // Manual Stamp Adjustment Modal
  const [adjustTarget, setAdjustTarget] = useState<CustomerWithCard | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(1);
  const [adjustReason, setAdjustReason] = useState('');

  // Live Card Customizer Draft
  const [draftSettings, setDraftSettings] = useState<AppSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // New Reward Form
  const [newRewardName, setNewRewardName] = useState('');
  const [newRewardDesc, setNewRewardDesc] = useState('');
  const [newRewardStamps, setNewRewardStamps] = useState(10);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  // Check active Supabase session and enforce authorized admin email
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthChecking(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const email = data.session?.user?.email?.toLowerCase() ?? null;
      if (email && email === AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
        setSessionEmail(email);
      } else if (email) {
        supabase.auth.signOut();
        setAuthError(`Access denied for ${email}. Only ${AUTHORIZED_ADMIN_EMAIL} is authorized.`);
      }
      setAuthChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email?.toLowerCase() ?? null;
      if (email && email === AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
        setSessionEmail(email);
        setAuthError(null);
      } else if (email) {
        supabase.auth.signOut();
        setSessionEmail(null);
        setAuthError(`Unauthorized email (${email}). Access restricted to ${AUTHORIZED_ADMIN_EMAIL}.`);
      } else {
        setSessionEmail(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (sessionEmail === AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
      loadAdminData();
    }
  }, [sessionEmail]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleAdminPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSuccess(null);

    if (loginEmail.trim().toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
      setAuthError(`Unauthorized email address. Only ${AUTHORIZED_ADMIN_EMAIL} can access this dashboard.`);
      return;
    }

    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) throw error;
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendMagicLink = async () => {
    setAuthError(null);
    setAuthSuccess(null);
    if (loginEmail.trim().toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
      setAuthError(`Only ${AUTHORIZED_ADMIN_EMAIL} is authorized.`);
      return;
    }
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: AUTHORIZED_ADMIN_EMAIL,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname + '#/admin',
        },
      });
      if (error) throw error;
      setAuthSuccess(`Verification magic link sent to ${AUTHORIZED_ADMIN_EMAIL}. Check your inbox.`);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const loadAdminData = async () => {
    setLoadingData(true);
    try {
      const [custRes, subRes, rewRes, redRes, txRes] = await Promise.all([
        supabase
          .from('customers')
          .select('*, loyalty_cards(*)')
          .order('created_at', { ascending: false }),
        supabase
          .from('purchase_submissions')
          .select('*, customers(full_name, whatsapp_number, membership_id)')
          .order('created_at', { ascending: false }),
        supabase.from('rewards').select('*').order('created_at', { ascending: false }),
        supabase
          .from('reward_redemptions')
          .select('*, customers(full_name, whatsapp_number)')
          .order('redeemed_at', { ascending: false }),
        supabase
          .from('stamp_transactions')
          .select('*, customers(full_name, membership_id)')
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

      if (custRes.data) setCustomers(custRes.data as CustomerWithCard[]);
      if (subRes.data) setSubmissions(subRes.data as PurchaseSubmission[]);
      if (rewRes.data) setRewards(rewRes.data as RewardItem[]);
      if (redRes.data) setRedemptions(redRes.data as RewardRedemption[]);
      if (txRes.data) setTransactions(txRes.data as StampTransaction[]);
    } finally {
      setLoadingData(false);
    }
  };

  const getCard = (c: CustomerWithCard): LoyaltyCard => {
    const raw = Array.isArray(c.loyalty_cards) ? c.loyalty_cards[0] : c.loyalty_cards;
    return (
      raw || {
        id: '',
        customer_id: c.id,
        current_stamps: 0,
        lifetime_stamps: 0,
        rewards_redeemed_count: 0,
        updated_at: c.created_at,
      }
    );
  };

  const openEvidenceLightbox = async (sub: PurchaseSubmission) => {
    setSelectedSub(sub);
    setRejectionNote('');
    setSignedEvidenceUrl(null);
    const { data } = await supabase.storage
      .from('purchase-evidence')
      .createSignedUrl(sub.evidence_path, 3600);
    if (data?.signedUrl) setSignedEvidenceUrl(data.signedUrl);
  };

  const handleReviewSubmission = async (sub: PurchaseSubmission, decision: 'approved' | 'rejected') => {
    if (!sessionEmail) return;
    if (decision === 'rejected' && !rejectionNote.trim()) {
      alert('Please enter a short rejection reason so the customer knows why.');
      return;
    }

    await supabase
      .from('purchase_submissions')
      .update({
        status: decision,
        rejection_reason: decision === 'rejected' ? rejectionNote.trim() : null,
        reviewed_by: sessionEmail,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', sub.id);

    if (decision === 'approved' && sub.status !== 'approved') {
      const cust = customers.find((c) => c.id === sub.customer_id);
      const card = cust ? getCard(cust) : null;
      const prev = card?.current_stamps ?? 0;
      const next = prev + 1;

      await supabase
        .from('loyalty_cards')
        .update({
          current_stamps: next,
          lifetime_stamps: (card?.lifetime_stamps ?? 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq('customer_id', sub.customer_id);

      await supabase.from('stamp_transactions').insert({
        customer_id: sub.customer_id,
        submission_id: sub.id,
        delta: 1,
        previous_balance: prev,
        new_balance: next,
        transaction_type: 'purchase_admin_approve',
        reason: `Admin approved ${sub.purchase_platform} submission`,
        performed_by: sessionEmail,
      });
    }

    await supabase.from('audit_logs').insert({
      actor_email: sessionEmail,
      action: `submission_${decision}`,
      target_type: 'purchase_submissions',
      target_id: sub.id,
      details: { customer_id: sub.customer_id, reason: rejectionNote || null },
    });

    setSelectedSub(null);
    showToast(`Submission marked as ${decision}.`);
    loadAdminData();
  };

  const handleManualStampAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || !sessionEmail || adjustDelta === 0) return;
    const card = getCard(adjustTarget);
    const prev = card.current_stamps;
    const next = Math.max(0, prev + adjustDelta);

    await supabase
      .from('loyalty_cards')
      .update({
        current_stamps: next,
        lifetime_stamps:
          adjustDelta > 0 ? card.lifetime_stamps + adjustDelta : card.lifetime_stamps,
        updated_at: new Date().toISOString(),
      })
      .eq('customer_id', adjustTarget.id);

    await supabase.from('stamp_transactions').insert({
      customer_id: adjustTarget.id,
      delta: next - prev,
      previous_balance: prev,
      new_balance: next,
      transaction_type: 'manual_adjustment',
      reason: adjustReason.trim() || 'Manual admin adjustment',
      performed_by: sessionEmail,
    });

    await supabase.from('audit_logs').insert({
      actor_email: sessionEmail,
      action: 'manual_stamp_adjustment',
      target_type: 'customers',
      target_id: adjustTarget.id,
      details: { previous: prev, next, reason: adjustReason },
    });

    setAdjustTarget(null);
    setAdjustReason('');
    showToast(`Updated ${adjustTarget.full_name}'s stamps (${prev} → ${next}).`);
    loadAdminData();
  };

  const handleToggleSuspend = async (cust: CustomerWithCard) => {
    if (!sessionEmail) return;
    const nextActive = !cust.is_active;
    await supabase.from('customers').update({ is_active: nextActive }).eq('id', cust.id);
    await supabase.from('audit_logs').insert({
      actor_email: sessionEmail,
      action: nextActive ? 'activate_member' : 'suspend_member',
      target_type: 'customers',
      target_id: cust.id,
    });
    showToast(`${cust.full_name} is now ${nextActive ? 'active' : 'suspended'}.`);
    loadAdminData();
  };

  const handleSaveCardCustomization = async () => {
    if (!sessionEmail) return;
    setSavingSettings(true);
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .update({
          ...draftSettings,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1)
        .select('*')
        .single();

      if (error) throw error;
      if (data) {
        onSettingsUpdated(data as AppSettings);
        await supabase.from('audit_logs').insert({
          actor_email: sessionEmail,
          action: 'update_card_customization',
          target_type: 'app_settings',
          target_id: '1',
        });
        showToast('Loyalty card appearance saved & live for all customers!');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionEmail || !newRewardName.trim()) return;
    await supabase.from('rewards').insert({
      name: newRewardName.trim(),
      description: newRewardDesc.trim() || 'Complimentary matcha reward',
      required_stamps: newRewardStamps,
      is_active: true,
    });
    setNewRewardName('');
    setNewRewardDesc('');
    showToast('New reward added.');
    loadAdminData();
  };

  const exportCustomersCsv = () => {
    const headers = [
      'Membership ID',
      'Full Name',
      'WhatsApp Number',
      'Email',
      'Current Stamps',
      'Remaining Stamps',
      'Lifetime Stamps',
      'Rewards Redeemed',
      'Status',
      'Joined Date',
    ];
    const rows = customers.map((c) => {
      const card = getCard(c);
      const rem = Math.max(0, settings.stamp_target - card.current_stamps);
      return [
        c.membership_id,
        `"${c.full_name}"`,
        c.whatsapp_number,
        c.email || '',
        card.current_stamps,
        rem,
        card.lifetime_stamps,
        card.rewards_redeemed_count,
        c.is_active ? 'Active' : 'Suspended',
        new Date(c.created_at).toISOString().split('T')[0],
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('
');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `macha-go-customers-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Derived Metrics
  const target = settings.stamp_target || 10;
  const pendingCount = submissions.filter((s) => s.status === 'pending').length;
  const approvedCount = submissions.filter((s) => s.status === 'approved').length;
  const rejectedCount = submissions.filter((s) => s.status === 'rejected').length;
  const totalStampsDistributed = customers.reduce((sum, c) => sum + getCard(c).lifetime_stamps, 0);
  const totalRewardsUnlocked = customers.filter((c) => getCard(c).current_stamps >= target).length;

  const almostThereCustomers = useMemo(() => {
    return customers
      .map((c) => {
        const card = getCard(c);
        const remaining = Math.max(0, target - card.current_stamps);
        return { customer: c, card, remaining };
      })
      .filter((item) => item.card.current_stamps > 0 && item.remaining <= 3)
      .sort((a, b) => a.remaining - b.remaining || b.card.current_stamps - a.card.current_stamps);
  }, [customers, target]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const card = getCard(c);
      const matchesSearch =
        c.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.whatsapp_number.includes(searchQuery) ||
        c.membership_id.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;
      if (progressFilter === 'eligible') return card.current_stamps >= target;
      if (progressFilter === 'close')
        return card.current_stamps < target && target - card.current_stamps <= 3;
      return true;
    });
  }, [customers, searchQuery, progressFilter, target]);

  // ==================== ADMIN LOGIN GATE ====================
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F2E4CA] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-[#21472E]" />
      </div>
    );
  }

  if (!sessionEmail || sessionEmail !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
    return (
      <div className="min-h-screen bg-[#F2E4CA] text-[#2C2324] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white/85 backdrop-blur-md rounded-[32px] p-8 border border-[#2C2324]/10 shadow-lg">
          <div className="flex items-center justify-between mb-6">
            <MachaLogo logoUrl={settings.logo_url} size="sm" />
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#21472E]/10 text-[#21472E]">
              <Lock className="w-3 h-3" /> Private Admin
            </span>
          </div>

          <h1 className="font-serif-editorial text-3xl font-bold">Admin Sign In</h1>
          <p className="text-xs text-[#2C2324]/70 mt-1">
            Restricted strictly to authorized administrator{' '}
            <strong className="font-mono">{AUTHORIZED_ADMIN_EMAIL}</strong>.
          </p>

          {authError && (
            <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs">
              {authError}
            </div>
          )}

          {authSuccess && (
            <div className="mt-4 p-3.5 rounded-2xl bg-[#8EAF68]/25 border border-[#21472E]/20 text-[#21472E] text-xs">
              {authSuccess}
            </div>
          )}

          <form onSubmit={handleAdminPasswordLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/70 mb-1">
                Authorized Admin Email
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-sm focus:outline-none focus:border-[#21472E]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#2C2324]/70 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-3 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-sm focus:outline-none focus:border-[#21472E]"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3.5 px-5 rounded-2xl bg-[#21472E] text-[#F2E4CA] font-semibold text-sm hover:bg-[#21472E]/92 disabled:opacity-60 cursor-pointer"
            >
              {authLoading ? 'Authenticating...' : 'Sign In to Admin Dashboard'}
            </button>

            <button
              type="button"
              onClick={handleSendMagicLink}
              disabled={authLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#F2E4CA] text-[#2C2324] text-xs font-semibold border border-[#2C2324]/15 hover:bg-[#F2E4CA]/70 cursor-pointer"
            >
              Send Email Verification Magic Link
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#2C2324]/10 text-center">
            <Link to="/" className="text-xs font-semibold text-[#21472E] hover:underline">
              ← Return to Customer Loyalty Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED ADMIN DASHBOARD ====================
  return (
    <div className="min-h-screen bg-[#F2E4CA] text-[#2C2324] flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <aside className="lg:w-64 bg-[#21472E] text-[#F2E4CA] p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center justify-between lg:block">
            <MachaLogo logoUrl={settings.logo_url} size="sm" light />
            <span className="lg:mt-2 inline-block text-[10px] font-mono bg-[#F2E4CA]/10 px-2.5 py-0.5 rounded-full text-[#8EAF68]">
              {sessionEmail}
            </span>
          </div>

          <nav className="mt-6 flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {[
              { id: 'overview', label: 'Overview', icon: LayoutDashboard },
              {
                id: 'almost-there',
                label: `Almost There! (${almostThereCustomers.length})`,
                icon: Flame,
              },
              {
                id: 'submissions',
                label: `Submissions${pendingCount > 0 ? ` (${pendingCount})` : ''}`,
                icon: Receipt,
              },
              { id: 'customers', label: 'Customers', icon: Users },
              { id: 'customize', label: 'Card & QR Studio', icon: Palette },
              { id: 'rewards', label: 'Rewards', icon: Gift },
              { id: 'analytics', label: 'Analytics & CSV', icon: BarChart3 },
              { id: 'audit', label: 'Stamp Ledger', icon: History },
            ].map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id as AdminSection)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#F2E4CA] text-[#21472E] shadow-sm'
                      : 'text-[#F2E4CA]/80 hover:bg-[#F2E4CA]/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 pt-6 border-t border-[#F2E4CA]/15">
          <Link
            to="/"
            className="text-xs text-[#F2E4CA]/75 hover:text-[#F2E4CA] px-3 py-2 rounded-xl hover:bg-[#F2E4CA]/10"
          >
            View Customer Landing →
          </Link>
          <button
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-2 text-xs font-semibold text-[#F9DCF2] hover:bg-[#F2E4CA]/10 px-3 py-2 rounded-xl cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
        {toast && (
          <div className="p-3.5 rounded-2xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold flex items-center justify-between shadow-md">
            <span>{toast}</span>
            <button onClick={() => setToast(null)} className="cursor-pointer">×</button>
          </div>
        )}

        {/* ==================== SECTION 1: OVERVIEW ==================== */}
        {section === 'overview' && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold">
                  Loyalty Overview
                </h1>
                <p className="text-xs text-[#2C2324]/70">
                  Real-time membership metrics, purchase verifications, and permanent store QR.
                </p>
              </div>
              <button
                onClick={loadAdminData}
                className="px-4 py-2 rounded-xl bg-white/80 border border-[#2C2324]/15 text-xs font-semibold hover:bg-white cursor-pointer"
              >
                {loadingData ? 'Refreshing...' : 'Refresh Data'}
              </button>
            </div>

            {/* KPI Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Total Members', value: customers.length, accent: '#21472E' },
                { label: 'Stamps Distributed', value: totalStampsDistributed, accent: '#8EAF68' },
                { label: 'Rewards Unlocked', value: totalRewardsUnlocked, accent: '#21472E' },
                { label: 'Rewards Redeemed', value: redemptions.length, accent: '#2C2324' },
                { label: 'Pending Reviews', value: pendingCount, accent: '#B45309' },
                { label: 'Approved Receipts', value: approvedCount, accent: '#21472E' },
                { label: 'Rejected Receipts', value: rejectedCount, accent: '#991B1B' },
                {
                  label: 'New This Month',
                  value: customers.filter(
                    (c) => new Date(c.created_at).getMonth() === new Date().getMonth()
                  ).length,
                  accent: '#21472E',
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white/80 rounded-2xl p-4 border border-[#2C2324]/10 shadow-sm"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2C2324]/60">
                    {stat.label}
                  </p>
                  <p
                    style={{ color: stat.accent }}
                    className="font-serif-editorial text-3xl font-bold mt-1"
                  >
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Permanent QR Code Card */}
            <PermanentQRGenerator customUrl={settings.permanent_qr_url} />
          </motion.div>
        )}

        {/* ==================== SECTION 2: ALMOST THERE! ==================== */}
        {section === 'almost-there' && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F9DCF2] text-[#2C2324]">
                <Flame className="w-3.5 h-3.5 text-[#21472E]" /> High-Retention Members
              </span>
              <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold mt-2">
                Almost There!
              </h1>
              <p className="text-xs text-[#2C2324]/70">
                Customers within 1 to 3 stamps of unlocking {settings.reward_name}, sorted closest first.
              </p>
            </div>

            {almostThereCustomers.length === 0 ? (
              <div className="bg-white/80 rounded-3xl p-10 text-center border border-[#2C2324]/10">
                <p className="text-sm font-medium text-[#2C2324]/70">
                  No members are currently within 3 stamps of their next reward.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {almostThereCustomers.map(({ customer: c, card, remaining }) => (
                  <div
                    key={c.id}
                    className="bg-white/85 rounded-3xl p-5 border border-[#2C2324]/10 shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono font-semibold text-[#2C2324]/60">
                          {c.membership_id}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            remaining === 0
                              ? 'bg-[#F9DCF2] text-[#21472E]'
                              : 'bg-[#8EAF68]/30 text-[#21472E]'
                          }`}
                        >
                          {remaining === 0
                            ? 'Reward Unlocked!'
                            : `${remaining} ${remaining === 1 ? 'stamp' : 'stamps'} left`}
                        </span>
                      </div>
                      <h3 className="font-serif-editorial text-2xl font-bold mt-2">{c.full_name}</h3>
                      <p className="text-xs font-mono text-[#2C2324]/75 mt-0.5">{c.whatsapp_number}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#2C2324]/10 flex items-center justify-between">
                      <span className="text-sm font-bold text-[#21472E]">
                        {card.current_stamps} / {target} stamps
                      </span>
                      <a
                        href={`https://wa.me/${c.whatsapp_number.replace('+', '')}?text=${encodeURIComponent(
                          `Hi ${c.full_name}! You have ${card.current_stamps}/${target} stamps at macha.go—only ${remaining} more cup(s) until your ${settings.reward_name}!`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold hover:bg-[#21472E]/90"
                      >
                        WhatsApp Nudge
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* ==================== SECTION 3: PURCHASE SUBMISSIONS ==================== */}
        {section === 'submissions' && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold">
                  Purchase Submissions
                </h1>
                <p className="text-xs text-[#2C2324]/70">
                  Inspect uploaded receipts, AI OCR confidence scores, and duplicate safeguards.
                </p>
              </div>
              <div className="flex gap-1.5 bg-white/75 p-1 rounded-xl border border-[#2C2324]/10">
                {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setSubmissionFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      submissionFilter === st
                        ? 'bg-[#21472E] text-[#F2E4CA]'
                        : 'text-[#2C2324]/70 hover:text-[#2C2324]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {submissions
                .filter((s) => submissionFilter === 'all' || s.status === submissionFilter)
                .map((sub) => (
                  <div
                    key={sub.id}
                    className="bg-white/85 rounded-2xl p-4 sm:p-5 border border-[#2C2324]/10 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm">
                          {sub.customers?.full_name || 'Member'}
                        </span>
                        <span className="text-xs font-mono text-[#2C2324]/60">
                          {sub.customers?.whatsapp_number}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#2C2324]/8">
                          {sub.purchase_platform}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            sub.status === 'approved'
                              ? 'bg-[#8EAF68]/35 text-[#21472E]'
                              : sub.status === 'rejected'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-[#F2E4CA] text-[#2C2324] border border-[#2C2324]/20'
                          }`}
                        >
                          {sub.status.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-[#2C2324]/70">
                        Purchase Date: <strong>{sub.purchase_date}</strong> • OCR Merchant:{' '}
                        <strong>{sub.ocr_merchant || 'Unverified'}</strong>
                        {sub.ocr_order_id ? ` • Order ID: ${sub.ocr_order_id}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEvidenceLightbox(sub)}
                        className="px-3.5 py-2 rounded-xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#21472E]/90 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Inspect & Review
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </motion.div>
        )}

        {/* ==================== SECTION 4: CUSTOMER DATABASE ==================== */}
        {section === 'customers' && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-serif-editorial text-3xl sm:text-4xl font-bold">
                  Customer Database
                </h1>
                <p className="text-xs text-[#2C2324]/70">
                  Search members, adjust stamp balances with audit logs, or manage membership status.
                </p>
              </div>
              <button
                onClick={exportCustomersCsv}
                className="px-4 py-2 rounded-xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#2C2324]/45" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, WhatsApp (+62...), or Membership ID..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/85 border border-[#2C2324]/15 text-xs focus:outline-none focus:border-[#21472E]"
                />
              </div>
              <select
                value={progressFilter}
                onChange={(e) => setProgressFilter(e.target.value as any)}
                className="px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#2C2324]/15 text-xs font-semibold"
              >
                <option value="all">All Stamp Progress</option>
                <option value="close">Close to Reward (≤3 left)</option>
                <option value="eligible">Reward Eligible ({target}+ stamps)</option>
              </select>
            </div>

            <div className="bg-white/85 rounded-3xl border border-[#2C2324]/10 overflow-x-auto shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#2C2324]/5 text-[#2C2324]/70 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-4">Member</th>
                    <th className="p-4">WhatsApp</th>
                    <th className="p-4">Stamps</th>
                    <th className="p-4">Remaining</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2C2324]/10">
                  {filteredCustomers.map((c) => {
                    const card = getCard(c);
                    const rem = Math.max(0, target - card.current_stamps);
                    return (
                      <tr key={c.id} className="hover:bg-[#F2E4CA]/30">
                        <td className="p-4">
                          <p className="font-bold text-sm">{c.full_name}</p>
                          <p className="font-mono text-[11px] text-[#2C2324]/60">{c.membership_id}</p>
                        </td>
                        <td className="p-4 font-mono">{c.whatsapp_number}</td>
                        <td className="p-4 font-bold text-[#21472E]">
                          {card.current_stamps} / {target}
                        </td>
                        <td className="p-4">
                          {rem === 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-[#F9DCF2] text-[#21472E] font-bold text-[11px]">
                              Reward Ready
                            </span>
                          ) : (
                            `${rem} left`
                          )}
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              c.is_active
                                ? 'bg-[#8EAF68]/30 text-[#21472E]'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {c.is_active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            onClick={() => {
                              setAdjustTarget(c);
                              setAdjustDelta(1);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#21472E] text-[#F2E4CA] font-semibold cursor-pointer"
                          >
                            ± Stamps
                          </button>
                          <button
                            onClick={() => handleToggleSuspend(c)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#2C2324]/10 hover:bg-[#2C2324]/20 font-semibold cursor-pointer"
                          >
                            {c.is_active ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* ==================== SECTION 5: LIVE CARD CUSTOMIZATION ==================== */}
        {section === 'customize' && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid lg:grid-cols-2 gap-6 items-start"
          >
            <div className="bg-white/85 rounded-3xl p-6 border border-[#2C2324]/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-editorial text-2xl font-bold">
                  Loyalty Card Studio
                </h2>
                <button
                  onClick={handleSaveCardCustomization}
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingSettings ? 'Saving...' : 'Publish Changes'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase mb-1">Card Title</label>
                  <input
                    type="text"
                    value={draftSettings.card_title}
                    onChange={(e) => setDraftSettings({ ...draftSettings, card_title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase mb-1">
                    Stamp Target (1–30)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={draftSettings.stamp_target}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        stamp_target: Math.max(1, Math.min(30, Number(e.target.value) || 10)),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase mb-1">Card Subtitle</label>
                <input
                  type="text"
                  value={draftSettings.card_subtitle}
                  onChange={(e) => setDraftSettings({ ...draftSettings, card_subtitle: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase mb-1">Stamp Motif</label>
                  <select
                    value={draftSettings.stamp_icon}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, stamp_icon: e.target.value as any })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                  >
                    <option value="whisk">Chasen Matcha Whisk</option>
                    <option value="leaf">Tencha Tea Leaf</option>
                    <option value="cup">Matcha Latte Cup</option>
                    <option value="sakura">Sakura Blossom</option>
                    <option value="star">Sparkle Star</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase mb-1">Reward Name</label>
                  <input
                    type="text"
                    value={draftSettings.reward_name}
                    onChange={(e) => setDraftSettings({ ...draftSettings, reward_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase mb-1">
                  Reward Description
                </label>
                <input
                  type="text"
                  value={draftSettings.reward_description}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, reward_description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                />
              </div>

              {/* Brand Palette Swatches + Custom HEX */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase mb-1">Page BG</label>
                  <input
                    type="text"
                    value={draftSettings.bg_color}
                    onChange={(e) => setDraftSettings({ ...draftSettings, bg_color: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase mb-1">Card Surface</label>
                  <input
                    type="text"
                    value={draftSettings.card_color}
                    onChange={(e) => setDraftSettings({ ...draftSettings, card_color: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase mb-1">Stamp Ink</label>
                  <input
                    type="text"
                    value={draftSettings.stamp_bg_color}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, stamp_bg_color: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {BRAND_PRESETS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    onClick={() => setDraftSettings({ ...draftSettings, card_color: p.hex })}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#2C2324]/15 text-[11px] font-medium bg-white cursor-pointer"
                  >
                    <span
                      style={{ backgroundColor: p.hex }}
                      className="w-3 h-3 rounded-full border border-black/15"
                    />
                    {p.label}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase mb-1">
                  Landing Welcome Headline
                </label>
                <input
                  type="text"
                  value={draftSettings.welcome_message}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, welcome_message: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase mb-1">
                  CTA Button Text
                </label>
                <input
                  type="text"
                  value={draftSettings.cta_button_text}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, cta_button_text: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                />
              </div>
            </div>

            {/* Live Interactive Preview */}
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2C2324]/60">
                Live Customer Card Preview (Permanent QR Unchanged)
              </p>
              <DigitalLoyaltyCard
                customer={{
                  id: 'preview',
                  membership_id: 'MG-88421',
                  full_name: 'Avery Callysta',
                  whatsapp_number: '+6281234567890',
                  email: null,
                  is_active: true,
                  created_at: new Date().toISOString(),
                }}
                card={{
                  id: 'preview-card',
                  customer_id: 'preview',
                  current_stamps: Math.max(1, draftSettings.stamp_target - 2),
                  lifetime_stamps: 18,
                  rewards_redeemed_count: 1,
                  updated_at: new Date().toISOString(),
                }}
                settings={draftSettings}
                previewMode
              />
            </div>
          </motion.div>
        )}

        {/* ==================== SECTION 6: REWARD MANAGEMENT ==================== */}
        {section === 'rewards' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white/85 rounded-3xl p-6 border border-[#2C2324]/10 space-y-4">
              <h2 className="font-serif-editorial text-2xl font-bold">Add Catalog Reward</h2>
              <form onSubmit={handleCreateReward} className="space-y-3">
                <input
                  type="text"
                  required
                  value={newRewardName}
                  onChange={(e) => setNewRewardName(e.target.value)}
                  placeholder="Reward Name (e.g., FREE CEREMONIAL MATCHA)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                />
                <input
                  type="text"
                  required
                  value={newRewardDesc}
                  onChange={(e) => setNewRewardDesc(e.target.value)}
                  placeholder="Description"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={newRewardStamps}
                  onChange={(e) => setNewRewardStamps(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F2E4CA]/50 border border-[#2C2324]/15 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold cursor-pointer"
                >
                  Create Reward
                </button>
              </form>
            </div>

            <div className="bg-white/85 rounded-3xl p-6 border border-[#2C2324]/10 space-y-3">
              <h2 className="font-serif-editorial text-2xl font-bold">Configured Rewards</h2>
              {rewards.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-2xl bg-[#F2E4CA]/50 border border-[#2C2324]/10 flex items-center justify-between"
                >
                  <div>
                    <p className="font-bold text-sm">{r.name}</p>
                    <p className="text-xs text-[#2C2324]/70">{r.description}</p>
                    <p className="text-[11px] font-semibold text-[#21472E] mt-1">
                      Requires {r.required_stamps} stamps
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await supabase
                        .from('rewards')
                        .update({ is_active: !r.is_active })
                        .eq('id', r.id);
                      loadAdminData();
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      r.is_active
                        ? 'bg-[#8EAF68]/35 text-[#21472E]'
                        : 'bg-[#2C2324]/15 text-[#2C2324]/70'
                    }`}
                  >
                    {r.is_active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ==================== SECTION 7: ANALYTICS & CSV ==================== */}
        {section === 'analytics' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h1 className="font-serif-editorial text-3xl font-bold">Analytics & Retention</h1>
              <button
                onClick={exportCustomersCsv}
                className="px-4 py-2 rounded-xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Member Report (CSV)
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div className="bg-white/85 rounded-3xl p-6 border border-[#2C2324]/10">
                <h3 className="font-serif-editorial text-xl font-bold mb-3">
                  Top Loyal Members (Lifetime Stamps)
                </h3>
                <div className="space-y-2.5">
                  {[...customers]
                    .sort((a, b) => getCard(b).lifetime_stamps - getCard(a).lifetime_stamps)
                    .slice(0, 5)
                    .map((c, i) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#F2E4CA]/45"
                      >
                        <span>
                          <strong>#{i + 1}</strong> {c.full_name} ({c.membership_id})
                        </span>
                        <span className="font-bold text-[#21472E]">
                          {getCard(c).lifetime_stamps} stamps
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              <div className="bg-white/85 rounded-3xl p-6 border border-[#2C2324]/10">
                <h3 className="font-serif-editorial text-xl font-bold mb-3">
                  Recent Reward Redemptions
                </h3>
                <div className="space-y-2.5">
                  {redemptions.slice(0, 5).map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-[#F9DCF2]/45"
                    >
                      <span>
                        <strong>{r.customers?.full_name}</strong> — {r.reward_name}
                      </span>
                      <span className="font-mono font-bold">{r.redemption_code}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== SECTION 8: STAMP LEDGER & AUDIT LOG ==================== */}
        {section === 'audit' && (
          <div className="bg-white/85 rounded-3xl p-6 border border-[#2C2324]/10 space-y-4">
            <h1 className="font-serif-editorial text-3xl font-bold">Stamp Transaction Ledger</h1>
            <div className="space-y-2">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-[#F2E4CA]/45 border border-[#2C2324]/10 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-bold">
                      {tx.customers?.full_name} ({tx.customers?.membership_id}) —{' '}
                      <span className={tx.delta >= 0 ? 'text-[#21472E]' : 'text-red-700'}>
                        {tx.delta >= 0 ? `+${tx.delta}` : tx.delta} stamp(s)
                      </span>
                    </p>
                    <p className="text-[#2C2324]/70">
                      {tx.reason} • By: <strong>{tx.performed_by}</strong>
                    </p>
                  </div>
                  <div className="text-right font-mono text-[11px] text-[#2C2324]/65">
                    <p>
                      {tx.previous_balance} → {tx.new_balance}
                    </p>
                    <p>{new Date(tx.created_at).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* ==================== EVIDENCE LIGHTBOX & OCR MODAL ==================== */}
      {selectedSub && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#F2E4CA] text-[#2C2324] max-w-2xl w-full rounded-3xl p-6 border border-[#2C2324]/15 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif-editorial text-2xl font-bold">
                Purchase Evidence Verification
              </h3>
              <button
                onClick={() => setSelectedSub(null)}
                className="px-3 py-1 rounded-full bg-[#2C2324]/10 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>

            {signedEvidenceUrl ? (
              <img
                src={signedEvidenceUrl}
                alt="Purchase evidence"
                className="w-full max-h-80 object-contain rounded-2xl bg-black/5 border border-[#2C2324]/10"
              />
            ) : (
              <div className="h-44 rounded-2xl bg-white/50 flex items-center justify-center text-xs">
                Loading secure receipt image...
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 bg-white/80 p-4 rounded-2xl text-xs">
              <div>
                <p className="text-[#2C2324]/60">AI Status</p>
                <p className="font-bold uppercase">{selectedSub.ai_status}</p>
              </div>
              <div>
                <p className="text-[#2C2324]/60">OCR Merchant</p>
                <p className="font-bold">{selectedSub.ocr_merchant || '—'}</p>
              </div>
              <div>
                <p className="text-[#2C2324]/60">OCR Order / Receipt ID</p>
                <p className="font-mono font-bold">{selectedSub.ocr_order_id || '—'}</p>
              </div>
              <div>
                <p className="text-[#2C2324]/60">OCR Amount / Products</p>
                <p className="font-bold">
                  {selectedSub.ocr_amount || '—'} {selectedSub.ocr_products ? `(${selectedSub.ocr_products})` : ''}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <input
                type="text"
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
                placeholder="Rejection reason (required if rejecting, e.g. Blurry receipt or non-macha.go order)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#2C2324]/15 text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleReviewSubmission(selectedSub, 'approved')}
                  className="py-3 rounded-2xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#8EAF68]" /> Approve & Award +1 Stamp
                </button>
                <button
                  onClick={() => handleReviewSubmission(selectedSub, 'rejected')}
                  className="py-3 rounded-2xl bg-red-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" /> Reject Submission
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MANUAL STAMP ADJUSTMENT MODAL ==================== */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleManualStampAdjust}
            className="bg-[#F2E4CA] text-[#2C2324] max-w-md w-full rounded-3xl p-6 border border-[#2C2324]/15 shadow-2xl space-y-4"
          >
            <h3 className="font-serif-editorial text-2xl font-bold">
              Adjust Stamps — {adjustTarget.full_name}
            </h3>
            <p className="text-xs text-[#2C2324]/70">
              Current balance: <strong>{getCard(adjustTarget).current_stamps}</strong> stamps. All adjustments are recorded in the permanent audit ledger.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAdjustDelta((d) => d - 1)}
                className="p-2.5 rounded-xl bg-white border border-[#2C2324]/15 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono font-bold text-lg px-4">
                {adjustDelta >= 0 ? `+${adjustDelta}` : adjustDelta}
              </span>
              <button
                type="button"
                onClick={() => setAdjustDelta((d) => d + 1)}
                className="p-2.5 rounded-xl bg-white border border-[#2C2324]/15 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="Audit reason (e.g., POS offline bonus stamp)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#2C2324]/15 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="px-4 py-2 rounded-xl bg-white/70 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#21472E] text-[#F2E4CA] text-xs font-semibold cursor-pointer"
              >
                Confirm Adjustment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
