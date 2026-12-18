import { useEffect, useState } from 'react';
import {
  Bell,
  Info,
  Loader2,
  Mic,
  Sparkles,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  renderProceduralMusicSketch,
  renderSfxRecipeToWav,
} from '../lib/audio-dsp';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  LANGUAGES,
  VOICE_PRESETS,
  type GenerationRecord,
  type ProjectRecord,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
  type SfxSynthesisRecipe,
} from '../types/studio';

interface DevotionalStudioViewProps {
  isAuthenticated: boolean;
  projects: ProjectRecord[];
  initialScript?: string;
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
  onOpenConnections?: () => void;
  onGenerationCreated: (gen: GenerationRecord) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

const DEVOTIONAL_MODES = [
  { id: 'shloka', label: 'Sanskrit Shloka Narration', style: 'Reverent, rhythmic Sanskrit recitation with calm breathing pauses' },
  { id: 'mantra', label: 'Mantra & Meditation Chant', style: 'Deep, grounded, slow meditative chant cadence' },
  { id: 'story', label: 'Spiritual Storytelling', style: 'Warm, inspiring Indian spiritual narrative voice' },
  { id: 'bhajan', label: 'Bhajan / Kirtan Spoken Verse', style: 'Devotional lyrical cadence suited for bhajan intros and spoken verses' },
  { id: 'aarti', label: 'Aarti Narration & Invocation', style: 'Clear, uplifting devotional invocation' },
];

const DEVOTIONAL_LANGUAGES = LANGUAGES.filter((l) =>
  ['sa-IN', 'hi-IN', 'or-IN', 'bn-IN', 'ta-IN', 'te-IN', 'mr-IN', 'kn-IN', 'ml-IN', 'gu-IN'].includes(l.code),
);

export function DevotionalStudioView({
  isAuthenticated,
  projects,
  initialScript,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: DevotionalStudioViewProps) {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');
  const [devMode, setDevMode] = useState('shloka');
  const [language, setLanguage] = useState('sa-IN');
  const [voice, setVoice] = useState('Kore');
  const [projectId, setProjectId] = useState('');
  const [draftTopic, setDraftTopic] = useState('Morning gratitude and inner stillness');
  const [script, setScript] = useState(
    initialScript ||
      'प्रशान्तं मनः, स्थिरं च चित्तम्। शनैः शनैः श्वासं गृहीत्वा आन्तरिकं शान्तिम् अनुभवामः।',
  );

  const [isDrafting, setIsDrafting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isBellBusy, setIsBellBusy] = useState(false);
  const [audioBase64, setAudioBase64] = useState('');
  const [audioTitle, setAudioTitle] = useState('Devotional Audio');
  const [durationSec, setDurationSec] = useState(0);

  useEffect(() => {
    if (initialScript) setScript(initialScript);
  }, [initialScript]);

  const handleDraftOriginal = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setIsDrafting(true);
    try {
      const modeObj = DEVOTIONAL_MODES.find((m) => m.id === devMode);
      const res = await authFetch('/api/script/prepare', {
        method: 'POST',
        body: JSON.stringify({
          text: draftTopic,
          targetLanguage: language,
          action: 'draft',
          context: `Compose a brief, respectful, original ${modeObj?.label ?? 'devotional'} piece (3-4 sentences).`,
          provider: selectedProvider && selectedProvider !== 'elevenlabs' ? selectedProvider : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not draft devotional text.');
      setScript(json.resultText);
      onToast('info', 'Original devotional draft prepared.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Draft failed.');
    } finally {
      setIsDrafting(false);
    }
  };

  const handleGenerateSpeech = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setIsGenerating(true);
    try {
      const modeObj = DEVOTIONAL_MODES.find((m) => m.id === devMode) ?? DEVOTIONAL_MODES[0];
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          title: modeObj.label,
          text: script.trim(),
          voice,
          language,
          stylePrompt: modeObj.style,
          projectId: projectId ? Number(projectId) : null,
          useVoiceDesignModel: true,
          analyticsCategory: 'Indian Voice Studio',
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Generation failed.');
      onGenerationCreated(json.generation);
      setAudioBase64(json.generation.audioBase64);
      setDurationSec(json.generation.durationSec);
      setAudioTitle(modeObj.label);
      onToast('success', 'Devotional narration generated.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSynthesizeTempleAmbience = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setIsBellBusy(true);
    try {
      const res = await authFetch('/api/sfx/recipe', {
        method: 'POST',
        body: JSON.stringify({
          prompt:
            'Resonant brass Indian temple bell chime with gentle tanpura drone ambience and serene courtyard decay',
          category: 'Temple Bells',
          durationSec: 5,
          provider: selectedProvider && selectedProvider !== 'elevenlabs' ? selectedProvider : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Temple ambience synthesis failed.');
      const rendered = await renderSfxRecipeToWav(json.recipe as SfxSynthesisRecipe);
      setAudioBase64(rendered.audioBase64);
      setDurationSec(rendered.durationSec);
      setAudioTitle('Temple Bell & Ambience');
      onToast('success', 'Temple ambience synthesized. Open in Editor to layer beneath your chant.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Ambience synthesis failed.');
    } finally {
      setIsBellBusy(false);
    }
  };

  const handleInstrumentalTanpura = async () => {
    const res = await renderProceduralMusicSketch({
      genre: 'Devotional Raga',
      mood: 'Meditative',
      durationSec: 12,
      tempoBpm: 68,
      instruments: ['Tanpura', 'Bansuri'],
    });
    setAudioBase64(res.audioBase64);
    setDurationSec(res.durationSec);
    setAudioTitle('Tanpura & Bansuri Meditation Bed');
    onToast('info', 'Procedural Tanpura & Bansuri meditation bed rendered locally.');
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B99A70]">
          Sacred & Meditative Workspace
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Devotional Audio
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Create meditative chants, Sanskrit shloka narration, bhajan verses, spiritual stories, and serene temple ambience.
        </p>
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

      {/* Scripture Authenticity Notice */}
      <div className="rounded-2xl bg-white border border-[#B99A70]/40 p-5 flex items-start gap-3.5 luxury-shadow">
        <Info className="w-5 h-5 text-[#B99A70] shrink-0 mt-0.5" strokeWidth={1.6} />
        <p className="text-xs text-[#777783] leading-relaxed">
          AI-drafted devotional verses and meditation scripts are original contemporary compositions—never presented as authentic historical scripture quotations unless you supply and verify the canonical text yourself.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 space-y-5 sm:space-y-6">
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 luxury-shadow">
            <div className="flex flex-wrap gap-2">
              {DEVOTIONAL_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDevMode(m.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    devMode === m.id
                      ? 'bg-[#8175C9] border-[#8175C9] text-white'
                      : 'bg-[#F8F8FB] border-[#ECECF1] text-[#777783] hover:text-[#252432]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={draftTopic}
                onChange={(e) => setDraftTopic(e.target.value)}
                placeholder="Topic for original devotional draft..."
                className="flex-1 min-h-[42px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
              />
              <button
                type="button"
                disabled={isDrafting}
                onClick={handleDraftOriginal}
                className="min-h-[42px] px-4 py-2.5 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                {isDrafting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-[#B99A70]" strokeWidth={1.6} />
                )}
                <span>Draft Original Verse</span>
              </button>
            </div>

            <textarea
              rows={7}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3.5 sm:p-4 text-[15px] text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
            />

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECECF1]">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isBellBusy}
                  onClick={handleSynthesizeTempleAmbience}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B99A70] text-xs font-medium text-[#252432] flex items-center gap-1.5"
                >
                  {isBellBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B99A70]" />
                  ) : (
                    <Bell className="w-3.5 h-3.5 text-[#B99A70]" strokeWidth={1.6} />
                  )}
                  <span>Temple Bell SFX</span>
                </button>
                <button
                  type="button"
                  onClick={handleInstrumentalTanpura}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432]"
                >
                  Tanpura Meditation Bed
                </button>
              </div>
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateSpeech}
                className="min-h-[44px] sm:min-h-0 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mic className="w-4 h-4" strokeWidth={1.75} />
                )}
                <span>Generate Narration</span>
              </button>
            </div>
          </div>

          <LuxuryAudioPlayer
            title={audioTitle}
            subtitle={audioBase64 ? `${durationSec}s · WAV` : 'Generate narration or temple ambience to inspect waveform'}
            audioBase64={audioBase64}
            durationSec={durationSec}
            downloadName={audioTitle}
            onOpenInEditor={onOpenInEditor}
          />
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Sacred Voice Setup
            </p>
            <h2 className="text-base font-semibold text-[#252432] mt-0.5">Language & Voice</h2>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            >
              {DEVOTIONAL_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.nativeName})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Voice
            </label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            >
              {VOICE_PRESETS.map((v) => (
                <option key={v.id} value={v.voiceKey}>
                  {v.name} ({v.gender})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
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
      </div>
    </div>
  );
}
