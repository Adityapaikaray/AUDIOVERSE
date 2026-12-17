import { useEffect, useState } from 'react';
import { Loader2, Save, Sliders, Upload } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  audioBufferToWavBase64,
  decodeBase64Audio,
  decodeFileToAudioBuffer,
  renderNoiseReducedWav,
  renderSpeechEnhancedWav,
  renderVoiceChangedWav,
  renderVoiceIsolatedWav,
} from '../lib/audio-dsp';
import { LuxuryAudioPlayer } from '../components/LuxuryAudioPlayer';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import type { GenerationRecord } from '../types/studio';

export type AudioDspToolId =
  | 'speech_enhancer'
  | 'noise_remover'
  | 'voice_changer'
  | 'voice_isolator';

interface DspMeta {
  title: string;
  eyebrow: string;
  description: string;
  actionLabel: string;
}

const DSP_META: Record<AudioDspToolId, DspMeta> = {
  speech_enhancer: {
    title: 'Speech Enhancer',
    eyebrow: 'Broadcast Mastering Chain',
    description:
      'Apply studio high-pass rumble removal, presence EQ clarity, low-end vocal warmth, and dynamic compression.',
    actionLabel: 'Enhance Speech Audio',
  },
  noise_remover: {
    title: 'Noise Remover',
    eyebrow: 'Adaptive Cleanup DSP',
    description:
      'Attenuate room noise floor, 50Hz/60Hz AC mains hum, and high-frequency microphone hiss.',
    actionLabel: 'Clean Background Noise',
  },
  voice_changer: {
    title: 'Voice Changer',
    eyebrow: 'Pitch & Timbre Studio',
    description:
      'Shift vocal pitch in semitones and sculpt tonal character profiles with offline Web Audio DSP.',
    actionLabel: 'Transform Voice Character',
  },
  voice_isolator: {
    title: 'Voice Isolator',
    eyebrow: 'Center-Channel Extraction',
    description:
      'Extract center-panned speech from stereo mixes and focus vocal presence frequencies.',
    actionLabel: 'Isolate Center Vocals',
  },
};

