import { useEffect, useState } from 'react';
import { Globe, Languages, Loader2, Mic, Upload } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { fileToBase64Payload } from '../lib/audio-dsp';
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
} from '../types/studio';

export type LocalizationToolId = 'audio_translator' | 'ai_dubbing';

interface TranslationDubbingViewProps {
  toolId: LocalizationToolId;
  isAuthenticated: boolean;
  generations: GenerationRecord[];
  projects: ProjectRecord[];
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
  onOpenConnections?: () => void;
  onGenerationCreated: (gen: GenerationRecord) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

export function TranslationDubbingView({
  toolId,
  isAuthenticated,
  generations,
  projects,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: TranslationDubbingViewProps) {
  const isDubbing = toolId === 'ai_dubbing';
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');

  const [sourceAudioName, setSourceAudioName] = useState('');
  const [sourceAudioBase64, setSourceAudioBase64] = useState('');
  const [sourceMimeType, setSourceMimeType] = useState('audio/wav');
  const [sourceText, setSourceText] = useState(
    'Welcome to AUDIOVERSE AI. Today we are launching multilingual studio narration across fourteen Indian languages.',
  );

  const [targetLanguage, setTargetLanguage] = useState('hi-IN');
  const [voice, setVoice] = useState('Kore');
  const [tone, setTone] = useState('Natural broadcast voiceover');
  const [projectId, setProjectId] = useState('');

  const [translatedText, setTranslatedText] = useState('');
  const [adaptationNotes, setAdaptationNotes] = useState('');
  const [dubbedAudio, setDubbedAudio] = useState('');
  const [dubbedDuration, setDubbedDuration] = useState(0);

  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setErrorMessage('');
    setDubbedAudio('');
    setDubbedDuration(0);
  }, [toolId]);

