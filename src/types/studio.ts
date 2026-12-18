export type NavViewId =
  | 'dashboard'
  | 'tts'
  | 'voice_studio'
  | 'music'
  | 'sfx'
  | 'editor'
  | 'voices'
  | 'hindi_studio'
  | 'odia'
  | 'bengali_studio'
  | 'tamil_studio'
  | 'telugu_studio'
  | 'punjabi_studio'
  | 'marathi_studio'
  | 'indian_music'
  | 'devotional'
  | 'classical_music'
  | 'podcast_creator'
  | 'audiobook_generator'
  | 'youtube_voiceover'
  | 'reels_audio'
  | 'audio_translator'
  | 'ai_dubbing'
  | 'speech_enhancer'
  | 'noise_remover'
  | 'voice_changer'
  | 'voice_isolator'
  | 'audio_transcription'
  | 'audio_merger'
  | 'audio_converter'
  | 'projects'
  | 'favorites'
  | 'history'
  | 'discover'
  | 'creator'
  | 'credits_usage'
  | 'subscription'
  | 'profile'
  | 'settings'
  | 'help_support'
  | 'seo_voice_india'
  | 'seo_indian_tts'
  | 'seo_hindi_tts'
  | 'seo_odia_tts'
  | 'seo_bengali_tts'
  | 'seo_tamil_tts'
  | 'seo_telugu_tts'
  | 'seo_sfx'
  | 'seo_dubbing'
  | 'seo_podcast'
  | 'seo_devotional'
  | 'seo_music'
  | 'blog'
  | 'blog_post';

export type PlanTier = 'FREE' | 'PRO' | 'ENTERPRISE';

export type UiLocale = 'en' | 'hi' | 'or' | 'bn' | 'ta';

export type IndianRegion =
  | 'North India'
  | 'East India'
  | 'South India'
  | 'West India'
  | 'Northeast India'
  | 'Global Studio';

export interface LanguageOption {
  code: string;
  label: string;
  nativeName: string;
  script: string;
  region: IndianRegion;
  providerStatus: 'Verified Native' | 'Phonetic Fallback Supported';
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'hi-IN', label: 'Hindi', nativeName: 'हिन्दी', script: 'Devanagari', region: 'North India', providerStatus: 'Verified Native' },
  { code: 'or-IN', label: 'Odia', nativeName: 'ଓଡ଼ିଆ', script: 'Odia', region: 'East India', providerStatus: 'Phonetic Fallback Supported' },
  { code: 'bn-IN', label: 'Bengali', nativeName: 'বাংলা', script: 'Bengali', region: 'East India', providerStatus: 'Verified Native' },
  { code: 'ta-IN', label: 'Tamil', nativeName: 'தமிழ்', script: 'Tamil', region: 'South India', providerStatus: 'Verified Native' },
  { code: 'te-IN', label: 'Telugu', nativeName: 'తెలుగు', script: 'Telugu', region: 'South India', providerStatus: 'Verified Native' },
  { code: 'kn-IN', label: 'Kannada', nativeName: 'ಕನ್ನಡ', script: 'Kannada', region: 'South India', providerStatus: 'Verified Native' },
  { code: 'ml-IN', label: 'Malayalam', nativeName: 'മലയാളം', script: 'Malayalam', region: 'South India', providerStatus: 'Verified Native' },
  { code: 'mr-IN', label: 'Marathi', nativeName: 'मराठी', script: 'Devanagari', region: 'West India', providerStatus: 'Verified Native' },
  { code: 'gu-IN', label: 'Gujarati', nativeName: 'ગુજરાતી', script: 'Gujarati', region: 'West India', providerStatus: 'Verified Native' },
  { code: 'pa-IN', label: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', script: 'Gurmukhi', region: 'North India', providerStatus: 'Verified Native' },
  { code: 'as-IN', label: 'Assamese', nativeName: 'অসমীয়া', script: 'Bengali-Assamese', region: 'Northeast India', providerStatus: 'Phonetic Fallback Supported' },
  { code: 'ur-IN', label: 'Urdu', nativeName: 'اردو', script: 'Perso-Arabic', region: 'North India', providerStatus: 'Verified Native' },
  { code: 'sa-IN', label: 'Sanskrit', nativeName: 'संस्कृतम्', script: 'Devanagari', region: 'North India', providerStatus: 'Phonetic Fallback Supported' },
  { code: 'en-IN', label: 'English (India)', nativeName: 'Indian English', script: 'Latin', region: 'Global Studio', providerStatus: 'Verified Native' },
  { code: 'en-US', label: 'English (US)', nativeName: 'English (US)', script: 'Latin', region: 'Global Studio', providerStatus: 'Verified Native' },
  { code: 'en-GB', label: 'English (UK)', nativeName: 'English (UK)', script: 'Latin', region: 'Global Studio', providerStatus: 'Verified Native' },
];

