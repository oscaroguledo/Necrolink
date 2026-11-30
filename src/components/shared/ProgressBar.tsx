'use client';

interface Props {
  checked: number;
  total: number;
  checking: boolean;
}

export function ProgressBar({ checked, total, checking }: Props) {
  const percent = total > 0 ? Math.round((checked / total) * 100) : 0;
  
  return (
    <div className="relative pt-3">
      {/* A ghost rides the leading edge of the bar */}
      <span
        aria-hidden="true"
        className="absolute -top-3 text-xl transition-[left] duration-500 sm:text-2xl"
        style={{ left: `clamp(0px, calc(${percent}% - 0.9rem), calc(100% - 1.6rem))` }}
      >
        <span className={`inline-block ${checking ? 'ghost-bob' : ''}`}>{checking ? '👻' : '🪦'}</span>
      </span>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={checked}
        aria-label="Links checked"
        className="h-3 overflow-hidden rounded-full bg-night-900 ring-1 ring-night-600"
      >
        <div
          className={`ectoplasm h-full rounded-full transition-[width] duration-500 ${checking ? 'ectoplasm-flow' : ''}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-mist-muted" aria-live="polite">
        {checked} of {total} links checked
      </p>
    </div>
  );
}
