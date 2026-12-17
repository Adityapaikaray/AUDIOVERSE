import {
  AudioLines,
  BookOpen,
  BookText,
  Clapperboard,
  Compass,
  CreditCard,
  Disc3,
  FileAudio,
  FileText,
  Flame,
  FolderKanban,
  Gauge,
  Globe,
  Heart,
  HelpCircle,
  History,
  Languages,
  LayoutDashboard,
  Layers,
  Mic,
  Music,
  Podcast,
  Radio,
  RefreshCw,
  Settings,
  Sliders,
  Sparkles,
  User,
  Users,
  Video,
  Volume2,
  Wand2,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import type { NavViewId } from '../types/studio';

export interface NavItemConfig {
  id: NavViewId;
  path: string;
  section: string;
  description: string;
  icon: LucideIcon;
  keywords: string[];
}

export interface NavGroupConfig {
  id: string;
  heading: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'workspace',
    heading: 'WORKSPACE',
    items: [
      {
        id: 'dashboard',
        path: '/',
        section: 'Workspace',
        description: 'Studio home, hero showcase, Indian collection, and analytics',
        icon: LayoutDashboard,
        keywords: ['home', 'overview', 'stats', 'analytics'],
      },
      {
        id: 'tts',
        path: '/text-to-speech',
        section: 'Workspace',
        description: '14 Indian languages, native scripts, and dual-speaker synthesis',
        icon: Mic,
        keywords: ['speech', 'voice', 'tts', 'narration'],
      },
      {
        id: 'voice_studio',
        path: '/voice-studio',
        section: 'Workspace',
        description: 'Design custom Indian vocal personas and preview consent workflow',
        icon: Sparkles,
        keywords: ['persona', 'cloning', 'design', 'custom voice'],
      },
      {
        id: 'music',
        path: '/music-generator',
        section: 'Workspace',
        description: 'Photographic genre cards & procedural Raga/Taal studio',
        icon: Music,
        keywords: ['songs', 'beats', 'synth', 'raga'],
      },
      {
        id: 'sfx',
        path: '/sound-effects',
        section: 'Workspace',
        description: 'Gemini-parameterized Web Audio acoustic synthesis',
        icon: Volume2,
        keywords: ['foley', 'ambience', 'rain', 'bells'],
      },
      {
        id: 'editor',
        path: '/audio-editor',
        section: 'Workspace',
        description: 'Multi-track waveform trimming, fade curves, and mixing',
        icon: Sliders,
        keywords: ['trim', 'cut', 'fade', 'mix', 'wav'],
      },
    ],
  },
  {
    id: 'indian_audio',
    heading: 'INDIAN AUDIO',
    items: [
      {
        id: 'voices',
        path: '/indian/voices',
        section: 'Indian Audio',
        description: 'North, East, South, West & Northeast regional voice catalog',
        icon: Users,
        keywords: ['regional', 'voices', 'catalog', 'speakers'],
      },
      {
        id: 'hindi_studio',
        path: '/indian/hindi',
        section: 'Indian Audio',
        description: 'Devanagari & Hinglish code-switched narration studio',
        icon: Languages,
        keywords: ['hindi', 'devanagari', 'hinglish'],
      },
      {
        id: 'odia',
        path: '/indian/odia',
        section: 'Indian Audio',
        description: 'Dedicated Odia storytelling, news, ads & poetry studio',
        icon: BookOpen,
        keywords: ['odia', 'odisha', 'oriya', 'cutpack', 'bhubaneswar'],
      },
      {
        id: 'bengali_studio',
        path: '/indian/bengali',
        section: 'Indian Audio',
        description: 'Bengali literary storytelling, news & commercial audio',
        icon: BookOpen,
        keywords: ['bengali', 'bangla', 'kolkata'],
      },
      {
        id: 'tamil_studio',
        path: '/indian/tamil',
        section: 'Indian Audio',
        description: 'Tamil educational narration, cinema promos & ads',
        icon: BookOpen,
        keywords: ['tamil', 'chennai'],
      },
      {
        id: 'telugu_studio',
        path: '/indian/telugu',
        section: 'Indian Audio',
        description: 'Telugu Shorts, motivational narration & storytelling',
        icon: BookOpen,
        keywords: ['telugu', 'hyderabad'],
      },
      {
        id: 'punjabi_studio',
        path: '/indian/punjabi',
        section: 'Indian Audio',
        description: 'Gurmukhi & Punjabi promotional voiceovers',
        icon: BookOpen,
        keywords: ['punjabi', 'gurmukhi'],
      },
      {
        id: 'marathi_studio',
        path: '/indian/marathi',
        section: 'Indian Audio',
        description: 'Marathi podcasts, educational modules & FM style',
        icon: BookOpen,
        keywords: ['marathi', 'pune', 'mumbai'],
      },
      {
        id: 'indian_music',
        path: '/indian/folk-music',
        section: 'Indian Audio',
        description: 'Odissi, Sambalpuri, Bihu, Garba & folk percussion palettes',
        icon: Disc3,
        keywords: ['folk', 'sambalpuri', 'odissi', 'garba', 'bihu'],
      },
      {
        id: 'devotional',
        path: '/indian/devotional',
        section: 'Indian Audio',
        description: 'Sanskrit shlokas, temple bells & Tanpura meditation beds',
        icon: Flame,
        keywords: ['mantra', 'shloka', 'aarti', 'meditation', 'sanskrit'],
      },
      {
        id: 'classical_music',
        path: '/indian/classical-music',
        section: 'Indian Audio',
        description: 'Hindustani, Carnatic & Raga-based acoustic compositions',
        icon: AudioLines,
        keywords: ['classical', 'hindustani', 'carnatic', 'sitar', 'tabla'],
      },
    ],
  },
  {
    id: 'creative_tools',
    heading: 'CREATIVE TOOLS',
    items: [
      {
        id: 'podcast_creator',
        path: '/tools/podcast-creator',
        section: 'Creative Tools',
        description: 'AI dual-speaker podcast script writer + stereo TTS dialogue',
        icon: Podcast,
        keywords: ['podcast', 'dialogue', 'hosts', 'episode'],
      },
      {
        id: 'audiobook_generator',
        path: '/tools/audiobook-generator',
        section: 'Creative Tools',
        description: 'Chapter narration polishing & expressive audiobook synthesis',
        icon: BookText,
        keywords: ['book', 'chapter', 'story', 'novel'],
      },
      {
        id: 'youtube_voiceover',
        path: '/tools/youtube-voiceover',
        section: 'Creative Tools',
        description: 'High-retention YouTube hook drafting & narration generator',
        icon: Video,
        keywords: ['youtube', 'explainer', 'hook', 'creator'],
      },
      {
        id: 'reels_audio',
        path: '/tools/reels-audio',
        section: 'Creative Tools',
        description: '15s–45s punchy short-form audio for Reels & Shorts',
        icon: Radio,
        keywords: ['reels', 'shorts', 'instagram', 'viral'],
      },
      {
        id: 'audio_translator',
        path: '/tools/audio-translator',
        section: 'Creative Tools',
        description: 'Translate scripts or audio across 14 Indian & global languages',
        icon: Globe,
        keywords: ['translate', 'multilingual', 'localization'],
      },
      {
        id: 'ai_dubbing',
        path: '/tools/ai-dubbing',
        section: 'Creative Tools',
        description: 'Transcribe, adapt, and dub uploaded clips into a target language',
        icon: Languages,
        keywords: ['dubbing', 'localize', 'lip-sync', 'voiceover'],
      },
      {
        id: 'speech_enhancer',
        path: '/tools/speech-enhancer',
        section: 'Creative Tools',
        description: 'Broadcast EQ, warmth, presence boost & dynamic compression',
        icon: Wand2,
        keywords: ['enhance', 'eq', 'master', 'clarity'],
      },
      {
        id: 'noise_remover',
        path: '/tools/noise-remover',
        section: 'Creative Tools',
        description: 'Hum notch, hiss reduction & adaptive background cleanup',
        icon: Waves,
        keywords: ['denoise', 'clean', 'hum', 'hiss'],
      },
      {
        id: 'voice_changer',
        path: '/tools/voice-changer',
        section: 'Creative Tools',
        description: 'Pitch, formant timbre & acoustic character transformation',
        icon: RefreshCw,
        keywords: ['pitch', 'timbre', 'character', 'transform'],
      },
      {
        id: 'voice_isolator',
        path: '/tools/voice-isolator',
        section: 'Creative Tools',
        description: 'Center-channel vocal isolation & frequency focus extraction',
        icon: Mic,
        keywords: ['stem', 'vocals', 'acapella', 'isolate'],
      },
      {
        id: 'audio_transcription',
        path: '/tools/audio-transcription',
        section: 'Creative Tools',
        description: 'Gemini 3.5 Transcribe speech-to-text for uploaded or saved audio',
        icon: FileText,
        keywords: ['stt', 'transcribe', 'captions', 'subtitles'],
      },
      {
        id: 'audio_merger',
        path: '/tools/audio-merger',
        section: 'Creative Tools',
        description: 'Stitch & crossfade multiple clips into a single WAV master',
        icon: Layers,
        keywords: ['merge', 'join', 'concat', 'crossfade'],
      },
      {
        id: 'audio_converter',
        path: '/tools/audio-converter',
        section: 'Creative Tools',
        description: 'Resample, switch mono/stereo & convert audio to studio WAV',
        icon: FileAudio,
        keywords: ['convert', 'wav', 'resample', 'mono', 'stereo'],
      },
    ],
  },
  {
    id: 'library',
    heading: 'LIBRARY',
    items: [
      {
        id: 'projects',
        path: '/library/projects',
        section: 'Library',
        description: 'Organize voiceovers, mixes & folders synced with PostgreSQL',
        icon: FolderKanban,
        keywords: ['folders', 'projects', 'cloud'],
      },
      {
        id: 'favorites',
        path: '/library/favorites',
        section: 'Library',
        description: 'Pinned favorite Indian voices & custom saved personas',
        icon: Heart,
        keywords: ['pinned', 'saved', 'starred'],
      },
      {
        id: 'history',
        path: '/library/history',
        section: 'Library',
        description: 'Search, play, download & manage every generated clip',
        icon: History,
        keywords: ['clips', 'logs', 'archive', 'downloads'],
      },
      {
        id: 'discover',
        path: '/library/discover',
        section: 'Library',
        description: 'Explore curated Indian regional presets, ragas & studio ideas',
        icon: Compass,
        keywords: ['explore', 'inspiration', 'showcase'],
      },
      {
        id: 'creator',
        path: '/library/templates',
        section: 'Library',
        description: 'Ready-to-generate scripts across 10 Indian creator formats',
        icon: Clapperboard,
        keywords: ['scripts', 'prompts', 'presets'],
      },
    ],
  },
  {
    id: 'account',
    heading: 'ACCOUNT',
    items: [
      {
        id: 'credits_usage',
        path: '/account/credits',
        section: 'Account',
        description: 'Live credit balance, 7-day breakdown & transaction ledger',
        icon: Gauge,
        keywords: ['credits', 'ledger', 'quota', 'usage'],
      },
      {
        id: 'subscription',
        path: '/account/subscription',
        section: 'Account',
        description: 'INR plans (Free, Pro, Enterprise), UPI preview & GST invoice',
        icon: CreditCard,
        keywords: ['billing', 'upgrade', 'inr', 'razorpay', 'gst'],
      },
      {
        id: 'profile',
        path: '/account/profile',
        section: 'Account',
        description: 'Creator identity, workspace role & account summary',
        icon: User,
        keywords: ['user', 'google', 'account'],
      },
      {
        id: 'settings',
        path: '/account/settings',
        section: 'Account',
        description: 'UI language, AI provider fallback matrix & admin console',
        icon: Settings,
        keywords: ['preferences', 'locale', 'admin'],
      },
      {
        id: 'help_support',
        path: '/account/help',
        section: 'Account',
        description: 'Studio documentation, Indian script tips & support guide',
        icon: HelpCircle,
        keywords: ['docs', 'faq', 'guide', 'support'],
      },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItemConfig[] = NAV_GROUPS.flatMap((g) => g.items);

export function getNavItemById(id: NavViewId): NavItemConfig {
  return ALL_NAV_ITEMS.find((item) => item.id === id) ?? ALL_NAV_ITEMS[0];
}

export function resolveViewFromPath(pathname: string): NavViewId {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = ALL_NAV_ITEMS.find((item) => item.path === clean);
  return match ? match.id : 'dashboard';
}
