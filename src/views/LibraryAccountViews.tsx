import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Gauge,
  Heart,
  HelpCircle,
  KeyRound,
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
  type CustomVoiceRecord,
  type DashboardPayload,
  type NavViewId,
} from '../types/studio';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { ByokUsageDashboard } from '../components/ByokUsageDashboard';

const BYOK_PILLARS = [
  {
    tier: 'Direct BYOK Routing',
    audience: 'OpenAI · Google Gemini · ElevenLabs',
    headline: 'Your Own API Keys',
    features: [
      'Deterministic 5-step provider routing with zero silent fallback',
      'Explicit per-capability & per-model selection in every studio',
      'Usage billed directly by your chosen AI provider account',
      'Zero platform credit fees or hidden token markups',
    ],
  },
  {
    tier: 'Envelope Key Vault',
    audience: 'HKDF-SHA256 + AES-256-GCM Encryption',
    headline: 'Fail-Closed Security',
    features: [
      '32-byte random salt + AAD bound per user & provider',
      'Versioned key rotation with optional Cloud KMS support',
      'Keys masked in UI and decrypted strictly server-side per call',
      'No fallback to shared platform API credentials',
    ],
  },
  {
    tier: 'Local Web Audio DSP',
    audience: 'Zero External API Calls',
    headline: '100% Free Browser Tools',
    features: [
      'Multi-Track Waveform Editor & 24kHz WAV mastering export',
      'Speech Enhancer, Noise Remover, Voice Changer & Isolator',
      'Audio Merger & Format Converter processed locally',
      'Procedural Indian Raga & percussion synthesizer',
    ],
  },
];

export function FavoritesView({
  isAuthenticated,
  favoriteVoiceIds,
  customVoices,
  onToggleFavoriteLocal,
  onPlayTrack,
  onNavigate,
  onToast,
  onRequireAuth,
}: {
  isAuthenticated: boolean;
  favoriteVoiceIds: string[];
  customVoices: CustomVoiceRecord[];
  onToggleFavoriteLocal: (voiceId: string, favorited: boolean) => void;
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
                  <span>Preview Voice</span>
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
      subtitle: 'Explore procedural Sitar, Tabla, Bansuri, Veena, and Tanpura acoustic instrument stems.',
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
      subtitle: 'BYOK AI-planned Web Audio acoustic soundscapes for films, games, and Reels.',
      category: 'Sound Design',
      target: 'sfx',
    },
    {
      title: 'Multilingual BYOK Transcription',
      subtitle: 'Convert uploaded recordings in Indian languages into clean transcripts via your Gemini or OpenAI key.',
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
  if (!isAuthenticated || !dashboard) {
    return (
      <div className="rounded-2xl bg-white border border-[#ECECF1] p-10 text-center space-y-3 luxury-shadow">
        <Gauge className="w-7 h-7 text-[#8175C9] mx-auto" strokeWidth={1.5} />
        <h1 className="text-xl font-semibold text-[#252432]">BYOK API Usage</h1>
        <p className="text-sm text-[#777783]">
          Sign in with Google to inspect per-provider API requests, characters, audio duration, and token logs.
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

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Customer BYOK Telemetry
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          API Usage Dashboard
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Real PostgreSQL telemetry across your connected OpenAI, Google Gemini, and ElevenLabs keys — billed directly by your provider.
        </p>
      </div>

      <ByokUsageDashboard
        isAuthenticated={isAuthenticated}
        onSignIn={onSignIn}
        onOpenConnections={() => onNavigate('settings')}
      />
    </div>
  );
}

export function SubscriptionView({ onNavigate }: { onNavigate?: (view: NavViewId) => void }) {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Customer-Owned Infrastructure
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          BYOK Architecture
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Connect your own AI provider API keys and pay your providers directly — zero platform subscriptions or credit packs.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-[#E7E3F3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 luxury-shadow">
        <div className="flex items-start gap-3.5">
          <KeyRound className="w-5 h-5 text-[#8175C9] shrink-0 mt-0.5" strokeWidth={1.6} />
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#252432]">
              No AUDIOVERSE AI Credit System or Platform Markup
            </p>
            <p className="text-xs text-[#777783] leading-relaxed">
              Every generation is executed directly using the OpenAI, Google Gemini, or ElevenLabs API key stored in your encrypted personal vault.
            </p>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white transition-colors"
          >
            Manage AI Keys
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {BYOK_PILLARS.map((card) => (
          <div
            key={card.tier}
            className="rounded-2xl bg-white border border-[#ECECF1] p-6 flex flex-col justify-between gap-5 luxury-shadow"
          >
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-[#252432]">{card.tier}</h2>
              <p className="text-xs text-[#777783]">{card.audience}</p>
              <p className="text-2xl font-semibold text-[#252432]">{card.headline}</p>
              <ul className="space-y-2 pt-3 border-t border-[#ECECF1]">
                {card.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2 text-xs text-[#252432]">
                    <Check className="w-3.5 h-3.5 text-[#389B75] shrink-0 mt-0.5" strokeWidth={2} />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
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
            <span>Mode: BYOK Studio</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] text-[#777783]">
              Connected Providers
            </p>
            <p className="text-2xl font-semibold font-mono-tabular text-[#252432] mt-1">
              {dashboard.stats.connectedProvidersCount} / 3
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
            View API Usage
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="px-4 py-2 rounded-xl bg-[#8175C9] text-white text-xs font-medium"
          >
            Manage AI Keys
          </button>
        </div>
      </div>
    </div>
  );
}

export function HelpSupportView({ onNavigate }: { onNavigate: (view: NavViewId) => void }) {
  const guides = [
    {
      q: 'How does Bring Your Own Key (BYOK) work in AUDIOVERSE AI?',
      a: 'Connect your OpenAI, Google Gemini, or ElevenLabs API key in Settings. Your keys are envelope-encrypted at rest and never exposed to client JavaScript. Every studio lets you pick a provider/model or route automatically via your Priority Order.',
    },
    {
      q: 'How do I generate Hindi, Odia, or Hinglish code-switched speech?',
      a: 'Open Text to Speech or any dedicated Indian studio (e.g. Hindi Studio, Odia Studio), type in native Unicode script or Romanized text, and click "Romanized → Native Script" before synthesizing.',
    },
    {
      q: 'Which tools run locally in browser vs. via my BYOK API keys?',
      a: 'Speech synthesis, audio transcription, script translation, SFX recipe design, and creative script writing execute through your connected Gemini, OpenAI, or ElevenLabs keys. Speech Enhancer, Noise Remover, Voice Changer, Voice Isolator, Audio Merger, Audio Converter, and Multi-Track Editor run offline Web Audio DSP right in your browser.',
    },
    {
      q: 'What happens if a connected API key fails or lacks permissions?',
      a: 'AUDIOVERSE AI never silently switches providers on failure. If an upstream key returns 401/403, the connection is marked "Needs attention" and the exact provider error is surfaced so you can fix or replace the key.',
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
          Workflow guides for BYOK provider keys, multilingual speech synthesis, Indian studios, and audio mastering.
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
            <p className="text-xs text-[#777783]">Connect your API keys or open Text to Speech.</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="px-4 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] text-xs font-medium text-[#252432]"
          >
            AI Connections
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tts')}
            className="px-4 py-2 rounded-xl bg-[#8175C9] text-white text-xs font-medium"
          >
            Text to Speech
          </button>
        </div>
      </div>
    </div>
  );
}
