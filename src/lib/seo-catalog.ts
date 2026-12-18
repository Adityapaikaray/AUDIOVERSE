import { LANGUAGES, type NavViewId } from '../types/studio.ts';

export type SeoLandingId =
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
  | 'seo_music';

export interface AudioSampleAsset {
  id: string;
  src: string;
  fileName: string;
  title: string;
  alt: string;
  caption: string;
  languageCode: string;
  languageLabel: string;
  voiceLabel: string;
  engine: string;
  durationSec: number;
  transcript: string;
}

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface SeoLandingPageSpec {
  id: SeoLandingId;
  path: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  metaTitle: string;
  metaDescription: string;
  h1: string;
  eyebrow: string;
  leadParagraph: string;
  honestScopeNote?: string;
  targetStudioView: NavViewId;
  ctaLabel: string;
  secondaryView: NavViewId;
  secondaryCtaLabel: string;
  languageCode?: string;
  capabilities: Array<{
    title: string;
    detail: string;
  }>;
  workflowSteps: Array<{
    step: string;
    title: string;
    detail: string;
  }>;
  sampleIds: string[];
  faqs: SeoFaqItem[];
  relatedPaths: string[];
}

export interface BlogArticleSpec {
  slug: string;
  path: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  publishedAt: string;
  updatedAt: string;
  readMinutes: number;
  author: string;
  excerpt: string;
  primaryKeyword: string;
  relatedLandingPath: string;
  relatedStudioView: NavViewId;
  ctaLabel: string;
  sampleId?: string;
  sections: Array<{
    heading: string;
    paragraphs: string[];
  }>;
}

export const AUDIO_SAMPLES: AudioSampleAsset[] = [
  {
    id: 'hindi-news',
    src: '/samples/hindi-text-to-speech-news-voice-sample.wav',
    fileName: 'hindi-text-to-speech-news-voice-sample.wav',
    title: 'Hindi Text to Speech — Studio Broadcast Voiceover',
    alt: 'Hindi text to speech studio audio sample spoken by Kore voice in Devanagari broadcast tone',
    caption: 'Hindi (hi-IN) · Kore Voice · 24kHz WAV',
    languageCode: 'hi-IN',
    languageLabel: 'Hindi (हिन्दी)',
    voiceLabel: 'Kore — North Studio',
    engine: 'Gemini 3.8 TTS',
    durationSec: 7.0,
    transcript: 'नमस्कार, ऑडियोवर्स एआई स्टूडियो में आपका स्वागत है। स्पष्ट हिंदी उच्चारण तैयार है।',
  },
  {
    id: 'odia-story',
    src: '/samples/odia-text-to-speech-storytelling-sample.wav',
    fileName: 'odia-text-to-speech-storytelling-sample.wav',
    title: 'Odia Text to Speech — Storytelling & Education',
    alt: 'Odia text to speech audio sample demonstrating Charon storytelling cadence in Odia script',
    caption: 'Odia (or-IN) · Charon Voice · Phonetic Fallback',
    languageCode: 'or-IN',
    languageLabel: 'Odia (ଓଡ଼ିଆ)',
    voiceLabel: 'Charon — East Narrator',
    engine: 'Gemini 3.8 TTS',
    durationSec: 6.3,
    transcript: 'ନମସ୍କାର, ଓଡ଼ିଆ ସାହିତ୍ୟ ଓ ଶିକ୍ଷା ପାଇଁ ସ୍ୱଚ୍ଛ ଅଡିଓ ପ୍ରସ୍ତୁତ।',
  },
  {
    id: 'bengali-narration',
    src: '/samples/bengali-text-to-speech-narration-sample.wav',
    fileName: 'bengali-text-to-speech-narration-sample.wav',
    title: 'Bengali Text to Speech — Literary Audio Sample',
    alt: 'Bengali text to speech audio sample rendered for audiobooks and literary storytelling',
    caption: 'Bengali (bn-IN) · Charon Voice · Verified Native',
    languageCode: 'bn-IN',
    languageLabel: 'Bengali (বাংলা)',
    voiceLabel: 'Charon — East Narrator',
    engine: 'Gemini 3.8 TTS',
    durationSec: 5.5,
    transcript: 'নমস্কার, বাংলা সাহিত্য ও পডকাস্টের জন্য প্রাণবন্ত স্টুডিও কণ্ঠ।',
  },
  {
    id: 'tamil-studio',
    src: '/samples/tamil-text-to-speech-studio-sample.wav',
    fileName: 'tamil-text-to-speech-studio-sample.wav',
    title: 'Tamil Text to Speech — Educational Narration',
    alt: 'Tamil text to speech audio sample showcasing articulate educational narration in Zephyr voice',
    caption: 'Tamil (ta-IN) · Zephyr Voice · Verified Native',
    languageCode: 'ta-IN',
    languageLabel: 'Tamil (தமிழ்)',
    voiceLabel: 'Zephyr — South Melody',
    engine: 'Gemini 3.8 TTS',
    durationSec: 4.5,
    transcript: 'வணக்கம், கல்வி காணொளிகளுக்கான தெளிவான தமிழ் குரல்.',
  },
  {
    id: 'telugu-shorts',
    src: '/samples/telugu-text-to-speech-shorts-sample.wav',
    fileName: 'telugu-text-to-speech-shorts-sample.wav',
    title: 'Telugu Text to Speech — Creator Shorts & Reels',
    alt: 'Telugu text to speech voiceover sample designed for YouTube Shorts and regional video creators',
    caption: 'Telugu (te-IN) · Puck Voice · Verified Native',
    languageCode: 'te-IN',
    languageLabel: 'Telugu (తెలుగు)',
    voiceLabel: 'Puck — Conversational',
    engine: 'Gemini 3.8 TTS',
    durationSec: 4.3,
    transcript: 'నమస్కారం, తెలుగు యూట్యూబ్ మరియు షార్ట్స్ కోసం స్పష్టమైన వాయిస్ ఓవర్.',
  },
  {
    id: 'indian-english',
    src: '/samples/indian-english-ai-voice-generator-sample.wav',
    fileName: 'indian-english-ai-voice-generator-sample.wav',
    title: 'Indian English — AI Voice Generator Presentation',
    alt: 'Indian English AI voice generator sample spoken by Fenrir executive presenter voice',
    caption: 'English (en-IN) · Fenrir Voice · 24kHz WAV',
    languageCode: 'en-IN',
    languageLabel: 'English (India)',
    voiceLabel: 'Fenrir — Executive',
    engine: 'Gemini 3.8 TTS',
    durationSec: 5.8,
    transcript: 'Welcome to AUDIOVERSE AI India, built for multilingual creators and podcasters.',
  },
  {
    id: 'podcast-dual',
    src: '/samples/ai-podcast-generator-dual-speaker-india-sample.wav',
    fileName: 'ai-podcast-generator-dual-speaker-india-sample.wav',
    title: 'Dual-Speaker Bilingual Podcast Dialogue',
    alt: 'Two-speaker Hindi-English podcast dialogue sample generated with Gemini 3.8 Flash TTS',
    caption: 'Dual Speaker · Kore + Puck · Hinglish Podcast',
    languageCode: 'hi-IN',
    languageLabel: 'Hindi-English Dialogue',
    voiceLabel: 'Kore & Puck Co-Hosts',
    engine: 'Gemini 3.8 Flash TTS',
    durationSec: 9.1,
    transcript:
      'Speaker 1: नमस्ते Aarav, आज के podcast में regional AI audio पर बात करते हैं। Aarav: बिल्कुल! Hindi और Odia creators के लिए यह studio बहुत उपयोगी है।',
  },
  {
    id: 'dubbing-hindi',
    src: '/samples/ai-dubbing-india-localized-voiceover-sample.wav',
    fileName: 'ai-dubbing-india-localized-voiceover-sample.wav',
    title: 'AI Dubbing — Localized Hindi Voiceover Pacing',
    alt: 'AI dubbing India audio sample showing localized Hindi script timing and broadcast delivery',
    caption: 'AI Dubbing · Hindi Target · Cultural Adaptation',
    languageCode: 'hi-IN',
    languageLabel: 'Hindi Localization',
    voiceLabel: 'Puck — Dubbing Tone',
    engine: 'Gemini 3.8 TTS',
    durationSec: 4.3,
    transcript: 'आज की इस गाइड में हम सीखेंगे कि वीडियो को स्वाभाविक हिंदी डबिंग में कैसे बदलें।',
  },
  {
    id: 'devotional-bell',
    src: '/samples/devotional-temple-bell-tanpura-sample.wav',
    fileName: 'devotional-temple-bell-tanpura-sample.wav',
    title: 'Devotional Temple Bell & Tanpura Meditation Bed',
    alt: 'Procedural Web Audio synthesis of brass Indian temple bell harmonics over a Sa-Pa Tanpura drone',
    caption: 'Web Audio DSP · Brass Bell + Sa-Pa Tanpura Drone',
    languageCode: 'sa-IN',
    languageLabel: 'Devotional Ambience',
    voiceLabel: 'Acoustic DSP Bed',
    engine: 'Web Audio Acoustic DSP',
    durationSec: 4.0,
    transcript: 'Harmonic Sa-Pa-Sa Tanpura sustain paired with resonant 528Hz brass temple bell strikes.',
  },
  {
    id: 'monsoon-sfx',
    src: '/samples/monsoon-rain-indian-sound-effects-sample.wav',
    fileName: 'monsoon-rain-indian-sound-effects-sample.wav',
    title: 'Indian Monsoon Rain & Courtyard Foley Sample',
    alt: 'Procedural Web Audio Indian monsoon rainfall sound effect built with filtered brown and pink noise',
    caption: 'Web Audio DSP · Filtered Rain & Droplet Transients',
    languageCode: 'en-IN',
    languageLabel: 'Indian Foley SFX',
    voiceLabel: 'Acoustic DSP Recipe',
    engine: 'Web Audio Acoustic DSP',
    durationSec: 4.0,
    transcript: 'Layered low-pass brown noise downpour bed accented with resonant rain droplet transients.',
  },
  {
    id: 'raga-yaman',
    src: '/samples/indian-classical-raga-yaman-synth-sample.wav',
    fileName: 'indian-classical-raga-yaman-synth-sample.wav',
    title: 'Procedural Raga Yaman Swaras & Tanpura Sketch',
    alt: 'Procedural Web Audio synthesis of Raga Yaman ascending swaras over an Indian Tanpura drone',
    caption: 'Web Audio Workbench · Raga Yaman Scale + Drone',
    languageCode: 'en-IN',
    languageLabel: 'Indian Raga Synth',
    voiceLabel: 'Procedural Synth',
    engine: 'Web Audio Acoustic DSP',
    durationSec: 4.2,
    transcript: 'Ascending Raga Yaman (Sa Re Ga Ma# Pa Dha Ni Sa) plucked over a continuous Sa-Pa drone.',
  },
];

