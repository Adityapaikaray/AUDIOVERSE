import { useState } from 'react';
import { ArrowDown, ArrowUp, FileAudio, Layers, Loader2, Save, Trash2, Upload } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  decodeBase64Audio,
  decodeFileToAudioBuffer,
  renderConvertedAudioWav,
  renderMergedAudioWav,
} from '../lib/audio-dsp';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import type { GenerationRecord } from '../types/studio';

export type AudioUtilityId = 'audio_merger' | 'audio_converter';

interface QueuedClip {
  id: string;
  title: string;
  durationSec: number;
  buffer: AudioBuffer;
}

interface AudioUtilityViewProps {
  toolId: AudioUtilityId;
  isAuthenticated: boolean;
  generations: GenerationRecord[];
  onGenerationCreated: (gen: GenerationRecord) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

export function AudioUtilityView({
  toolId,
  isAuthenticated,
  generations,
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: AudioUtilityViewProps) {
  const isMerger = toolId === 'audio_merger';

  // Merger state
  const [queue, setQueue] = useState<QueuedClip[]>([]);
  const [crossfadeSec, setCrossfadeSec] = useState(0.2);

  // Converter state
  const [convBuffer, setConvBuffer] = useState<AudioBuffer | null>(null);
  const [convName, setConvName] = useState('');
  const [sampleRate, setSampleRate] = useState<16000 | 24000 | 44100 | 48000>(44100);
  const [channels, setChannels] = useState<1 | 2>(2);
  const [normalize, setNormalize] = useState(true);
  const [outputBytes, setOutputBytes] = useState(0);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [outputBase64, setOutputBase64] = useState('');
  const [outputDuration, setOutputDuration] = useState(0);

  const audioClips = generations.filter((g) => Boolean(g.audioBase64));

  const handleUploadMerger = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setErrorMessage('');
    try {
      const added: QueuedClip[] = [];
      for (const file of files) {
        const buf = await decodeFileToAudioBuffer(file);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: file.name,
          durationSec: Math.round(buf.duration * 10) / 10,
          buffer: buf,
        });
      }
      setQueue((prev) => [...prev, ...added].slice(0, 6));
      onToast('info', `Added ${added.length} clip(s) to merge timeline.`);
    } catch {
      setErrorMessage('Could not decode one or more audio files.');
    }
  };

  const handleAddLibraryClip = async (idStr: string) => {
    const clip = audioClips.find((g) => String(g.id) === idStr);
    if (!clip) return;
    setErrorMessage('');
    try {
      const buf = await decodeBase64Audio(clip.audioBase64);
      if (isMerger) {
        setQueue((prev) =>
          [
            ...prev,
            {
              id: `${Date.now()}-${clip.id}`,
              title: clip.title,
              durationSec: Math.round(buf.duration * 10) / 10,
              buffer: buf,
            },
          ].slice(0, 6),
        );
      } else {
        setConvBuffer(buf);
        setConvName(clip.title);
        setOutputBase64('');
      }
    } catch {
      setErrorMessage('Failed to decode selected library clip.');
    }
  };

  const handleUploadConverter = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    try {
      const buf = await decodeFileToAudioBuffer(file);
      setConvBuffer(buf);
      setConvName(file.name);
      setOutputBase64('');
      onToast('info', `Loaded "${file.name}" (${buf.sampleRate} Hz, ${buf.numberOfChannels}ch).`);
    } catch {
      setErrorMessage('Could not decode audio file.');
    }
  };

  const moveQueueItem = (index: number, dir: -1 | 1) => {
    setQueue((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleRunMerger = async () => {
    if (queue.length < 2) {
      setErrorMessage('Add at least 2 audio clips to merge.');
      return;
    }
    setIsProcessing(true);
    setErrorMessage('');
    try {
      const res = await renderMergedAudioWav(
        queue.map((q) => q.buffer),
        crossfadeSec,
      );
      setOutputBase64(res.audioBase64);
      setOutputDuration(res.durationSec);
      onToast('success', `Merged ${queue.length} clips (${res.durationSec}s).`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Audio merge failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRunConverter = async () => {
    if (!convBuffer) {
      setErrorMessage('Upload an audio file or pick a library clip first.');
      return;
    }
    setIsProcessing(true);
    setErrorMessage('');
    try {
      const res = await renderConvertedAudioWav(convBuffer, {
        targetSampleRate: sampleRate,
        channels,
        normalize,
      });
      setOutputBase64(res.audioBase64);
      setOutputDuration(res.durationSec);
      setOutputBytes(res.byteSize);
      onToast('success', `Converted to ${sampleRate} Hz ${channels === 1 ? 'Mono' : 'Stereo'} WAV.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Audio conversion failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveOutput = async () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!outputBase64) return;
    setIsSaving(true);
    try {
      const res = await authFetch('/api/generations/save-audio', {
        method: 'POST',
        body: JSON.stringify({
          type: 'mix',
          title: isMerger
            ? `Merged Sequence (${queue.length} clips)`
            : `${convName || 'Converted'} (${sampleRate}Hz)`,
          prompt: isMerger ? 'Merged audio sequence' : `Converted WAV ${sampleRate}Hz ${channels}ch`,
          category: isMerger ? 'Audio Merger' : 'Audio Converter',
          durationSec: outputDuration,
          creditsUsed: 0,
          audioBase64: outputBase64,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save audio.');
      onGenerationCreated(json.generation);
      onToast('success', 'Saved master file to Generation History.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          {isMerger ? 'Sequential Stitching & Crossfade' : 'Sample Rate & Channel Conversion'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          {isMerger ? 'Audio Merger' : 'Audio Converter'}
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          {isMerger
            ? 'Combine up to 6 voiceovers, intro jingles, and sound effects with smooth crossfades into a single WAV master.'
            : 'Convert and resample MP3, M4A, OGG, WebM, or WAV clips to 16kHz–48kHz Mono or Stereo studio WAV.'}
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 space-y-5 sm:space-y-6">
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <h2 className="text-base font-semibold text-[#252432]">
              {isMerger ? '1. Add & Order Clips (2–6 clips)' : '1. Load Audio File'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="cursor-pointer rounded-xl bg-[#FAFAFC] border border-dashed border-[#B6A8E8] hover:border-[#8175C9] p-4 flex items-center gap-3">
                <Upload className="w-5 h-5 text-[#8175C9] shrink-0" strokeWidth={1.6} />
                <span className="text-xs text-[#252432] truncate">
                  {isMerger
                    ? 'Upload audio files (.wav, .mp3...)'
                    : convName || 'Upload file to convert'}
                </span>
                <input
                  type="file"
                  accept="audio/*"
                  multiple={isMerger}
                  onChange={isMerger ? handleUploadMerger : handleUploadConverter}
                  className="hidden"
                />
              </label>

              <select
                defaultValue=""
                onChange={(e) => void handleAddLibraryClip(e.target.value)}
                className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
              >
                <option value="">
                  {audioClips.length === 0 ? 'No saved clips yet' : 'Add clip from Library...'}
                </option>
                {audioClips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.durationSec}s)
                  </option>
                ))}
              </select>
            </div>

            {isMerger ? (
              queue.length === 0 ? (
                <p className="text-xs text-[#777783] py-3">
                  Your merge queue is empty. Add at least two audio clips above.
                </p>
              ) : (
                <div className="divide-y divide-[#ECECF1] border border-[#ECECF1] rounded-xl overflow-hidden">
                  {queue.map((item, idx) => (
                    <div
                      key={item.id}
                      className="px-4 py-3 bg-[#FAFAFC] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#252432] truncate">
                          {idx + 1}. {item.title}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-[#777783]">
                          {item.durationSec}s · {item.buffer.sampleRate} Hz
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveQueueItem(idx, -1)}
                          aria-label="Move clip up"
                          className="w-9 h-9 rounded-lg bg-white border border-[#ECECF1] text-[#777783] hover:text-[#252432] flex items-center justify-center"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQueueItem(idx, 1)}
                          aria-label="Move clip down"
                          className="w-9 h-9 rounded-lg bg-white border border-[#ECECF1] text-[#777783] hover:text-[#252432] flex items-center justify-center"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setQueue((prev) => prev.filter((q) => q.id !== item.id))}
                          aria-label="Remove clip"
                          className="w-9 h-9 rounded-lg bg-white border border-[#ECECF1] text-[#777783] hover:text-[#C84655] flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : convBuffer ? (
              <div className="rounded-xl bg-[#FAFAFC] border border-[#ECECF1] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 text-xs">
                <div>
                  <span className="text-[#777783]">Source</span>
                  <p className="font-medium text-[#252432] mt-0.5 truncate">{convName}</p>
                </div>
                <div>
                  <span className="text-[#777783]">Input Rate</span>
                  <p className="font-mono-tabular text-[#252432] mt-0.5">
                    {convBuffer.sampleRate} Hz · {convBuffer.numberOfChannels}ch
                  </p>
                </div>
                <div>
                  <span className="text-[#777783]">Duration</span>
                  <p className="font-mono-tabular text-[#252432] mt-0.5">
                    {convBuffer.duration.toFixed(2)}s
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#777783] py-3">
                Upload an audio file or choose a clip from your library to inspect specs and convert.
              </p>
            )}

            {errorMessage && (
              <div className="rounded-xl bg-[#FDF4F5] border border-[#C84655]/30 px-4 py-3 text-xs text-[#C84655]">
                {errorMessage}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <LuxuryAudioPlayer
              title={isMerger ? 'Merged WAV Master' : 'Converted WAV Master'}
              subtitle={
                outputBase64
                  ? isMerger
                    ? `${queue.length} clips · ${outputDuration}s · ${crossfadeSec}s crossfade`
                    : `${sampleRate} Hz · ${channels === 1 ? 'Mono' : 'Stereo'} · ${Math.round(outputBytes / 1024)} KB`
                  : 'Render output to preview waveform and download WAV'
              }
              audioBase64={outputBase64}
              durationSec={outputDuration}
              downloadName={isMerger ? 'audioverse-merged' : `${convName || 'converted'}-${sampleRate}`}
              onOpenInEditor={onOpenInEditor}
            />

            {outputBase64 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveOutput}
                  className="px-4 py-2 rounded-xl bg-white border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center gap-1.5"
                >
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
                  ) : (
                    <Save className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                  )}
                  <span>Save to Cloud History</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <h2 className="text-base font-semibold text-[#252432]">
            {isMerger ? 'Merge Settings' : 'Export WAV Specs'}
          </h2>

          {isMerger ? (
            <div className="space-y-3">
              <div className="flex justify-between text-xs">
                <span className="text-[#777783]">Crossfade Overlap</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {crossfadeSec.toFixed(2)}s
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={crossfadeSec}
                onChange={(e) => setCrossfadeSec(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Target Sample Rate
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {([16000, 24000, 44100, 48000] as const).map((sr) => (
                    <button
                      key={sr}
                      type="button"
                      onClick={() => setSampleRate(sr)}
                      className={`py-2 rounded-xl text-xs font-mono-tabular font-medium border ${
                        sampleRate === sr
                          ? 'bg-[#8175C9] border-[#8175C9] text-white'
                          : 'bg-[#FAFAFC] border-[#ECECF1] text-[#252432]'
                      }`}
                    >
                      {sr / 1000} kHz
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Channels
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { ch: 1 as const, label: 'Mono (1ch)' },
                    { ch: 2 as const, label: 'Stereo (2ch)' },
                  ]).map((opt) => (
                    <button
                      key={opt.ch}
                      type="button"
                      onClick={() => setChannels(opt.ch)}
                      className={`py-2 rounded-xl text-xs font-medium border ${
                        channels === opt.ch
                          ? 'bg-[#8175C9] border-[#8175C9] text-white'
                          : 'bg-[#FAFAFC] border-[#ECECF1] text-[#252432]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-[#252432]">
                <input
                  type="checkbox"
                  checked={normalize}
                  onChange={(e) => setNormalize(e.target.checked)}
                  className="accent-[#8175C9]"
                />
                <span>Peak normalize loudness (-1 dBFS)</span>
              </label>
            </div>
          )}

          <button
            type="button"
            disabled={isProcessing}
            onClick={isMerger ? handleRunMerger : handleRunConverter}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {isProcessing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isMerger ? (
              <Layers className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <FileAudio className="w-4 h-4" strokeWidth={1.75} />
            )}
            <span>{isMerger ? 'Merge Audio Clips' : 'Convert to WAV'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
