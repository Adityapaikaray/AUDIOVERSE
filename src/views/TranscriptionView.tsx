import { useState } from 'react';
import { Copy, Download, FileText, Loader2, Upload } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { fileToBase64Payload } from '../lib/audio-dsp';
import { ProviderSelectorBar } from '../components/ProviderSelectorBar';
import {
  LANGUAGES,
  type GenerationRecord,
  type ProviderConnectionSummary,
  type ProviderId,
  type ProviderPreferences,
} from '../types/studio';

interface TranscriptionViewProps {
  isAuthenticated: boolean;
  generations: GenerationRecord[];
  providerConnections?: ProviderConnectionSummary[];
  providerPreferences?: ProviderPreferences;
  onOpenConnections?: () => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

export function TranscriptionView({
  isAuthenticated,
  generations,
  providerConnections = [],
  providerPreferences,
  onOpenConnections = () => {},
  onToast,
  onRequireAuth,
}: TranscriptionViewProps) {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | ''>('');
  const [selectedModel, setSelectedModel] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [audioBase64, setAudioBase64] = useState('');
  const [mimeType, setMimeType] = useState('audio/wav');
  const [languageHint, setLanguageHint] = useState('');
  const [includeTimestamps, setIncludeTimestamps] = useState(true);

  const [isTranscribing, setIsTranscribing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [transcript, setTranscript] = useState('');

  const audioClips = generations.filter((g) => Boolean(g.audioBase64));

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    if (file.size > 9_500_000) {
      setErrorMessage('Audio file exceeds 9.5MB upload limit for transcription.');
      return;
    }
    try {
      const payload = await fileToBase64Payload(file);
      setAudioBase64(payload.base64);
      setMimeType(payload.mimeType);
      setSourceName(file.name);
      onToast('info', `Loaded "${file.name}" for transcription.`);
    } catch {
      setErrorMessage('Failed to read audio file.');
    }
  };

  const handlePickLibrary = (idStr: string) => {
    const clip = audioClips.find((g) => String(g.id) === idStr);
    if (!clip) return;
    setAudioBase64(clip.audioBase64);
    setMimeType('audio/wav');
    setSourceName(clip.title);
    setErrorMessage('');
  };

  const handleTranscribe = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!audioBase64) {
      setErrorMessage('Upload an audio file or choose a clip from your library first.');
      return;
    }
    setIsTranscribing(true);
    setErrorMessage('');
    try {
      const res = await authFetch('/api/audio/transcribe', {
        method: 'POST',
        body: JSON.stringify({
          audioBase64,
          mimeType,
          includeTimestamps,
          languageHint,
          provider: selectedProvider || undefined,
          model: selectedModel || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Transcription failed.');
      setTranscript(json.transcript || '');
      onToast('success', 'Audio transcribed successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Transcription failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleCopy = async () => {
    if (!transcript) return;
    await navigator.clipboard.writeText(transcript);
    onToast('info', 'Transcript copied to clipboard.');
  };

  const handleDownloadTxt = () => {
    if (!transcript) return;
    const blob = new Blob([transcript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(sourceName || 'transcript').replace(/\.[^/.]+$/, '')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Speech-to-Text Engine
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          Audio Transcription
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Transcribe Hindi, Odia, English, and regional Indian recordings using your connected Gemini or OpenAI API key.
        </p>
      </div>

      <ProviderSelectorBar
        capability="transcription"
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
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 luxury-shadow">
            <h2 className="text-base font-semibold text-[#252432]">Audio Source</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="cursor-pointer rounded-xl bg-[#FAFAFC] border border-dashed border-[#B6A8E8] hover:border-[#8175C9] p-4 flex items-center gap-3 transition-colors">
                <Upload className="w-5 h-5 text-[#8175C9] shrink-0" strokeWidth={1.6} />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#252432] truncate">
                    {sourceName || 'Upload audio (.wav, .mp3, .m4a, .webm)'}
                  </p>
                  <p className="text-[11px] text-[#777783]">Max 9.5MB per clip</p>
                </div>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Or pick from Library
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => handlePickLibrary(e.target.value)}
                  className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
                >
                  <option value="">
                    {audioClips.length === 0 ? 'No saved audio yet' : 'Choose saved clip...'}
                  </option>
                  {audioClips.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.durationSec}s)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-xl bg-[#FDF4F5] border border-[#C84655]/30 px-4 py-3 text-xs text-[#C84655]">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#ECECF1]">
              <span className="text-xs font-mono-tabular text-[#777783]">Direct BYOK transcription · TXT export</span>
              <button
                type="button"
                disabled={isTranscribing || !audioBase64}
                onClick={handleTranscribe}
                className="min-h-[44px] sm:min-h-0 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {isTranscribing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Transcribing...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" strokeWidth={1.75} />
                    <span>Transcribe Audio</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Output Area */}
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-base font-semibold text-[#252432]">Transcript Output</h2>
              {transcript && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FAFAFC] border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Download .TXT</span>
                  </button>
                </div>
              )}
            </div>

            {!transcript ? (
              <div className="py-10 px-4 text-center text-sm text-[#777783] bg-[#FAFAFC] rounded-xl border border-[#ECECF1]">
                Upload a recording or select a generated track above, then click Transcribe Audio.
              </div>
            ) : (
              <textarea
                rows={10}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 text-sm text-[#252432] leading-relaxed focus:outline-none focus:border-[#8175C9]"
              />
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <h2 className="text-base font-semibold text-[#252432]">Transcription Options</h2>
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
              Expected Language Hint (optional)
            </label>
            <select
              value={languageHint}
              onChange={(e) => setLanguageHint(e.target.value)}
              className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
            >
              <option value="">Auto-detect language</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.label}>
                  {l.label} — {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={includeTimestamps}
              onChange={(e) => setIncludeTimestamps(e.target.checked)}
              className="mt-1 accent-[#8175C9]"
            />
            <span className="text-xs text-[#252432] leading-relaxed">
              Include <span className="font-mono-tabular">[MM:SS]</span> segment timestamps at natural pauses
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}
