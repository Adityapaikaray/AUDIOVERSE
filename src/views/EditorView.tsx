import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Scissors,
  Sliders,
  Upload,
  Volume2,
  ZoomIn,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  decodeBase64Audio,
  decodeFileToAudioBuffer,
  downloadBase64Wav,
  extractWaveformPeaks,
  getAudioContext,
  renderMixedEditorAudio,
} from '../lib/audio-dsp';
import { WaveformCanvas } from '../components/WaveformCanvas';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import type { GenerationRecord, ProjectRecord } from '../types/studio';

interface EditorViewProps {
  isAuthenticated: boolean;
  initialTrack: ActiveAudioTrack | null;
  generations: GenerationRecord[];
  projects: ProjectRecord[];
  onGenerationCreated: (gen: GenerationRecord) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

export function EditorView({
  isAuthenticated,
  initialTrack,
  generations,
  projects,
  onGenerationCreated,
  onToast,
  onRequireAuth,
}: EditorViewProps) {
  const [trackTitle, setTrackTitle] = useState('Studio Mix 01');
  const [primaryBuffer, setPrimaryBuffer] = useState<AudioBuffer | null>(null);
  const [primaryPeaks, setPrimaryPeaks] = useState<number[]>([]);
  const [primaryDuration, setPrimaryDuration] = useState(0);

  const [bgBuffer, setBgBuffer] = useState<AudioBuffer | null>(null);
  const [bgTitle, setBgTitle] = useState('None');

  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState(0);
  const [primaryGain, setPrimaryGain] = useState(1.0);
  const [bgGain, setBgGain] = useState(0.28);
  const [fadeInSec, setFadeInSec] = useState(0.15);
  const [fadeOutSec, setFadeOutSec] = useState(0.4);
  const [projectId, setProjectId] = useState('');
  const [zoomLevel, setZoomLevel] = useState<1 | 2 | 4>(1);
  const [openMobilePanel, setOpenMobilePanel] = useState<'trim' | 'fade' | 'mixer' | null>('trim');

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportedBase64, setExportedBase64] = useState('');

  const primarySrcRef = useRef<AudioBufferSourceNode | null>(null);
  const bgSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopPreview = () => {
    [primarySrcRef.current, bgSrcRef.current].forEach((node) => {
      if (node) {
        try {
          node.onended = null;
          node.stop();
        } catch {
          // ignore
        }
      }
    });
    primarySrcRef.current = null;
    bgSrcRef.current = null;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => () => stopPreview(), []);

  const loadPrimaryBuffer = (buffer: AudioBuffer, title: string) => {
    stopPreview();
    setPrimaryBuffer(buffer);
    setTrackTitle(`${title} (Edited)`);
    const dur = Math.round(buffer.duration * 100) / 100;
    setPrimaryDuration(dur);
    setTrimStartSec(0);
    setTrimEndSec(dur);
    setCurrentTime(0);
    setExportedBase64('');
    setPrimaryPeaks(extractWaveformPeaks(buffer, 140));
  };

