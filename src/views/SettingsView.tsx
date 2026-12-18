/Users/adityapaikaray/.zprofile:19: no such file or directory: /opt/homebrew/bin/brew
import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  Info,
  Loader2,
  SearchCheck,
  Shield,
  Users,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatIndianDate, formatIndianNumber, UI_LOCALE_OPTIONS } from '../lib/i18n';
import {
  LANGUAGES,
  type CreditTransactionRecord,
  type UiLocale,
  type UserProfile,
} from '../types/studio';
import { ProviderConnectionsCenter } from './settings/ProviderConnectionsCenter';

interface SettingsViewProps {
  isAuthenticated: boolean;
  user: UserProfile | null;
  transactions: CreditTransactionRecord[];
  uiLocale: UiLocale;
  onChangeUiLocale: (locale: UiLocale) => void;
  onRefreshDashboard: () => Promise<void>;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onSignIn: () => void;
}

interface AdminOverviewPayload {
  users: UserProfile[];
  recentGenerations: Array<{
    id: number;
    userId: number;
    type: string;
    title: string;
    creditsUsed: number;
    durationSec: number;
    createdAt: string;
  }>;
  totals: { totalGenerations: number; totalCreditsUsed: number };
  conversions?: {
    totals: {
      registrations: number;
      generations: number;
      landingCtas: number;
      totalEvents: number;
    };
    topSources: Array<{ sourcePath: string; count: number }>;
    byLanguage: Array<{ language: string; count: number }>;
    recentEvents: Array<{
      id: number;
      eventType: string;
      toolId: string;
      language: string;
      creditsUsed: number;
      sourcePath: string;
      createdAt: string;
    }>;
  };
  seoConfig?: {
    canonicalOrigin: string;
    googleSiteVerificationConfigured: boolean;
    googleSiteVerificationFile: string | null;
    gaMeasurementConfigured: boolean;
    sitemapUrl: string;
    robotsUrl: string;
    indexedRoutesCount: number;
  };
}

const PLANS = [
  {
    tier: 'FREE',
    audience: 'For individual creators & students',
    price: '₹0 / month',
    credits: '1,000 welcome credits',
    features: [
      '14 Indian languages + Indian English TTS',
      'Odia & Devotional Audio Studios',
      'Web Audio Indian SFX synthesizer',
      'Multi-track WAV editor & export',
    ],
  },
  {
    tier: 'PRO',
    audience: 'For YouTubers, podcasters & educators',
    price: '₹999 / month',
    credits: '10,000 monthly credits',
    features: [
      'All regional voices + Voice Design personas',
      'Dual-speaker Hindi/Regional dialogues',
      'Priority processing & GST-ready invoices',
      'UPI / Razorpay billing support (Preview)',
    ],
  },
  {
    tier: 'ENTERPRISE',
    audience: 'For media houses, agencies & EdTech',
    price: 'Custom ₹ / year',
    credits: 'Custom monthly allocation',
    features: [
      'Team seats & role permissions',
      'Consent-verified voice cloning workflow',
      'Dedicated provider fallback & SLA',
      'GSTIN invoicing & compliance audit logs',
    ],
  },
];

