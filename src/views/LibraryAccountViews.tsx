import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CreditCard,
  FileText,
  Gauge,
  Heart,
  HelpCircle,
  Loader2,
  Shield,
  Sparkles,
  User,
  Volume2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatIndianDate, formatIndianNumber } from '../lib/i18n';
import {
  INDIAN_TEMPLATES,
  VOICE_PRESETS,
  type CreditAnalyticsPayload,
  type CustomVoiceRecord,
  type DashboardPayload,
  type NavViewId,
} from '../types/studio';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { CreditUsageAnalytics } from '../components/CreditUsageAnalytics';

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
      'Multi-track WAV editor & DSP tools',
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

export function FavoritesView({
  isAuthenticated,
  favoriteVoiceIds,
  customVoices,
  onToggleFavoriteLocal,
  onCreditsUpdated,
  onPlayTrack,
  onNavigate,
  onToast,
  onRequireAuth,
}: {
  isAuthenticated: boolean;
  favoriteVoiceIds: string[];
  customVoices: CustomVoiceRecord[];
  onToggleFavoriteLocal: (voiceId: string, favorited: boolean) => void;
  onCreditsUpdated: (balance: number) => void;
  onPlayTrack: (track: ActiveAudioTrack) => void;
  onNavigate: (view: NavViewId) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}) {
  const [previewId, setPreviewId] = useState<string | null>(null);
  const favVoices = VOICE_PRESETS.filter((v) => favoriteVoiceIds.includes(v.id));

  const handlePreview = async (
    id: string,
    voiceKey: string,
    name: string,
    sampleLine: string,
    language: string,
  ) => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setPreviewId(id);
    try {
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          text: sampleLine,
          voice: voiceKey,
          language,
          isPreview: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Preview failed.');
      onCreditsUpdated(json.creditsBalance);
      onPlayTrack({
        id: `fav-${id}`,
        title: `${name} — Sample`,
        subtitle: `${voiceKey} · ${language}`,
        audioBase64: json.audioBase64,
        durationSec: json.durationSec,
      });
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Preview failed.');
    } finally {
      setPreviewId(null);
    }
  };

  const handleUnfavorite = async (voiceId: string) => {
    try {
      const res = await authFetch('/api/voices/favorite', {
        method: 'POST',
        body: JSON.stringify({ voiceId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update favorite.');
      onToggleFavoriteLocal(voiceId, Boolean(json.favorited));
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Pinned Voices & Personas
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Favorites
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Quick-access collection of your starred Indian voices and custom vocal personas.
        </p>
      </div>

      {favVoices.length === 0 && customVoices.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-12 text-center space-y-3 luxury-shadow">
          <Heart className="w-7 h-7 text-[#8175C9] mx-auto" strokeWidth={1.5} />
          <p className="text-base font-medium text-[#252432]">No favorite voices saved yet</p>
          <p className="text-sm text-[#777783] max-w-md mx-auto">
            Browse the Indian Voice Library to pin regional voices or design custom personas in Voice Studio.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('voices')}
            className="px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white"
          >
            Browse Indian Voice Library
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {favVoices.map((v) => (
            <div
              key={v.id}
              className="rounded-2xl bg-white border border-[#ECECF1] p-6 flex flex-col justify-between gap-4 luxury-shadow"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                      {v.region} · {v.gender}
                    </p>
                    <h2 className="text-base font-semibold text-[#252432] mt-0.5">{v.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnfavorite(v.id)}
                    aria-label={`Remove ${v.name} from favorites`}
                    className="p-2 rounded-xl bg-[#F0EDFA] text-[#8175C9]"
                  >
                    <Heart className="w-4 h-4 fill-current" strokeWidth={1.6} />
                  </button>
                </div>
                <p className="text-xs text-[#8175C9] font-medium">{v.specialty}</p>
                <p className="text-sm text-[#777783]">{v.tone}</p>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-[#ECECF1]">
                <button
                  type="button"
                  disabled={previewId === v.id}
                  onClick={() => handlePreview(v.id, v.voiceKey, v.name, v.sampleLine, v.language)}
                  className="flex-1 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5"
                >
                  {previewId === v.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                  )}
                  <span>Preview (2 cr)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tts')}
                  className="px-4 py-2 rounded-xl bg-[#8175C9] text-white text-xs font-medium"
                >
                  Open TTS
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DiscoverView({ onNavigate }: { onNavigate: (view: NavViewId) => void }) {
  const showcases: Array<{ title: string; subtitle: string; category: string; target: NavViewId }> = [
    {
      title: 'Odia Audio Storytelling & News',
      subtitle: 'Dedicated ଓଡ଼ିଆ script support with Odia-English code-switching and regional cadence.',
      category: 'Regional Highlight',
      target: 'odia',
    },
    {
      title: 'Dual-Speaker Hindi Podcasting',
      subtitle: 'Generate two-host Hinglish conversations with expressive <breath> and |yeah| timing cues.',
      category: 'Podcast Studio',
      target: 'podcast_creator',
    },
    {
      title: 'Hindustani & Carnatic Raga Palettes',
      subtitle: 'Explore Sitar, Tabla, Bansuri, Veena, and Tanpura acoustic instrument sketches.',
      category: 'Classical Music',
      target: 'classical_music',
    },
    {
      title: 'Sanskrit Shloka & Temple Bells',
      subtitle: 'Synthesize brass temple bells, harmonium ambience, and calm meditation voiceovers.',
      category: 'Devotional Audio',
      target: 'devotional',
    },
    {
      title: 'Monsoon Rain & Indian Market SFX',
      subtitle: 'Gemini-planned Web Audio acoustic soundscapes for films, games, and Reels.',
      category: 'Sound Design',
      target: 'sfx',
    },
    {
      title: 'Gemini 3.5 Multilingual Transcription',
      subtitle: 'Convert uploaded recordings in Indian languages into clean timestamped transcripts.',
      category: 'Speech-to-Text',
      target: 'audio_transcription',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Curated Studio Inspiration
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Discover
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Explore India-first multilingual voice studios, devotional tools, and creator audio workflows.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {showcases.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => onNavigate(item.target)}
            className="text-left rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9] p-6 flex flex-col justify-between gap-5 transition-all luxury-shadow luxury-shadow-hover"
          >
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B99A70]">
                {item.category}
              </p>
              <h2 className="text-base font-semibold text-[#252432]">{item.title}</h2>
              <p className="text-xs text-[#777783] leading-relaxed">{item.subtitle}</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#8175C9]">
              <span>Launch Studio</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </div>
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 flex flex-wrap items-center justify-between gap-4 luxury-shadow">
        <div>
          <h2 className="text-base font-semibold text-[#252432]">
            {INDIAN_TEMPLATES.length} Ready-to-Use Indian Creator Scripts
          </h2>
          <p className="text-xs text-[#777783] mt-0.5">
            Pre-built templates for YouTube hooks, Tamil ads, Marathi podcasts, and Odia education.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('creator')}
          className="px-4 py-2 rounded-xl bg-[#F0EDFA] text-[#8175C9] hover:bg-[#8175C9] hover:text-white text-xs font-medium transition-colors"
        >
          Browse Templates
        </button>
      </div>
    </div>
  );
}

export function CreditsUsageView({
  dashboard,
  isAuthenticated,
  onNavigate,
  onSignIn,
}: {
  dashboard: DashboardPayload | null;
  isAuthenticated: boolean;
  onNavigate: (view: NavViewId) => void;
  onSignIn: () => void;
}) {
  const [latestAnalytics, setLatestAnalytics] = useState<CreditAnalyticsPayload | null>(null);

  if (!isAuthenticated || !dashboard) {
    return (
      <div className="rounded-2xl bg-white border border-[#ECECF1] p-10 text-center space-y-3 luxury-shadow">
        <Gauge className="w-7 h-7 text-[#8175C9] mx-auto" strokeWidth={1.5} />
        <h1 className="text-xl font-semibold text-[#252432]">Credits and Usage</h1>
        <p className="text-sm text-[#777783]">
          Sign in with Google to inspect your server-verified PostgreSQL credit balance, analytics charts, and ledger.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 rounded-xl bg-[#8175C9] text-white text-xs font-medium"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const transactions =
    latestAnalytics && latestAnalytics.transactions.length > 0
      ? latestAnalytics.transactions
      : dashboard.transactions;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Account Ledger & Telemetry
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Credit Usage Analytics
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Interactive AI credit consumption across timeframes, studio category breakdown, and atomic PostgreSQL audit log.
        </p>
      </div>

      <CreditUsageAnalytics
        availableCredits={dashboard.user.creditsBalance}
        planTier={dashboard.user.planTier}
        onNavigate={onNavigate}
        onAnalyticsLoaded={setLatestAnalytics}
      />

      <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-4 luxury-shadow">
        <h2 className="text-base font-semibold text-[#252432]">Transaction History</h2>
        {transactions.length === 0 ? (
          <p className="text-sm text-[#777783]">No credit activity recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#ECECF1] text-[11px] uppercase tracking-[0.06em] text-[#777783]">
                  <th className="py-2.5 px-3 font-medium">Activity</th>
                  <th className="py-2.5 px-3 font-medium text-right">Change</th>
                  <th className="py-2.5 px-3 font-medium text-right">Balance After</th>
                  <th className="py-2.5 px-3 font-medium text-right">Date</th>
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
                      {tx.amount >= 0 ? `+${formatIndianNumber(tx.amount)}` : formatIndianNumber(tx.amount)}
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
  );
}

export function SubscriptionView({ currentTier }: { currentTier: string }) {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          INR Plans & Billing
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Subscription
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Transparent India-focused pricing tiers in INR (₹) with GST-compliant invoicing.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-[#B99A70]/40 p-5 flex items-start gap-3.5 luxury-shadow">
        <CreditCard className="w-5 h-5 text-[#B99A70] shrink-0 mt-0.5" strokeWidth={1.6} />
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#252432]">
            Razorpay / UPI Checkout — Read-Only Preview
          </p>
          <p className="text-xs text-[#777783] leading-relaxed">
            Online payment capture is intentionally disabled in this workspace preview. All creator accounts begin with 1,000 starter credits.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {PLANS.map((plan) => {
          const isCurrent = currentTier === plan.tier;
          return (
            <div
              key={plan.tier}
              className={`rounded-2xl bg-white border p-6 flex flex-col justify-between gap-5 luxury-shadow ${
                isCurrent ? 'border-[#8175C9]' : 'border-[#ECECF1]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#252432]">{plan.tier}</h2>
                  {isCurrent && <span className="text-xs font-medium text-[#8175C9]">Active</span>}
                </div>
                <p className="text-xs text-[#777783]">{plan.audience}</p>
                <p className="text-2xl font-semibold font-mono-tabular text-[#252432]">{plan.price}</p>
                <p className="text-xs font-mono-tabular text-[#8175C9] font-medium">{plan.credits}</p>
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
                className="w-full py-2.5 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] text-xs font-medium text-[#777783] cursor-not-allowed"
              >
                {isCurrent ? 'Current Plan' : 'Billing Preview Only'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-3 luxury-shadow">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#252432]">
          <FileText className="w-4 h-4 text-[#B99A70]" strokeWidth={1.6} />
          <span>Sample GST Tax Breakdown (Pro Plan)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-3 border-t border-[#ECECF1]">
          <div>
            <p className="text-[#777783]">Base Price</p>
            <p className="font-mono-tabular text-[#252432] mt-1 font-medium">₹846.61</p>
          </div>
          <div>
            <p className="text-[#777783]">GST (18%)</p>
            <p className="font-mono-tabular text-[#252432] mt-1 font-medium">₹152.39</p>
          </div>
          <div>
            <p className="text-[#777783]">Total (INR)</p>
            <p className="font-mono-tabular text-[#252432] mt-1 font-semibold">₹999.00</p>
          </div>
          <div>
            <p className="text-[#777783]">Rails (Preview)</p>
            <p className="text-[#252432] mt-1">UPI · Cards · NetBanking</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileView({
  dashboard,
  isAuthenticated,
  onNavigate,
  onSignIn,
}: {
  dashboard: DashboardPayload | null;
  isAuthenticated: boolean;
  onNavigate: (view: NavViewId) => void;
  onSignIn: () => void;
}) {
  if (!isAuthenticated || !dashboard) {
    return (
      <div className="rounded-2xl bg-white border border-[#ECECF1] p-10 text-center space-y-3 luxury-shadow">
        <User className="w-7 h-7 text-[#8175C9] mx-auto" strokeWidth={1.5} />
        <h1 className="text-xl font-semibold text-[#252432]">Creator Profile</h1>
        <p className="text-sm text-[#777783]">Sign in with Google to view your studio profile.</p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 rounded-xl bg-[#8175C9] text-white text-xs font-medium"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const u = dashboard.user;
  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Identity & Workspace
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Profile
        </h1>
      </div>

      <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-6 luxury-shadow">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#ECECF1]">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F0EDFA] text-[#8175C9] text-xl font-semibold flex items-center justify-center">
              {(u.displayName || u.email).charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#252432]">{u.displayName}</h2>
              <p className="text-sm text-[#777783]">{u.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#777783]">
            <Shield className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
            <span>Role: {u.role}</span>
            <span>·</span>
            <span>Plan: {u.planTier}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">Credits Balance</p>
            <p className="text-2xl font-semibold font-mono-tabular text-[#252432] mt-1">
              {formatIndianNumber(u.creditsBalance)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">Total Audio Clips</p>
            <p className="text-2xl font-semibold font-mono-tabular text-[#252432] mt-1">
              {formatIndianNumber(dashboard.stats.totalGenerated)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">Member Since</p>
            <p className="text-lg font-mono-tabular text-[#252432] mt-1">
              {formatIndianDate(u.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-4 border-t border-[#ECECF1]">
          <button
            type="button"
            onClick={() => onNavigate('credits_usage')}
            className="px-4 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432]"
          >
            View Credit Ledger
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="px-4 py-2 rounded-xl bg-[#8175C9] text-white text-xs font-medium"
          >
            Open Settings
          </button>
        </div>
      </div>
    </div>
  );
}

export function HelpSupportView({ onNavigate }: { onNavigate: (view: NavViewId) => void }) {
  const guides = [
    {
      q: 'How do I generate Hindi, Odia, or Hinglish code-switched speech?',
      a: 'Open Text to Speech or any dedicated Indian studio (e.g. Hindi Studio, Odia Studio), type in native Unicode script or Romanized text, and click "Romanized → Native Script" before synthesizing.',
    },
    {
      q: 'How do dual-speaker podcasts and expressive cues work?',
      a: 'In Podcast Creator or Text to Speech (Dual-Speaker Screenplay mode), prefix lines with "<Speaker>: " and use subtle cues such as <breath>, <laugh>, |yeah|, or |mhm|.',
    },
    {
      q: 'Which tools run locally in browser vs. via Gemini cloud AI?',
      a: 'Speech synthesis, audio transcription (Gemini 3.5 Transcribe), script translation, and creative script writing run on Gemini APIs. Speech Enhancer, Noise Remover, Voice Changer, Voice Isolator, Audio Merger, Audio Converter, and Multi-Track Editor run real offline Web Audio DSP right in your browser.',
    },
    {
      q: 'Why do Neural Music and Voice Cloning show preview notices?',
      a: 'Neural AI music generation requires a paid-tier key, and biometric voice cloning requires speaker consent verification. Rather than simulating fake outputs, both are clearly labeled as preview states while procedural Raga sketches and Voice Persona Design remain fully active.',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Documentation & FAQ
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Help and Support
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Workflow guides for multilingual speech synthesis, Indian studios, and audio mastering.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {guides.map((item) => (
          <div
            key={item.q}
            className="rounded-2xl bg-white border border-[#ECECF1] p-6 space-y-2 luxury-shadow"
          >
            <div className="flex items-start gap-2.5">
              <HelpCircle className="w-4 h-4 text-[#8175C9] shrink-0 mt-0.5" strokeWidth={1.6} />
              <h2 className="text-sm font-semibold text-[#252432]">{item.q}</h2>
            </div>
            <p className="text-xs text-[#777783] leading-relaxed pl-6">{item.a}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 flex flex-wrap items-center justify-between gap-4 luxury-shadow">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-[#B99A70]" strokeWidth={1.6} />
          <div>
            <p className="text-sm font-semibold text-[#252432]">Ready to start creating?</p>
            <p className="text-xs text-[#777783]">Jump straight into Text to Speech or Audio Transcription.</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('tts')}
            className="px-4 py-2 rounded-xl bg-[#8175C9] text-white text-xs font-medium"
          >
            Text to Speech
          </button>
          <button
            type="button"
            onClick={() => onNavigate('audio_transcription')}
            className="px-4 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] text-xs font-medium text-[#252432]"
          >
            Audio Transcription
          </button>
        </div>
      </div>
    </div>
  );
}
