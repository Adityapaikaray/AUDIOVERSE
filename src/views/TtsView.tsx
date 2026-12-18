import { useEffect, useState } from 'react';
import {
  Info,
  Languages,
  Loader2,
  Mic,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { decodeBase64Audio, renderSpeedPitchWav } from '../lib/audio-dsp';
import { countGraphemes } from '../lib/byok';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  INDIAN_VOICE_STYLES,
  LANGUAGES,
  VOICE_PRESETS,
  type CustomVoiceRecord,
  type GenerationRecord,
  type IndianAudioTemplate,
  type ProjectRecord,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
} from '../types/studio';

interface TtsViewProps {
  isAuthenticated: boolean;
  projects: ProjectRecord[];
  customVoices: CustomVoiceRecord[];
  initialTemplate?: IndianAudioTemplate | null;
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
  onOpenConnections?: () => void;
  onGenerationCreated: (gen: GenerationRecord) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

export function TtsView({
  isAuthenticated,
  projects,
  customVoices,
  initialTemplate,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: TtsViewProps) {
  const [mode, setMode] = useState<'single' | 'dialogue'>('single');
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [title, setTitle] = useState('');
  const [script, setScript] = useState(
    'नमस्ते दोस्तों! Welcome to Audioverse India. आज हम हिन्दी और English के natural code-switching के साथ realistic voiceover तैयार करेंगे।',
  );
  const [selectedVoice, setSelectedVoice] = useState<string>('Kore');
  const [selectedCustomId, setSelectedCustomId] = useState<string>('');
  const [language, setLanguage] = useState<string>('hi-IN');
  const [styleId, setStyleId] = useState<string>('conversational');
  const [customStyle, setCustomStyle] = useState<string>('');
  const [secondarySpeaker, setSecondarySpeaker] = useState('Aarav');
  const [secondaryVoice, setSecondaryVoice] = useState('Puck');
  const [secondaryStyle, setSecondaryStyle] = useState('Friendly Indian conversational co-host');
  const [speed, setSpeed] = useState(1.0);
  const [pitchSemitones, setPitchSemitones] = useState(0);
  const [projectId, setProjectId] = useState<string>('');

  const [isPreparingScript, setIsPreparingScript] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [rawAudioBase64, setRawAudioBase64] = useState<string>('');
  const [processedBase64, setProcessedBase64] = useState<string>('');
  const [durationSec, setDurationSec] = useState(0);
  const [fallbackNote, setFallbackNote] = useState('');

  useEffect(() => {
    if (!initialTemplate) return;
    setMode('single');
    setTitle(initialTemplate.title);
    setScript(initialTemplate.script);
    setLanguage(initialTemplate.language);
    setSelectedVoice(initialTemplate.voiceKey);
    setStyleId(initialTemplate.styleId);
  }, [initialTemplate]);

  const currentLangMeta = LANGUAGES.find((l) => l.code === language);
  const graphemeCount = countGraphemes(script);

  useEffect(() => {
    if (!rawAudioBase64) return;
    let cancelled = false;
    const applyDsp = async () => {
      try {
        if (Math.abs(speed - 1.0) < 0.01 && pitchSemitones === 0) {
          const buf = await decodeBase64Audio(rawAudioBase64);
          if (cancelled) return;
          setProcessedBase64(rawAudioBase64);
          setDurationSec(Math.round(buf.duration * 10) / 10);
        } else {
          const res = await renderSpeedPitchWav(rawAudioBase64, speed, pitchSemitones);
          if (cancelled) return;
          setProcessedBase64(res.audioBase64);
          setDurationSec(res.durationSec);
        }
      } catch (err) {
        console.error('Speed/pitch DSP error:', err);
      }
    };
    void applyDsp();
    return () => {
      cancelled = true;
    };
  }, [rawAudioBase64, speed, pitchSemitones]);

  const handleSelectCustomPersona = (idStr: string) => {
    setSelectedCustomId(idStr);
    const found = customVoices.find((c) => String(c.id) === idStr);
    if (found) {
      setSelectedVoice(found.baseVoice);
      setLanguage(found.language);
      setCustomStyle(found.stylePrompt);
    }
  };

  const resolvedStylePrompt = () => {
    if (customStyle.trim()) return customStyle.trim();
    const found = INDIAN_VOICE_STYLES.find((s) => s.id === styleId);
    return found?.prompt ?? 'Clear, natural Indian studio delivery';
  };

  const handlePrepareScript = async (action: 'transliterate' | 'code_switch') => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (script.trim().length < 2) {
      onToast('error', 'Enter text first to transliterate or polish.');
      return;
    }
    setIsPreparingScript(true);
    try {
      const res = await authFetch('/api/script/prepare', {
        method: 'POST',
        body: JSON.stringify({
          text: script,
          targetLanguage: language,
          action,
          provider: selectedProvider && selectedProvider !== 'elevenlabs' ? selectedProvider : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Script helper failed.');
      setScript(json.resultText);
      onToast('info', json.notes || 'Script prepared.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Script helper failed.');
    } finally {
      setIsPreparingScript(false);
    }
  };

  const handlePreviewVoice = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const preset = VOICE_PRESETS.find((v) => v.voiceKey === selectedVoice);
    const previewLine =
      preset?.sampleLine || 'नमस्कार, AUDIOVERSE AI स्टूडियो में आपका स्वागत है।';
    setIsPreviewing(true);
    setFallbackNote('');
    try {
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          text: previewLine,
          voice: selectedVoice,
          language,
          stylePrompt: resolvedStylePrompt(),
          isPreview: true,
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Voice preview failed.');
      if (json.fallbackNotice) setFallbackNote(json.fallbackNotice);
      setRawAudioBase64(json.audioBase64);
      onToast('info', `Preview ready for ${selectedVoice}.`);
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Preview failed.');
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleGenerate = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (script.trim().length < 2) {
      onToast('error', 'Please enter at least 2 characters of script text.');
      return;
    }

    setIsGenerating(true);
    setFallbackNote('');
    try {
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          title: title.trim() || undefined,
          text: script.trim(),
          voice: selectedVoice,
          language,
          stylePrompt: resolvedStylePrompt(),
          secondarySpeaker: mode === 'dialogue' ? secondarySpeaker : undefined,
          secondaryVoice: mode === 'dialogue' ? secondaryVoice : undefined,
          secondaryStyle: mode === 'dialogue' ? secondaryStyle : undefined,
          projectId: projectId ? Number(projectId) : null,
          useVoiceDesignModel: Boolean(customStyle.trim()) || mode === 'dialogue',
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Speech generation failed.');

      onGenerationCreated(json.generation);
      if (json.fallbackNotice) setFallbackNote(json.fallbackNotice);
      setRawAudioBase64(json.generation.audioBase64);
      onToast('success', 'Speech generated and saved to your library.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Failed to generate speech.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
            Multilingual Speech Studio
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
            Text to Speech
          </h1>
          <p className="text-sm text-[#777783] mt-1">
            14 Indian languages, native & Romanized script conversion, code-switching, and dual-speaker dialogue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#ECECF1] self-start luxury-shadow max-w-full">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'single'
                ? 'bg-[#8175C9] text-white'
                : 'text-[#777783] hover:text-[#252432]'
            }`}
          >
            Single Speaker
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('dialogue');
              if (!script.includes(':')) {
                setScript(
                  'Ananya: नमस्ते! <breath> आज हम AUDIOVERSE AI के नए Indian Voice Studio को test कर रहे हैं।\nAarav: |yeah| Hinglish और regional pronunciation सुनने में बिल्कुल natural लगता है।',
                );
              }
            }}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'dialogue'
                ? 'bg-[#8175C9] text-white'
                : 'text-[#777783] hover:text-[#252432]'
            }`}
          >
            Dual-Speaker Screenplay
          </button>
        </div>
      </div>

      <ProviderSelectorBar
        capability={mode === 'dialogue' ? 'dialogue' : 'tts'}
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

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 space-y-5 sm:space-y-6">
          {/* Spacious White Editing Workspace */}
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 luxury-shadow">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Clip Title (optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Hindi Explainer Voiceover"
                  className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] placeholder-[#777783]/60 focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Save to Project
                </label>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
                >
                  <option value="">No project (History only)</option>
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
                  {mode === 'dialogue'
                    ? 'Screenplay Lines (Prefix lines with Speaker:)'
                    : `Script (${currentLangMeta?.script ?? 'Unicode'} / Romanized / Mixed English)`}
                </label>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <button
                    type="button"
                    disabled={isPreparingScript}
                    onClick={() => handlePrepareScript('transliterate')}
                    className="min-h-[36px] text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] flex items-center gap-1 disabled:opacity-50"
                  >
                    <Languages className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Romanized → Native Script</span>
                  </button>
                  <button
                    type="button"
                    disabled={isPreparingScript}
                    onClick={() => handlePrepareScript('code_switch')}
                    className="min-h-[36px] text-xs font-medium text-[#B99A70] hover:text-[#9C7F58] flex items-center gap-1 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Polish Code-Switch</span>
                  </button>
                  <span className="text-xs font-mono-tabular text-[#777783]">
                    {script.length}/4000
                  </span>
                </div>
              </div>
              <textarea
                rows={8}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                maxLength={4000}
                placeholder="Write or paste your script in Hindi, Odia, Bengali, Tamil, Telugu, Marathi, Romanized Hinglish, or English..."
                className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3.5 sm:p-4 text-[15px] text-[#252432] placeholder-[#777783]/60 leading-relaxed focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors resize-y"
              />
              {mode === 'dialogue' && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#777783]">Expressive cues:</span>
                  {['<breath>', '<laugh>', '<gasp>', '|yeah|', '|mhm|'].map((cue) => (
                    <button
                      key={cue}
                      type="button"
                      onClick={() => setScript((prev) => `${prev.trimEnd()} ${cue} `)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] font-mono-tabular text-[#252432]"
                    >
                      {cue}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ECECF1]">
              <div className="text-xs text-[#777783] font-mono-tabular">
                Characters: <span className="text-[#252432] font-medium">{graphemeCount}</span> graphemes ·{' '}
                {currentLangMeta?.providerStatus ?? 'Verified Native'}
              </div>
              <div className="flex flex-col xs:flex-row sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={isPreviewing || isGenerating}
                  onClick={handlePreviewVoice}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2.5 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {isPreviewing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                  )}
                  <span>Preview Voice</span>
                </button>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerate}
                  className="min-h-[44px] sm:min-h-0 px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" strokeWidth={1.75} />
                      <span>Generate Audio</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {fallbackNote && (
            <div className="rounded-xl bg-[#FFFDF9] border border-[#B99A70]/40 px-4 py-3 flex items-center gap-2.5 text-xs text-[#252432]">
              <Info className="w-4 h-4 text-[#B99A70] shrink-0" strokeWidth={1.6} />
              <span>{fallbackNote}</span>
            </div>
          )}

          {/* Luxury Waveform Audio Player */}
          <LuxuryAudioPlayer
            title={title.trim() || 'Generated Speech'}
            subtitle={
              processedBase64
                ? `${selectedVoice} · ${language} · ${durationSec}s · Speed ${speed.toFixed(2)}x`
                : 'Generate or preview a voice to inspect waveform'
            }
            audioBase64={processedBase64}
            durationSec={durationSec}
            downloadName={title.trim() || `audioverse-${language}`}
            onOpenInEditor={onOpenInEditor}
          />
        </div>

        {/* Right: Language, Regional Voices & Speaking Controls */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
              Voice Configuration
            </p>
            <h2 className="text-base font-semibold text-[#252432] mt-0.5">
              Language & Regional Voice
            </h2>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Language (14 Indian + Global)
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9] focus:bg-white transition-colors"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label} — {lang.nativeName}
                </option>
              ))}
            </select>
            {currentLangMeta && (
              <p className="text-[11px] text-[#777783] mt-1.5">
                {currentLangMeta.region} · {currentLangMeta.script} ·{' '}
                <span
                  className={
                    currentLangMeta.providerStatus === 'Verified Native'
                      ? 'text-[#389B75] font-medium'
                      : 'text-[#B99A70] font-medium'
                  }
                >
                  {currentLangMeta.providerStatus}
                </span>
              </p>
            )}
          </div>

          {customVoices.length > 0 && mode === 'single' && (
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                Saved Custom Voice Personas
              </label>
              <select
                value={selectedCustomId}
                onChange={(e) => handleSelectCustomPersona(e.target.value)}
                className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
              >
                <option value="">Select custom persona (optional)</option>
                {customVoices.map((cv) => (
                  <option key={cv.id} value={cv.id}>
                    {cv.name} ({cv.baseVoice})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-2">
              {mode === 'dialogue' ? 'Speaker 1 Voice' : 'Voice Selection'}
            </label>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {VOICE_PRESETS.map((voice) => {
                const isSelected = selectedVoice === voice.voiceKey;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    onClick={() => {
                      setSelectedVoice(voice.voiceKey);
                      setSelectedCustomId('');
                    }}
                    className={`w-full text-left rounded-xl px-3.5 py-2.5 border transition-all ${
                      isSelected
                        ? 'bg-[#F4F2FB] border-[#8175C9] text-[#252432]'
                        : 'bg-white border-[#ECECF1] text-[#252432] hover:border-[#B6A8E8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{voice.name}</span>
                      <span className="text-[11px] text-[#777783] whitespace-nowrap">
                        {voice.gender} · {voice.region}
                      </span>
                    </div>
                    <p className="text-xs text-[#777783] mt-0.5">{voice.specialty}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {mode === 'dialogue' && (
            <div className="space-y-3 pt-3 border-t border-[#ECECF1]">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783]">
                Speaker 2 Configuration
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={secondarySpeaker}
                  onChange={(e) => setSecondarySpeaker(e.target.value)}
                  className="rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3 py-2 text-xs text-[#252432]"
                  placeholder="Name"
                />
                <select
                  value={secondaryVoice}
                  onChange={(e) => setSecondaryVoice(e.target.value)}
                  className="rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3 py-2 text-xs text-[#252432]"
                >
                  {VOICE_PRESETS.map((v) => (
                    <option key={v.id} value={v.voiceKey}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                value={secondaryStyle}
                onChange={(e) => setSecondaryStyle(e.target.value)}
                className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3 py-2 text-xs text-[#252432]"
                placeholder="Speaker 2 style"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Speaking Style
            </label>
            <select
              value={styleId}
              onChange={(e) => {
                setStyleId(e.target.value);
                setCustomStyle('');
              }}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            >
              {INDIAN_VOICE_STYLES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Custom Style Direction (optional)
            </label>
            <input
              type="text"
              value={customStyle}
              onChange={(e) => setCustomStyle(e.target.value)}
              placeholder="e.g. Warm storytelling pace, gentle pauses"
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2 text-xs text-[#252432] placeholder-[#777783]/60 focus:outline-none focus:border-[#8175C9]"
            />
          </div>

          <div className="space-y-3.5 pt-3 border-t border-[#ECECF1]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#777783]">Speaking Speed</span>
              <span className="font-mono-tabular font-medium text-[#252432]">
                {speed.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.4}
              step={0.05}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="studio-slider w-full"
            />

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-[#777783]">Pitch Shift</span>
              <span className="font-mono-tabular font-medium text-[#252432]">
                {pitchSemitones >= 0 ? `+${pitchSemitones}` : pitchSemitones} st
              </span>
            </div>
            <input
              type="range"
              min={-6}
              max={6}
              step={1}
              value={pitchSemitones}
              onChange={(e) => setPitchSemitones(Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
