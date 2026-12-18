import { useEffect, useState } from 'react';
import { Languages, Loader2, Mic, Sparkles } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { decodeBase64Audio, renderSpeedPitchWav } from '../lib/audio-dsp';
import { countGraphemes } from '../lib/byok';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  INDIAN_VOICE_STYLES,
  VOICE_PRESETS,
  type GenerationRecord,
  type ProjectRecord,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
} from '../types/studio';

export type RegionalLanguageStudioId =
  | 'hindi_studio'
  | 'bengali_studio'
  | 'tamil_studio'
  | 'telugu_studio'
  | 'punjabi_studio'
  | 'marathi_studio';

interface RegionalConfig {
  languageCode: string;
  title: string;
  eyebrow: string;
  nativeName: string;
  scriptName: string;
  description: string;
  defaultVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  presets: Array<{ label: string; styleId: string; text: string }>;
}

const REGIONAL_CONFIGS: Record<RegionalLanguageStudioId, RegionalConfig> = {
  hindi_studio: {
    languageCode: 'hi-IN',
    title: 'Hindi Studio',
    eyebrow: 'हिन्दी · Devanagari & Hinglish',
    nativeName: 'हिन्दी',
    scriptName: 'Devanagari',
    description:
      'Studio Hindi narration with natural Devanagari pronunciation, Hinglish code-switching, and broadcast styles.',
    defaultVoice: 'Kore',
    presets: [
      {
        label: 'News Bulletin',
        styleId: 'news_anchor',
        text: 'नमस्कार, AUDIOVERSE AI समाचार बुलेटिन में आपका स्वागत है। आज तकनीक और डिजिटल इंडिया की प्रमुख खबरों पर एक नज़र डालते हैं।',
      },
      {
        label: 'Hinglish Explainer',
        styleId: 'conversational',
        text: 'आज के video में हम सीखेंगे कि AI Audio Studio कैसे आपकी YouTube और Podcast workflow को पहले से कहीं ज्यादा fast और professional बना सकता है।',
      },
      {
        label: 'Storytelling',
        styleId: 'storyteller',
        text: 'शाम के धुंधले प्रकाश में जब पहाड़ों से ठंडी हवा चली, तब पुरानी हवेली के दरवाज़े पर एक अनजानी दस्तक सुनाई दी।',
      },
      {
        label: 'Brand Promo',
        styleId: 'advertisement',
        text: 'इस त्योहार के मौसम में अपने परिवार के साथ खुशियाँ बाँटिए—शहर के सबसे विश्वसनीय ब्रांड की ओर से विशेष festive offers अब लाइव हैं!',
      },
    ],
  },
  bengali_studio: {
    languageCode: 'bn-IN',
    title: 'Bengali Studio',
    eyebrow: 'বাংলা · East India Studio',
    nativeName: 'বাংলা',
    scriptName: 'Bengali',
    description:
      'Expressive Bengali audio creation for literary storytelling, cultural documentaries, news, and festive ads.',
    defaultVoice: 'Charon',
    presets: [
      {
        label: 'Literary Story',
        styleId: 'storyteller',
        text: 'বর্ষার সন্ধ্যায় গঙ্গার ঘাটে তখন মৃদু বাতাস বইছে। পুরনো সেই চিঠির ভাঁজে লুকিয়ে ছিল এক অজানা গল্প।',
      },
      {
        label: 'News Anchor',
        styleId: 'news_anchor',
        text: 'নমস্কার, অডিওভার্স বাংলার আজকের বিশেষ বুলেটিনে আপনাদের স্বাগত। শুরু করছি আজকের প্রধান শিরোনাম।',
      },
      {
        label: 'Education Lesson',
        styleId: 'teacher',
        text: 'আজ আমরা বিজ্ঞান ও পরিবেশের ভারসাম্য রক্ষায় আধুনিক প্রযুক্তির ভূমিকা নিয়ে সহজ ভাষায় আলোচনা করব।',
      },
    ],
  },
  tamil_studio: {
    languageCode: 'ta-IN',
    title: 'Tamil Studio',
    eyebrow: 'தமிழ் · South India Studio',
    nativeName: 'தமிழ்',
    scriptName: 'Tamil',
    description:
      'Articulate Tamil narration tailored for e-learning modules, cinema promotions, radio spots, and cultural stories.',
    defaultVoice: 'Zephyr',
    presets: [
      {
        label: 'Festive Commercial',
        styleId: 'advertisement',
        text: 'வணக்கம் சென்னை! இந்தப் பண்டிகைக் காலத்தில் உங்கள் குடும்பத்துடன் கொண்டாட சிறப்பு தள்ளுபடிகள் இப்போது ஆரம்பம்!',
      },
      {
        label: 'Education Module',
        styleId: 'teacher',
        text: 'அன்பார்ந்த மாணவர்களே, இன்று நாம் கணினி அறிவியல் மற்றும் செயற்கை நுண்ணறிவின் அடிப்படைகளைத் தெளிவாகக் கற்றுக்கொள்வோம்.',
      },
      {
        label: 'Documentary',
        styleId: 'documentary',
        text: 'தென்னிந்தியாவின் பழமையான கோயில்களும் கலைச் சிற்பங்களும் காலத்தைக் கடந்து நம் பாரம்பரியத்தைப் பறைசாற்றுகின்றன.',
      },
    ],
  },
  telugu_studio: {
    languageCode: 'te-IN',
    title: 'Telugu Studio',
    eyebrow: 'తెలుగు · South India Studio',
    nativeName: 'తెలుగు',
    scriptName: 'Telugu',
    description:
      'Crisp Telugu voice generation for motivational Shorts, cinema trailers, educational lessons, and regional podcasts.',
    defaultVoice: 'Puck',
    presets: [
      {
        label: 'Motivational Short',
        styleId: 'storyteller',
        text: 'ప్రతి పెద్ద విజయానికి ఒక చిన్న అడుగు అవసరం. ఈ రోజు మీరు తీసుకునే నిర్ణయమే మీ రేపటి భవిష్యత్తును నిర్మిస్తుంది.',
      },
      {
        label: 'News Read',
        styleId: 'news_anchor',
        text: 'నమస్కారం, ఈ రోజు ముఖ్య వార్తలకు స్వాగతం. రాష్ట్రవ్యాప్తంగా డిజిటల్ ఆడియో క్రియేషన్ వేగంగా విస్తరిస్తోంది.',
      },
      {
        label: 'Business Presenter',
        styleId: 'business',
        text: 'హైదరాబాద్ మరియు విశాఖపట్నంలోని క్రియేటర్ల కోసం ప్రత్యేక బహుభాషా ఆడియో స్టూడియో ఇప్పుడు అందుబాటులో ఉంది.',
      },
    ],
  },
  punjabi_studio: {
    languageCode: 'pa-IN',
    title: 'Punjabi Studio',
    eyebrow: 'ਪੰਜਾਬੀ · North India Studio',
    nativeName: 'ਪੰਜਾਬੀ',
    scriptName: 'Gurmukhi',
    description:
      'Vibrant Punjabi voiceovers in Gurmukhi script for music drops, festival promos, radio shows, and stories.',
    defaultVoice: 'Puck',
    presets: [
      {
        label: 'Festival Promo',
        styleId: 'advertisement',
        text: 'ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਦੋਸਤੋ! ਇਸ ਵੀਕੈਂਡ ਸ਼ਹਿਰ ਦੇ ਸਭ ਤੋਂ ਵੱਡੇ ਫੈਸਟੀਵਲ ਵਿੱਚ ਆਓ ਤੇ ਖੁਸ਼ੀਆਂ ਦਾ ਜਸ਼ਨ ਮਨਾਓ!',
      },
      {
        label: 'Radio Show Intro',
        styleId: 'radio',
        text: 'ਸੁਣਨ ਵਾਲਿਆਂ ਨੂੰ ਪਿਆਰ ਭਰੀ ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਸੀਂ ਸੁਣ ਰਹੇ ਹੋ AUDIOVERSE FM ਤੇ ਅੱਜ ਦਾ ਖ਼ਾਸ ਸੰਗੀਤ ਸਫ਼ਰ।',
      },
      {
        label: 'Story Narration',
        styleId: 'storyteller',
        text: 'ਪੰਜਾਬ ਦੇ ਪਿੰਡਾਂ ਦੀ ਮਿੱਟੀ ਵਿੱਚ ਵੱਸਦੀਆਂ ਲੋਕ ਕਥਾਵਾਂ ਅੱਜ ਵੀ ਹਰ ਦਿਲ ਨੂੰ ਛੂਹ ਜਾਂਦੀਆਂ ਹਨ।',
      },
    ],
  },
  marathi_studio: {
    languageCode: 'mr-IN',
    title: 'Marathi Studio',
    eyebrow: 'मराठी · West India Studio',
    nativeName: 'मराठी',
    scriptName: 'Devanagari',
    description:
      'Warm Marathi voice synthesis for podcasts, audiobooks, educational explainers, and brand announcements.',
    defaultVoice: 'Puck',
    presets: [
      {
        label: 'Podcast Opener',
        styleId: 'radio',
        text: 'नमस्कार श्रोतेहो, स्वागत आहे तुमच्या आवडत्या मराठी पॉडकास्टमध्ये, जिथे आपण भेटतो नव्या कल्पना आणि प्रेरणादायी प्रवासांना!',
      },
      {
        label: 'Education Lesson',
        styleId: 'teacher',
        text: 'नमस्कार विद्यार्थ्यांनो, आजच्या सत्रात आपण विज्ञान आणि पर्यावरणाचा समतोल कसा राखावा हे सोप्या भाषेत समजून घेऊया.',
      },
      {
        label: 'Documentary',
        styleId: 'documentary',
        text: 'सह्याद्रीच्या दऱ्याखोऱ्यांमध्ये वसलेले गड-किल्ले आजही महाराष्ट्राच्या समृद्ध इतिहासाची साक्ष देतात.',
      },
    ],
  },
};

