import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Pause,
  Play,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  decodeBase64Audio,
  downloadBase64Wav,
  extractWaveformPeaks,
  getAudioContext,
} from '../lib/audio-dsp';
import { WaveformCanvas } from './WaveformCanvas';
import type { ActiveAudioTrack } from './MiniPlayerBar';

interface LuxuryAudioPlayerProps {
  title: string;
  subtitle?: string;
  audioBase64: string;
  durationSec?: number;
  downloadName?: string;
  emptyMessage?: string;
  height?: number;
  onOpenInEditor?: (track: ActiveAudioTrack) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = Math.floor(safe % 60);
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function LuxuryAudioPlayer({
  title,
  subtitle,
  audioBase64,
  durationSec: propDuration,
  downloadName,
  emptyMessage = 'Generate or preview audio to inspect the waveform.',
  height = 84,
  onOpenInEditor,
}: LuxuryAudioPlayerProps) {
  const [peaks, setPeaks] = useState<number[]>([]);
  const [durationSec, setDurationSec] = useState(propDuration ?? 0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  const bufferRef = useRef<AudioBuffer | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const startCtxRef = useRef(0);
  const offsetRef = useRef(0);
  const speedRef = useRef(playbackSpeed);
  speedRef.current = playbackSpeed;

  const stopPlayback = () => {
    if (sourceRef.current) {
      try {
        sourceRef.current.onended = null;
        sourceRef.current.stop();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }
    gainRef.current = null;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => () => stopPlayback(), []);

  useEffect(() => {
    stopPlayback();
    setCurrentTime(0);
    if (!audioBase64) {
      bufferRef.current = null;
      setPeaks([]);
      setDurationSec(0);
      return;
    }

    let cancelled = false;
    const decode = async () => {
      try {
        const buf = await decodeBase64Audio(audioBase64);
        if (cancelled) return;
        bufferRef.current = buf;
        setDurationSec(propDuration && propDuration > 0 ? propDuration : Math.round(buf.duration * 10) / 10);
        setPeaks(extractWaveformPeaks(buf, 92));
      } catch {
        if (!cancelled) {
          bufferRef.current = null;
          setPeaks([]);
        }
      }
    };
    void decode();
    return () => {
      cancelled = true;
    };
  }, [audioBase64, propDuration]);

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const startAt = (seekSec: number, rateOverride?: number) => {
    const buffer = bufferRef.current;
    if (!buffer) return;
    stopPlayback();

    const rate = rateOverride ?? speedRef.current;
    const ctx = getAudioContext();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    const gainNode = ctx.createGain();
    gainNode.gain.value = muted ? 0 : volume;
    src.connect(gainNode);
    gainNode.connect(ctx.destination);

    const safeOffset = Math.max(0, Math.min(seekSec, Math.max(0, buffer.duration - 0.02)));
    offsetRef.current = safeOffset;
    startCtxRef.current = ctx.currentTime;

    src.onended = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      offsetRef.current = 0;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };

    src.start(0, safeOffset);
    sourceRef.current = src;
    gainRef.current = gainNode;
    setIsPlaying(true);

    const tick = () => {
      const elapsed = (ctx.currentTime - startCtxRef.current) * rate + offsetRef.current;
      if (elapsed >= buffer.duration) {
        setCurrentTime(buffer.duration);
        return;
      }
      setCurrentTime(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const total = durationSec || bufferRef.current?.duration || 0;

  return (
    <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 sm:space-y-5 luxury-shadow">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#777783]">
            Studio Output
          </p>
          <h2 className="text-base font-medium text-[#252432] mt-0.5 truncate">{title}</h2>
          <p className="text-xs text-[#777783] mt-0.5">
            {subtitle || (audioBase64 ? `${total.toFixed(1)}s lossless WAV` : emptyMessage)}
          </p>
        </div>

        {audioBase64 && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
            {onOpenInEditor && (
              <button
                type="button"
                onClick={() =>
                  onOpenInEditor({
                    id: `player-${Date.now()}`,
                    title,
                    subtitle: subtitle || `${total.toFixed(1)}s WAV`,
                    audioBase64,
                    durationSec: total,
                  })
                }
                className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Sliders className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                <span>Open in Editor</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadBase64Wav(audioBase64, downloadName || title || 'audioverse')}
              className="flex-1 sm:flex-initial min-h-[40px] px-3.5 py-2 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Download WAV</span>
            </button>
          </div>
        )}
      </div>

      {/* Minimal Waveform Surface */}
      <div className="rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3 sm:px-4 py-3">
        <WaveformCanvas
          peaks={peaks}
          durationSec={total}
          currentTimeSec={currentTime}
          height={height}
          onSeek={(sec) => {
            setCurrentTime(sec);
            if (isPlaying) startAt(sec);
          }}
        />
      </div>

      {/* Controls Bar: Play/Pause, Timeline, Volume, Speed */}
      {audioBase64 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => (isPlaying ? stopPlayback() : startAt(currentTime))}
              className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-[#252432] hover:bg-[#8175C9] text-white flex items-center justify-center shrink-0 transition-colors"
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Play className="w-4 h-4 ml-0.5" strokeWidth={1.75} />
              )}
            </button>

            <span className="text-xs font-mono-tabular text-[#777783] w-9 sm:w-10 text-right shrink-0">
              {formatClock(currentTime)}
            </span>

            <input
              type="range"
              min={0}
              max={Math.max(0.1, total)}
              step={0.05}
              value={Math.min(currentTime, Math.max(0.1, total))}
              onChange={(e) => {
                const sec = Number(e.target.value);
                setCurrentTime(sec);
                if (isPlaying) startAt(sec);
              }}
              className="studio-slider flex-1 min-w-0"
              aria-label="Audio timeline"
            />

            <span className="text-xs font-mono-tabular text-[#777783] w-9 sm:w-10 shrink-0">
              {formatClock(total)}
            </span>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
            {/* Volume */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="p-2 rounded-lg text-[#777783] hover:text-[#252432] transition-colors"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-4 h-4" strokeWidth={1.6} />
                ) : (
                  <Volume2 className="w-4 h-4" strokeWidth={1.6} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  if (v > 0 && muted) setMuted(false);
                }}
                className="studio-slider w-20"
                aria-label="Volume"
              />
            </div>

            {/* Playback Speed */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#F8F8FB] border border-[#ECECF1]">
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => {
                    setPlaybackSpeed(sp);
                    if (isPlaying) startAt(currentTime, sp);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono-tabular font-medium transition-colors whitespace-nowrap ${
                    playbackSpeed === sp
                      ? 'bg-white text-[#8175C9] shadow-xs border border-[#ECECF1]'
                      : 'text-[#777783] hover:text-[#252432]'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