export interface VoicePreset {
  id: string;
  voiceKey: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  name: string;
  gender: 'Female' | 'Male';
  accent: string;
  language: string;
  region: IndianRegion;
  specialty: string;
  tone: string;
  sampleLine: string;
  tier: 'FREE' | 'PRO';
  tags: string[];
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'kore-north-anchor',
    voiceKey: 'Kore',
    name: 'Kore — North Studio',
    gender: 'Female',
    accent: 'Hindi / Indian English',
    language: 'hi-IN',
    region: 'North India',
    specialty: 'Indian News Anchor',
    tone: 'Clear, poised, broadcast clarity for Hindi & Hinglish',
    sampleLine: 'नमस्कार, AUDIOVERSE AI स्टूडियो में आपका स्वागत है। आज की प्रमुख खबरें प्रस्तुत हैं।',
    tier: 'FREE',
    tags: ['News Anchor', 'Hindi', 'Hinglish', 'Education'],
  },
  {
    id: 'puck-west-conversational',
    voiceKey: 'Puck',
    name: 'Puck — West Presenter',
    gender: 'Male',
    accent: 'Marathi / Gujarati / en-IN',
    language: 'mr-IN',
    region: 'West India',
    specialty: 'Radio Presenter',
    tone: 'Warm, upbeat conversational cadence for ads & reels',
    sampleLine: 'नमस्कार मित्रांनो, आज आपण एका नवीन क्रिएटिव्ह ऑडिओ प्रवासाला सुरुवात करत आहोत.',
    tier: 'FREE',
    tags: ['Radio Presenter', 'Ads', 'Reels', 'Podcast'],
  },
  {
    id: 'charon-east-storyteller',
    voiceKey: 'Charon',
    name: 'Charon — East Narrator',
    gender: 'Male',
    accent: 'Odia / Bengali Studio',
    language: 'or-IN',
    region: 'East India',
    specialty: 'Indian Storyteller',
    tone: 'Deep, grounded narrative timbre for stories & documentaries',
    sampleLine: 'ନମସ୍କାର, ଓଡ଼ିଆ କଥା ଓ ସାହିତ୍ୟର ଏହି ସୁନ୍ଦର ଦୁନିଆକୁ ଆପଣଙ୍କୁ ସ୍ୱାଗତ।',
    tier: 'FREE',
    tags: ['Odia', 'Bengali', 'Storyteller', 'Documentary'],
  },
  {
    id: 'zephyr-south-calm',
    voiceKey: 'Zephyr',
    name: 'Zephyr — South Melody',
    gender: 'Female',
    accent: 'Tamil / Telugu / Kannada / Malayalam',
    language: 'ta-IN',
    region: 'South India',
    specialty: 'Educational Teacher',
    tone: 'Gentle, articulate diction for learning, narration & devotion',
    sampleLine: 'வணக்கம், ஆடியோவெர்ஸ் ஸ்டுடியோவிற்கு உங்களை அன்புடன் வரவேற்கிறோம்.',
    tier: 'FREE',
    tags: ['Education', 'Tamil', 'Devotional', 'Meditation'],
  },
  {
    id: 'fenrir-northeast-pro',
    voiceKey: 'Fenrir',
    name: 'Fenrir — Northeast Pro',
    gender: 'Male',
    accent: 'Assamese / Indian English',
    language: 'en-IN',
    region: 'Northeast India',
    specialty: 'Business Presenter',
    tone: 'Crisp, measured executive voice for explainers & B2B decks',
    sampleLine: 'Welcome to Audioverse India. Precision multilingual narration built for creators.',
    tier: 'PRO',
    tags: ['Business', 'Assamese', 'Explainer', 'Tech'],
  },
  {
    id: 'kore-devotional-sanskrit',
    voiceKey: 'Kore',
    name: 'Kore — Shloka & Mantra',
    gender: 'Female',
    accent: 'Sanskrit / Hindi Classical',
    language: 'sa-IN',
    region: 'North India',
    specialty: 'Documentary Narrator',
    tone: 'Serene, reverent pacing for mantras and spiritual prose',
    sampleLine: 'शान्तिः शान्तिः शान्तिः। मनः एकाग्रं कृत्वा ध्यानाय सज्जाः भवामः।',
    tier: 'FREE',
    tags: ['Sanskrit', 'Devotional', 'Meditation', 'Audiobook'],
  },
];