interface AudioDspToolViewProps {
  toolId: AudioDspToolId;
  isAuthenticated: boolean;
  generations: GenerationRecord[];
  onGenerationCreated: (gen: GenerationRecord) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

export function AudioDspToolView({
  toolId,
  isAuthenticated,
  generations,
  onGenerationCreated,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: AudioDspToolViewProps) {
  const meta = DSP_META[toolId];
  const [sourceLabel, setSourceLabel] = useState('');
  const [sourceBuffer, setSourceBuffer] = useState<AudioBuffer | null>(null);
  const [sourceBase64, setSourceBase64] = useState('');
  const [sourceDuration, setSourceDuration] = useState(0);

  // Tool parameters
  const [clarityDb, setClarityDb] = useState(4.5);
  const [warmthDb, setWarmthDb] = useState(2.5);
  const [compression, setCompression] = useState(0.55);

  const [noiseStrength, setNoiseStrength] = useState(0.6);
  const [humCutHz, setHumCutHz] = useState<50 | 60>(50);

  const [semitones, setSemitones] = useState(-2);
  const [character, setCharacter] = useState<
    'natural' | 'warm_baritone' | 'bright_podcast' | 'radio_megaphone' | 'cathedral'
  >('warm_baritone');

  const [centerFocus, setCenterFocus] = useState(0.7);
  const [bandTightness, setBandTightness] = useState(0.5);

  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [outputBase64, setOutputBase64] = useState('');
  const [outputDuration, setOutputDuration] = useState(0);

  useEffect(() => {
    setErrorMessage('');
    setOutputBase64('');
    setOutputDuration(0);
  }, [toolId]);

  const audioGenerations = generations.filter((g) => Boolean(g.audioBase64));

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage('');
    try {
      const buf = await decodeFileToAudioBuffer(file);
      const b64 = audioBufferToWavBase64(buf);
      setSourceBuffer(buf);
      setSourceBase64(b64);
      setSourceDuration(Math.round(buf.duration * 10) / 10);
      setSourceLabel(file.name);
      setOutputBase64('');
      onToast('info', `Loaded "${file.name}" (${buf.duration.toFixed(1)}s).`);
    } catch {
      const msg = 'Could not decode this audio file. Try WAV, MP3, OGG, or M4A.';
      setErrorMessage(msg);
      onToast('error', msg);
    }
  };

  const handleSelectGeneration = async (idStr: string) => {
    const gen = audioGenerations.find((g) => String(g.id) === idStr);
    if (!gen) return;
    setErrorMessage('');
    try {
      const buf = await decodeBase64Audio(gen.audioBase64);
      setSourceBuffer(buf);
      setSourceBase64(gen.audioBase64);
      setSourceDuration(Math.round(buf.duration * 10) / 10);
      setSourceLabel(gen.title);
      setOutputBase64('');
    } catch {
      setErrorMessage('Failed to decode selected library clip.');
    }
  };

  const handleProcess = async () => {
    if (!sourceBuffer) {
      setErrorMessage('Upload an audio file or select a clip from your library first.');
      return;
    }
    setIsProcessing(true);
    setErrorMessage('');
    try {
      let res: { audioBase64: string; durationSec: number };
      if (toolId === 'speech_enhancer') {
        res = await renderSpeechEnhancedWav(sourceBuffer, {
          clarityDb,
          warmthDb,
          compression,
        });
      } else if (toolId === 'noise_remover') {
        res = await renderNoiseReducedWav(sourceBuffer, {
          strength: noiseStrength,
          humCutHz,
        });
      } else if (toolId === 'voice_changer') {
        res = await renderVoiceChangedWav(sourceBuffer, {
          semitones,
          character,
        });
      } else {
        res = await renderVoiceIsolatedWav(sourceBuffer, {
          centerFocus,
          bandTightness,
        });
      }
      setOutputBase64(res.audioBase64);
      setOutputDuration(res.durationSec);
      onToast('success', `${meta.title} processing completed.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'DSP audio processing failed.';
      setErrorMessage(msg);
      onToast('error', msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveToCloud = async () => {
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
          title: `${meta.title} — ${sourceLabel || 'Master'}`,
          prompt: `Processed with ${meta.title}`,
          category: meta.title,
          durationSec: outputDuration,
          creditsUsed: 0,
          audioBase64: outputBase64,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save processed track.');
      onGenerationCreated(json.generation);
      onToast('success', 'Processed audio saved to Generation History.');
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
          {meta.eyebrow}
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          {meta.title}
        </h1>
        <p className="text-sm text-[#777783] mt-1">{meta.description}</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 sm:gap-6">
        <div className="xl:col-span-2 space-y-5 sm:space-y-6">
          {/* Audio Input Selector */}
          <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
            <h2 className="text-base font-semibold text-[#252432]">1. Select Source Audio</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="cursor-pointer rounded-xl bg-[#FAFAFC] border border-dashed border-[#B6A8E8] hover:border-[#8175C9] p-4 flex items-center gap-3 transition-colors">
                <Upload className="w-5 h-5 text-[#8175C9] shrink-0" strokeWidth={1.6} />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#252432] truncate">
                    {sourceLabel || 'Upload audio file (.wav, .mp3, .m4a)'}
                  </p>
                  <p className="text-[11px] text-[#777783]">Processed locally via Web Audio API</p>
                </div>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadFile}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Or pick from Generation History
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => void handleSelectGeneration(e.target.value)}
                  className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
                >
                  <option value="">
                    {audioGenerations.length === 0
                      ? 'No saved audio clips yet'
                      : 'Select a saved audio clip...'}
                  </option>
                  {audioGenerations.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.durationSec}s)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!sourceBuffer ? (
              <p className="text-xs text-[#777783] py-2">
                No audio loaded yet. Upload a recording or select a generated TTS/SFX clip above.
              </p>
            ) : (
              <LuxuryAudioPlayer
                title={`Original — ${sourceLabel}`}
                subtitle={`Source input · ${sourceDuration}s`}
                audioBase64={sourceBase64}
                durationSec={sourceDuration}
                height={56}
              />
            )}
          </div>

          {/* Error & Output Preview */}
          {errorMessage && (
            <div className="rounded-xl bg-[#FDF4F5] border border-[#C84655]/30 px-4 py-3 text-xs text-[#C84655]">
              {errorMessage}
            </div>
          )}

          <div className="space-y-3">
            <LuxuryAudioPlayer
              title={`Processed — ${meta.title}`}
              subtitle={
                outputBase64
                  ? `${sourceLabel || 'Audio'} · ${outputDuration}s · 44.1kHz WAV`
                  : `Click "${meta.actionLabel}" to render processed audio`
              }
              audioBase64={outputBase64}
              durationSec={outputDuration}
              downloadName={`${toolId}-master`}
              onOpenInEditor={onOpenInEditor}
            />

            {outputBase64 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveToCloud}
                  className="px-4 py-2 rounded-xl bg-white border border-[#ECECF1] hover:border-[#8175C9] text-xs font-medium text-[#252432] flex items-center gap-1.5 transition-colors"
                >
                  {isSaving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
                  ) : (
                    <Save className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                  )}
                  <span>Save Master to Cloud Library</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* DSP Controls */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-5 h-fit luxury-shadow">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
            <h2 className="text-base font-semibold text-[#252432]">DSP Controls</h2>
          </div>

          {toolId === 'speech_enhancer' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#777783]">Vocal Presence (+3.2kHz)</span>
                  <span className="font-mono-tabular font-medium text-[#252432]">+{clarityDb} dB</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={9}
                  step={0.5}
                  value={clarityDb}
                  onChange={(e) => setClarityDb(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#777783]">Vocal Warmth (190Hz)</span>
                  <span className="font-mono-tabular font-medium text-[#252432]">+{warmthDb} dB</span>
                </div>
                <input
                  type="range"
                  min={-3}
                  max={8}
                  step={0.5}
                  value={warmthDb}
                  onChange={(e) => setWarmthDb(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#777783]">Broadcast Compression</span>
                  <span className="font-mono-tabular font-medium text-[#252432]">
                    {Math.round(compression * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={compression}
                  onChange={(e) => setCompression(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
            </div>
          )}

          {toolId === 'noise_remover' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#777783]">Reduction Strength</span>
                  <span className="font-mono-tabular font-medium text-[#252432]">
                    {Math.round(noiseStrength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={noiseStrength}
                  onChange={(e) => setNoiseStrength(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Power Hum Notch Filter
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[50, 60].map((hz) => (
                    <button
                      key={hz}
                      type="button"
                      onClick={() => setHumCutHz(hz as 50 | 60)}
                      className={`py-2 rounded-xl text-xs font-mono-tabular font-medium border ${
                        humCutHz === hz
                          ? 'bg-[#8175C9] border-[#8175C9] text-white'
                          : 'bg-[#FAFAFC] border-[#ECECF1] text-[#252432]'
                      }`}
                    >
                      {hz} Hz ({hz === 50 ? 'India' : 'US'})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {toolId === 'voice_changer' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#777783]">Pitch Shift</span>
                  <span className="font-mono-tabular font-medium text-[#252432]">
                    {semitones >= 0 ? `+${semitones}` : semitones} semitones
                  </span>
                </div>
                <input
                  type="range"
                  min={-8}
                  max={8}
                  step={1}
                  value={semitones}
                  onChange={(e) => setSemitones(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1.5">
                  Vocal Character Profile
                </label>
                <select
                  value={character}
                  onChange={(e) =>
                    setCharacter(
                      e.target.value as
                        | 'natural'
                        | 'warm_baritone'
                        | 'bright_podcast'
                        | 'radio_megaphone'
                        | 'cathedral',
                    )
                  }
                  className="w-full rounded-xl bg-[#FAFAFC] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432]"
                >
                  <option value="warm_baritone">Warm Baritone</option>
                  <option value="bright_podcast">Bright Podcast Air</option>
                  <option value="radio_megaphone">Vintage Radio / Telephone</option>
                  <option value="cathedral">Cathedral Reverb Hall</option>
                  <option value="natural">Neutral Pitch Only</option>
                </select>
              </div>
            </div>
          )}

          {toolId === 'voice_isolator' && (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#777783]">Center-Channel Focus</span>
                  <span className="font-mono-tabular font-medium text-[#252432]">
                    {Math.round(centerFocus * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={centerFocus}
                  onChange={(e) => setCenterFocus(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#777783]">Speech Band Tightness</span>
                  <span className="font-mono-tabular font-medium text-[#252432]">
                    {Math.round(bandTightness * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={bandTightness}
                  onChange={(e) => setBandTightness(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={isProcessing || !sourceBuffer}
            onClick={handleProcess}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processing Audio...</span>
              </>
            ) : (
              <span>{meta.actionLabel}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