export function SettingsView({
  isAuthenticated,
  user,
  transactions,
  uiLocale,
  onChangeUiLocale,
  onRefreshDashboard,
  onToast,
  onSignIn,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<'account' | 'plans' | 'providers' | 'admin'>('providers');
  const [adminData, setAdminData] = useState<AdminOverviewPayload | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [creditDeltaByUser, setCreditDeltaByUser] = useState<Record<number, string>>({});

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (activeTab === 'admin' && isAdmin && !adminData) {
      void loadAdmin();
    }
  }, [activeTab, isAdmin]);

  const loadAdmin = async () => {
    setLoadingAdmin(true);
    try {
      const res = await authFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load admin console.');
      setAdminData(json);
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Admin load failed.');
    } finally {
      setLoadingAdmin(false);
    }
  };

  const handleAdjustCredits = async (targetUserId: number) => {
    const raw = creditDeltaByUser[targetUserId] ?? '100';
    const delta = Number(raw);
    if (!Number.isInteger(delta) || delta === 0) {
      onToast('error', 'Enter a non-zero integer credit adjustment.');
      return;
    }
    try {
      const res = await authFetch('/api/admin/credits', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId,
          delta,
          reason: 'Admin studio credit adjustment',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Credit adjustment failed.');
      onToast('success', `Updated balance to ${formatIndianNumber(json.user.creditsBalance)} credits.`);
      await Promise.all([loadAdmin(), onRefreshDashboard()]);
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Adjustment failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
            Workspace Preferences
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
            Settings
          </h1>
          <p className="text-sm text-[#777783] mt-1">
            Regional UI language, INR plans, Razorpay/UPI preview, AI provider verification, and admin controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#ECECF1] self-start max-w-full luxury-shadow">
          {[
            { id: 'account', label: 'Account & Locale' },
            { id: 'plans', label: 'INR Plans & GST' },
            { id: 'providers', label: 'AI Providers' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as 'account' | 'plans' | 'providers')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#8175C9] text-white'
                  : 'text-[#777783] hover:text-[#252432]'
              }`}
            >
              {tab.label}
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'admin'
                  ? 'bg-[#252432] text-white'
                  : 'text-[#777783] hover:text-[#252432]'
              }`}
            >
              Admin Console
            </button>
          )}
        </div>
      </div>

      {activeTab === 'account' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 luxury-shadow">
            <div className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-[#8175C9] shrink-0 mt-0.5" strokeWidth={1.6} />
              <div>
                <h2 className="text-sm font-semibold text-[#252432]">Interface Language</h2>
                <p className="text-xs text-[#777783] mt-0.5">
                  Switch studio navigation labels across English, Hindi, Odia, Bengali, and Tamil.
                </p>
              </div>
            </div>
            <select
              value={uiLocale}
              onChange={(e) => {
                const next = e.target.value as UiLocale;
                onChangeUiLocale(next);
                onToast('info', 'Interface language updated.');
              }}
              className="w-full sm:w-auto rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            >
              {UI_LOCALE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 luxury-shadow">
            {!isAuthenticated || !user ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#252432]">Not Signed In</h2>
                  <p className="text-sm text-[#777783] mt-1">
                    Sign in with Google to view your server-verified credit balance and transaction history.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white"
                >
                  Sign in with Google
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                    Account
                  </p>
                  <p className="text-sm font-semibold text-[#252432] mt-1.5">{user.displayName}</p>
                  <p className="text-xs text-[#777783] truncate">{user.email}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                    Current Tier
                  </p>
                  <p className="text-sm font-semibold text-[#252432] mt-1.5">{user.planTier}</p>
                  <p className="text-xs text-[#777783]">Role: {user.role}</p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                    Server-Verified Balance
                  </p>
                  <p className="text-xl font-semibold font-mono-tabular text-[#252432] mt-1">
                    {formatIndianNumber(user.creditsBalance)} credits
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                    Member Since
                  </p>
                  <p className="text-sm text-[#252432] mt-1.5 font-mono-tabular">
                    {formatIndianDate(user.createdAt)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <h2 className="text-base font-semibold text-[#252432]">Credit Transaction Ledger</h2>
            {transactions.length === 0 ? (
              <p className="text-sm text-[#777783]">No credit transactions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#ECECF1] text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                      <th className="py-2.5 px-3 font-medium">Activity</th>
                      <th className="py-2.5 px-3 font-medium text-right">Change</th>
                      <th className="py-2.5 px-3 font-medium text-right">Balance After</th>
                      <th className="py-2.5 px-3 font-medium text-right">Date (IST)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECECF1]">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-3 px-3 text-[#252432]">{tx.reason}</td>
                        <td
                          className={`py-3 px-3 text-right font-mono-tabular font-medium ${
                            tx.amount >= 0 ? 'text-[#389B75]' : 'text-[#777783]'
                          }`}
                        >
                          {tx.amount >= 0
                            ? `+${formatIndianNumber(tx.amount)}`
                            : formatIndianNumber(tx.amount)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-tabular text-[#252432]">
                          {formatIndianNumber(tx.balanceAfter)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-tabular text-xs text-[#777783]">
                          {formatIndianDate(tx.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-white border border-[#B99A70]/40 p-5 flex items-start gap-3.5 luxury-shadow">
            <CreditCard className="w-5 h-5 text-[#B99A70] shrink-0 mt-0.5" strokeWidth={1.6} />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#252432]">
                INR Plans, Razorpay / UPI & GST Billing — Read-Only Preview
              </p>
              <p className="text-xs text-[#777783] leading-relaxed">
                Live Razorpay & UPI payment gateway checkout is disabled in this preview. Below are the India-focused INR (₹) subscription tiers and sample GST-compliant invoice breakdown.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLANS.map((plan) => {
              const isCurrent = (user?.planTier ?? 'FREE') === plan.tier;
              return (
                <div
                  key={plan.tier}
                  className={`rounded-2xl bg-white border p-4 sm:p-6 flex flex-col justify-between gap-5 luxury-shadow ${
                    isCurrent ? 'border-[#8175C9]' : 'border-[#ECECF1]'
                  }`}
                >
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-[#252432]">{plan.tier}</h3>
                        {isCurrent && (
                          <span className="text-xs font-medium text-[#8175C9]">Active Plan</span>
                        )}
                      </div>
                      <p className="text-xs text-[#777783] mt-0.5">{plan.audience}</p>
                    </div>
                    <div>
                      <p className="text-2xl font-semibold font-mono-tabular text-[#252432]">
                        {plan.price}
                      </p>
                      <p className="text-xs text-[#8175C9] font-mono-tabular font-medium mt-1">
                        {plan.credits}
                      </p>
                    </div>
                    <ul className="space-y-2 pt-3 border-t border-[#ECECF1]">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-xs text-[#252432]">
                          <Check className="w-3.5 h-3.5 text-[#389B75] shrink-0 mt-0.5" strokeWidth={2} />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] text-xs font-medium text-[#777783] cursor-not-allowed"
                  >
                    {isCurrent ? 'Current Plan' : 'Razorpay / UPI Preview Only'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-3 luxury-shadow">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#252432]">
              <FileText className="w-4 h-4 text-[#B99A70]" strokeWidth={1.6} />
              <span>GST-Ready Invoice Format (Pro Plan Sample)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-3 border-t border-[#ECECF1]">
              <div>
                <p className="text-[#777783]">Base Subscription</p>
                <p className="font-mono-tabular text-[#252432] mt-1 font-medium">₹846.61</p>
              </div>
              <div>
                <p className="text-[#777783]">IGST / CGST+SGST (18%)</p>
                <p className="font-mono-tabular text-[#252432] mt-1 font-medium">₹152.39</p>
              </div>
              <div>
                <p className="text-[#777783]">Total Payable (INR)</p>
                <p className="font-mono-tabular text-[#252432] font-semibold mt-1">₹999.00</p>
              </div>
              <div>
                <p className="text-[#777783]">Supported Rails (Preview)</p>
                <p className="text-[#252432] mt-1">UPI · Cards · NetBanking (Razorpay)</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'providers' && (
        <div className="space-y-8">
          <ProviderConnectionsCenter
            isAuthenticated={isAuthenticated}
            onToast={onToast}
            onSignIn={onSignIn}
          />
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <h2 className="text-base font-semibold text-[#252432]">
              AI Provider Comparison & Language Fallback Matrix
            </h2>
            <p className="text-xs text-[#777783] leading-relaxed">
              AUDIOVERSE AI routes speech through Gemini 3.8 TTS with automatic phonetic fallback for regional Indian locales when needed, and powers Indian sound effects via Gemini 4 Hydrogen + Web Audio DSP.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#ECECF1] text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                    <th className="py-2.5 px-3 font-medium">Language</th>
                    <th className="py-2.5 px-3 font-medium">Native Script</th>
                    <th className="py-2.5 px-3 font-medium">Region</th>
                    <th className="py-2.5 px-3 font-medium">Provider Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECF1] text-xs">
                  {LANGUAGES.map((lang) => (
                    <tr key={lang.code}>
                      <td className="py-2.5 px-3 text-[#252432] font-medium">
                        {lang.label} <span className="text-[#777783]">({lang.code})</span>
                      </td>
                      <td className="py-2.5 px-3 text-[#252432]">
                        {lang.nativeName} · {lang.script}
                      </td>
                      <td className="py-2.5 px-3 text-[#777783]">{lang.region}</td>
                      <td
                        className={`py-2.5 px-3 font-medium ${
                          lang.providerStatus === 'Verified Native'
                            ? 'text-[#389B75]'
                            : 'text-[#B99A70]'
                        }`}
                      >
                        {lang.providerStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'admin' && isAdmin && (
        <div className="space-y-6">
          {loadingAdmin ? (
            <div className="rounded-2xl bg-white border border-[#ECECF1] p-10 flex items-center justify-center gap-2 text-sm text-[#777783] luxury-shadow">
              <Loader2 className="w-4 h-4 animate-spin text-[#8175C9]" />
              <span>Loading admin telemetry...</span>
            </div>
          ) : adminData ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white border border-[#ECECF1] p-5 luxury-shadow">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                    <span>Registered Creators</span>
                    <Users className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular text-[#252432] mt-2">
                    {formatIndianNumber(adminData.users.length)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#ECECF1] p-5 luxury-shadow">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                    <span>Platform Generations</span>
                    <Shield className="w-4 h-4 text-[#389B75]" strokeWidth={1.6} />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular text-[#252432] mt-2">
                    {formatIndianNumber(adminData.totals.totalGenerations)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#ECECF1] p-5 luxury-shadow">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                    <span>Total Credits Consumed</span>
                    <Info className="w-4 h-4 text-[#B99A70]" strokeWidth={1.6} />
                  </div>
                  <p className="text-2xl font-semibold font-mono-tabular text-[#252432] mt-2">
                    {formatIndianNumber(adminData.totals.totalCreditsUsed)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 luxury-shadow">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="w-5 h-5 text-[#8175C9]" strokeWidth={1.6} />
                    <div>
                      <h2 className="text-base font-semibold text-[#252432]">
                        SEO Conversion Funnel &amp; Search Console Readiness
                      </h2>
                      <p className="text-xs text-[#777783]">
                        Live Cloud SQL conversion events and crawler configuration for Google Search.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="/sitemap.xml"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#8175C9]/40 text-xs font-medium text-[#252432]"
                    >
                      <span>sitemap.xml</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#777783]" />
                    </a>
                    <a
                      href="/robots.txt"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#8175C9]/40 text-xs font-medium text-[#252432]"
                    >
                      <span>robots.txt</span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#777783]" />
                    </a>
                  </div>
                </div>

                {adminData.conversions && (
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4">
                      <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                        User Registrations
                      </p>
                      <p className="text-xl font-semibold font-mono-tabular text-[#252432] mt-1">
                        {formatIndianNumber(adminData.conversions.totals.registrations)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4">
                      <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                        Audio Generations
                      </p>
                      <p className="text-xl font-semibold font-mono-tabular text-[#252432] mt-1">
                        {formatIndianNumber(adminData.conversions.totals.generations)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4">
                      <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                        Landing CTA Clicks
                      </p>
                      <p className="text-xl font-semibold font-mono-tabular text-[#252432] mt-1">
                        {formatIndianNumber(adminData.conversions.totals.landingCtas)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4">
                      <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                        Indexed Sitemap URLs
                      </p>
                      <p className="text-xl font-semibold font-mono-tabular text-[#252432] mt-1">
                        {formatIndianNumber(adminData.seoConfig?.indexedRoutesCount ?? 0)}
                      </p>
                    </div>
                  </div>
                )}

                {adminData.conversions &&
                  (adminData.conversions.topSources.length > 0 ||
                    adminData.conversions.byLanguage.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 space-y-2.5">
                        <p className="text-xs font-semibold text-[#252432] flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-[#8175C9]" />
                          Top Converting Entry Paths
                        </p>
                        <div className="space-y-1.5">
                          {adminData.conversions.topSources.map((src) => (
                            <div
                              key={src.sourcePath}
                              className="flex items-center justify-between text-xs"
                            >
                              <span className="font-mono-tabular text-[#252432] truncate pr-3">
                                {src.sourcePath}
                              </span>
                              <span className="font-mono-tabular font-medium text-[#8175C9]">
                                {formatIndianNumber(src.count)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 space-y-2.5">
                        <p className="text-xs font-semibold text-[#252432]">
                          Generation Conversions by Language
                        </p>
                        {adminData.conversions.byLanguage.length === 0 ? (
                          <p className="text-xs text-[#777783]">
                            No generation conversion events recorded yet.
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {adminData.conversions.byLanguage.map((lang) => (
                              <div
                                key={lang.language}
                                className="flex items-center justify-between text-xs"
                              >
                                <span className="font-mono-tabular text-[#252432]">
                                  {lang.language}
                                </span>
                                <span className="font-mono-tabular font-medium text-[#389B75]">
                                  {formatIndianNumber(lang.count)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                {adminData.seoConfig && (
                  <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#252432]">
                      <SearchCheck className="w-4 h-4 text-[#8175C9]" strokeWidth={1.7} />
                      <span>Google Search Console &amp; GA4 Configuration</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <p className="text-[#777783]">Canonical Origin</p>
                        <p className="font-mono-tabular text-[#252432] mt-0.5 truncate">
                          {adminData.seoConfig.canonicalOrigin}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#777783]">Search Console Verification</p>
                        <p
                          className={`mt-0.5 font-medium ${
                            adminData.seoConfig.googleSiteVerificationConfigured ||
                            adminData.seoConfig.googleSiteVerificationFile
                              ? 'text-[#389B75]'
                              : 'text-[#B99A70]'
                          }`}
                        >
                          {adminData.seoConfig.googleSiteVerificationConfigured
                            ? 'Meta Tag Active'
                            : adminData.seoConfig.googleSiteVerificationFile
                              ? `HTML File (${adminData.seoConfig.googleSiteVerificationFile})`
                              : 'Set GOOGLE_SITE_VERIFICATION secret'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#777783]">GA4 Client Measurement</p>
                        <p
                          className={`mt-0.5 font-medium ${
                            adminData.seoConfig.gaMeasurementConfigured
                              ? 'text-[#389B75]'
                              : 'text-[#777783]'
                          }`}
                        >
                          {adminData.seoConfig.gaMeasurementConfigured
                            ? 'GA4 gtag Active'
                            : 'Optional (set VITE_GA_MEASUREMENT_ID)'}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#777783] leading-relaxed">
                      To connect Google Search Console, add{' '}
                      <code className="font-mono-tabular text-[#252432]">
                        GOOGLE_SITE_VERIFICATION
                      </code>{' '}
                      (meta token) or{' '}
                      <code className="font-mono-tabular text-[#252432]">
                        GOOGLE_SITE_VERIFICATION_FILE
                      </code>{' '}
                      to your environment secrets, then submit{' '}
                      <code className="font-mono-tabular text-[#252432]">
                        {adminData.seoConfig.sitemapUrl}
                      </code>{' '}
                      under Search Console → Sitemaps.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
                <h2 className="text-base font-semibold text-[#252432]">User & Credit Management</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#ECECF1] text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                        <th className="py-2.5 px-3 font-medium">User</th>
                        <th className="py-2.5 px-3 font-medium">Plan</th>
                        <th className="py-2.5 px-3 font-medium text-right">Credits</th>
                        <th className="py-2.5 px-3 font-medium text-right">Adjust Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECECF1]">
                      {adminData.users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 px-3">
                            <p className="font-medium text-[#252432]">{u.displayName}</p>
                            <p className="text-xs text-[#777783]">{u.email}</p>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#777783]">
                            {u.planTier} · {u.role}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-tabular text-[#252432]">
                            {formatIndianNumber(u.creditsBalance)}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center justify-end gap-2">
                              <input
                                type="number"
                                value={creditDeltaByUser[u.id] ?? '100'}
                                onChange={(e) =>
                                  setCreditDeltaByUser((prev) => ({
                                    ...prev,
                                    [u.id]: e.target.value,
                                  }))
                                }
                                className="w-24 rounded-lg bg-[#F8F8FB] border border-[#ECECF1] px-2.5 py-1.5 text-xs font-mono-tabular text-[#252432] text-right"
                              />
                              <button
                                type="button"
                                onClick={() => handleAdjustCredits(u.id)}
                                className="px-3.5 py-1.5 rounded-lg bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white"
                              >
                                Apply
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