export const INDIAN_VOICE_STYLES = [
  { id: 'news_anchor', label: 'Indian News Anchor', prompt: 'Crisp, authoritative Indian broadcast news anchor with clear enunciation' },
  { id: 'storyteller', label: 'Indian Storyteller', prompt: 'Warm, expressive Indian oral storyteller with evocative pauses' },
  { id: 'teacher', label: 'Educational Teacher', prompt: 'Patient, articulate Indian educator explaining concepts clearly' },
  { id: 'documentary', label: 'Documentary Narrator', prompt: 'Measured, resonant documentary narrator with rich cultural gravity' },
  { id: 'business', label: 'Business Presenter', prompt: 'Confident, polished Indian corporate presenter' },
  { id: 'conversational', label: 'Friendly Conversational', prompt: 'Natural, relatable Indian conversational tone suited for Reels & Shorts' },
  { id: 'advertisement', label: 'Advertisement Voiceover', prompt: 'Bright, persuasive Indian commercial voiceover with energetic pacing' },
  { id: 'radio', label: 'Radio Presenter', prompt: 'Charismatic, rhythmic FM radio jockey voice' },
];

export const INDIAN_MUSIC_CATEGORIES = {
  Classical: [
    'Hindustani Classical',
    'Carnatic Classical',
    'Instrumental Classical',
    'Meditation Raga',
  ],
  'Traditional & Folk': [
    'Odissi Classical-Folk',
    'Sambalpuri Folk',
    'Bihu Folk',
    'Rajasthani Folk',
    'Punjabi Folk',
    'Bengali Folk',
    'Gujarati Garba',
    'Lavani',
    'South Indian Folk',
  ],
  'Modern Indian': [
    'Bollywood-Inspired',
    'Indian Pop',
    'Desi Hip-Hop',
    'Indian Electronic',
    'Indo-Fusion',
    'Regional Film BGM',
  ],
} as const;

export const INDIAN_INSTRUMENTS = [
  'Sitar',
  'Tabla',
  'Bansuri',
  'Veena',
  'Mridangam',
  'Dhol',
  'Dholak',
  'Harmonium',
  'Sarangi',
  'Santoor',
  'Shehnai',
  'Tanpura',
  'Ghatam',
  'Morsing',
] as const;

