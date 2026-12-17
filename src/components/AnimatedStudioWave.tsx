interface AnimatedStudioWaveProps {
  bars?: number;
  compact?: boolean;
}

const HEIGHT_PATTERN = [24, 48, 72, 38, 86, 56, 32, 78, 92, 50, 68, 36, 82, 44, 62, 28, 74, 40, 54, 30];

export function AnimatedStudioWave({ bars = 20, compact = false }: AnimatedStudioWaveProps) {
  return (
    <div
      className={`flex items-center gap-1 ${compact ? 'h-5' : 'h-7'}`}
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, idx) => {
        const pct = HEIGHT_PATTERN[idx % HEIGHT_PATTERN.length];
        const isGold = idx % 5 === 0;
        const isViolet = idx % 2 === 0;
        return (
          <span
            key={idx}
            style={{
              height: `${pct}%`,
              animationDelay: `${(idx * 90) % 1200}ms`,
            }}
            className={`w-[2.5px] rounded-full studio-wave-bar origin-center ${
              isGold
                ? 'bg-[#B99A70]'
                : isViolet
                  ? 'bg-[#8175C9]'
                  : 'bg-[#8175C9]/45'
            }`}
          />
        );
      })}
    </div>
  );
}
