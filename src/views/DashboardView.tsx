import {
  ArrowRight,
  AudioLines,
  KeyRound,
  FolderKanban,
  Heart,
  Play,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { authFetch } from '../lib/firebase';
import { formatIndianNumber } from '../lib/i18n';
import { AnimatedStudioWave } from '../components/AnimatedStudioWave';
import { ByokUsageDashboard } from '../components/ByokUsageDashboard';
import { StudioImage } from '../components/StudioImage';
import {
  VOICE_PRESETS,
  type DashboardPayload,
  type GenerationRecord,
  type NavViewId,
  type ProviderConnectionSummary,
  type ProviderPreferences,
} from '../types/studio';
import {
  BLOG_POSTS,
  getAudioSamplesByIds,
  SEO_LANDING_PAGES,
} from '../lib/seo-catalog';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import HERO_IMAGE from '../assets/images/hero_audio_studio_1797509606393.jpg';
import IMG_VOICE from '../assets/images/voice_condenser_studio_1797509606591.jpg';
import IMG_MUSIC from '../assets/images/music_synth_workstation_1797509605728.jpg';
import IMG_INDIAN from '../assets/images/indian_sitar_tabla_1797509605901.jpg';
import IMG_DEVOTIONAL from '../assets/images/devotional_temple_bells_1797509607447.jpg';
import IMG_SFX from '../assets/images/field_recording_nature_1797509606044.jpg';

interface DashboardViewProps {
  data: DashboardPayload | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences | null;
  onNavigate: (view: NavViewId) => void;
  onNavigatePath?: (path: string) => void;
  onPlayTrack: (track: ActiveAudioTrack) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onSignIn: () => void;
}


function ConsoleArchitecturalVisual() {
  return (
    <div className="aspect-[4/3] w-full bg-[#FAFAFC] border-b border-[#ECECF1] flex items-center justify-center p-6 overflow-hidden">
      <svg
        viewBox="0 0 240 160"
        className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
        fill="none"
        aria-hidden="true"
      >
        <rect x="24" y="20" width="192" height="120" rx="12" fill="#FFFFFF" stroke="#ECECF1" strokeWidth="1.5" />
        {[56, 88, 120, 152, 184].map((x, idx) => {
          const knobY = [64, 92, 48, 78, 60][idx];
          return (
            <g key={x}>
              <line x1={x} y1="38" x2={x} y2="122" stroke="#ECECF1" strokeWidth="3" strokeLinecap="round" />
              <line x1={x} y1={knobY} x2={x} y2="122" stroke={idx === 2 ? '#B99A70' : '#8175C9'} strokeWidth="3" strokeLinecap="round" />
              <rect x={x - 7} y={knobY - 5} width="14" height="10" rx="3" fill="#FFFFFF" stroke="#252432" strokeWidth="1.4" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function VoiceLibraryArchitecturalVisual() {
  return (
    <div className="aspect-[4/3] w-full bg-[#FAFAFC] border-b border-[#ECECF1] flex items-center justify-center p-6 overflow-hidden">
      <svg
        viewBox="0 0 240 160"
        className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="80" cy="80" r="44" fill="#FFFFFF" stroke="#ECECF1" strokeWidth="1.5" />
        <circle cx="80" cy="80" r="28" stroke="#8175C9" strokeWidth="1.3" strokeDasharray="3 3" />
        <circle cx="80" cy="80" r="10" fill="#F0EDFA" stroke="#8175C9" strokeWidth="1.5" />
        <rect x="142" y="42" width="76" height="16" rx="6" fill="#FFFFFF" stroke="#ECECF1" strokeWidth="1.2" />
        <rect x="142" y="72" width="76" height="16" rx="6" fill="#F0EDFA" stroke="#8175C9" strokeWidth="1.2" />
        <rect x="142" y="102" width="76" height="16" rx="6" fill="#FFFFFF" stroke="#ECECF1" strokeWidth="1.2" />
        <line x1="152" y1="80" x2="206" y2="80" stroke="#8175C9" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function PodcastArchitecturalVisual() {
  return (
    <div className="aspect-[4/3] w-full bg-[#FAFAFC] border-b border-[#ECECF1] flex items-center justify-center p-6 overflow-hidden">
      <svg
        viewBox="0 0 240 160"
        className="w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
        fill="none"
        aria-hidden="true"
      >
        <rect x="28" y="34" width="184" height="92" rx="14" fill="#FFFFFF" stroke="#ECECF1" strokeWidth="1.5" />
        <path d="M52 64 H 132" stroke="#8175C9" strokeWidth="3" strokeLinecap="round" />
        <path d="M52 80 H 188" stroke="#ECECF1" strokeWidth="3" strokeLinecap="round" />
        <path d="M108 96 H 188" stroke="#B99A70" strokeWidth="3" strokeLinecap="round" />
        <circle cx="176" cy="58" r="10" fill="#F0EDFA" stroke="#8175C9" strokeWidth="1.4" />
        <circle cx="64" cy="102" r="10" fill="#FAFAFC" stroke="#B99A70" strokeWidth="1.4" />
      </svg>
    </div>
  );
}

const INDIAN_SHOWCASE_ITEMS: Array<{
  title: string;
  scriptSample: string;
  category: string;
  target: NavViewId;
}> = [
  { title: 'Hindi Voice Generation', scriptSample: 'हिन्दी · Devanagari', category: 'North India', target: 'tts' },
  { title: 'Odia Voice Generation', scriptSample: 'ଓଡ଼ିଆ · Odia Studio', category: 'East India', target: 'odia' },
  { title: 'Bengali Voice Generation', scriptSample: 'বাংলা · Literary & News', category: 'East India', target: 'tts' },
  { title: 'Tamil Voice Generation', scriptSample: 'தமிழ் · Clear Narration', category: 'South India', target: 'tts' },
  { title: 'Telugu Voice Generation', scriptSample: 'తెలుగు · Shorts & Reels', category: 'South India', target: 'tts' },
  { title: 'Punjabi Voice Generation', scriptSample: 'ਪੰਜਾਬੀ · Brand Promos', category: 'North India', target: 'tts' },
  { title: 'Marathi Voice Generation', scriptSample: 'मराठी · Podcast Studio', category: 'West India', target: 'tts' },
  { title: 'Sanskrit Narration', scriptSample: 'संस्कृतम् · Shloka & Mantra', category: 'Devotional', target: 'devotional' },
  { title: 'Indian Classical Music', scriptSample: 'Raga · Sitar & Tabla', category: 'Hindustani & Carnatic', target: 'indian_music' },
  { title: 'Sambalpuri Folk Music', scriptSample: 'Western Odisha Rhythm', category: 'Traditional Folk', target: 'indian_music' },
  { title: 'Odissi Compositions', scriptSample: 'Bansuri · Classical Folk', category: 'Traditional Art', target: 'indian_music' },
  { title: 'Bollywood-Inspired', scriptSample: 'Original Film Soundscape', category: 'Modern Indian', target: 'indian_music' },
];

export function DashboardView({
  data,
  isAuthenticated,
  isLoading,
  providerConnections: propConnections,
  providerPreferences: propPreferences,
  onNavigate,
  onNavigatePath,
  onPlayTrack,
  onOpenInEditor,
  onSignIn,
}: DashboardViewProps) {
  const stats = data?.stats;
  const recentGens = data?.recentGenerations ?? [];
  const recentProjects = data?.recentProjects ?? [];
  const favoriteIds = data?.favoriteVoiceIds ?? [];
  const [fetchedConnections, setFetchedConnections] = useState<ProviderConnectionSummary[]>([]);
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [connectionLoadFailed, setConnectionLoadFailed] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setFetchedConnections([]);
      return;
    }
    if (propConnections) {
      setConnectionLoadFailed(false);
      return;
    }
    let alive = true;
    setConnectionLoading(true);
    void authFetch('/api/settings/provider-connections')
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load connection status');
        const json = await res.json();
        if (alive) {
          setFetchedConnections(json.connections ?? []);
          setConnectionLoadFailed(false);
        }
      })
      .catch(() => {
        if (alive) {
          setFetchedConnections([]);
          setConnectionLoadFailed(true);
        }
      })
      .finally(() => {
        if (alive) setConnectionLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isAuthenticated, propConnections]);

  const connectedProviders = propConnections ?? fetchedConnections;
  const preferences = propPreferences ?? data?.providerPreferences ?? null;
  const activeHealthyCount = connectedProviders.filter(
    (c) => c.connectionStatus === 'connected',
  ).length;
  const favVoices = VOICE_PRESETS.filter((v) => favoriteIds.includes(v.id));

  const maxDaily = Math.max(
    1,
    ...(stats?.dailyCounts.map((d) => d.tts + d.sfx + d.mix) ?? [1]),
  );

  const playGeneration = (g: GenerationRecord) => {
    if (!g.audioBase64) return;
    onPlayTrack({
      id: `gen-${g.id}`,
      title: g.title,
      subtitle: `${g.type.toUpperCase()} · ${g.durationSec}s · ${g.format.toUpperCase()}`,
      audioBase64: g.audioBase64,
      durationSec: g.durationSec,
    });
  };

  const featureCards: Array<{
    title: string;
    eyebrow: string;
    description: string;
    target: NavViewId;
    imageSrc?: string;
    imageAlt?: string;
    customVisual?: React.ReactNode;
  }> = [
    {
      title: 'AI Voice Studio',
      eyebrow: 'Text to Speech',
      description: 'Studio vocal direction across 14 Indian languages with natural bilingual code-switching.',
      target: 'tts',
      imageSrc: IMG_VOICE,
      imageAlt: 'High-end studio condenser microphone with pop filter in a sunlit white vocal booth',
    },
    {
      title: 'AI Music Studio',
      eyebrow: 'Synth & Soundscapes',
      description: 'Ambient, Cinematic, Electronic, and procedural ensemble sketches ready for mastering.',
      target: 'music',
      imageSrc: IMG_MUSIC,
      imageAlt: 'Modern white and pale wood synthesizer workstation with aluminum studio monitors',
    },
    {
      title: 'Indian Music Studio',
      eyebrow: 'Classical & Folk',
      description: 'Hindustani, Carnatic, Odissi, Sambalpuri, and Bollywood-inspired acoustic palettes.',
      target: 'indian_music',
      imageSrc: IMG_INDIAN,
      imageAlt: 'Handcrafted rosewood sitar and polished brass tabla pair in warm natural studio light',
    },
    {
      title: 'Devotional Audio',
      eyebrow: 'Sacred & Meditative',
      description: 'Sanskrit shlokas, mantras, temple bell synthesis, and calm Tanpura meditation beds.',
      target: 'devotional',
      imageSrc: IMG_DEVOTIONAL,
      imageAlt: 'Polished brass Indian temple bells beside wooden harmonium keys in morning sunlight',
    },
    {
      title: 'Sound Effects Studio',
      eyebrow: 'Field & Acoustic DSP',
      description: 'Original monsoon rain, street ambience, stadium waves, and cinematic risers from text.',
      target: 'sfx',
      imageSrc: IMG_SFX,
      imageAlt: 'Shotgun field recording microphone on boom pole overlooking a misty forest valley',
    },
    {
      title: 'Audio Engineering',
      eyebrow: 'Multi-Track Editor',
      description: 'Interactive waveform trimming, fade curves, background layering, and lossless WAV export.',
      target: 'editor',
      customVisual: <ConsoleArchitecturalVisual />,
    },
    {
      title: 'Voice Library',
      eyebrow: 'Regional Catalog',
      description: 'Curated North, East, South, West, and Northeast voice timbres and saved custom personas.',
      target: 'voices',
      customVisual: <VoiceLibraryArchitecturalVisual />,
    },
    {
      title: 'Podcast Studio',
      eyebrow: 'Creator Templates',
      description: 'Dual-speaker screenplays, YouTube hooks, Odia commercials, and creator scripts.',
      target: 'creator',
      customVisual: <PodcastArchitecturalVisual />,
    },
  ];

  return (
    <div className="space-y-12">
      {!isAuthenticated && (
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 luxury-shadow">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B99A70]">
              Bring Your Own Key (BYOK) Studio
            </p>
            <h2 className="text-base font-medium text-[#252432] mt-1">
              Sign in to connect your OpenAI, Google Gemini, or ElevenLabs API keys
            </h2>
            <p className="text-sm text-[#777783] mt-0.5">
              Zero platform credits or subscriptions — keys are envelope-encrypted per account and routed straight to your chosen AI provider.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {/* Spacious Two-Column Editorial Hero */}
      <section className="rounded-2xl bg-white border border-[#ECECF1] overflow-hidden luxury-shadow">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 p-5 sm:p-8 lg:p-12 flex flex-col justify-between gap-6 sm:gap-8">
            <div className="space-y-4 sm:space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8175C9]">
                    AUDIOVERSE AI · Your Sound. Your Imagination.
                  </p>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${
                      connectionLoading
                        ? 'bg-[#FAFAFC] text-[#777783] border-[#ECECF1]'
                        : connectionLoadFailed || connectedProviders.some((c) => c.connectionStatus === 'attention')
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : connectedProviders.length > 0
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-[#F6F5F9] text-[#777783] border-[#ECECF1]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        connectionLoading
                          ? 'bg-[#777783]'
                          : connectionLoadFailed || connectedProviders.some((c) => c.connectionStatus === 'attention')
                          ? 'bg-amber-500'
                          : connectedProviders.length > 0
                          ? 'bg-emerald-500'
                          : 'bg-[#A09FB1]'
                      }`}
                    />
                    {connectionLoading
                      ? 'Checking'
                      : connectionLoadFailed || connectedProviders.some((c) => c.connectionStatus === 'attention')
                      ? 'Connection needs attention'
                      : connectedProviders.length > 0
                      ? 'API connected'
                      : 'No API connected'}
                  </span>
                </div>
                <AnimatedStudioWave bars={14} compact />
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#252432] tracking-[-0.035em] leading-[1.08]">
                Where Sound Becomes Art.
              </h1>

              <p className="text-sm sm:text-base text-[#777783] leading-[1.7] max-w-lg">
                Discover a new way to create voices, music and extraordinary audio experiences with intelligent AI.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('tts')}
                  className="flex-1 sm:flex-initial min-h-[44px] px-6 py-3 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>Create Audio</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('studio-suite')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="flex-1 sm:flex-initial min-h-[44px] px-6 py-3 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-sm font-medium text-[#252432] transition-colors whitespace-nowrap"
                >
                  Explore Studio
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 sm:pt-6 border-t border-[#ECECF1]">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                  Multilingual
                </p>
                <p className="text-sm font-semibold text-[#252432] mt-1">14 Indian Languages</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                  Mastering
                </p>
                <p className="text-sm font-semibold text-[#252432] mt-1">24kHz Lossless WAV</p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                  Regional Craft
                </p>
                <p className="text-sm font-semibold text-[#252432] mt-1">Odia & Devotional</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 p-3 sm:p-4 lg:p-5 bg-[#FAFAFC] border-t lg:border-t-0 lg:border-l border-[#ECECF1]">
            <StudioImage
              src={HERO_IMAGE}
              alt="Sunlit luxury audio mastering studio with brushed silver condenser microphone and pale oak acoustic walls"
              aspectClass="aspect-[4/3] lg:aspect-auto lg:h-full min-h-[240px] sm:min-h-[300px]"
              className="rounded-xl border border-[#ECECF1]"
              priority
              caption="AUDIOVERSE Mastering Suite · Natural Acoustics & Multilingual Synthesis"
            />
          </div>
        </div>
      </section>

      {/* Prominent Connect API Banner */}
      <section className="rounded-2xl border border-[#E7E3F3] bg-white p-5 shadow-sm sm:p-6 luxury-shadow">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#F0EDFA] text-[#8075C3]">
              <KeyRound size={22} strokeWidth={1.6} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-[#252432]">Connect Your AI APIs</h2>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    connectionLoading
                      ? 'bg-[#FAFAFC] text-[#777783]'
                      : connectionLoadFailed || connectedProviders.some((c) => c.connectionStatus === 'attention')
                      ? 'bg-amber-50 text-amber-800'
                      : connectedProviders.length > 0
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-[#F6F5F9] text-[#777783]'
                  }`}
                >
                  {connectionLoading
                    ? 'Checking'
                    : connectionLoadFailed || connectedProviders.some((c) => c.connectionStatus === 'attention')
                    ? 'Connection needs attention'
                    : connectedProviders.length > 0
                    ? 'API connected'
                    : 'No API connected'}
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#777783]">
                Bring your own AI API keys and connect your favourite AI providers to power your audio creations.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#8075C3] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#6E62B6]"
          >
            <span>Manage API Connections</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      {/* Connected AI Providers Summary Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
              Provider Integrations
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold text-[#252432] tracking-[-0.02em] mt-0.5">
              Connected AI Providers
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#777783]">
            <span className="rounded-lg bg-white border border-[#ECECF1] px-2.5 py-1 font-mono-tabular">
              {connectedProviders.length} / 3 Connected
            </span>
            <span className="rounded-lg bg-white border border-[#ECECF1] px-2.5 py-1">
              Default:{' '}
              {preferences?.defaultProvider === 'gemini'
                ? 'Google Gemini'
                : preferences?.defaultProvider === 'openai'
                  ? 'OpenAI'
                  : preferences?.defaultProvider === 'elevenlabs'
                    ? 'ElevenLabs'
                    : connectedProviders.find((c) => c.provider === 'gemini')
                      ? 'Google Gemini'
                      : connectedProviders.find((c) => c.provider === 'openai')
                        ? 'OpenAI'
                        : connectedProviders.find((c) => c.provider === 'elevenlabs')
                          ? 'ElevenLabs'
                          : 'BYOK Key Required'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              id: 'openai',
              name: 'OpenAI',
              mark: 'AI',
              capabilities: 'TTS, Whisper Transcription, Translation & Script Prep',
              description: 'Connect your OpenAI API key for gpt-4o-mini-tts, tts-1-hd, and whisper-1.',
            },
            {
              id: 'gemini',
              name: 'Google Gemini',
              mark: 'G',
              capabilities: 'Indian TTS, Dual-Speaker Dialogue, SFX & Transcription',
              description: 'Connect your Gemini API key for multilingual speech, sound design, and scripts.',
            },
            {
              id: 'elevenlabs',
              name: 'ElevenLabs',
              mark: '11',
              capabilities: 'Multilingual v2, Flash v2.5 & Studio Voice Synthesis',
              description: 'Connect your ElevenLabs API key for expressive speech and voice output.',
            },
          ].map((providerMeta) => {
            const conn = connectedProviders.find((c) => c.provider === providerMeta.id);
            const isAttention = conn?.connectionStatus === 'attention';
            return (
              <button
                key={providerMeta.id}
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-left rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9]/60 p-5 transition-all duration-200 luxury-shadow flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#F0EDFA] text-xs font-bold text-[#8075C3] group-hover:scale-105 transition-transform">
                        {providerMeta.mark}
                      </span>
                      <div>
                        <h3 className="font-semibold text-sm text-[#252432]">{providerMeta.name}</h3>
                        <p className="text-[11px] text-[#777783] mt-0.5">{providerMeta.capabilities}</p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        isAttention
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : conn
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-[#F6F5F9] text-[#777783] border border-[#ECECF1]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isAttention ? 'bg-amber-500' : conn ? 'bg-emerald-500' : 'bg-[#A09FB1]'
                        }`}
                      />
                      {isAttention ? 'Needs attention' : conn ? 'Connected' : 'Not Connected'}
                    </span>
                  </div>

                  <p className="text-xs text-[#777783] mt-3 leading-relaxed">
                    {providerMeta.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#ECECF1] flex items-center justify-between text-xs text-[#8075C3] font-medium">
                  <span>{conn ? 'Manage Connection →' : 'Connect API Key →'}</span>
                  {conn?.lastValidatedAt && (
                    <span className="text-[10px] text-[#777783] font-mono-tabular">
                      Verified
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 8 Image-Based Feature Cards */}
      <section id="studio-suite" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
              Creative Workspaces
            </p>
            <h2 className="text-2xl font-semibold text-[#252432] tracking-[-0.02em] mt-1">
              Studio Capabilities
            </h2>
          </div>
          <p className="text-sm text-[#777783]">
            Select a dedicated environment to begin recording, composing, or mastering.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featureCards.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group text-left rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9]/60 overflow-hidden flex flex-col justify-between transition-all duration-200 luxury-shadow luxury-shadow-hover"
            >
              <div className="w-full">
                {card.imageSrc ? (
                  <StudioImage
                    src={card.imageSrc}
                    alt={card.imageAlt || card.title}
                    aspectClass="aspect-[4/3]"
                    className="border-b border-[#ECECF1]"
                  />
                ) : (
                  card.customVisual
                )}
                <div className="p-5 space-y-1.5">
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
                    {card.eyebrow}
                  </p>
                  <h3 className="text-base font-semibold text-[#252432] tracking-[-0.01em]">
                    {card.title}
                  </h3>
                  <p className="text-xs text-[#777783] leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#ECECF1] bg-[#FAFAFC]/60 flex items-center justify-between w-full text-xs font-medium text-[#252432] group-hover:text-[#8175C9] transition-colors">
                <span>Open Workspace</span>
                <ArrowRight
                  className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Distinctive Indian Identity Collection */}
      <section className="rounded-2xl bg-white border border-[#ECECF1] overflow-hidden luxury-shadow">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 p-6 sm:p-8 bg-[#FAFAFC] border-b lg:border-b-0 lg:border-r border-[#ECECF1] flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B99A70]">
                Indian Identity Collection
              </p>
              <h2 className="text-2xl font-semibold text-[#252432] tracking-[-0.02em]">
                Crafted for India’s Languages & Musical Heritage.
              </h2>
              <p className="text-sm text-[#777783] leading-relaxed">
                From Devanagari and Odia script precision to Hindustani, Carnatic, Sambalpuri folk, and devotional ambience.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <StudioImage
                src={IMG_INDIAN}
                alt="Handcrafted Indian sitar and brass tabla"
                aspectClass="aspect-[4/3]"
                className="rounded-xl border border-[#ECECF1]"
              />
              <StudioImage
                src={IMG_DEVOTIONAL}
                alt="Indian brass temple bells and harmonium"
                aspectClass="aspect-[4/3]"
                className="rounded-xl border border-[#ECECF1]"
              />
            </div>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {INDIAN_SHOWCASE_ITEMS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onNavigate(item.target)}
                  className="text-left rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9]/60 hover:bg-[#F0EDFA]/45 p-3.5 transition-all"
                >
                  <p className="text-[10px] font-medium uppercase tracking-[0.07em] text-[#777783]">
                    {item.category}
                  </p>
                  <p className="text-xs font-semibold text-[#252432] mt-1">{item.title}</p>
                  <p className="text-[11px] text-[#8175C9] mt-0.5">{item.scriptSample}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#ECECF1]">
              <span className="text-xs text-[#777783]">
                Supports native Unicode scripts, Romanized transliteration, and regional code-switching.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('odia')}
                className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1 whitespace-nowrap"
              >
                <span>Open Odia Audio Studio</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Studio Metrics Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Total Generated Audio
            </span>
            <AudioLines className="w-4 h-4 text-[#8175C9]" strokeWidth={1.5} />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono-tabular text-[#252432] tracking-tight">
            {isLoading ? '—' : formatIndianNumber(stats?.totalGenerated ?? 0)}
          </p>
          <p className="mt-1.5 text-xs text-[#777783] font-mono-tabular">
            {stats?.totalSeconds ?? 0}s total runtime rendered
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="text-left rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9]/60 p-6 luxury-shadow transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Connected Providers
            </span>
            <KeyRound className="w-4 h-4 text-[#8175C9]" strokeWidth={1.5} />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono-tabular text-[#252432] tracking-tight">
            {isLoading ? '—' : `${activeHealthyCount} / 3`}
          </p>
          <p className="mt-1.5 text-xs text-[#777783]">
            <span className="font-mono-tabular text-[#252432] font-medium">
              {formatIndianNumber(stats?.totalByokRequests ?? 0)}
            </span>{' '}
            BYOK API calls logged · Manage keys
          </p>
        </button>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Active Projects
            </span>
            <FolderKanban className="w-4 h-4 text-[#8175C9]" strokeWidth={1.5} />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono-tabular text-[#252432] tracking-tight">
            {isLoading ? '—' : formatIndianNumber(stats?.totalProjects ?? 0)}
          </p>
          <p className="mt-1.5 text-xs text-[#777783]">
            Organized cloud audio workspaces
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Favorite Voices
            </span>
            <Heart className="w-4 h-4 text-[#389B75]" strokeWidth={1.5} />
          </div>
          <p className="mt-3 text-3xl font-semibold font-mono-tabular text-[#252432] tracking-tight">
            {isLoading ? '—' : formatIndianNumber(stats?.favoriteVoicesCount ?? 0)}
          </p>
          <p className="mt-1.5 text-xs text-[#777783]">
            {data?.customVoices.length ?? 0} custom voice personas saved
          </p>
        </div>
      </section>

      {/* Usage Chart + Favorite Voices */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 luxury-shadow">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-medium text-[#252432]">7-Day Studio Activity</h2>
              <p className="text-xs text-[#777783] mt-0.5">
                Daily breakdown across Speech, Sound Effects, and Editor mixes
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#777783]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#8175C9] inline-block" />
                Speech
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#B99A70] inline-block" />
                SFX & Mix
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-40 pt-2">
            {(stats?.dailyCounts ?? [
              { date: '1', label: 'Mon', tts: 0, sfx: 0, mix: 0 },
              { date: '2', label: 'Tue', tts: 0, sfx: 0, mix: 0 },
              { date: '3', label: 'Wed', tts: 0, sfx: 0, mix: 0 },
              { date: '4', label: 'Thu', tts: 0, sfx: 0, mix: 0 },
              { date: '5', label: 'Fri', tts: 0, sfx: 0, mix: 0 },
              { date: '6', label: 'Sat', tts: 0, sfx: 0, mix: 0 },
              { date: '7', label: 'Sun', tts: 0, sfx: 0, mix: 0 },
            ]).map((day) => {
              const total = day.tts + day.sfx + day.mix;
              const ttsPct = (day.tts / maxDaily) * 100;
              const otherPct = ((day.sfx + day.mix) / maxDaily) * 100;
              return (
                <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono-tabular text-[#777783]">{total}</span>
                  <div className="w-full max-w-[34px] h-24 rounded-lg bg-[#FAFAFC] border border-[#ECECF1] flex flex-col justify-end overflow-hidden p-0.5 gap-0.5">
                    {otherPct > 0 && (
                      <div
                        style={{ height: `${Math.max(10, otherPct)}%` }}
                        className="w-full rounded-sm bg-[#B99A70]"
                      />
                    )}
                    {ttsPct > 0 && (
                      <div
                        style={{ height: `${Math.max(10, ttsPct)}%` }}
                        className="w-full rounded-sm bg-[#8175C9]"
                      />
                    )}
                  </div>
                  <span className="text-xs text-[#777783]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 flex flex-col luxury-shadow">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-medium text-[#252432]">Favorite Voices</h2>
            <button
              type="button"
              onClick={() => onNavigate('voices')}
              className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1 transition-colors"
            >
              <span>Browse all</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          </div>

          {favVoices.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <p className="text-sm text-[#777783]">No favorite voices pinned yet.</p>
              <button
                type="button"
                onClick={() => onNavigate('voices')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] transition-colors"
              >
                Explore Voice Library
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#ECECF1]">
              {favVoices.map((voice) => (
                <div
                  key={voice.id}
                  className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium text-[#252432]">{voice.name}</p>
                    <p className="text-xs text-[#777783]">
                      {voice.gender} · {voice.accent}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('tts')}
                    className="text-xs text-[#8175C9] hover:text-[#6E62B6] font-medium"
                  >
                    Use
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* BYOK Usage Telemetry Section */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
              Bring Your Own Key Telemetry
            </p>
            <h2 className="text-2xl font-semibold text-[#252432] tracking-[-0.02em] mt-1">
              BYOK API Usage Analytics
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('credits_usage')}
            className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Open Full API Usage Log</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </div>

        <ByokUsageDashboard
          isAuthenticated={isAuthenticated}
          onSignIn={onSignIn}
          onOpenConnections={() => onNavigate('settings')}
          compact
        />
      </section>

      {/* Recent Projects & Generation History */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-medium text-[#252432]">Recent Projects</h2>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1"
            >
              <span>Manage</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          </div>
          {recentProjects.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#777783]">
                Create a project to organize voiceovers, sound design clips, and mixes.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] transition-colors"
              >
                Create First Project
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#ECECF1]">
              {recentProjects.slice(0, 5).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#252432] truncate">{p.title}</p>
                    <p className="text-xs text-[#777783] truncate">
                      {p.category} · <span className="font-mono-tabular">{p.clipCount ?? 0}</span> clips
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="text-xs text-[#777783] hover:text-[#252432] transition-colors shrink-0"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-6 luxury-shadow">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-medium text-[#252432]">Recent Generations</h2>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1"
            >
              <span>View history</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          </div>
          {recentGens.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#777783]">
                Your generated speech and sound effects will appear here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('tts')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white transition-colors"
              >
                Generate First Speech Clip
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#ECECF1]">
              {recentGens.slice(0, 5).map((g) => (
                <div key={g.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      disabled={!g.audioBase64}
                      onClick={() => playGeneration(g)}
                      className="w-8 h-8 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:bg-[#8175C9] hover:text-white hover:border-[#8175C9] text-[#252432] flex items-center justify-center shrink-0 transition-colors disabled:opacity-40"
                      aria-label={`Play ${g.title}`}
                    >
                      <Play className="w-3.5 h-3.5 ml-0.5" strokeWidth={1.6} />
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#252432] truncate">{g.title}</p>
                      <p className="text-xs text-[#777783] font-mono-tabular">
                        {g.type.toUpperCase()} · {g.durationSec}s · {g.language}
                      </p>
                    </div>
                  </div>
                  {g.audioBase64 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenInEditor({
                          id: `gen-${g.id}`,
                          title: g.title,
                          subtitle: `${g.type.toUpperCase()} · ${g.durationSec}s`,
                          audioBase64: g.audioBase64,
                          durationSec: g.durationSec,
                        })
                      }
                      className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] whitespace-nowrap shrink-0"
                    >
                      Edit
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Public SEO Audio Samples & Regional Language Guides */}
      <section aria-labelledby="public-samples-guides" className="rounded-2xl bg-white border border-[#ECECF1] p-6 sm:p-8 space-y-6 luxury-shadow">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
              Audio Samples & Guides
            </p>
            <h2
              id="public-samples-guides"
              className="text-xl sm:text-2xl font-semibold text-[#252432] tracking-[-0.02em] mt-1"
            >
              Indian Voice Samples & Regional Guides
            </h2>
          </div>
          <a
            href="/blog"
            onClick={(e) => {
              if (onNavigatePath) {
                e.preventDefault();
                onNavigatePath('/blog');
              }
            }}
            className="text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Explore Editorial Blog</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {getAudioSamplesByIds(['hindi-news', 'odia-story', 'podcast-dual', 'devotional-bell']).map(
            (sample) => (
              <figure
                key={sample.id}
                className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-[11px] text-[#777783]">
                    {sample.languageLabel} · {sample.durationSec.toFixed(1)}s
                  </p>
                  <p className="text-xs font-semibold text-[#252432]">{sample.title}</p>
                </div>
                <audio
                  controls
                  preload="none"
                  src={sample.src}
                  aria-label={sample.alt}
                  className="w-full h-9"
                />
              </figure>
            ),
          )}
        </div>

        <nav aria-label="Indian audio guides directory" className="pt-4 border-t border-[#ECECF1] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-2 text-xs">
          {SEO_LANDING_PAGES.map((landing) => (
            <a
              key={landing.id}
              href={landing.path}
              onClick={(e) => {
                if (onNavigatePath) {
                  e.preventDefault();
                  onNavigatePath(landing.path);
                }
              }}
              className="text-[#777783] hover:text-[#8175C9] transition-colors truncate py-1"
            >
              {landing.primaryKeyword}
            </a>
          ))}
          {BLOG_POSTS.slice(0, 4).map((post) => (
            <a
              key={post.slug}
              href={post.path}
              onClick={(e) => {
                if (onNavigatePath) {
                  e.preventDefault();
                  onNavigatePath(post.path);
                }
              }}
              className="text-[#777783] hover:text-[#8175C9] transition-colors truncate py-1"
            >
              {post.title}
            </a>
          ))}
        </nav>
      </section>
    </div>
  );
}
