import { useCallback, useEffect, useRef } from 'react';

interface WaveformCanvasProps {
  peaks: number[];
  durationSec: number;
  currentTimeSec: number;
  trimStartSec?: number;
  trimEndSec?: number;
  height?: number;
  onSeek?: (timeSec: number) => void;
}

export function WaveformCanvas({
  peaks,
  durationSec,
  currentTimeSec,
  trimStartSec = 0,
  trimEndSec,
  height = 88,
  onSeek,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resolvedTrimEnd = trimEndSec ?? durationSec;

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;

    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, height);

    const bars =
      peaks.length > 0
        ? peaks
        : Array.from({ length: 84 }, (_, i) => 0.16 + 0.36 * Math.abs(Math.sin(i * 0.32)));
    const barGap = rect.width < 360 ? 2 : 2.5;
    const barWidth = Math.max(1.5, (rect.width - barGap * (bars.length - 1)) / bars.length);
    const playProgress =
      durationSec > 0 ? Math.min(1, Math.max(0, currentTimeSec / durationSec)) : 0;
    const trimStartRatio =
      durationSec > 0 ? Math.max(0, trimStartSec / durationSec) : 0;
    const trimEndRatio =
      durationSec > 0 ? Math.min(1, resolvedTrimEnd / durationSec) : 1;

    if (trimStartRatio > 0 || trimEndRatio < 1) {
      ctx.fillStyle = 'rgba(129, 117, 201, 0.08)';
      ctx.fillRect(
        trimStartRatio * rect.width,
        0,
        (trimEndRatio - trimStartRatio) * rect.width,
        height,
      );
    }

    bars.forEach((amp, index) => {
      const x = index * (barWidth + barGap);
      const ratio = index / Math.max(1, bars.length - 1);
      const barH = Math.max(4, amp * (height - 16));
      const y = (height - barH) / 2;

      const inTrim = ratio >= trimStartRatio && ratio <= trimEndRatio;
      const isPlayed = ratio <= playProgress && durationSec > 0;

      if (!inTrim) {
        ctx.fillStyle = '#ECECF1';
      } else if (isPlayed) {
        const grad = ctx.createLinearGradient(0, y, 0, y + barH);
        grad.addColorStop(0, '#8175C9');
        grad.addColorStop(1, '#B6A8E8');
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = peaks.length > 0 ? '#D8D6E6' : '#ECECF1';
      }

      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, barWidth, barH, 2);
      } else {
        ctx.rect(x, y, barWidth, barH);
      }
      ctx.fill();
    });

    if (durationSec > 0) {
      const cursorX = Math.min(rect.width - 1, Math.max(1, playProgress * rect.width));
      ctx.strokeStyle = '#252432';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cursorX, 4);
      ctx.lineTo(cursorX, height - 4);
      ctx.stroke();
    }
  }, [peaks, durationSec, currentTimeSec, trimStartSec, resolvedTrimEnd, height]);

  useEffect(() => {
    drawWaveform();
  }, [drawWaveform]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      drawWaveform();
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [drawWaveform]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSeek || durationSec <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * durationSec);
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      style={{ height }}
      className={`w-full block touch-pan-x ${onSeek ? 'cursor-pointer' : ''}`}
      aria-label="Audio waveform visualization"
    />
  );
}