export const SFX_CATEGORIES = [
  'Indian Street Ambience',
  'Railway Station Ambience',
  'Market Ambience',
  'Monsoon Rain',
  'Village Atmosphere',
  'Temple Bells',
  'Festival Celebrations',
  'Cricket Stadium Atmosphere',
  'Traffic & City Ambience',
  'Nature & Wildlife',
  'Traditional Percussion',
  'Cinematic',
  'Futuristic',
] as const;

export type SfxCategory = (typeof SFX_CATEGORIES)[number];

export interface IndianAudioTemplate {
  id: string;
  title: string;
  category: string;
  language: string;
  voiceKey: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  styleId: string;
  targetView: 'tts' | 'odia' | 'devotional';
  description: string;
  script: string;
}

export const INDIAN_TEMPLATES: IndianAudioTemplate[] = [
  {
    id: 'hindi-youtube',
    title: 'Hindi YouTube Narration',
    category: 'YouTube & Shorts',
    language: 'hi-IN',
    voiceKey: 'Puck',
    styleId: 'conversational',
    targetView: 'tts',
    description: 'High-retention Hinglish hook and explainer narration for tech or storytelling channels.',
    script: 'नमस्ते दोस्तों! आज के वीडियो में हम जानेंगे कि AI Audio Studio कैसे आपकी YouTube workflow को 10x तेज बना सकता है। चलिए शुरू करते हैं!',
  },
  {
    id: 'odia-educational',
    title: 'Odia Educational Voiceover',
    category: 'Education',
    language: 'or-IN',
    voiceKey: 'Charon',
    styleId: 'teacher',
    targetView: 'odia',
    description: 'Clear Odia classroom & e-learning module narration with steady pacing.',
    script: 'ନମସ୍କାର ଛାତ୍ରଛାତ୍ରୀମାନେ। ଆଜି ଆମେ ବିଜ୍ଞାନ ଓ ପ୍ରଯୁକ୍ତିବିଦ୍ୟାର ମୌଳିକ ଧାରଣା ବିଷୟରେ ସରଳ ଓଡ଼ିଆ ଭାଷାରେ ଶିଖିବା।',
  },
  {
    id: 'bengali-storytelling',
    title: 'Bengali Storytelling',
    category: 'Audiobook & Story',
    language: 'bn-IN',
    voiceKey: 'Charon',
    styleId: 'storyteller',
    targetView: 'tts',
    description: 'Evocative literary narrative style for Bengali short stories and audio dramas.',
    script: 'বর্ষার সন্ধ্যায় গঙ্গার ঘাটে তখন মৃদু বাতাস বইছে। পুরনো সেই চিঠির ভাঁজে লুকিয়ে ছিল এক অজানা গল্প।',
  },
  {
    id: 'tamil-ad',
    title: 'Tamil Advertisement',
    category: 'Local Business Ad',
    language: 'ta-IN',
    voiceKey: 'Zephyr',
    styleId: 'advertisement',
    targetView: 'tts',
    description: 'Crisp promotional spot for regional retail, festive offers, and local brands.',
    script: 'வணக்கம் சென்னை! இந்தப் பண்டிகைக் காலத்தில் உங்கள் குடும்பத்துடன் கொண்டாட சிறப்பு தள்ளுபடிகள் இப்போது ஆரம்பம்!',
  },
  {
    id: 'telugu-motivational',
    title: 'Telugu Motivational Speech',
    category: 'Shorts & Reels',
    language: 'te-IN',
    voiceKey: 'Puck',
    styleId: 'storyteller',
    targetView: 'tts',
    description: 'Inspiring short-form voiceover crafted for Telugu Reels and Youth Shorts.',
    script: 'ప్రతి పెద్ద విజయానికి ఒక చిన్న అడుగు అవసరం. ఈ రోజు మీరు తీసుకునే నిర్ణయమే మీ రేపటి భవిష్యత్తును నిర్మిస్తుంది.',
  },
  {
    id: 'marathi-podcast',
    title: 'Marathi Podcast Intro',
    category: 'Podcast',
    language: 'mr-IN',
    voiceKey: 'Puck',
    styleId: 'radio',
    targetView: 'tts',
    description: 'Warm, studio-ready Marathi podcast opener with engaging FM cadence.',
    script: 'नमस्कार श्रोतेहो, स्वागत आहे तुमच्या आवडत्या मराठी पॉडकास्टमध्ये, जिथे आपण भेटतो नव्या कल्पना आणि प्रेरणादायी प्रवासांना!',
  },
  {
    id: 'punjabi-promo',
    title: 'Punjabi Promotional Audio',
    category: 'Advertisement',
    language: 'pa-IN',
    voiceKey: 'Puck',
    styleId: 'advertisement',
    targetView: 'tts',
    description: 'Energetic Punjabi announcement for events, food brands, and music drops.',
    script: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਦੋਸਤੋ! ਇਸ ਵੀਕੈਂਡ ਸ਼ਹਿਰ ਦੇ ਸਭ ਤੋਂ ਵੱਡੇ ਫੈਸਟੀਵਲ ਵਿੱਚ ਆਓ ਤੇ ਖੁਸ਼ੀਆਂ ਦਾ ਜਸ਼ਨ ਮਨਾਓ!',
  },
  {
    id: 'sanskrit-meditation',
    title: 'Sanskrit Meditation Narration',
    category: 'Devotional & Wellness',
    language: 'sa-IN',
    voiceKey: 'Kore',
    styleId: 'documentary',
    targetView: 'devotional',
    description: 'Original serene Sanskrit mindfulness invocation for breathwork and calm spaces.',
    script: 'प्रशान्तं मनः, स्थिरं च चित्तम्। शनैः शनैः श्वासं गृहीत्वा आन्तरिकं शान्तिम् अनुभवामः।',
  },
  {
    id: 'festival-greeting',
    title: 'Indian Festival Greeting',
    category: 'Festival & Culture',
    language: 'hi-IN',
    voiceKey: 'Kore',
    styleId: 'conversational',
    targetView: 'tts',
    description: 'Bilingual Hinglish festive greeting for brand campaigns and WhatsApp audio cards.',
    script: 'आपको और आपके पूरे परिवार को इस शुभ पर्व की हार्दिक शुभकामनाएँ! May this season bring warmth, joy, and bright new beginnings.',
  },
  {
    id: 'regional-business-ad',
    title: 'Regional Business Ad (Odia-English)',
    category: 'Local Business Ad',
    language: 'or-IN',
    voiceKey: 'Kore',
    styleId: 'advertisement',
    targetView: 'odia',
    description: 'Mixed Odia-English commercial read for Odisha retail, coaching, and local services.',
    script: 'ଭୁବନେଶ୍ୱର ଓ କଟକର ସମସ୍ତ ଗ୍ରାହକଙ୍କୁ ସ୍ୱାଗତ! ଏବେ Smart Quality ଓ Best Price ଗୋଟିଏ ସ୍ଥାନରେ ଉପଲବ୍ଧ।',
  },
];

