'use client';

import { STATUS, type ResultStatus } from '../status';

type FilterValue = 'all' | ResultStatus;
type SortValue = 'position' | 'domain';

interface Props {
  filter: FilterValue;
  sort: SortValue;
  onFilterChange: (filter: FilterValue) => void;
  onSortChange: (sort: SortValue) => void;
  counts: Record<ResultStatus, number>;
}

export function FilterBar({ filter, sort, onFilterChange, onSortChange, counts }: Props) {
  const filters: Array<{ value: FilterValue; label: string; emoji?: string }> = [
    { value: 'all', label: 'All' },
    { value: 'ghost', label: STATUS.ghost.plural, emoji: STATUS.ghost.emoji },
    { value: 'zombie', label: STATUS.zombie.plural, emoji: STATUS.zombie.emoji },
    { value: 'lost', label: STATUS.lost.plural, emoji: STATUS.lost.emoji },
    { value: 'living', label: STATUS.living.plural, emoji: STATUS.living.emoji },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div role="tablist" aria-label="Filter by status" className="flex flex-wrap gap-2">
        {filters.map(({ value, label, emoji }) => {
          const isActive = filter === value;
          const count = value === 'all' 
            ? Object.values(counts).reduce((sum, c) => sum + c, 0)
            : counts[value as ResultStatus] ?? 0;
          
          return (
            <button
              key={value}
              role="tab"
              aria-selected={isActive}
              onClick={() => onFilterChange(value)}
              className={`min-h-10 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                isActive
                  ? 'border-status-living bg-status-living/10 text-status-living'
                  : 'border-night-600 text-mist-muted hover:border-mist-muted hover:text-mist'
              }`}
            >
              {emoji && <span aria-hidden="true">{emoji} </span>}
              {label} <span className="tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>
      
      <div>
        <label htmlFor="sort-select" className="sr-only">Sort by</label>
        <select
          id="sort-select"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as SortValue)}
          className="min-h-10 rounded-full border border-night-600 bg-night-900 px-4 py-2 text-sm text-mist hover:border-mist-muted focus:border-status-living focus:outline-none focus:ring-2 focus:ring-status-living/30"
        >
          <option value="position">Sort by position</option>
          <option value="domain">Sort by domain</option>
        </select>
      </div>
    </div>
  );
}

export type { FilterValue, SortValue };