  const audioClips = generations.filter((g) => Boolean(g.audioBase64));

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    try {
      const payload = await fileToBase64Payload(file);
      setSourceAudioBase64(payload.base64);
      setSourceMimeType(payload.mimeType);
      setSourceAudioName(file.name);
      onToast('info', `Loaded "${file.name}". Extract transcript to translate.`);
    } catch {
      setErrorMessage('Could not read audio file.');
    }
  };

  const handleSelectClip = (idStr: string) => {
    const clip = audioClips.find((g) => String(g.id) === idStr);
    if (!clip) return;
    setSourceAudioBase64(clip.audioBase64);
    setSourceMimeType('audio/wav');
    setSourceAudioName(clip.title);
    if (clip.prompt) setSourceText(clip.prompt);
    setErrorMessage('');
  };

  const handleExtractTranscript = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!sourceAudioBase64) {
      setErrorMessage('Upload an audio file or pick a saved clip first.');
      return;
    }
    setIsTranscribing(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/audio/transcribe', {
        method: 'POST',
        body: JSON.stringify({
          audioBase64: sourceAudioBase64,
          mimeType: sourceMimeType,
          includeTimestamps: false,
          provider: selectedProvider && selectedProvider !== 'elevenlabs' ? selectedProvider : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to transcribe source audio.');
      setSourceText(json.transcript);
      onToast('success', 'Source audio transcribed into editable text.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Transcription failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleTranslate = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (sourceText.trim().length < 2) {
      setErrorMessage('Enter or transcribe source text first.');
      return;
    }
    setIsTranslating(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/audio/translate', {
        method: 'POST',
        body: JSON.stringify({
          text: sourceText.trim(),
          targetLanguage,
          tone,
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Translation failed.');
      setTranslatedText(json.translatedText || '');
      setAdaptationNotes(json.adaptationNotes || '');
      onToast('success', 'Script translated and localized.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Translation failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSynthesizeDub = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    const scriptToSpeak = translatedText.trim() || sourceText.trim();
    if (scriptToSpeak.length < 2) {
      setErrorMessage('Translate or provide a target script first.');
      return;
    }
    setIsSynthesizing(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/tts/generate', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'single',
          title: `${isDubbing ? 'AI Dub' : 'Translated Audio'} (${targetLanguage})`,
          text: scriptToSpeak,
          voice,
          language: targetLanguage,
          stylePrompt: tone,
          projectId: projectId ? Number(projectId) : null,
          analyticsCategory: isDubbing ? 'AI Dubbing' : 'Audio Translation',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Speech synthesis failed.');
      onGenerationCreated(json.generation);
      setDubbedAudio(json.generation.audioBase64);
      setDubbedDuration(json.generation.durationSec);
      onToast('success', `${isDubbing ? 'Dubbed' : 'Translated'} audio generated and saved.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Dubbing synthesis failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          {isDubbing ? 'Multilingual Voice Replacement' : 'Cross-Language Localization'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          {isDubbing ? 'AI Dubbing' : 'Audio Translator'}
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          {isDubbing
            ? 'Transcribe source recordings, adapt pacing into Indian or global languages, and synthesize dubbed studio narration.'
            : 'Translate written scripts or uploaded audio recordings across 14 Indian languages with natural TTS output.'}
        </p>
      </div>

      <ProviderSelectorBar
        capability="translation"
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

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          {/* Source Input */}
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#252432]">
                1. Source Audio or Script
              </h2>
              {sourceAudioBase64 && (
                <button
                  type="button"
                  disabled={isTranscribing}
                  onClick={handleExtractTranscript}
                  className="px-3.5 py-1.5 rounded-xl bg-[#F0EDFA] text-[#8175C9] hover:bg-[#8175C9] hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {isTranscribing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Languages className="w-3.5 h-3.5" strokeWidth={1.6} />
                  )}
                  <span>Transcribe Source</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="cursor-pointer rounded-xl bg-[#FAFAFC] border border-dashed border-[#B6A8E8] hover:border-[#8175C9] p-3.5 flex items-center gap-3">
                <Upload className="w-4 h-4 text-[#8175C9] shrink-0" strokeWidth={1.6} />
                <span className="text-xs text-[#252432] truncate">
                  {sourceAudioName || 'Optional: Upload audio to transcribe'}
                </span>
                <input type="file" accept="audio/*" onChange={handleUploadAudio} className="hidden" />
              </label>

              <select
                defaultValue=""
                onChange={(e) => handleSelectClip(e.target.value)}
                className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
              >
                <option value="">Or pick from saved library...</option>
                {audioClips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.durationSec}s)
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={4}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Enter source speech script or transcribe uploaded audio..."
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 text-sm text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9]"
            />

            <div className="flex justify-end">
              <button
                type="button"
                disabled={isTranslating}
                onClick={handleTranslate}
                className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] sm:min-h-0 rounded-xl bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                {isTranslating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
                ) : (
                  <Globe className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                )}
                <span>Translate & Adapt Script</span>
              </button>
            </div>
          </div>

          {/* Translated Script & Dub Synthesis */}
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <h2 className="text-base font-semibold text-[#252432]">
              2. Localized Target Script & Voiceover
            </h2>
            <textarea
              rows={5}
              value={translatedText}
              onChange={(e) => setTranslatedText(e.target.value)}
              placeholder="Translated narration will appear here..."
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 text-[15px] text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9]"
            />
            {adaptationNotes && (
              <p className="text-xs text-[#777783]">Adaptation note: {adaptationNotes}</p>
            )}

            {errorMessage && (
              <div className="rounded-xl bg-[#FDF4F5] border border-[#C84655]/30 px-4 py-3 text-xs text-[#C84655]">
                {errorMessage}
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-[#ECECF1]">
              <button
                type="button"
                disabled={isSynthesizing}
                onClick={handleSynthesizeDub}
                className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {isSynthesizing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Rendering Voiceover...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" strokeWidth={1.75} />
                    <span>{isDubbing ? 'Generate Dubbed Voice' : 'Generate Translated Audio'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <LuxuryAudioPlayer
            title={isDubbing ? `Dubbed Output (${targetLanguage})` : `Translated Audio (${targetLanguage})`}
            subtitle={
              dubbedAudio
                ? `${voice} · ${targetLanguage} · ${dubbedDuration}s`
                : 'Translate and synthesize above to preview dubbed audio'
            }
            audioBase64={dubbedAudio}
            durationSec={dubbedDuration}
            downloadName={`${toolId}-${targetLanguage}`}
            onOpenInEditor={onOpenInEditor}
          />
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <h2 className="text-base font-semibold text-[#252432]">Target Output Settings</h2>
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Target Language
            </label>
            <select
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} — {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Dubbing Voice
            </label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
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
              Vocal Tone
            </label>
            <input
              type="text"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Save to Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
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
