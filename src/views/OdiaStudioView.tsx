import { useEffect, useState } from 'react';
import {
  Info,
  Languages,
  Loader2,
  Mic,
  Sparkles,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { countGraphemes } from '../lib/byok';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  VOICE_PRESETS,
  type GenerationRecord,
  type ProjectRecord,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
} from '../types/studio';

interface OdiaStudioViewProps {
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

const ODIA_MODES = [
  { id: 'educational', label: 'Educational Narration', style: 'Patient, clear Odia educator voice with crisp syllable articulation' },
  { id: 'storytelling', label: 'Odia Storytelling', style: 'Warm, expressive Odia oral storyteller with evocative pauses' },
  { id: 'news', label: 'Odia News Narration', style: 'Formal, authoritative Odia broadcast news anchor' },
  { id: 'advertisement', label: 'Odia Advertisement', style: 'Upbeat, persuasive Odia commercial voiceover' },
  { id: 'poetry', label: 'Odia Poetry Recitation', style: 'Rhythmic, lyrical Odia Kavita recitation with gentle cadence' },
  { id: 'audiobook', label: 'Odia Audiobook', style: 'Steady, immersive long-form Odia audiobook narrator' },
  { id: 'mixed', label: 'Odia-English Mixed', style: 'Natural bilingual Odia and Indian English code-switching speaker' },
];

const ODIA_SAMPLE_PROMPTS = [
  {
    label: 'Educational Narration',
    modeId: 'educational',
    title: 'Odia Science Lesson',
    script: 'ନମସ୍କାର ଛାତ୍ରଛାତ୍ରୀମାନେ। ଆଜି ଆମେ ସୌରଜଗତ ଓ ପୃଥିବୀର ଗତି ବିଷୟରେ ସରଳ ଓଡ଼ିଆ ଭାଷାରେ ଜାଣିବା।',
  },
  {
    label: 'Warm Storytelling',
    modeId: 'storytelling',
    title: 'Odia Village Evening Story',
    script: 'ସନ୍ଧ୍ୟା ବେଳେ ମହାନଦୀ କୂଳରେ ଶୀତଳ ପବନ ବହୁଥିଲା। ଜେଜେମାଙ୍କ ଗପ ଶୁଣିବାକୁ ସବୁ ପିଲା ଏକାଠି ହୋଇଥିଲେ।',
  },
  {
    label: 'Local Business Promo',
    modeId: 'mixed',
    title: 'Bhubaneswar Local Store Promo',
    script: 'ଭୁବନେଶ୍ୱର ଓ କଟକର ସମସ୍ତ ଗ୍ରାହକଙ୍କୁ ସ୍ୱାଗତ! ଏବେ Fresh Organic Products ଓ Best Festive Discount ଆମ ଷ୍ଟୋରରେ ଉପଲବ୍ଧ।',
  },
];

export function OdiaStudioView({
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
}: OdiaStudioViewProps) {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');
  const [odiaMode, setOdiaMode] = useState('educational');
  const [voice, setVoice] = useState('Charon');
  const [title, setTitle] = useState('Odia Studio Narration');
  const [script, setScript] = useState(
    initialScript || ODIA_SAMPLE_PROMPTS[0].script,
  );
  const [projectId, setProjectId] = useState('');
  const [isConverting, setIsConverting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioBase64, setAudioBase64] = useState('');
  const [durationSec, setDurationSec] = useState(0);
  const [fallbackNote, setFallbackNote] = useState('');

  useEffect(() => {
    if (initialScript) setScript(initialScript);
  }, [initialScript]);

  const handlePrepareScript = async (action: 'transliterate' | 'code_switch') => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setIsConverting(true);
    try {
      const res = await authFetch('/api/script/prepare', {
        method: 'POST',
        body: JSON.stringify({
          text: script,
          targetLanguage: 'or-IN',
          action,
          provider: selectedProvider && selectedProvider !== 'elevenlabs' ? selectedProvider : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Script preparation failed.');
      setScript(json.resultText);
      onToast('info', json.notes || 'Odia script formatted.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Script helper failed.');
    } finally {
      setIsConverting(false);
    }
  };

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (script.trim().length < 2) {
      onToast('error', 'Enter an Odia or Odia-English script to synthesize.');
      return;
    }
    setIsGenerating(true);
    setFallbackNote('');

    try {
      const selectedModeObj = ODIA_MODES.find((m) => m.id === odiaMode) ?? ODIA_MODES[0];
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          title: title.trim() || selectedModeObj.label,
          text: script.trim(),
          voice,
          language: 'or-IN',
          stylePrompt: selectedModeObj.style,
          projectId: projectId ? Number(projectId) : null,
          useVoiceDesignModel: true,
          analyticsCategory: 'Indian Voice Studio',
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Odia speech generation failed.');

      onGenerationCreated(json.generation);
      if (json.fallbackNotice) setFallbackNote(json.fallbackNotice);

      setAudioBase64(json.generation.audioBase64);
      setDurationSec(json.generation.durationSec);
      onToast('success', 'Odia audio generated and saved.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Odia generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#B99A70]">
          Dedicated Regional Studio
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Odia Audio Studio (ଓଡ଼ିଆ ଷ୍ଟୁଡିଓ)
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Dedicated workspace for Odia storytelling, education, news, poetry, advertisements, and Odia-English mixed narration.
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

      {/* Sample Prompts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ODIA_SAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            onClick={() => {
              setOdiaMode(sample.modeId);
              setTitle(sample.title);
              setScript(sample.script);
            }}
            className="text-left rounded-2xl bg-white border border-[#ECECF1] hover:border-[#B6A8E8] p-5 transition-all luxury-shadow"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8175C9]">
              {sample.label}
            </p>
            <p className="text-sm font-semibold text-[#252432] mt-1">{sample.title}</p>
            <p className="text-xs text-[#777783] mt-1.5 line-clamp-2 leading-relaxed">
              {sample.script}
            </p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 space-y-5 sm:space-y-6">
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 luxury-shadow">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Narration Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Attach to Project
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

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                  Odia / Romanized / Odia-English Script
                </label>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <button
                    type="button"
                    disabled={isConverting}
                    onClick={() => handlePrepareScript('transliterate')}
                    className="min-h-[36px] text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1 disabled:opacity-50"
                  >
                    <Languages className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Romanized → ଓଡ଼ିଆ Script</span>
                  </button>
                  <button
                    type="button"
                    disabled={isConverting}
                    onClick={() => handlePrepareScript('code_switch')}
                    className="min-h-[36px] text-xs font-medium text-[#B99A70] hover:text-[#9C7F58] flex items-center gap-1 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Polish Odia-English</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                placeholder="ଏଠାରେ ଓଡ଼ିଆ କିମ୍ବା Romanized Odia ଲେଖନ୍ତୁ..."
                className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3.5 sm:p-4 text-[15px] text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECECF1]">
              <span className="text-xs text-[#777783] font-mono-tabular">
                Unicode Odia (ଓଡ଼ିଆ) · {countGraphemes(script)} graphemes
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
                    <span>Generating Odia Audio...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" strokeWidth={1.75} />
                    <span>Generate Odia Speech</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {fallbackNote && (
            <div className="rounded-xl bg-[#FFFDF9] border border-[#B99A70]/40 px-4 py-3 flex items-center gap-2.5 text-xs text-[#252432]">
              <Info className="w-4 h-4 text-[#B99A70] shrink-0" strokeWidth={1.6} />
              <span>{fallbackNote}</span>
            </div>
          )}

          <LuxuryAudioPlayer
            title={title || 'Odia Studio Output'}
            subtitle={audioBase64 ? `Odia · ${voice} · ${durationSec}s` : 'Generate Odia narration to preview waveform'}
            audioBase64={audioBase64}
            durationSec={durationSec}
            downloadName={title || 'odia-audio'}
            onOpenInEditor={onOpenInEditor}
          />
        </div>

        {/* Right: Odia Format & Voice Selection */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Delivery Style
            </p>
            <h2 className="text-base font-semibold text-[#252432] mt-0.5 mb-3">
              Odia Format & Style
            </h2>
            <div className="space-y-2">
              {ODIA_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOdiaMode(m.id)}
                  className={`w-full text-left rounded-xl px-3.5 py-2.5 border text-xs transition-all ${
                    odiaMode === m.id
                      ? 'bg-[#F4F2FB] border-[#8175C9] text-[#8175C9] font-medium'
                      : 'bg-white border-[#ECECF1] text-[#252432] hover:border-[#B6A8E8]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Studio Voice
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
        </div>
      </div>
    </div>
  );
}