export const SEO_LANDING_PAGES: SeoLandingPageSpec[] = [
  {
    id: 'seo_voice_india',
    path: '/ai-voice-generator-india',
    primaryKeyword: 'AI voice generator India',
    secondaryKeywords: ['Indian voice generator', 'Multilingual AI voice generator', 'AI audio generator'],
    metaTitle: 'AI Voice Generator India — 14 Indian Languages | AUDIOVERSE AI',
    metaDescription:
      'Generate natural Indian voiceovers across Hindi, Odia, Bengali, Tamil, Telugu, and 14 Indian languages with AUDIOVERSE AI. Export 24kHz WAV.',
    h1: 'AI Voice Generator Built for Indian Languages & Regional Accents',
    eyebrow: 'AI Voice Generator India',
    leadParagraph:
      'Create studio-clarity voiceovers in Hindi, Odia, Bengali, Tamil, Telugu, Marathi, Gujarati, Punjabi, and Indian English. Powered by Gemini 3.8 TTS with regional vocal styles, Hinglish code-switching, and lossless 24kHz WAV export.',
    targetStudioView: 'tts',
    ctaLabel: 'Open Indian Voice Studio',
    secondaryView: 'voices',
    secondaryCtaLabel: 'Explore Voice Library',
    capabilities: [
      {
        title: '14 Indian Languages + Indian English',
        detail:
          'Verified native synthesis for Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Urdu, and Indian English, plus phonetic fallback for Odia, Assamese, and Sanskrit.',
      },
      {
        title: '8 Regional Voice Specialties',
        detail:
          'Direct narration across Indian News Anchor, Storyteller, Educational Teacher, Documentary Narrator, Business Presenter, Conversational, Advertisement, and Radio styles.',
      },
      {
        title: 'Code-Switching & Transliteration',
        detail:
          'Prepare Romanized text or Hindi-English mixed scripts with built-in AI script cleanup so product names, Indian cities, and technical terms pronounce naturally.',
      },
      {
        title: 'Multi-Track Audio Editor & Cloud Sync',
        detail:
          'Send any generated voice clip straight to the built-in waveform editor to trim pauses, add fade curves, mix SFX beds, and organize projects in PostgreSQL.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Choose Indian Region & Voice Timbre',
        detail: 'Select from Kore, Puck, Charon, Fenrir, or Zephyr personas mapped cleanly to North, East, South, West, and Northeast India.',
      },
      {
        step: '02',
        title: 'Write Native Script or Hinglish',
        detail: 'Paste Devanagari, Odia, Bengali, Tamil, or Telugu text—or convert Romanized drafts in one click before rendering.',
      },
      {
        step: '03',
        title: 'Synthesize & Master in 24kHz WAV',
        detail: 'Preview speech output immediately, refine EQ or trim fades in the browser editor, and export lossless studio WAV audio.',
      },
    ],
    sampleIds: ['hindi-news', 'indian-english', 'odia-story'],
    faqs: [
      {
        question: 'Which Indian languages does AUDIOVERSE AI voice generator support?',
        answer:
          'AUDIOVERSE AI supports 14 Indian-context languages: Hindi, Odia, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Assamese, Urdu, Sanskrit, and Indian English. Hindi, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Urdu, and English (India) use verified native locales, while Odia, Assamese, and Sanskrit include automatic phonetic fallback.',
      },
      {
        question: 'Can I mix English technical terms inside Hindi or regional Indian scripts?',
        answer:
          'Yes. Using the built-in Code-Switch assistant, scripts can naturally blend Hindi, Odia, Tamil, or Bengali sentences with English brand and technology terms.',
      },
      {
        question: 'Are voices stereotyped by state or region?',
        answer:
          'No. Voice cards strictly reflect verified Gemini TTS voice metadata (Kore, Puck, Charon, Fenrir, Zephyr) and authentic speaking styles without stereotyped caricatures.',
      },
      {
        question: 'What audio format and AI provider setup are supported?',
        answer:
          'Connect your own OpenAI, Google Gemini, or ElevenLabs API key inside Settings (BYOK) and render speech clips directly as 24kHz lossless WAV files with full multi-track editing.',
      },
    ],
    relatedPaths: ['/indian-language-text-to-speech', '/hindi-text-to-speech', '/odia-text-to-speech', '/ai-podcast-generator'],
  },
  {
    id: 'seo_indian_tts',
    path: '/indian-language-text-to-speech',
    primaryKeyword: 'Indian language text to speech',
    secondaryKeywords: ['Multilingual AI voice generator', 'AI voice generator India'],
    metaTitle: 'Indian Language Text to Speech — 14 Scripts | AUDIOVERSE AI',
    metaDescription:
      'Convert Devanagari, Odia, Bengali, Tamil, Telugu, Malayalam, Kannada, Gujarati & Punjabi scripts into crisp 24kHz speech.',
    h1: 'Indian Language Text to Speech Across 14 Regional Scripts',
    eyebrow: 'Indian Language Text to Speech',
    leadParagraph:
      'A unified multilingual speech workbench engineered for Indian educators, regional media houses, and creators working across Devanagari, Odia, Bengali, Tamil, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, and Perso-Arabic scripts.',
    targetStudioView: 'tts',
    ctaLabel: 'Launch Multilingual TTS',
    secondaryView: 'voices',
    secondaryCtaLabel: 'Browse Regional Voices',
    capabilities: [
      {
        title: 'Unicode Native Script Support',
        detail:
          'Paste native Unicode scripts directly into the workspace or convert Romanized phonetic spelling into Devanagari or Odia before synthesis.',
      },
      {
        title: 'Transparent Native vs Fallback Routing',
        detail:
          'Know exactly which locales run on Verified Native Gemini TTS versus Phonetic Fallback routing—with live fallback notices in the studio when triggered.',
      },
      {
        title: 'Dedicated Regional Script Studios',
        detail:
          'Jump straight into specialized studios for Hindi, Odia, Bengali, Tamil, Telugu, Punjabi, and Marathi with curated regional prompt helpers.',
      },
      {
        title: 'Custom Vocal Direction Personas',
        detail:
          'Save reusable speaking style prompts and base voices to PostgreSQL so recurring channels maintain consistent narrator pacing.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Select Target Indian Locale',
        detail: 'Pick any of the 14 Indian languages from the studio selector or open a regional studio shortcut.',
      },
      {
        step: '02',
        title: 'Prepare & Transliterate Script',
        detail: 'Use Gemini 4 Hydrogen script tools to convert Romanized text or polish spoken cadence.',
      },
      {
        step: '03',
        title: 'Generate Single or Dual-Speaker Audio',
        detail: 'Synthesize single narration or two-speaker dialogue and save every generation to your cloud history.',
      },
    ],
    sampleIds: ['tamil-studio', 'telugu-shorts', 'bengali-narration'],
    faqs: [
      {
        question: 'How does AUDIOVERSE AI handle regional Indian names and place names?',
        answer:
          'Native Unicode scripts preserve exact vowel and consonant lengths, while the Script Assistant refines Romanized place names like Bhubaneswar, Cuttack, Pune, or Madurai for clearer pronunciation.',
      },
      {
        question: 'Can I save custom voice settings for repeat courses or news bulletins?',
        answer:
          'Yes. In Voice Studio, you can save custom Voice Design personas combining a base voice, language locale, and style prompt.',
      },
      {
        question: 'Which Indian languages use phonetic fallback?',
        answer:
          'Odia (or-IN), Assamese (as-IN), and Sanskrit (sa-IN) transparently support phonetic fallback routing alongside Hindi/Indian English models whenever experimental locale flags require it.',
      },
    ],
    relatedPaths: ['/hindi-text-to-speech', '/odia-text-to-speech', '/bengali-text-to-speech', '/tamil-text-to-speech'],
  },
  {
    id: 'seo_hindi_tts',
    path: '/hindi-text-to-speech',
    primaryKeyword: 'Hindi text to speech',
    secondaryKeywords: ['Hinglish voice generator', 'AI voice generator India'],
    metaTitle: 'Hindi Text to Speech & Hinglish Studio | AUDIOVERSE AI',
    metaDescription:
      'Generate crisp Hindi and Hinglish AI voiceovers in Devanagari or Romanized text. Ideal for YouTube explainers, podcasts & news.',
    h1: 'Hindi Text to Speech Studio — Natural Devanagari & Hinglish Voices',
    eyebrow: 'Hindi Text to Speech (हिन्दी TTS)',
    leadParagraph:
      'Craft articulate Hindi narration for YouTube channels, documentaries, EdTech courses, and commercial spots. Type in Devanagari (हिन्दी) or Romanized Hinglish and synthesize verified native broadcast speech.',
    targetStudioView: 'hindi_studio',
    ctaLabel: 'Open Hindi Studio',
    secondaryView: 'tts',
    secondaryCtaLabel: 'Open Dual-Speaker TTS',
    languageCode: 'hi-IN',
    capabilities: [
      {
        title: 'Verified Native Hindi (hi-IN)',
        detail:
          'Synthesizes smooth Devanagari prosody with natural breath pauses, crisp consonant articulation, and zero robotic staccato.',
      },
      {
        title: 'Hinglish Code-Switching Helper',
        detail:
          'Keep English industry vocabulary intact inside Hindi narration—ideal for finance, software, UPSC prep, and tech reviews.',
      },
      {
        title: 'Broadcast, Documentary & Reels Presets',
        detail:
          'Switch tone between authoritative Indian news anchor, warm educator, or fast-paced YouTube Shorts presenter in one click.',
      },
      {
        title: 'Two-Speaker Hindi Podcasts',
        detail:
          'Assign distinct speakers (such as Kore + Puck) for conversational Hinglish podcasts rendered directly into a single stereo WAV.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Enter Devanagari or Romanized Hinglish',
        detail: 'Paste a Hindi script or click "Convert to Devanagari" to turn Romanized Hindi into clean Unicode.',
      },
      {
        step: '02',
        title: 'Pick Speaker Persona & Delivery',
        detail: 'Pair Kore (female broadcast anchor) or Puck (male conversational host) with your desired style prompt.',
      },
      {
        step: '03',
        title: 'Export or Mix with Background Audio',
        detail: 'Play instantly in the studio player, then trim or normalize in the Audio Editor.',
      },
    ],
    sampleIds: ['hindi-news', 'podcast-dual'],
    faqs: [
      {
        question: 'Can I write Romanized Hindi (like "Namaste dosto") instead of typing Devanagari?',
        answer:
          'Yes. Use the Devanagari transliteration button inside Hindi Studio to convert Romanized text into clean Hindi Unicode before generating audio.',
      },
      {
        question: 'Are punctuation marks important for Hindi AI voiceovers?',
        answer:
          'Yes. Using the Devanagari poorna viram (।) and commas creates realistic broadcast pauses between sentences.',
      },
      {
        question: 'Does Hindi TTS support commercial YouTube and EdTech narration?',
        answer:
          'Yes. Generated WAV clips can be downloaded directly, edited in our Audio Editor, and organized inside project folders.',
      },
    ],
    relatedPaths: ['/ai-podcast-generator', '/ai-dubbing-india', '/ai-voice-generator-india'],
  },
  {
    id: 'seo_odia_tts',
    path: '/odia-text-to-speech',
    primaryKeyword: 'Odia text to speech',
    secondaryKeywords: ['Odia audio generator', 'Indian language text to speech'],
    metaTitle: 'Odia Text to Speech Studio (ଓଡ଼ିଆ TTS) | AUDIOVERSE AI',
    metaDescription:
      'Generate clear Odia voiceovers for Odisha storytelling, educational lessons & regional retail ads. Built-in Odia script helper & WAV export.',
    h1: 'Odia Text to Speech Studio for Odisha Creators & Educators',
    eyebrow: 'Odia Audio Studio (ଓଡ଼ିଆ)',
    leadParagraph:
      'Produce thoughtful Odia (ଓଡ଼ିଆ) voiceovers tailored for Odia storytellers, school and competitive-exam educators, cultural narration, and Bhubaneswar or Cuttack local business promotions.',
    honestScopeNote:
      'Transparency note: Odia (or-IN) uses verified phonetic fallback routing when native endpoint constraints occur so scripts render cleanly and reliably.',
    targetStudioView: 'odia',
    ctaLabel: 'Open Odia Audio Studio',
    secondaryView: 'creator',
    secondaryCtaLabel: 'Explore Odia Templates',
    languageCode: 'or-IN',
    capabilities: [
      {
        title: 'Odia Unicode & Transliteration Helper',
        detail:
          'Paste Odia script directly or convert Romanized Odia words into clean Odia Unicode with Odia-English mixed-speech support.',
      },
      {
        title: 'Storytelling, Teaching & News Templates',
        detail:
          'Pre-configured presets for Odisha classroom explainers, Sambalpuri & Odissi cultural stories, and regional commercial spots.',
      },
      {
        title: 'Pacing Controls for Natural Rhythm',
        detail:
          'Guide syllable clarity and unhurried literary delivery using vocal direction prompts tailored to Charon, Kore, or Zephyr.',
      },
      {
        title: 'WAV Mastering & Cloud Project Folders',
        detail:
          'Combine Odia narration with traditional flute or bell SFX inside the multi-track editor and save under organized projects.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Draft or Transliterate Odia Script',
        detail: 'Load an Odia educational or retail template, or enter Romanized text to convert into Odia script.',
      },
      {
        step: '02',
        title: 'Select Narrator Style & Tone',
        detail: 'Choose Storytelling, Educational Teacher, News Anchor, or Commercial Ad pacing tailored for Odisha listeners.',
      },
      {
        step: '03',
        title: 'Synthesize & Refine Audio',
        detail: 'Render 24kHz WAV narration and inspect any transparent phonetic fallback notice directly in the studio.',
      },
    ],
    sampleIds: ['odia-story'],
    faqs: [
      {
        question: 'Does AUDIOVERSE AI support mixed Odia and English business scripts?',
        answer:
          'Yes. Our Odia-English code-switch helper keeps English service names clear inside natural Odia sentences for local Odisha ads and educational modules.',
      },
      {
        question: 'How is Odia speech synthesized under the hood?',
        answer:
          'Requests attempt the or-IN locale with Gemini TTS and seamlessly engage phonetic fallback routing if needed, always displaying the active route transparently.',
      },
      {
        question: 'Can I preview Odia templates without writing a script from scratch?',
        answer:
          'Yes. Open Templates or Odia Studio to load ready-to-edit Odia educational voiceovers and Bhubaneswar/Cuttack retail scripts.',
      },
    ],
    relatedPaths: ['/indian-language-text-to-speech', '/bengali-text-to-speech', '/blog/odia-text-to-speech-script-pronunciation-tips'],
  },
  {
    id: 'seo_bengali_tts',
    path: '/bengali-text-to-speech',
    primaryKeyword: 'Bengali text to speech',
    secondaryKeywords: ['Bangla voice generator', 'Indian language text to speech'],
    metaTitle: 'Bengali Text to Speech (বাংলা TTS) Studio | AUDIOVERSE AI',
    metaDescription:
      'Create expressive Bengali (বাংলা) text to speech audio for audiobooks, news podcasts, and cultural YouTube narration in 24kHz WAV.',
    h1: 'Bengali Text to Speech (বাংলা) for Storytelling, News & Education',
    eyebrow: 'Bengali Text to Speech',
    leadParagraph:
      'Bring Bengali literature, podcasts, educational lessons, and brand storytelling to life with Verified Native Bangla (bn-IN) speech synthesis and expressive editorial vocal direction.',
    targetStudioView: 'bengali_studio',
    ctaLabel: 'Launch Bengali Studio',
    secondaryView: 'tts',
    secondaryCtaLabel: 'Compare Voice Personas',
    languageCode: 'bn-IN',
    capabilities: [
      {
        title: 'Verified Native Bengali (bn-IN)',
        detail:
          'Respects rounded Bengali vowel cadence and soft consonant transitions suited for West Bengal literary and broadcast delivery.',
      },
      {
        title: 'Audiobook & Short Story Pacing',
        detail:
          'Direct Charon or Zephyr voices with warm narrative pauses for Bangla audio dramas, poetry readings, and essays.',
      },
      {
        title: 'Bangla-English Script Mixing',
        detail:
          'Blend technical terms seamlessly into conversational Kolkata or educational Bangla scripts.',
      },
      {
        title: 'Instant WAV Export & Editing',
        detail:
          'Layer Bengali voiceovers with monsoon rain or classical acoustic ambiences in our built-in multi-track WAV mixer.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Open Bengali Studio & Paste Script',
        detail: 'Enter Bengali Unicode prose or draft a fresh narrative using the Gemini script assistant.',
      },
      {
        step: '02',
        title: 'Pick Storyteller or Educator Persona',
        detail: 'Select male or female studio voices paired with literary or broadcast style guidance.',
      },
      {
        step: '03',
        title: 'Render & Export WAV Master',
        detail: 'Download lossless audio ready for podcasts, YouTube videos, or audiobook chapters.',
      },
    ],
    sampleIds: ['bengali-narration'],
    faqs: [
      {
        question: 'Is Bengali supported natively by Gemini TTS in AUDIOVERSE AI?',
        answer:
          'Yes. Bengali (bn-IN) runs with Verified Native locale support in our TTS pipeline.',
      },
      {
        question: 'Can I use Bengali TTS for long-form audio stories?',
        answer:
          'Yes. You can synthesize segments up to 4,000 characters per pass and stitch chapters seamlessly using the Audio Merger or Multi-Track Editor.',
      },
    ],
    relatedPaths: ['/indian-language-text-to-speech', '/odia-text-to-speech', '/ai-podcast-generator'],
  },
  {
    id: 'seo_tamil_tts',
    path: '/tamil-text-to-speech',
    primaryKeyword: 'Tamil text to speech',
    secondaryKeywords: ['Tamil voice generator', 'South Indian text to speech'],
    metaTitle: 'Tamil Text to Speech Studio (தமிழ் TTS) | AUDIOVERSE AI',
    metaDescription:
      'Generate natural Tamil (தமிழ்) voiceovers for e-learning videos, festival ads & cinema explainers with Verified Native ta-IN TTS.',
    h1: 'Tamil Text to Speech (தமிழ்) for Education, Commerce & Cinema Media',
    eyebrow: 'Tamil Text to Speech',
    leadParagraph:
      'Synthesize clear, resonant Tamil voiceovers using Verified Native ta-IN speech models—tailored for Tamil EdTech channels, retail promotions, festival announcements, and video explainers.',
    targetStudioView: 'tamil_studio',
    ctaLabel: 'Open Tamil Studio',
    secondaryView: 'voices',
    secondaryCtaLabel: 'Preview South Voices',
    languageCode: 'ta-IN',
    capabilities: [
      {
        title: 'Verified Native Tamil (ta-IN)',
        detail:
          'Accurate rendering of Tamil script distinctions including retroflex consonants and measured syllable timing.',
      },
      {
        title: 'EdTech & Festive Ad Presets',
        detail:
          'Start quickly with ready-made Tamil retail advertisement and academic narration templates.',
      },
      {
        title: 'AI Dubbing from English into Tamil',
        detail:
          'Upload an English video track, transcribe with Gemini 3.5 Transcribe, adapt phrasing into spoken Tamil, and render voiceover.',
      },
      {
        title: 'Clean Broadcast Audio Mastering',
        detail:
          'Polish Tamil narration with speech presence EQ and loudness leveling in our browser DSP tools.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Write or Translate Tamil Script',
        detail: 'Paste Unicode Tamil or adapt English copy into conversational spoken Tamil.',
      },
      {
        step: '02',
        title: 'Choose Zephyr or Puck Timbre',
        detail: 'Match gentle educational articulation or upbeat commercial delivery to your audience.',
      },
      {
        step: '03',
        title: 'Export Lossless Tamil Audio',
        detail: 'Download clean 24kHz WAV narration with zero background studio noise.',
      },
    ],
    sampleIds: ['tamil-studio'],
    faqs: [
      {
        question: 'Can I generate mixed Tamil and English explainer scripts?',
        answer:
          'Yes. English software, medical, or academic terminology embedded inside Tamil sentences is supported cleanly via our script preparation assistant.',
      },
      {
        question: 'Which voice works best for Tamil e-learning courses?',
        answer:
          'Zephyr (Educational Teacher preset) offers gentle, unhurried diction suited for Tamil lessons and devotional commentary.',
      },
    ],
    relatedPaths: ['/telugu-text-to-speech', '/ai-dubbing-india', '/indian-language-text-to-speech'],
  },
  {
    id: 'seo_telugu_tts',
    path: '/telugu-text-to-speech',
    primaryKeyword: 'Telugu text to speech',
    secondaryKeywords: ['Telugu voiceover generator', 'Indian language text to speech'],
    metaTitle: 'Telugu Text to Speech (తెలుగు TTS) Studio | AUDIOVERSE AI',
    metaDescription:
      'Generate crisp Telugu (తెలుగు) voiceovers for YouTube Shorts, Reels, motivational speeches & explainers with AUDIOVERSE AI.',
    h1: 'Telugu Text to Speech (తెలుగు) for Creators, Shorts & Storytelling',
    eyebrow: 'Telugu Text to Speech',
    leadParagraph:
      'Build engaging Telugu audio tracks for YouTube explainers, Reels, motivational content, and regional commercials with Verified Native te-IN speech synthesis and expressive style prompts.',
    targetStudioView: 'telugu_studio',
    ctaLabel: 'Open Telugu Studio',
    secondaryView: 'creator',
    secondaryCtaLabel: 'Load Telugu Templates',
    languageCode: 'te-IN',
    capabilities: [
      {
        title: 'Verified Native Telugu (te-IN)',
        detail:
          'Captures fluid Telugu vowel endings and crisp cadence across storytelling, motivational, and explainer formats.',
      },
      {
        title: 'High-Retention Shorts & Reels Scripts',
        detail:
          'Draft 15–45 second Telugu hooks using Gemini 4 Hydrogen before generating matched vocal pacing.',
      },
      {
        title: 'Cross-Language Localization',
        detail:
          'Turn Hindi or English scripts into localized Telugu voiceovers for multi-state channel expansion.',
      },
      {
        title: 'Editor & SFX Layering',
        detail:
          'Drop Telugu voiceovers onto atmospheric risers or percussive transitions inside the browser Audio Editor.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Prepare Telugu Script',
        detail: 'Load our Telugu Motivational template or enter Unicode Telugu narration.',
      },
      {
        step: '02',
        title: 'Tune Pace & Vocal Mood',
        detail: 'Specify storytelling, documentary, or lively Reels energy in the vocal direction prompt.',
      },
      {
        step: '03',
        title: 'Export WAV for Video Timeline',
        detail: 'Trim silence at edges in the Audio Editor and export ready for Premiere, DaVinci, or CapCut.',
      },
    ],
    sampleIds: ['telugu-shorts'],
    faqs: [
      {
        question: 'Is Telugu text to speech suited for YouTube Shorts?',
        answer:
          'Yes. Combine our Reels Audio Creator script generator with Telugu Studio to create fast-paced 15–45 second narrations.',
      },
      {
        question: 'Does Telugu Studio support both male and female voices?',
        answer:
          'Yes. Switch between male voices (Puck, Charon, Fenrir) and female voices (Kore, Zephyr) anytime.',
      },
    ],
    relatedPaths: ['/tamil-text-to-speech', '/ai-dubbing-india', '/ai-voice-generator-india'],
  },
  {
    id: 'seo_sfx',
    path: '/ai-sound-effects-generator',
    primaryKeyword: 'AI sound effects generator',
    secondaryKeywords: ['Indian ambient sound effects', 'Web Audio SFX synthesizer'],
    metaTitle: 'AI Sound Effects Generator — Indian Foley & SFX | AUDIOVERSE AI',
    metaDescription:
      'Design original monsoon rain, temple bells, street ambience & cinematic risers from text using Gemini + Web Audio synthesis.',
    h1: 'AI Sound Effects Generator for Indian Ambience & Cinematic Foley',
    eyebrow: 'AI Sound Effects Generator',
    leadParagraph:
      'Describe any sound effect—from heavy Indian monsoon rain and brass temple bells to railway platforms, cricket stadium atmosphere, and film risers. Gemini 4 Hydrogen generates multi-layer Web Audio synthesis recipes rendered locally into lossless WAV.',
    targetStudioView: 'sfx',
    ctaLabel: 'Open Sound Effects Studio',
    secondaryView: 'editor',
    secondaryCtaLabel: 'Mix in Audio Editor',
    capabilities: [
      {
        title: '13 Curated Indian & Cinematic Categories',
        detail:
          'Dedicated presets for Monsoon Rain, Temple Bells, Street Ambience, Railway Stations, Village Atmosphere, Cricket Stadiums, Traditional Percussion, and Cinematic risers.',
      },
      {
        title: 'Gemini-Designed Multi-Layer DSP Recipes',
        detail:
          'AI plans 2–6 synchronized oscillator and filtered noise layers with dynamic pitch sweeps, LFO modulation, and convolution reverb.',
      },
      {
        title: 'Deterministic Client-Side WAV Rendering',
        detail:
          'Render crisp 0.5s to 12s WAV files directly in the browser via Web Audio OfflineAudioContext with zero royalty disputes.',
      },
      {
        title: 'Instant Layering in Multi-Track Editor',
        detail:
          'Combine generated SFX beds underneath Hindi, Odia, or English voiceovers in one workspace.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Pick Category & Duration (0.5s–12s)',
        detail: 'Choose an acoustic scene such as Monsoon Rain or Temple Bells and set clip length.',
      },
      {
        step: '02',
        title: 'Describe Acoustic Texture',
        detail: 'Specify brightness, decay, and rhythm—Gemini designs the oscillator and filter envelope layers.',
      },
      {
        step: '03',
        title: 'Synthesize, Save & Mix WAV',
        detail: 'Preview the live waveform, save to cloud history, or open directly inside the multi-track Audio Editor.',
      },
    ],
    sampleIds: ['monsoon-sfx', 'devotional-bell'],
    faqs: [
      {
        question: 'Are generated sound effects free of third-party stock licensing restrictions?',
        answer:
          'Yes. Every sound effect is synthesized mathematically from oscillator and filtered-noise waveforms in your browser rather than clipped from third-party sample packs.',
      },
      {
        question: 'Can I preview or inspect the synthesis layers?',
        answer:
          'Yes. Sound Effects Studio displays the Gemini-designed synthesis summary, reverb mix, and duration before saving to cloud history.',
      },
    ],
    relatedPaths: ['/devotional-audio-generator', '/ai-voice-generator-india', '/ai-music-generator-india'],
  },
  {
    id: 'seo_dubbing',
    path: '/ai-dubbing-india',
    primaryKeyword: 'AI dubbing India',
    secondaryKeywords: ['Audio translator', 'Multilingual video localization India'],
    metaTitle: 'AI Dubbing India — Translate & Dub Audio | AUDIOVERSE AI',
    metaDescription:
      'Transcribe speech, adapt timing into 14 Indian languages, and synthesize localized voiceovers with Gemini Transcribe + TTS.',
    h1: 'AI Dubbing & Audio Translation Across 14 Indian Languages',
    eyebrow: 'AI Dubbing India',
    leadParagraph:
      'Expand English or regional content across India without re-recording from scratch. AUDIOVERSE AI combines Gemini 3.5 Transcribe, cultural script pacing adaptation, and multilingual Gemini TTS into a streamlined dubbing pipeline.',
    targetStudioView: 'ai_dubbing',
    ctaLabel: 'Open AI Dubbing Studio',
    secondaryView: 'audio_translator',
    secondaryCtaLabel: 'Open Audio Translator',
    capabilities: [
      {
        title: 'Speech-to-Text Source Extraction',
        detail:
          'Upload WAV, MP3, M4A, or WebM tracks (up to 10MB) or pull a clip from your cloud library for fast Gemini 3.5 transcription.',
      },
      {
        title: 'Spoken-Cadence Cultural Localization',
        detail:
          'Rather than stiff literal translation, Gemini 4 Hydrogen adapts idioms and phrasing so dubbed lines fit natural breath timing.',
      },
      {
        title: 'Editable Script Before Synthesis',
        detail:
          'Review and fine-tune translated Devanagari, Tamil, Telugu, Bengali, or Odia scripts before synthesizing speech with your BYOK provider key.',
      },
      {
        title: 'Broadcast EQ & Stem Cleanup',
        detail:
          'Pair dubs with Noise Remover and Speech Enhancer tools to match consistent vocal presence across episodes.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Upload Audio or Paste Source Script',
        detail: 'Extract spoken text with Gemini 3.5 Transcribe or begin directly from a written video script.',
      },
      {
        step: '02',
        title: 'Translate & Adapt Spoken Pacing',
        detail: 'Select your target Indian language and tone; inspect cultural adaptation notes alongside the localized script.',
      },
      {
        step: '03',
        title: 'Generate Localized Voiceover WAV',
        detail: 'Synthesize the dubbed audio track and refine timing cuts in the multi-track editor.',
      },
    ],
    sampleIds: ['dubbing-hindi', 'telugu-shorts', 'tamil-studio'],
    faqs: [
      {
        question: 'Does AI Dubbing allow editing translated lines before generating voice audio?',
        answer:
          'Yes. You can manually refine every word in the localized target script textarea before generating final speech output.',
      },
      {
        question: 'What audio formats can be uploaded for transcription and dubbing?',
        answer:
          'Supports WAV, MP3, MPEG, WebM, OGG, M4A, AAC, and FLAC uploads up to 10MB, as well as any previously saved studio generation.',
      },
    ],
    relatedPaths: ['/hindi-text-to-speech', '/tamil-text-to-speech', '/telugu-text-to-speech', '/blog/ai-dubbing-localization-for-indian-youtube-channels'],
  },
  {
    id: 'seo_podcast',
    path: '/ai-podcast-generator',
    primaryKeyword: 'AI podcast generator',
    secondaryKeywords: ['Dual-speaker AI podcast', 'AI voice generator India'],
    metaTitle: 'AI Podcast Generator — Dual-Speaker Indian Voices | AUDIOVERSE AI',
    metaDescription:
      'Draft two-speaker Indian podcast scripts, synthesize stereo dialogue with Gemini 3.8 Flash TTS, and master episodes in WAV.',
    h1: 'AI Podcast Generator with Dual-Speaker Indian Voice Dialogue',
    eyebrow: 'AI Podcast Generator',
    leadParagraph:
      'Turn an episode outline or topic into a structured two-host conversation in Hindi, Indian English, Hinglish, or regional Indian languages—rendered through Gemini 3.8 Flash TTS multi-speaker dialogue synthesis.',
    targetStudioView: 'podcast_creator',
    ctaLabel: 'Open Podcast Creator',
    secondaryView: 'editor',
    secondaryCtaLabel: 'Open Episode Editor',
    capabilities: [
      {
        title: 'Structured Two-Host Script Writer',
        detail:
          'Name your hosts (such as Ananya and Aarav), set target duration and language, and generate conversational back-and-forth dialogue.',
      },
      {
        title: 'True Multi-Speaker Gemini Dialogue',
        detail:
          'Each host speaks with an independent voice timbre and distinct style annotation—rendered in a cohesive single audio pass.',
      },
      {
        title: 'Intro Music Bed & Multi-Track Mixing',
        detail:
          'Drop podcast dialogue into the Audio Editor to layer intro chimes, fade curves, and smooth background beds.',
      },
      {
        title: 'Built-In Broadcast DSP Suite',
        detail:
          'Apply studio speech presence EQ, compression, and episode merging using browser-side Web Audio utilities.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Set Episode Topic, Language & Hosts',
        detail: 'Pick your Indian language, tone, and two speaker personas in Podcast Creator.',
      },
      {
        step: '02',
        title: 'Draft & Edit Conversation Script',
        detail: 'Generate speaker-tagged lines via Gemini 4 Hydrogen and customize questions or pauses.',
      },
      {
        step: '03',
        title: 'Synthesize Stereo Dialogue & Master',
        detail: 'Render dual-speaker audio and export clean 24kHz WAV ready for Spotify or YouTube Podcasts.',
      },
    ],
    sampleIds: ['podcast-dual', 'indian-english'],
    faqs: [
      {
        question: 'Can both podcast speakers talk in Hinglish or Indian languages?',
        answer:
          'Yes. Podcast Creator supports Hindi, Indian English, regional Indian languages, and bilingual code-switched dialogue scripts.',
      },
      {
        question: 'How do I add an intro jingle or merge multiple segments?',
        answer:
          'Click Open in Editor on your dialogue track to layer ambient beds, or use Audio Merger to stitch intro, interview, and outro clips.',
      },
    ],
    relatedPaths: ['/hindi-text-to-speech', '/ai-voice-generator-india', '/blog/two-speaker-ai-podcast-workflow-india'],
  },
  {
    id: 'seo_devotional',
    path: '/devotional-audio-generator',
    primaryKeyword: 'Devotional audio generator',
    secondaryKeywords: ['Sanskrit shloka audio', 'Tanpura meditation bed'],
    metaTitle: 'Devotional Audio Generator — Sanskrit & Temple Bells | AUDIOVERSE AI',
    metaDescription:
      'Create respectful Sanskrit shloka narrations, mindfulness invocations, brass temple bells & Tanpura drones for wellness and devotional media.',
    h1: 'Devotional Audio Generator — Peaceful Sanskrit Narration & Sacred Ambience',
    eyebrow: 'Devotional Audio Studio',
    leadParagraph:
      'Craft serene devotional, meditation, and wellness audio experiences. Combine respectful original Sanskrit and Hindi invocations with procedural Web Audio brass temple bells and Sa-Pa Tanpura drones.',
    honestScopeNote:
      'Script AI drafts original meditative prose respectfully without misrepresenting AI text as verbatim ancient scripture unless you supply exact source lines.',
    targetStudioView: 'devotional',
    ctaLabel: 'Open Devotional Studio',
    secondaryView: 'sfx',
    secondaryCtaLabel: 'Synthesize Temple Ambience',
    languageCode: 'sa-IN',
    capabilities: [
      {
        title: 'Serene Shloka & Mindfulness Narration',
        detail:
          'Unhurried vocal direction presets (Kore & Zephyr) crafted for Sanskrit, Hindi, Odia, Bengali, and Tamil devotional reading.',
      },
      {
        title: 'Procedural Tanpura & Brass Temple Bells',
        detail:
          'Generate clean Sa-Pa Tanpura sustains and shimmering harmonic bell strikes mathematically via Web Audio DSP.',
      },
      {
        title: 'Layer Voice Over Sacred Drones',
        detail:
          'Open devotional narration inside the Audio Editor to blend gentle fade-ins and ambient Tanpura beds underneath.',
      },
      {
        title: 'Strict Editorial Integrity',
        detail:
          'Supports exact user-provided Sanskrit or regional prayers, with clear phonetic fallback routing when `sa-IN` requires Hindi phonetic alignment.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Provide Verse or Compose Original Invocation',
        detail: 'Paste a verified shloka in Devanagari/regional script or generate an original mindfulness passage.',
      },
      {
        step: '02',
        title: 'Synthesize Voice & Sacred Bell/Tanpura Bed',
        detail: 'Render serene vocal pacing alongside custom acoustic temple ambience.',
      },
      {
        step: '03',
        title: 'Mix & Export Calm Meditation Master',
        detail: 'Balance vocal presence over the Tanpura bed with slow fade envelopes and save lossless WAV.',
      },
    ],
    sampleIds: ['devotional-bell', 'hindi-news'],
    faqs: [
      {
        question: 'Can I paste exact Sanskrit or regional verses from verified texts?',
        answer:
          'Yes. You can paste exact Devanagari, Odia, Bengali, Tamil, or Telugu lines directly into Devotional Studio for accurate pacing.',
      },
      {
        question: 'How are the temple bells and Tanpura beds produced?',
        answer:
          'Our browser Web Audio synthesizer generates clean harmonic bell partials and continuous Sa-Pa Tanpura drones without stock audio licensing hurdles.',
      },
    ],
    relatedPaths: ['/ai-music-generator-india', '/ai-sound-effects-generator', '/blog/devotional-audio-tanpura-temple-bells-synthesis'],
  },
  {
    id: 'seo_music',
    path: '/ai-music-generator-india',
    primaryKeyword: 'AI music generator India',
    secondaryKeywords: ['Indian classical raga synthesizer', 'Procedural Indian music studio'],
    metaTitle: 'Indian Music & Raga Workbench (Preview) | AUDIOVERSE AI',
    metaDescription:
      'Explore Hindustani & Carnatic Raga sketches, Sambalpuri & Odissi folk palettes, and procedural Web Audio synth tracks in AUDIOVERSE AI.',
    h1: 'Indian Music & Raga Workbench — Classical, Folk & Procedural Soundscapes',
    eyebrow: 'Indian Music Workbench',
    leadParagraph:
      'Design procedural Hindustani and Carnatic Raga harmonic sketches, Tanpura drones, and rhythmic palettes directly in the browser—plus explore Indian instrument categories spanning Sitar, Tabla, Bansuri, Veena, and Odissi folk traditions.',
    honestScopeNote:
      'Transparent capability note: Live cloud neural music generation (Lyria) is configured as a read-only preview in this studio release. Interactive audio here is powered by our procedural Web Audio Raga & Synth Workbench.',
    targetStudioView: 'indian_music',
    ctaLabel: 'Open Indian Music Workbench',
    secondaryView: 'classical_music',
    secondaryCtaLabel: 'Explore Classical Ragas',
    capabilities: [
      {
        title: 'Procedural Raga & Swara Synthesizer',
        detail:
          'Generate browser-rendered Web Audio melodic beds across Raga Yaman, Bhairav, Desh, and Hamsadhwani tonal centers.',
      },
      {
        title: 'Classical, Folk & Modern Indian Taxonomy',
        detail:
          'Browse structured arrangements across Odissi Classical-Folk, Sambalpuri Folk, Bihu, Garba, Hindustani, and Carnatic genres.',
      },
      {
        title: 'Instant Export to Multi-Track Editor',
        detail:
          'Render procedural synth beds straight into the Audio Editor to underscore podcasts, Reels, and devotional narration.',
      },
      {
        title: 'Clear Neural Preview Governance',
        detail:
          'Displays transparent read-only preview status for cloud Lyria music tracks instead of overclaiming unbacked neural stems.',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Select Indian Genre or Classical Raga',
        detail: 'Pick from Classical Ragas, Regional Folk palettes, or Ambient Electronic synth beds.',
      },
      {
        step: '02',
        title: 'Customize Drone & Procedural Synth Parameters',
        detail: 'Adjust tempo, root pitch, and harmonic layering inside the Web Audio workbench.',
      },
      {
        step: '03',
        title: 'Render WAV Bed & Layer Under Speech',
        detail: 'Send synthesized musical beds into the multi-track editor alongside Hindi or regional narration.',
      },
    ],
    sampleIds: ['raga-yaman', 'devotional-bell'],
    faqs: [
      {
        question: 'Does AI Music Generator India generate neural vocals or full commercial songs?',
        answer:
          'No. To remain completely transparent, cloud neural music generation (Lyria) is read-only preview only. Live musical beds on this platform are generated procedurally using our Web Audio Raga & Synth engine.',
      },
      {
        question: 'Can I combine procedural Raga beds with AI voiceovers?',
        answer:
          'Yes. Any procedural musical bed can be sent straight to the Multi-Track Audio Editor and mixed underneath speech or SFX tracks.',
      },
    ],
    relatedPaths: ['/devotional-audio-generator', '/ai-sound-effects-generator', '/indian-language-text-to-speech'],
  },
];

