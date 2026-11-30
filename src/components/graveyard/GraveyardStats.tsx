'use client';

import { STATUS, StatusEmoji, type ResultStatus } from '../status';

interface Props {
  counts: Record<ResultStatus, number>;
}

const STATS_ORDER: ResultStatus[] = ['ghost', 'zombie', 'lost', 'living'];

export function GraveyardStats({ counts }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {STATS_ORDER.map(status => {
        const style = STATUS[status];
        const count = counts[status] ?? 0;
        
        return (
          <div
            key={status}
            className={`stone mossy tombstone border px-4 py-5 text-center transition-transform hover:scale-105 ${style.border}`}
          >
            <p aria-hidden="true" className="text-3xl sm:text-4xl">
              {style.emoji}
            </p>
            <p className={`mt-2 font-spooky text-2xl tabular-nums ${style.text}`}>
              {count}
            </p>
            <p className="mt-1 text-sm text-mist-muted">
              {count === 1 ? style.label : style.plural}
            </p>
          </div>
        );
      })}
    </div>
  );
}