export interface SfxLayerRecipe {
  kind: 'oscillator' | 'noise';
  waveform?: 'sine' | 'triangle' | 'sawtooth' | 'square';
  noiseColor?: 'white' | 'pink' | 'brown';
  startFreq: number;
  endFreq: number;
  filterType: 'lowpass' | 'bandpass' | 'highpass';
  filterStartFreq: number;
  filterEndFreq: number;
  filterQ: number;
  gain: number;
  attackSec: number;
  decaySec: number;
  startOffsetSec: number;
  durationSec: number;
  lfoRateHz?: number;
  lfoDepth?: number;
}

export interface SfxSynthesisRecipe {
  title: string;
  summary: string;
  durationSec: number;
  reverbMix: number;
  layers: SfxLayerRecipe[];
}

export type ProviderId = 'gemini' | 'openai' | 'elevenlabs';

export type ProviderCapabilityId =
  | 'tts'
  | 'dialogue'
  | 'speech_to_speech'
  | 'voice_cloning'
  | 'voice_design'
  | 'sfx'
  | 'music'
  | 'transcription'
  | 'translation'
  | 'creative_script'
  | 'script_prepare';

export type CapabilitySupportStatus =
  | 'supported'
  | 'unsupported'
  | 'requires_model'
  | 'requires_permission'
  | 'unverified';