export const BLOG_POSTS: BlogArticleSpec[] = [
  {
    slug: 'indian-language-text-to-speech-production-guide',
    path: '/blog/indian-language-text-to-speech-production-guide',
    title: 'How to Produce Natural Indian Language Text to Speech Across 14 Scripts',
    metaTitle: 'Indian Language Text to Speech Production Guide | AUDIOVERSE AI',
    metaDescription:
      'Step-by-step workflow for natural pronunciation, script hygiene, and 24kHz WAV mastering across 14 Indian languages.',
    category: 'Multilingual TTS',
    publishedAt: '2026-12-10',
    updatedAt: '2026-12-17',
    readMinutes: 6,
    author: 'AUDIOVERSE Editorial Studio',
    excerpt:
      'Learn why punctuation, native Unicode scripts, and intentional code-switching make Indian AI voiceovers sound human instead of robotic.',
    primaryKeyword: 'Indian language text to speech',
    relatedLandingPath: '/indian-language-text-to-speech',
    relatedStudioView: 'tts',
    ctaLabel: 'Try Multilingual TTS',
    sampleId: 'hindi-news',
    sections: [
      {
        heading: '1. Native Unicode Beats Phonetic Guesswork',
        paragraphs: [
          'When generating Indian language text to speech across Hindi, Bengali, Tamil, Telugu, Marathi, or Gujarati, feeding clean native Unicode characters allows Gemini TTS models to distinguish aspirated consonants (क vs ख), retroflex sounds (ट vs त), and long vowels unambiguously.',
          'If your team drafts scripts on a QWERTY keyboard in Romanized Hinglish or regional phonetic spelling, run AUDIOVERSE AI’s built-in Transliteration helper first. It converts conversational words into native script while leaving English brand names untouched.',
        ],
      },
      {
        heading: '2. Punctuation Controls Breath & Broadcast Cadence',
        paragraphs: [
          'Natural voice acting depends on micro-pauses. Using commas for short phrase breaks and Devanagari poorna viram (।) or periods at clause boundaries prevents rushed run-on delivery in news bulletins and educational explainers.',
          'Pairing clear punctuation with specific style instructions—such as "Measured Indian documentary narrator with warm clarity"—yields steadier pacing than generic prompts.',
        ],
      },
      {
        heading: '3. Native Locales vs Phonetic Fallback Routing',
        paragraphs: [
          'AUDIOVERSE AI displays exact engine support upfront across all 14 supported languages. Eleven locales run Verified Native synthesis directly, while Odia, Assamese, and Sanskrit automatically fall back to phonetic routing when regional endpoint flags demand it.',
        ],
      },
    ],
  },
  {
    slug: 'odia-text-to-speech-script-pronunciation-tips',
    path: '/blog/odia-text-to-speech-script-pronunciation-tips',
    title: 'Odia Text to Speech for Educators & Storytellers: Unicode & Pacing Guide',
    metaTitle: 'Odia Text to Speech Pronunciation & Pacing Guide | AUDIOVERSE AI',
    metaDescription:
      'Practical tips for writing crisp Odia (ଓଡ଼ିଆ) scripts for AI storytelling, e-learning lessons, and local Odisha retail ads.',
    category: 'Odia Audio Studio',
    publishedAt: '2026-12-11',
    updatedAt: '2026-12-17',
    readMinutes: 5,
    author: 'AUDIOVERSE Editorial Studio',
    excerpt:
      'How Odisha creators and teachers prepare Odia Unicode scripts, mix English course keywords cleanly, and master 24kHz audio lessons.',
    primaryKeyword: 'Odia text to speech',
    relatedLandingPath: '/odia-text-to-speech',
    relatedStudioView: 'odia',
    ctaLabel: 'Open Odia Studio',
    sampleId: 'odia-story',
    sections: [
      {
        heading: 'Why Dedicated Odia Audio Tooling Matters',
        paragraphs: [
          'Odisha has a thriving ecosystem of school educators, literary narrators, and regional retail businesses who rarely get purpose-built audio tools. Typing clean Odia script (ଓଡ଼ିଆ) paired with appropriate sentence pacing prevents flattened syllable stress.',
        ],
      },
      {
        heading: 'Blending English Terms Inside Odia Lessons',
        paragraphs: [
          'Science lessons, coaching ads, and Bhubaneswar/Cuttack retail announcements naturally mix Odia grammar with English terms such as "Smart Quality" or "Science Module". In AUDIOVERSE AI’s Odia Studio, the Code-Switch assistant formats mixed sentences cleanly so transitions remain smooth.',
        ],
      },
      {
        heading: 'Layering Cultural Ambience Under Odia Stories',
        paragraphs: [
          'After synthesizing an Odia storytelling narration with Charon or Kore, opening the track in the Audio Editor lets you gently duck a procedural Raga or subtle flute/bell bed underneath for podcast-ready warmth.',
        ],
      },
    ],
  },
  {
    slug: 'hindi-english-hinglish-code-switching-voiceovers',
    path: '/blog/hindi-english-hinglish-code-switching-voiceovers',
    title: 'Writing Natural Hinglish Scripts for AI Voice Generators in India',
    metaTitle: 'Writing Natural Hinglish Scripts for Hindi AI Voices | AUDIOVERSE AI',
    metaDescription:
      'Master Hindi-English code-switching punctuation, style prompts, and YouTube narration pacing in Hindi TTS.',
    category: 'Hindi & Hinglish',
    publishedAt: '2026-12-12',
    updatedAt: '2026-12-17',
    readMinutes: 5,
    author: 'AUDIOVERSE Editorial Studio',
    excerpt:
      'Keep Hindi grammar fluid while pronouncing English SaaS, finance, and startup terminology clearly in YouTube explainers and Reels.',
    primaryKeyword: 'Hindi text to speech',
    relatedLandingPath: '/hindi-text-to-speech',
    relatedStudioView: 'hindi_studio',
    ctaLabel: 'Open Hindi Studio',
    sampleId: 'hindi-news',
    sections: [
      {
        heading: 'Avoid Phonetic Spelling for Well-Known English Nouns',
        paragraphs: [
          'Writing "यूट्यूब" or "सॉफ्टवेयर" sometimes works, yet modern Hindi speakers naturally expect standard English articulation for words like "YouTube", "podcast", or "workflow". Keeping core Hindi syntax in Devanagari while leaving crisp English nouns in Latin characters produces natural urban Indian delivery.',
        ],
      },
      {
        heading: 'Choosing the Right Hindi Persona',
        paragraphs: [
          'For explainer hooks and Reels, Puck delivers energetic conversational rhythm. For structured news digests and policy explainers, Kore maintains measured broadcast authority.',
        ],
      },
    ],
  },
  {
    slug: 'two-speaker-ai-podcast-workflow-india',
    path: '/blog/two-speaker-ai-podcast-workflow-india',
    title: 'Building a Bilingual Two-Speaker Indian Podcast Episode in One Studio',
    metaTitle: 'Dual-Speaker AI Podcast Workflow for Indian Creators | AUDIOVERSE AI',
    metaDescription:
      'Turn an outline into a two-host Indian podcast dialogue with independent voices and multi-track WAV mastering.',
    category: 'Podcast Production',
    publishedAt: '2026-12-13',
    updatedAt: '2026-12-17',
    readMinutes: 6,
    author: 'AUDIOVERSE Editorial Studio',
    excerpt:
      'How to structure alternating host lines, assign contrasting timbres, and add clean intro fades using Gemini 3.8 Flash TTS.',
    primaryKeyword: 'AI podcast generator',
    relatedLandingPath: '/ai-podcast-generator',
    relatedStudioView: 'podcast_creator',
    ctaLabel: 'Open Podcast Creator',
    sampleId: 'podcast-dual',
    sections: [
      {
        heading: '1. Keep Speaker Turns Tight and Conversational',
        paragraphs: [
          'Great podcasts sound like curiosity in motion, not back-to-back essays. Keep each speaker turn under 2–3 sentences before handing the question back to your co-host.',
        ],
      },
      {
        heading: '2. Contrast Host Timbres & Speaking Styles',
        paragraphs: [
          'Pairing Kore (poised lead host) with Puck (curious, upbeat co-host) creates natural vocal separation so listeners immediately distinguish voices without visual cues.',
        ],
      },
      {
        heading: '3. Master Transitions in the Browser Audio Editor',
        paragraphs: [
          'Once your dialogue WAV renders, open it in the Audio Editor to trim long openings, apply 0.5s fade envelopes, and merge intro/outro beds cleanly.',
        ],
      },
    ],
  },
  {
    slug: 'devotional-audio-tanpura-temple-bells-synthesis',
    path: '/blog/devotional-audio-tanpura-temple-bells-synthesis',
    title: 'Designing Peaceful Devotional Audio: Sanskrit Invocations, Tanpura & Temple Bells',
    metaTitle: 'Devotional Audio Guide: Sanskrit, Tanpura & Temple Bells | AUDIOVERSE AI',
    metaDescription:
      'Blend serene Sanskrit or regional prayers with procedural Tanpura drones and harmonic temple bell audio in AUDIOVERSE AI.',
    category: 'Devotional & Wellness',
    publishedAt: '2026-12-14',
    updatedAt: '2026-12-17',
    readMinutes: 5,
    author: 'AUDIOVERSE Editorial Studio',
    excerpt:
      'Techniques for calm breath pacing, exact Devanagari verse formatting, and mixing Web Audio temple bells under meditation tracks.',
    primaryKeyword: 'Devotional audio generator',
    relatedLandingPath: '/devotional-audio-generator',
    relatedStudioView: 'devotional',
    ctaLabel: 'Open Devotional Studio',
    sampleId: 'devotional-bell',
    sections: [
      {
        heading: 'Respecting Exact Text & Pronunciation',
        paragraphs: [
          'When working with Sanskrit shlokas or regional bhajans, always supply exact verified script whenever citing traditional verses, and review visarga (ः) and anusvara (ं) placement before synthesis.',
        ],
      },
      {
        heading: 'Combining Voice with Harmonic Drones',
        paragraphs: [
          'Using our Sound Effects Studio or Devotional Ambience presets, render a gentle Sa-Pa Tanpura sustain and brass temple bell ring, then layer your spoken meditation over it inside the Multi-Track Editor at -14dB background gain.',
        ],
      },
    ],
  },
  {
    slug: 'ai-dubbing-localization-for-indian-youtube-channels',
    path: '/blog/ai-dubbing-localization-for-indian-youtube-channels',
    title: 'Localizing YouTube Channels for Tamil, Telugu & Bengali Audiences with AI Dubbing',
    metaTitle: 'AI Dubbing Guide for Indian Regional YouTube Creators | AUDIOVERSE AI',
    metaDescription:
      'Transcribe existing videos, adapt script timing culturally, and produce Tamil, Telugu, Hindi & Bengali dubs cleanly.',
    category: 'AI Dubbing & Localization',
    publishedAt: '2026-12-15',
    updatedAt: '2026-12-17',
    readMinutes: 6,
    author: 'AUDIOVERSE Editorial Studio',
    excerpt:
      'Why adapting spoken pacing outperforms word-for-word translation when taking a creator channel pan-India.',
    primaryKeyword: 'AI dubbing India',
    relatedLandingPath: '/ai-dubbing-india',
    relatedStudioView: 'ai_dubbing',
    ctaLabel: 'Open AI Dubbing Studio',
    sampleId: 'dubbing-hindi',
    sections: [
      {
        heading: 'Why Literal Translation Breaks Video Pacing',
        paragraphs: [
          'Regional Indian languages often express an English sentence with slightly different syllable counts. Translating strictly word-for-word leads to rushed dubbing tracks that drift past video cuts.',
        ],
      },
      {
        heading: 'Transcribe, Adapt, Edit, Then Synthesize',
        paragraphs: [
          'AUDIOVERSE AI extracts accurate timestamps with Gemini 3.5 Transcribe, lets Gemini 4 Hydrogen condense idioms into natural spoken Tamil, Telugu, Hindi, or Bengali, and pauses for your manual review before rendering final 24kHz WAV narration.',
        ],
      },
    ],
  },
];