  useEffect(() => {
    if (!initialTrack?.audioBase64) return;
    let cancelled = false;
    const load = async () => {
      try {
        const buf = await decodeBase64Audio(initialTrack.audioBase64);
        if (!cancelled) {
          loadPrimaryBuffer(buf, initialTrack.title);
        }
      } catch {
        if (!cancelled) onToast('error', 'Could not decode selected audio track.');
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [initialTrack?.id]);

  const handleLoadLibraryPrimary = async (genIdStr: string) => {
    const gen = generations.find((g) => String(g.id) === genIdStr);
    if (!gen || !gen.audioBase64) return;
    try {
      const buf = await decodeBase64Audio(gen.audioBase64);
      loadPrimaryBuffer(buf, gen.title);
    } catch {
      onToast('error', 'Failed to load clip into editor.');
    }
  };

  const handleLoadLibraryBg = async (genIdStr: string) => {
    if (!genIdStr) {
      setBgBuffer(null);
      setBgTitle('None');
      return;
    }
    const gen = generations.find((g) => String(g.id) === genIdStr);
    if (!gen || !gen.audioBase64) return;
    try {
      const buf = await decodeBase64Audio(gen.audioBase64);
      setBgBuffer(buf);
      setBgTitle(gen.title);
    } catch {
      onToast('error', 'Failed to load background audio layer.');
    }
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'primary' | 'bg',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await decodeFileToAudioBuffer(file);
      if (target === 'primary') {
        loadPrimaryBuffer(buf, file.name.replace(/\.[^/.]+$/, ''));
      } else {
        setBgBuffer(buf);
        setBgTitle(file.name);
      }
      onToast(
        'success',
        `Loaded ${file.name} into ${target === 'primary' ? 'Main Track' : 'Background Layer'}.`,
      );
    } catch {
      onToast('error', 'Unsupported or corrupted audio file.');
    } finally {
      e.target.value = '';
    }
  };

  const startPreviewAt = (seekAbsoluteSec: number) => {
    if (!primaryBuffer) return;
    stopPreview();

    const start = Math.max(trimStartSec, Math.min(seekAbsoluteSec, trimEndSec - 0.05));
    const playDur = Math.max(0.05, trimEndSec - start);

    const ctx = getAudioContext();
    const now = ctx.currentTime;

    const pSrc = ctx.createBufferSource();
    pSrc.buffer = primaryBuffer;
    const pGainNode = ctx.createGain();
    pGainNode.gain.setValueAtTime(primaryGain, now);
    if (fadeOutSec > 0.01) {
      const fadeStart = now + Math.max(0, playDur - fadeOutSec);
      pGainNode.gain.setValueAtTime(primaryGain, fadeStart);
      pGainNode.gain.linearRampToValueAtTime(0.0001, now + playDur);
    }
    pSrc.connect(pGainNode);
    pGainNode.connect(ctx.destination);
    pSrc.start(now, start, playDur);
    primarySrcRef.current = pSrc;

    if (bgBuffer && bgGain > 0.01) {
      const bSrc = ctx.createBufferSource();
      bSrc.buffer = bgBuffer;
      bSrc.loop = true;
      const bGainNode = ctx.createGain();
      bGainNode.gain.setValueAtTime(bgGain, now);
      bSrc.connect(bGainNode);
      bGainNode.connect(ctx.destination);
      bSrc.start(now);
      bSrc.stop(now + playDur);
      bgSrcRef.current = bSrc;
    }

    pSrc.onended = () => {
      stopPreview();
      setCurrentTime(trimStartSec);
    };

    setIsPlaying(true);
    const tick = () => {
      const elapsed = ctx.currentTime - now;
      const pos = start + elapsed;
      if (pos >= trimEndSec) {
        setCurrentTime(trimEndSec);
        return;
      }
      setCurrentTime(pos);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleRenderMix = async (saveToCloud: boolean) => {
    if (!primaryBuffer) {
      onToast('error', 'Load a primary audio clip before exporting.');
      return;
    }
    if (saveToCloud && !isAuthenticated) {
      onRequireAuth();
      return;
    }

    setIsExporting(true);
    try {
      const res = await renderMixedEditorAudio({
        primaryBuffer,
        bgBuffer,
        trimStartSec,
        trimEndSec,
        primaryGain,
        bgGain,
        fadeInSec,
        fadeOutSec,
      });
      setExportedBase64(res.audioBase64);

      if (saveToCloud) {
        const apiRes = await authFetch('/api/generations/save-audio', {
          method: 'POST',
          body: JSON.stringify({
            type: 'mix',
            title: trackTitle.trim() || 'Studio Mix',
            prompt: `Trimmed ${trimStartSec.toFixed(1)}s–${trimEndSec.toFixed(1)}s${bgBuffer ? ` + ${bgTitle}` : ''}`,
            category: 'Mix',
            durationSec: res.durationSec,
            creditsUsed: 0,
            audioBase64: res.audioBase64,
            projectId: projectId ? Number(projectId) : null,
            metadataJson: JSON.stringify({
              fadeInSec,
              fadeOutSec,
              hasBackgroundLayer: Boolean(bgBuffer),
            }),
          }),
        });
        const json = await apiRes.json();
        if (!apiRes.ok) throw new Error(json.error || 'Failed to save mix.');
        onGenerationCreated(json.generation);
        onToast('success', 'Mastered mix saved to your cloud library.');
      } else {
        downloadBase64Wav(res.audioBase64, trackTitle.trim() || 'audioverse-mix');
        onToast('success', 'Mastered WAV exported.');
      }
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
            Precision Waveform Mastering
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
            Audio Editor
          </h1>
          <p className="text-sm text-[#777783] mt-1">
            Trim regions, shape fade envelopes, mix background layers, and export lossless WAV audio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!primaryBuffer || isExporting}
            onClick={() => handleRenderMix(true)}
            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2.5 rounded-xl bg-white border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap luxury-shadow"
          >
            {isExporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8175C9]" />
            ) : (
              <Save className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
            )}
            <span>Save Mix to Library</span>
          </button>
          <button
            type="button"
            disabled={!primaryBuffer || isExporting}
            onClick={() => handleRenderMix(false)}
            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Export Master WAV</span>
          </button>
        </div>
      </div>

      {/* Track Source Loaders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-5 space-y-3 luxury-shadow">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#252432]">Track 1 · Primary Audio</span>
            <label className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#8175C9] hover:text-[#6E62B6] cursor-pointer flex items-center gap-1.5 transition-colors">
              <Upload className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Upload File</span>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => handleFileUpload(e, 'primary')}
                className="hidden"
              />
            </label>
          </div>
          <select
            value=""
            onChange={(e) => handleLoadLibraryPrimary(e.target.value)}
            className="w-full min-h-[42px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-xs text-[#252432] focus:outline-none focus:border-[#8175C9]"
          >
            <option value="">Load a clip from Generation History...</option>
            {generations
              .filter((g) => Boolean(g.audioBase64))
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.type.toUpperCase()} · {g.durationSec}s)
                </option>
              ))}
          </select>
        </div>

        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-5 space-y-3 luxury-shadow">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#252432] truncate max-w-[220px] sm:max-w-none">
              Track 2 · Background Mix ({bgTitle})
            </span>
            <label className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B99A70] text-xs font-medium text-[#B99A70] hover:text-[#9C7F58] cursor-pointer flex items-center gap-1.5 transition-colors">
              <Upload className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Upload Layer</span>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => handleFileUpload(e, 'bg')}
                className="hidden"
              />
            </label>
          </div>
          <select
            value=""
            onChange={(e) => handleLoadLibraryBg(e.target.value)}
            className="w-full min-h-[42px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-xs text-[#252432] focus:outline-none focus:border-[#8175C9]"
          >
            <option value="">Optional: Mix with SFX or background audio...</option>
            {generations
              .filter((g) => Boolean(g.audioBase64))
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.type.toUpperCase()} · {g.durationSec}s)
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Main Waveform Timeline */}
      <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 sm:space-y-5 luxury-shadow">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <input
              type="text"
              value={trackTitle}
              onChange={(e) => setTrackTitle(e.target.value)}
              aria-label="Mix title"
              className="min-h-[40px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2 text-sm font-medium text-[#252432] focus:outline-none focus:border-[#8175C9] sm:max-w-xs w-full"
            />
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              aria-label="Assign mix to project"
              className="min-h-[40px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2 text-xs text-[#252432] focus:outline-none focus:border-[#8175C9] w-full sm:w-auto"
            >
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
            <span className="text-xs font-mono-tabular text-[#777783]">
              Window: {Math.max(0, trimEndSec - trimStartSec).toFixed(2)}s /{' '}
              {primaryDuration.toFixed(2)}s
            </span>

            {primaryBuffer && (
              <div
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F8F8FB] border border-[#ECECF1]"
                role="group"
                aria-label="Timeline zoom"
              >
                <span className="px-1.5 text-[#777783]" aria-hidden="true">
                  <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.6} />
                </span>
                {([1, 2, 4] as const).map((zoom) => (
                  <button
                    key={zoom}
                    type="button"
                    onClick={() => setZoomLevel(zoom)}
                    className={`px-2 py-1 rounded-md text-[11px] font-mono-tabular font-medium transition-colors ${
                      zoomLevel === zoom
                        ? 'bg-white text-[#8175C9] border border-[#ECECF1]'
                        : 'text-[#777783] hover:text-[#252432]'
                    }`}
                  >
                    {zoom}x
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Dedicated horizontal scroll container strictly inside waveform timeline when zoomed */}
        <div className="rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3 sm:p-4 overflow-x-auto">
          {primaryBuffer ? (
            <div style={{ width: `${zoomLevel * 100}%`, minWidth: '100%' }}>
              <WaveformCanvas
                peaks={primaryPeaks}
                durationSec={primaryDuration}
                currentTimeSec={currentTime}
                trimStartSec={trimStartSec}
                trimEndSec={trimEndSec}
                height={128}
                onSeek={(sec) => {
                  setCurrentTime(sec);
                  if (isPlaying) startPreviewAt(sec);
                }}
              />
            </div>
          ) : (
            <div className="h-[128px] flex flex-col items-center justify-center text-center gap-2 px-3">
              <Layers className="w-6 h-6 text-[#B6A8E8]" strokeWidth={1.5} />
              <p className="text-xs sm:text-sm text-[#777783]">
                Select a generated clip above or upload an audio file to edit its waveform.
              </p>
            </div>
          )}
        </div>

        {primaryBuffer && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() =>
                  isPlaying
                    ? stopPreview()
                    : startPreviewAt(currentTime < trimStartSec ? trimStartSec : currentTime)
                }
                className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-4 py-2 rounded-xl bg-[#252432] hover:bg-[#8175C9] text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5" strokeWidth={1.75} />
                ) : (
                  <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span>{isPlaying ? 'Pause' : 'Play Trim Region'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopPreview();
                  setTrimStartSec(0);
                  setTrimEndSec(primaryDuration);
                  setFadeInSec(0.15);
                  setFadeOutSec(0.4);
                  setPrimaryGain(1.0);
                  setZoomLevel(1);
                  setCurrentTime(0);
                }}
                className="min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#777783]" strokeWidth={1.6} />
                <span>Reset</span>
              </button>
            </div>

            {exportedBase64 && (
              <span className="text-xs text-[#389B75] font-medium font-mono-tabular">
                Master render ready
              </span>
            )}
          </div>
        )}
      </div>

      {/* Trim, Fades & Mix Controls (Accordion on mobile, 3-col grid on tablet/desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        {/* Trim & Cut */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 luxury-shadow">
          <button
            type="button"
            onClick={() => setOpenMobilePanel((p) => (p === 'trim' ? null : 'trim'))}
            className="w-full md:pointer-events-none flex items-center justify-between gap-2 text-sm font-semibold text-[#252432] min-h-[36px] md:min-h-0"
          >
            <span className="flex items-center gap-2">
              <Scissors className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
              <span>Trim & Cut Region</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#777783] md:hidden transition-transform ${
                openMobilePanel === 'trim' ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className={`${openMobilePanel === 'trim' ? 'block' : 'hidden'} md:block space-y-4 pt-4`}>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#777783]">Start Trim</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {trimStartSec.toFixed(2)}s
                </span>
              </div>
              <input
                type="range"
                disabled={!primaryBuffer}
                min={0}
                max={Math.max(0.1, trimEndSec - 0.1)}
                step={0.05}
                value={trimStartSec}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setTrimStartSec(v);
                  if (currentTime < v) setCurrentTime(v);
                }}
                className="studio-slider w-full"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#777783]">End Trim</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {trimEndSec.toFixed(2)}s
                </span>
              </div>
              <input
                type="range"
                disabled={!primaryBuffer}
                min={Math.min(primaryDuration, trimStartSec + 0.1)}
                max={Math.max(0.1, primaryDuration)}
                step={0.05}
                value={trimEndSec}
                onChange={(e) => setTrimEndSec(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          </div>
        </div>

        {/* Fade Envelopes */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 luxury-shadow">
          <button
            type="button"
            onClick={() => setOpenMobilePanel((p) => (p === 'fade' ? null : 'fade'))}
            className="w-full md:pointer-events-none flex items-center justify-between gap-2 text-sm font-semibold text-[#252432] min-h-[36px] md:min-h-0"
          >
            <span className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
              <span>Fade Envelopes</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#777783] md:hidden transition-transform ${
                openMobilePanel === 'fade' ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className={`${openMobilePanel === 'fade' ? 'block' : 'hidden'} md:block space-y-4 pt-4`}>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#777783]">Fade In</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {fadeInSec.toFixed(2)}s
                </span>
              </div>
              <input
                type="range"
                disabled={!primaryBuffer}
                min={0}
                max={3}
                step={0.05}
                value={fadeInSec}
                onChange={(e) => setFadeInSec(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#777783]">Fade Out</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {fadeOutSec.toFixed(2)}s
                </span>
              </div>
              <input
                type="range"
                disabled={!primaryBuffer}
                min={0}
                max={3}
                step={0.05}
                value={fadeOutSec}
                onChange={(e) => setFadeOutSec(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          </div>
        </div>

        {/* Track Gain Mixer */}
        <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 luxury-shadow">
          <button
            type="button"
            onClick={() => setOpenMobilePanel((p) => (p === 'mixer' ? null : 'mixer'))}
            className="w-full md:pointer-events-none flex items-center justify-between gap-2 text-sm font-semibold text-[#252432] min-h-[36px] md:min-h-0"
          >
            <span className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
              <span>Track Gain Mixer</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#777783] md:hidden transition-transform ${
                openMobilePanel === 'mixer' ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className={`${openMobilePanel === 'mixer' ? 'block' : 'hidden'} md:block space-y-4 pt-4`}>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#777783]">Primary Track Gain</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {Math.round(primaryGain * 100)}%
                </span>
              </div>
              <input
                type="range"
                disabled={!primaryBuffer}
                min={0}
                max={1.5}
                step={0.05}
                value={primaryGain}
                onChange={(e) => setPrimaryGain(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-[#777783]">Background Layer Gain</span>
                <span className="font-mono-tabular font-medium text-[#252432]">
                  {Math.round(bgGain * 100)}%
                </span>
              </div>
              <input
                type="range"
                disabled={!bgBuffer}
                min={0}
                max={1}
                step={0.02}
                value={bgGain}
                onChange={(e) => setBgGain(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