interface RegionalStudioViewProps {
  studioId: RegionalLanguageStudioId;
  isAuthenticated: boolean;
  projects: ProjectRecord[];
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
  onOpenConnections?: () => void;
  onGenerationCreated: (gen: GenerationRecord) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

export function RegionalStudioView({
  studioId,
  isAuthenticated,
  projects,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: RegionalStudioViewProps) {
  const config = REGIONAL_CONFIGS[studioId];
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');
  const [text, setText] = useState(config.presets[0].text);
  const [styleId, setStyleId] = useState(config.presets[0].styleId);
  const [voice, setVoice] = useState<string>(config.defaultVoice);
  const [projectId, setProjectId] = useState('');
  const [speed, setSpeed] = useState(1.0);
  const [pitch, setPitch] = useState(0);

  const [isPreparing, setIsPreparing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [rawAudio, setRawAudio] = useState('');
  const [processedAudio, setProcessedAudio] = useState('');
  const [durationSec, setDurationSec] = useState(0);

  useEffect(() => {
    setText(config.presets[0].text);
    setStyleId(config.presets[0].styleId);
    setVoice(config.defaultVoice);
    setErrorMessage('');
    setRawAudio('');
    setProcessedAudio('');
    setDurationSec(0);
  }, [studioId, config]);

  useEffect(() => {
    if (!rawAudio) return;
    let cancelled = false;
    const apply = async () => {
      try {
        if (Math.abs(speed - 1.0) < 0.01 && pitch === 0) {
          const buf = await decodeBase64Audio(rawAudio);
          if (cancelled) return;
          setProcessedAudio(rawAudio);
          setDurationSec(Math.round(buf.duration * 10) / 10);
        } else {
          const res = await renderSpeedPitchWav(rawAudio, speed, pitch);
          if (cancelled) return;
          setProcessedAudio(res.audioBase64);
          setDurationSec(res.durationSec);
        }
      } catch {
        // ignore decode error
      }
    };
    void apply();
    return () => {
      cancelled = true;
    };
  }, [rawAudio, speed, pitch]);

  const handlePrepare = async (action: 'transliterate' | 'code_switch') => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (text.trim().length < 2) {
      onToast('error', `Enter text first to prepare ${config.title} script.`);
      return;
    }
    setIsPreparing(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/script/prepare', {
        method: 'POST',
        body: JSON.stringify({
          text: text.trim(),
          targetLanguage: config.languageCode,
          action,
          provider: selectedProvider && selectedProvider !== 'elevenlabs' ? selectedProvider : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to prepare script.');
      setText(json.resultText);
      onToast('info', json.notes || `${config.title} script prepared.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Script preparation failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsPreparing(false);
    }
  };

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (text.trim().length < 2) {
      onToast('error', 'Please enter script text first.');
      return;
    }
    setIsGenerating(true);
    setErrorMessage('');
    try {
      const styleObj = INDIAN_VOICE_STYLES.find((s) => s.id === styleId);
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          title: `${config.title} — ${styleObj?.label ?? 'Narration'}`,
          text: text.trim(),
          voice,
          language: config.languageCode,
          stylePrompt:
            styleObj?.prompt ?? `Natural ${config.title} voice with clear ${config.nativeName} diction`,
          projectId: projectId ? Number(projectId) : null,
          analyticsCategory: 'Indian Voice Studio',
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `${config.title} synthesis failed.`);
      onGenerationCreated(json.generation);
      setRawAudio(json.generation.audioBase64);
      onToast('success', `${config.title} narration generated and saved.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : `${config.title} synthesis failed.`;
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          {config.eyebrow}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          {config.title}
        </h1>
        <p className="text-sm text-[#777783] mt-1">{config.description}</p>
      </div>

      <ProviderSelectorBar
        capability="tts"
        selectedProvider={selectedProvider}
        selectedModel={selectedModel}
        onChangeProvider={setSelectedProvider}
        onChangeModel={setSelectedModel}
        connections={providerConnections}
        preferences={providerPreferences}
        isAuthenticated={isAuthenticated}
        onOpenConnections={onOpenConnections}
        onSignIn={onRequireAuth}
      />

      {/* Starter Script Presets */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {config.presets.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setText(preset.text);
              setStyleId(preset.styleId);
            }}
            className="text-left rounded-2xl bg-white border border-[#ECECF1] hover:border-[#8175C9] p-4 transition-all luxury-shadow"
          >
            <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
              Starter Preset
            </span>
            <p className="text-sm font-medium text-[#252432] mt-1">{preset.label}</p>
            <p className="text-xs text-[#777783] mt-1 line-clamp-2">{preset.text}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 space-y-5 sm:space-y-6">
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 luxury-shadow">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Delivery Style
                </label>
                <select
                  value={styleId}
                  onChange={(e) => setStyleId(e.target.value)}
                  className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
                >
                  {INDIAN_VOICE_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Save to Project
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
                >
                  <option value="">History only</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                  {config.scriptName} Script / Romanized Input
                </label>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <button
                    type="button"
                    disabled={isPreparing}
                    onClick={() => handlePrepare('transliterate')}
                    className="min-h-[36px] text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1 disabled:opacity-50"
                  >
                    <Languages className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Romanized → {config.nativeName}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPreparing}
                    onClick={() => handlePrepare('code_switch')}
                    className="min-h-[36px] text-xs font-medium text-[#B99A70] hover:text-[#9C7F58] flex items-center gap-1 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Polish Mixed Script</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={4000}
                className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-3.5 sm:p-4 text-[15px] text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
              />
            </div>

            {errorMessage && (
              <div className="rounded-xl bg-[#FDF4F5] border border-[#C84655]/30 px-4 py-3 text-xs text-[#C84655]">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECECF1]">
              <span className="text-xs font-mono-tabular text-[#777783]">
                Locale: {config.languageCode} · {countGraphemes(text)} graphemes
              </span>
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerate}
                className="min-h-[44px] sm:min-h-0 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" strokeWidth={1.75} />
                    <span>Generate {config.title} Audio</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <LuxuryAudioPlayer
            title={`${config.title} Output`}
            subtitle={
              processedAudio
                ? `${voice} · ${config.languageCode} · ${durationSec}s`
                : `Click Generate ${config.title} Audio to synthesize speech`
            }
            audioBase64={processedAudio}
            durationSec={durationSec}
            downloadName={studioId}
            onOpenInEditor={onOpenInEditor}
          />
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Voice & Mastering
            </p>
            <h2 className="text-base font-semibold text-[#252432] mt-0.5">
              Speaker & Cadence
            </h2>
          </div>

          <div className="space-y-2">
            {VOICE_PRESETS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVoice(v.voiceKey)}
                className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-colors ${
                  voice === v.voiceKey
                    ? 'bg-[#F0EDFA] border-[#8175C9] text-[#252432]'
                    : 'bg-white border-[#ECECF1] text-[#252432] hover:border-[#B6A8E8]'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{v.name}</span>
                  <span className="text-[#777783]">{v.gender}</span>
                </div>
                <p className="text-[11px] text-[#777783] mt-0.5">{v.specialty}</p>
              </button>
            ))}
          </div>

          <div className="space-y-3 pt-3 border-t border-[#ECECF1]">
            <div className="flex justify-between text-xs">
              <span className="text-[#777783]">Speaking Speed</span>
              <span className="font-mono-tabular font-medium text-[#252432]">
                {speed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.8}
              max={1.3}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="studio-slider w-full"
            />

            <div className="flex justify-between text-xs pt-1">
              <span className="text-[#777783]">Pitch Shift</span>
              <span className="font-mono-tabular font-medium text-[#252432]">
                {pitch >= 0 ? `+${pitch}` : pitch} st
              </span>
            </div>
            <input
              type="range"
              min={-5}
              max={5}
              step={1}
              value={pitch}
              onChange={(e) => setPitch(Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