export interface ProviderModelOption {
  id: string;
  label: string;
  notes: string;
}

export interface ProviderCapabilityEntry {
  status: CapabilitySupportStatus;
  defaultModel: string;
  models: ProviderModelOption[];
  note: string;
}

export interface ProviderDefinition {
  id: ProviderId;
  name: string;
  shortName: string;
  description: string;
  keyHint: string;
  docsUrl: string;
  capabilities: Record<ProviderCapabilityId, ProviderCapabilityEntry>;
}

export interface ProviderConnectionSummary {
  provider: ProviderId;
  maskedKey: string;
  connectionStatus: 'connected' | 'attention';
  encryptionKeyVersion: string;
  lastValidatedAt: string | null;
  lastUsedAt: string | null;
  updatedAt: string;
}

export interface ProviderPreferences {
  defaultProvider: ProviderId | null;
  providerPriority: ProviderId[];
  featurePreferences: Partial<Record<ProviderCapabilityId, ProviderId>>;
  updatedAt: string | null;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  planTier: PlanTier;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface ProjectRecord {
  id: number;
  userId: number;
  title: string;
  description: string;
  category: string;
  createdAt: string;
  updatedAt: string;
  clipCount?: number;
}

export interface GenerationRecord {
  id: number;
  userId: number;
  projectId: number | null;
  type: 'tts' | 'sfx' | 'mix';
  title: string;
  prompt: string;
  voiceName: string;
  language: string;
  style: string;
  category: string;
  format: string;
  durationSec: number;
  audioBase64: string;
  metadataJson: string;
  createdAt: string;
}

export interface CustomVoiceRecord {
  id: number;
  userId: number;
  name: string;
  baseVoice: string;
  language: string;
  stylePrompt: string;
  description: string;
  createdAt: string;
}

export interface DashboardPayload {
  user: UserProfile;
  stats: {
    totalGenerated: number;
    totalSeconds: number;
    totalProjects: number;
    favoriteVoicesCount: number;
    connectedProvidersCount: number;
    totalByokRequests: number;
    dailyCounts: Array<{ date: string; label: string; tts: number; sfx: number; mix: number }>;
  };
  recentProjects: ProjectRecord[];
  recentGenerations: GenerationRecord[];
  favoriteVoiceIds: string[];
  customVoices: CustomVoiceRecord[];
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
}

export type ByokUsageTimeframe = '7d' | '30d' | '90d' | '12m';

export interface ByokUsagePayload {
  timeframe: ByokUsageTimeframe;
  totals: {
    totalRequests: number;
    successRequests: number;
    errorRequests: number;
    successRate: number;
    totalCharacters: number;
    totalDurationSec: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalTokens: number;
  };
  byProvider: Array<{
    provider: string;
    requests: number;
    successes: number;
    errors: number;
    characters: number;
    durationSec: number;
    totalTokens: number;
  }>;
  byCapability: Array<{
    capability: string;
    requests: number;
    successes: number;
    errors: number;
    characters: number;
    durationSec: number;
    totalTokens: number;
  }>;
  daily: Array<{
    date: string;
    requests: number;
    successes: number;
    errors: number;
    characters: number;
  }>;
  recentEvents: Array<{
    id: number;
    provider: string;
    model: string;
    capability: string;
    status: string;
    errorCode: string;
    characterCount: number;
    durationSec: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    language: string;
    createdAt: string;
  }>;
}