export const PRIVATE_NOINDEX_PATHS = new Set<string>([
  '/library/projects',
  '/library/favorites',
  '/library/history',
  '/account/credits',
  '/account/subscription',
  '/account/profile',
  '/account/settings',
]);

const STUDIO_PUBLIC_META: Record<
  string,
  { title: string; description: string; h1: string; section: string }
> = {
  '/': {
    title: 'AUDIOVERSE AI — AI Voice Generator India & Audio Studio',
    description:
      'Create realistic Hindi, Odia, Bengali, Tamil, Telugu & Indian English voices, dual-speaker podcasts, sound effects, and 24kHz WAV audio.',
    h1: 'Where Sound Becomes Art.',
    section: 'Workspace',
  },
  '/text-to-speech': {
    title: 'Indian Language Text to Speech Studio | AUDIOVERSE AI',
    description:
      'Synthesize single and dual-speaker speech across 14 Indian languages with Devanagari, Odia, Bengali, Tamil & Telugu support.',
    h1: 'Text to Speech Studio',
    section: 'Workspace',
  },
  '/voice-studio': {
    title: 'Voice Studio & Custom Indian Vocal Personas | AUDIOVERSE AI',
    description:
      'Design custom Indian vocal personas, preview verified speakers, and review consent-first voice cloning governance.',
    h1: 'Voice Studio',
    section: 'Workspace',
  },
  '/music-generator': {
    title: 'Music Generator & Procedural Synth Workbench | AUDIOVERSE AI',
    description:
      'Create procedural Web Audio Raga and ambient musical beds and explore read-only Lyria music generation previews.',
    h1: 'Music Generator',
    section: 'Workspace',
  },
  '/sound-effects': {
    title: 'AI Sound Effects Generator — Web Audio Foley | AUDIOVERSE AI',
    description:
      'Generate custom monsoon rain, temple bells, cricket stadium ambience & cinematic risers from text descriptions.',
    h1: 'Sound Effects Studio',
    section: 'Workspace',
  },
  '/audio-editor': {
    title: 'Browser Multi-Track Audio Editor & WAV Mixer | AUDIOVERSE AI',
    description:
      'Trim waveforms, apply fade envelopes, layer background SFX, and master 24kHz lossless WAV files in the browser.',
    h1: 'Multi-Track Audio Editor',
    section: 'Workspace',
  },
  '/indian/voices': {
    title: 'Indian Voice Library — Regional Studio Catalog | AUDIOVERSE AI',
    description:
      'Browse studio voice presets organized across North, East, South, West, and Northeast India with live audio previews.',
    h1: 'Indian Voice Library',
    section: 'Indian Audio',
  },
  '/indian/hindi': {
    title: 'Hindi Studio — Devanagari & Hinglish Voiceover | AUDIOVERSE AI',
    description:
      'Generate broadcast Hindi and Hinglish speech with Devanagari transliteration and speaker style presets.',
    h1: 'Hindi Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/odia': {
    title: 'Odia Studio — ଓଡ଼ିଆ Storytelling & Ads Voiceover | AUDIOVERSE AI',
    description:
      'Create Odia voiceovers for education, Odisha storytelling, and local business ads with built-in Unicode script helpers.',
    h1: 'Odia Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/bengali': {
    title: 'Bengali Studio — বাংলা Literary & Podcast TTS | AUDIOVERSE AI',
    description:
      'Synthesize expressive Bengali voiceovers for audiobooks, poetry, news briefings, and cultural storytelling.',
    h1: 'Bengali Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/tamil': {
    title: 'Tamil Studio — தமிழ் Education & Commercial TTS | AUDIOVERSE AI',
    description:
      'Generate articulate Tamil narration for e-learning lessons, retail advertisements, and cinema promos.',
    h1: 'Tamil Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/telugu': {
    title: 'Telugu Studio — తెలుగు Shorts & Storytelling TTS | AUDIOVERSE AI',
    description:
      'Create natural Telugu voiceovers tuned for YouTube Shorts, Reels, and inspirational narration.',
    h1: 'Telugu Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/punjabi': {
    title: 'Punjabi Studio — ਪੰਜਾਬੀ Promo & Gurmukhi TTS | AUDIOVERSE AI',
    description:
      'Synthesize energetic Punjabi announcements and Gurmukhi voiceovers for music drops, retail, and events.',
    h1: 'Punjabi Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/marathi': {
    title: 'Marathi Studio — मराठी Podcast & FM Narration | AUDIOVERSE AI',
    description:
      'Produce warm Marathi podcasts, educational narration, and commercial FM spots in 24kHz WAV.',
    h1: 'Marathi Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/folk-music': {
    title: 'Indian Folk Music Workbench — Odissi, Sambalpuri & Bihu | AUDIOVERSE AI',
    description:
      'Explore procedural folk palettes and regional Indian rhythm sketches for Sambalpuri, Odissi, Garba, and Bihu.',
    h1: 'Indian Folk Music',
    section: 'Indian Audio',
  },
  '/indian/devotional': {
    title: 'Devotional Audio Studio — Sanskrit Shlokas & Mantras | AUDIOVERSE AI',
    description:
      'Create calm Sanskrit and Hindi meditation invocations alongside brass temple bell and Tanpura beds.',
    h1: 'Devotional Audio Studio',
    section: 'Indian Audio',
  },
  '/indian/classical-music': {
    title: 'Indian Classical Music — Hindustani & Carnatic Ragas | AUDIOVERSE AI',
    description:
      'Compose procedural Hindustani and Carnatic Raga harmonic drones and swara sketches directly in your browser.',
    h1: 'Classical Music Workbench',
    section: 'Indian Audio',
  },
  '/tools/podcast-creator': {
    title: 'Podcast Creator — Two-Speaker AI Script & Audio | AUDIOVERSE AI',
    description:
      'Draft dual-host Indian podcast episodes and synthesize balanced two-speaker dialogue audio.',
    h1: 'Podcast Creator',
    section: 'Creative Tools',
  },
  '/tools/audiobook-generator': {
    title: 'Audiobook Generator — Literary Voiceover Studio | AUDIOVERSE AI',
    description:
      'Polish chapter narration and synthesize expressive audiobook prose across English and Indian languages.',
    h1: 'Audiobook Generator',
    section: 'Creative Tools',
  },
  '/tools/youtube-voiceover': {
    title: 'YouTube Voiceover Generator — Retention Hooks & TTS | AUDIOVERSE AI',
    description:
      'Write crisp 5-second YouTube opening hooks and synthesize broadcast voiceovers ready for editing.',
    h1: 'YouTube Voiceover',
    section: 'Creative Tools',
  },
  '/tools/reels-audio': {
    title: 'Reels & Shorts Audio Creator — Fast Indian Voiceovers | AUDIOVERSE AI',
    description:
      'Generate punchy 15–45 second voiceovers for Instagram Reels and YouTube Shorts in Hindi, Telugu, Tamil & English.',
    h1: 'Reels Audio Creator',
    section: 'Creative Tools',
  },
  '/tools/audio-translator': {
    title: 'Audio Translator — 14 Indian Languages | AUDIOVERSE AI',
    description:
      'Translate audio transcripts or written scripts across 14 Indian languages with natural synthesized voice output.',
    h1: 'Audio Translator',
    section: 'Creative Tools',
  },
  '/tools/ai-dubbing': {
    title: 'AI Dubbing — Transcribe, Adapt & Dub Audio | AUDIOVERSE AI',
    description:
      'Transcribe uploaded audio clips, culturally adapt pacing, and synthesize localized Indian-language dubs.',
    h1: 'AI Dubbing',
    section: 'Creative Tools',
  },
  '/tools/speech-enhancer': {
    title: 'Speech Enhancer — Broadcast EQ & Warmth DSP | AUDIOVERSE AI',
    description:
      'Enhance speech clarity, add broadcast warmth, and normalize WAV levels directly in your browser.',
    h1: 'Speech Enhancer',
    section: 'Creative Tools',
  },
  '/tools/noise-remover': {
    title: 'Noise Remover — Browser Hum & Hiss Cleanup | AUDIOVERSE AI',
    description:
      'Reduce background hum and hiss from voice recordings using client-side Web Audio DSP filtering.',
    h1: 'Noise Remover',
    section: 'Creative Tools',
  },
  '/tools/voice-changer': {
    title: 'Voice Changer — Pitch & Formant Shifter | AUDIOVERSE AI',
    description:
      'Transform pitch, formant timbre, and acoustic space on voice clips with zero upload latency.',
    h1: 'Voice Changer',
    section: 'Creative Tools',
  },
  '/tools/voice-isolator': {
    title: 'Voice Isolator — Center Vocal Extraction | AUDIOVERSE AI',
    description:
      'Isolate center-channel spoken vocals and speech frequencies directly inside your browser.',
    h1: 'Voice Isolator',
    section: 'Creative Tools',
  },
  '/tools/audio-transcription': {
    title: 'Audio Transcription — Multilingual Speech to Text | AUDIOVERSE AI',
    description:
      'Transcribe speech recordings with optional timestamps across Indian and global languages using Gemini 3.5 Transcribe.',
    h1: 'Audio Transcription',
    section: 'Creative Tools',
  },
  '/tools/audio-merger': {
    title: 'Audio Merger — Stitch & Crossfade WAV Tracks | AUDIOVERSE AI',
    description:
      'Combine multiple audio clips with clean crossfades and download a single unified WAV master.',
    h1: 'Audio Merger',
    section: 'Creative Tools',
  },
  '/tools/audio-converter': {
    title: 'Audio Converter — Sample Rate & Mono/Stereo WAV | AUDIOVERSE AI',
    description:
      'Resample audio files and convert channels cleanly to lossless studio WAV inside your browser.',
    h1: 'Audio Converter',
    section: 'Creative Tools',
  },
  '/library/discover': {
    title: 'Discover Indian Audio Studios & Guides | AUDIOVERSE AI',
    description:
      'Explore dedicated landing guides, regional voices, devotional audio, and audio engineering tools.',
    h1: 'Discover AUDIOVERSE AI',
    section: 'Library',
  },
  '/library/templates': {
    title: 'Creator Script Templates — Hindi, Odia, Tamil & Telugu | AUDIOVERSE AI',
    description:
      'Start faster with 10 ready-to-generate scripts across YouTube, podcasts, Odia EdTech, and festival greetings.',
    h1: 'Creator Templates',
    section: 'Library',
  },
  '/account/help': {
    title: 'Help, Languages & Studio Documentation | AUDIOVERSE AI',
    description:
      'Review supported Indian languages, phonetic fallback notes, and keyboard shortcuts in AUDIOVERSE AI.',
    h1: 'Help and Support',
    section: 'Account',
  },
  '/blog': {
    title: 'AUDIOVERSE AI Blog — Indian Voice & Audio Tutorials',
    description:
      'Practical tutorials on Hindi, Odia, Tamil & Telugu text-to-speech, two-speaker podcasts, AI dubbing, and devotional audio.',
    h1: 'AUDIOVERSE AI Editorial Blog',
    section: 'Editorial Blog',
  },
};

export function findSeoLandingByPath(pathname: string): SeoLandingPageSpec | undefined {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return SEO_LANDING_PAGES.find((p) => p.path === clean);
}

export function findBlogPostByPath(pathname: string): BlogArticleSpec | undefined {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return BLOG_POSTS.find((p) => p.path === clean);
}

export function getAudioSamplesByIds(ids: string[]): AudioSampleAsset[] {
  return ids
    .map((id) => AUDIO_SAMPLES.find((s) => s.id === id))
    .filter((s): s is AudioSampleAsset => Boolean(s));
}

export function getPublicSitemapPaths(): Array<{
  path: string;
  priority: string;
  changefreq: string;
  lastmod: string;
}> {
  const entries: Array<{ path: string; priority: string; changefreq: string; lastmod: string }> = [
    { path: '/', priority: '1.0', changefreq: 'weekly', lastmod: '2026-12-17' },
  ];

  for (const page of SEO_LANDING_PAGES) {
    entries.push({
      path: page.path,
      priority: '0.9',
      changefreq: 'weekly',
      lastmod: '2026-12-17',
    });
  }

  entries.push({
    path: '/blog',
    priority: '0.85',
    changefreq: 'weekly',
    lastmod: '2026-12-17',
  });

  for (const post of BLOG_POSTS) {
    entries.push({
      path: post.path,
      priority: '0.8',
      changefreq: 'monthly',
      lastmod: post.updatedAt,
    });
  }

  for (const pathKey of Object.keys(STUDIO_PUBLIC_META)) {
    if (pathKey === '/' || pathKey === '/blog') continue;
    entries.push({
      path: pathKey,
      priority: '0.7',
      changefreq: 'monthly',
      lastmod: '2026-12-17',
    });
  }

  return entries;
}

export interface ResolvedRouteSeoMetadata {
  title: string;
  description: string;
  canonicalPath: string;
  canonicalUrl: string;
  robots: 'index, follow' | 'noindex, nofollow';
  ogType: 'website' | 'article';
  ogImageUrl: string;
  h1: string;
  intro: string;
  keywords: string[];
  samples: AudioSampleAsset[];
  faqs: SeoFaqItem[];
  internalLinks: Array<{ href: string; label: string }>;
  jsonLdPayloads: Record<string, unknown>[];
}

export function getRouteSeoMetadata(
  pathname: string,
  canonicalOrigin: string,
): ResolvedRouteSeoMetadata {
  const cleanOrigin = canonicalOrigin.replace(/\/+$/, '');
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const isPrivate = PRIVATE_NOINDEX_PATHS.has(cleanPath);
  const ogImageUrl = `${cleanOrigin}/pwa-512x512.png`;

  const organizationLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'AUDIOVERSE AI',
    url: cleanOrigin,
    logo: `${cleanOrigin}/pwa-512x512.png`,
    description:
      'Multilingual AI audio creation studio built for 14 Indian languages, regional voiceovers, podcasts, dubbing, and browser sound design.',
  };

  const websiteLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'AUDIOVERSE AI',
    url: cleanOrigin,
    inLanguage: ['en-IN', 'hi-IN', 'or-IN', 'bn-IN', 'ta-IN', 'te-IN'],
  };

  const softwareAppLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'AUDIOVERSE AI',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web Browser',
    url: `${cleanOrigin}${cleanPath}`,
    description:
      'AI voice generator India supporting 14 Indian languages via Gemini TTS, audio dubbing, transcription, Web Audio SFX synthesis, and multi-track WAV mastering.',
    featureList: [
      '14 Indian languages text to speech',
      'Dual-speaker podcast dialogue synthesis',
      'Audio transcription and multilingual translation',
      'Web Audio acoustic sound effects generator',
      'Browser multi-track waveform editor and 24kHz WAV export',
    ],
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
    },
  };

  const landing = findSeoLandingByPath(cleanPath);
  if (landing) {
    const samples = getAudioSamplesByIds(landing.sampleIds);
    const jsonLd: Record<string, unknown>[] = [
      organizationLd,
      softwareAppLd,
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'AUDIOVERSE AI', item: `${cleanOrigin}/` },
          { '@type': 'ListItem', position: 2, name: landing.h1, item: `${cleanOrigin}${landing.path}` },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: landing.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      },
      ...samples.map((s) => ({
        '@context': 'https://schema.org',
        '@type': 'AudioObject',
        name: s.title,
        description: s.alt,
        contentUrl: `${cleanOrigin}${s.src}`,
        encodingFormat: 'audio/wav',
        inLanguage: s.languageCode,
        duration: `PT${Math.max(1, Math.round(s.durationSec))}S`,
      })),
    ];

    return {
      title: landing.metaTitle,
      description: landing.metaDescription,
      canonicalPath: landing.path,
      canonicalUrl: `${cleanOrigin}${landing.path}`,
      robots: 'index, follow',
      ogType: 'website',
      ogImageUrl,
      h1: landing.h1,
      intro: landing.leadParagraph,
      keywords: [landing.primaryKeyword, ...landing.secondaryKeywords],
      samples,
      faqs: landing.faqs,
      internalLinks: landing.relatedPaths.map((p) => {
        const relLanding = findSeoLandingByPath(p);
        const relPost = findBlogPostByPath(p);
        return {
          href: p,
          label: relLanding?.primaryKeyword || relPost?.title || p,
        };
      }),
      jsonLdPayloads: jsonLd,
    };
  }

  const blogPost = findBlogPostByPath(cleanPath);
  if (blogPost) {
    const sample = blogPost.sampleId ? getAudioSamplesByIds([blogPost.sampleId]) : [];
    return {
      title: blogPost.metaTitle,
      description: blogPost.metaDescription,
      canonicalPath: blogPost.path,
      canonicalUrl: `${cleanOrigin}${blogPost.path}`,
      robots: 'index, follow',
      ogType: 'article',
      ogImageUrl,
      h1: blogPost.title,
      intro: blogPost.excerpt,
      keywords: [blogPost.primaryKeyword, blogPost.category, 'AUDIOVERSE AI'],
      samples: sample,
      faqs: [],
      internalLinks: [
        { href: '/blog', label: 'All AUDIOVERSE AI Guides' },
        { href: blogPost.relatedLandingPath, label: blogPost.primaryKeyword },
      ],
      jsonLdPayloads: [
        organizationLd,
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: blogPost.title,
          description: blogPost.metaDescription,
          datePublished: blogPost.publishedAt,
          dateModified: blogPost.updatedAt,
          author: {
            '@type': 'Organization',
            name: blogPost.author,
          },
          publisher: {
            '@type': 'Organization',
            name: 'AUDIOVERSE AI',
            logo: {
              '@type': 'ImageObject',
              url: `${cleanOrigin}/pwa-512x512.png`,
            },
          },
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': `${cleanOrigin}${blogPost.path}`,
          },
        },
      ],
    };
  }

  if (isPrivate) {
    return {
      title: 'Workspace Account & Library | AUDIOVERSE AI',
      description: 'Authenticated AUDIOVERSE AI studio workspace and personal generation library.',
      canonicalPath: cleanPath,
      canonicalUrl: `${cleanOrigin}${cleanPath}`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImageUrl,
      h1: 'Creator Studio Workspace',
      intro: 'Private authenticated studio workspace.',
      keywords: [],
      samples: [],
      faqs: [],
      internalLinks: [{ href: '/', label: 'AUDIOVERSE AI Home' }],
      jsonLdPayloads: [organizationLd],
    };
  }

  const publicStudio = STUDIO_PUBLIC_META[cleanPath] ?? STUDIO_PUBLIC_META['/'];
  const effectivePath = STUDIO_PUBLIC_META[cleanPath] ? cleanPath : '/';
  const homeSamples =
    effectivePath === '/'
      ? getAudioSamplesByIds(['hindi-news', 'odia-story', 'podcast-dual', 'devotional-bell'])
      : [];

  return {
    title: publicStudio.title,
    description: publicStudio.description,
    canonicalPath: effectivePath,
    canonicalUrl: `${cleanOrigin}${effectivePath}`,
    robots: 'index, follow',
    ogType: 'website',
    ogImageUrl,
    h1: publicStudio.h1,
    intro: publicStudio.description,
    keywords: [
      'AI voice generator India',
      'Indian language text to speech',
      'Hindi text to speech',
      'Odia text to speech',
      'AI audio generator',
    ],
    samples: homeSamples,
    faqs: [],
    internalLinks:
      effectivePath === '/'
        ? [
            { href: '/ai-voice-generator-india', label: 'AI Voice Generator India' },
            { href: '/indian-language-text-to-speech', label: '14 Indian Languages TTS' },
            { href: '/hindi-text-to-speech', label: 'Hindi Text to Speech' },
            { href: '/odia-text-to-speech', label: 'Odia Text to Speech' },
            { href: '/blog', label: 'Audio Production Blog' },
          ]
        : [
            { href: '/ai-voice-generator-india', label: 'AI Voice Generator India' },
            { href: '/blog', label: 'Editorial Blog' },
          ],
    jsonLdPayloads:
      effectivePath === '/'
        ? [organizationLd, websiteLd, softwareAppLd]
        : [organizationLd, softwareAppLd],
  };
}

export { LANGUAGES };
