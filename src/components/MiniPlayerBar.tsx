import { Download, Pause, Play, Sliders, Volume2, VolumeX, X } from 'lucide-react';
import { downloadBase64Wav } from '../lib/audio-dsp';

export interface ActiveAudioTrack {
  id: string;
  title: string;
  subtitle: string;
  audioBase64: string;
  durationSec: number;
}

interface MiniPlayerBarProps {
  track: ActiveAudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackSpeed: number;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onSpeedChange: (speed: number) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onClose: () => void;
}

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = Math.floor(safe % 60);
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function MiniPlayerBar({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  playbackSpeed,
  onTogglePlay,
  onSeek,
  onVolumeChange,
  onSpeedChange,
  onOpenInEditor,
  onClose,
}: MiniPlayerBarProps) {
  if (!track) return null;
  const total = duration || track.durationSec || 1;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#ECECF1] bg-white/95 backdrop-blur-md px-4 lg:pl-72 py-3 luxury-shadow">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onTogglePlay}
            className="w-9 h-9 rounded-xl bg-[#252432] hover:bg-[#8175C9] text-white flex items-center justify-center shrink-0 transition-colors"
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <Play className="w-4 h-4 ml-0.5" strokeWidth={1.75} />
            )}
          </button>
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#252432] truncate">{track.title}</p>
            <p className="text-xs text-[#777783] truncate">{track.subtitle}</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-3 flex-1 max-w-md">
          <span className="text-xs font-mono-tabular text-[#777783] w-10 text-right">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={total}
            step={0.05}
            value={Math.min(currentTime, total)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="studio-slider flex-1"
            aria-label="Seek playback position"
          />
          <span className="text-xs font-mono-tabular text-[#777783] w-10">
            {formatTime(total)}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden xl:flex items-center gap-1.5 mr-1">
            <button
              type="button"
              onClick={() => onVolumeChange(volume === 0 ? 0.9 : 0)}
              className="p-1 text-[#777783] hover:text-[#252432]"
              aria-label="Toggle mute"
            >
              {volume === 0 ? (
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
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="studio-slider w-16"
              aria-label="Mini player volume"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const next = playbackSpeed === 1 ? 1.25 : playbackSpeed === 1.25 ? 1.5 : playbackSpeed === 1.5 ? 0.75 : 1;
              onSpeedChange(next);
            }}
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-lg bg-[#F8F8FB] border border-[#ECECF1] text-xs font-mono-tabular text-[#252432] hover:border-[#B6A8E8] transition-colors"
            title="Cycle playback speed"
          >
            {playbackSpeed}x
          </button>

          <button
            type="button"
            onClick={() => onOpenInEditor(track)}
            className="px-3 py-1.5 rounded-xl border border-[#ECECF1] bg-[#F8F8FB] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
            <span className="hidden sm:inline">Editor</span>
          </button>
          <button
            type="button"
            onClick={() => downloadBase64Wav(track.audioBase64, track.title)}
            className="px-3 py-1.5 rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-xs font-medium text-white flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>WAV</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#777783] hover:text-[#252432] transition-colors"
            aria-label="Close mini player"
          >
            <X className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </div>
  );
}
