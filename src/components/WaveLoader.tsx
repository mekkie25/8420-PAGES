import React from 'react';

interface WaveLoaderProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  fullScreen?: boolean;
  progress?: number;
}

const WAVE_CHARS = ['8', '4', '2', '0', '.', '.', '.'];

export const WaveLoader: React.FC<WaveLoaderProps> = ({
  label = 'Loading 8420 PAGES...',
  size = 'md',
  fullScreen = false,
  progress,
}) => {
  const clampedProgress =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, Math.round(progress)))
      : undefined;

  const textSizeClass =
    size === 'lg'
      ? 'text-4xl sm:text-5xl'
      : size === 'sm'
      ? 'text-xl'
      : 'text-3xl sm:text-4xl';

  const content = (
    <div
      className="flex flex-col items-center justify-center gap-3 py-6 text-center select-none w-full max-w-xs mx-auto"
      role="status"
      aria-live="polite"
      aria-label={
        clampedProgress !== undefined ? `${label} (${clampedProgress}%)` : label
      }
    >
      <div
        className={`font-display font-bold tracking-tight text-[#181A1B] inline-flex items-baseline gap-0.5 ${textSizeClass}`}
        aria-hidden="true"
      >
        {WAVE_CHARS.map((ch, idx) => (
          <span
            key={`${ch}-${idx}`}
            className={`animate-wave-char ${ch === '.' ? 'text-[#1B5E3F]' : ''}`}
            style={{ animationDelay: `${idx * 120}ms` }}
          >
            {ch}
          </span>
        ))}
      </div>

      {clampedProgress !== undefined && (
        <div className="w-full space-y-1.5">
          <div className="w-full h-2 rounded-full bg-[#E5E3DC] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1B5E3F] transition-all duration-150 ease-out"
              style={{ width: `${clampedProgress}%` }}
            />
          </div>
          <p className="font-display text-sm sm:text-base font-bold text-[#1B5E3F] tabular-nums">
            {clampedProgress}%
          </p>
        </div>
      )}

      {label && <p className="text-xs sm:text-sm font-medium text-[#5E6266]">{label}</p>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-[70] min-h-screen bg-[#F9F9F7] flex items-center justify-center p-6">
        {content}
      </div>
    );
  }

  return content;
};
