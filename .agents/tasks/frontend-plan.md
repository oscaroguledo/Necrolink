# Frontend UI Implementation Plan

## Overview

Refactor the existing single-component architecture (`NecrolinkApp.tsx`) into a modular, context-based architecture with separate pages and reusable components. This improves maintainability and makes it easier to add features.

## Current State

The app works but uses a single-component design:
- All state in `NecrolinkApp.tsx` (337 lines)
- No shared context
- No separate routing
- Everything on one page

## Target Architecture

```
src/
├── contexts/
│   └── GraveyardContext.tsx        # Shared state: file, results, progress
├── hooks/
│   └── useCheckStream.ts           # Custom hook for SSE streaming
├── app/
│   ├── page.tsx                    # Upload page (refactored)
│   └── graveyard/
│       └── page.tsx                # Results page (new)
└── components/
    ├── upload/
    │   └── UploadDropZone.tsx      # Drag-and-drop zone (extracted)
    ├── graveyard/
    │   ├── GraveyardStats.tsx      # Stats cards (new)
    │   ├── FilterBar.tsx           # Filter tabs + sort (new)
    │   ├── LinkList.tsx            # Grouped list (new)
    │   └── LinkTombstone.tsx       # Renamed from LinkCard
    ├── shared/
    │   ├── ProgressBar.tsx         # Extracted from ScanProgress
    │   └── ExportButton.tsx        # Extracted from ExportBar
    └── [existing components unchanged]
```

---

# Implementation Plan

## Phase 1: Create Shared Context and Hooks

### Task 1.1: Create GraveyardContext
**What:** React Context to share state across pages.

**File to create:** `src/contexts/GraveyardContext.tsx`

**Content:**
```typescript
'use client';

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { ExtractedDocument, ClientResult } from '@/lib/client/api';

interface GraveyardState {
  // Current document
  file: File | null;
  extractionResult: ExtractedDocument | null;
  content: string | undefined;
  
  // Check results (accumulated from SSE stream)
  checkResults: ClientResult[];
  
  // Progress tracking
  progress: { checked: number; total: number };
  
  // Status flags
  isExtracting: boolean;
  isChecking: boolean;
  error: string | null;
  
  // Selected links for export
  selected: Set<string>;
  
  // Actions
  setFile: (file: File | null) => void;
  setExtractionResult: (result: ExtractedDocument | null, content?: string) => void;
  addCheckResult: (result: ClientResult) => void;
  setProgress: (checked: number, total: number) => void;
  setIsExtracting: (value: boolean) => void;
  setIsChecking: (value: boolean) => void;
  setError: (error: string | null) => void;
  toggleSelected: (linkId: string) => void;
  resetAll: () => void;
}

const GraveyardContext = createContext<GraveyardState | undefined>(undefined);

export function GraveyardProvider({ children }: { children: ReactNode }) {
  // State declarations
  // Action implementations
  // Provider value
}

export function useGraveyard() {
  const context = useContext(GraveyardContext);
  if (!context) {
    throw new Error('useGraveyard must be used within GraveyardProvider');
  }
  return context;
}
```

**Where to use:** Wrap the app in `layout.tsx`

**Verify:** 
```bash
npx tsc --noEmit
# No errors
```

---

### Task 1.2: Create useCheckStream Hook
**What:** Custom React hook that wraps `streamCheckResults` for easier use in components.

**File to create:** `src/hooks/useCheckStream.ts`

**Content:**
```typescript
'use client';

import { useState, useCallback, useRef } from 'react';
import { streamCheckResults, type StreamError } from '@/lib/client/stream-check-results';
import type { ExtractedLink, CheckResult } from '@/types/link';

interface UseCheckStreamResult {
  results: CheckResult[];
  progress: { checked: number; total: number };
  isStreaming: boolean;
  error: string | null;
  start: (links: ExtractedLink[]) => Promise<void>;
  abort: () => void;
}

export function useCheckStream(): UseCheckStreamResult {
  const [results, setResults] = useState<CheckResult[]>([]);
  const [progress, setProgress] = useState({ checked: 0, total: 0 });
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortController = useRef<AbortController | null>(null);

  const start = useCallback(async (links: ExtractedLink[]) => {
    // Reset state
    setResults([]);
    setProgress({ checked: 0, total: links.length });
    setError(null);
    setIsStreaming(true);
    
    // Create abort controller
    abortController.current = new AbortController();
    
    // Convert ExtractedLink to LinkToCheck format
    const linksToCheck = links.map(l => ({
      id: l.id,
      url: l.url,
      citationDate: l.citationDate,
    }));
    
    // Stream results
    await streamCheckResults('/api/check', linksToCheck, {
      signal: abortController.current.signal,
      onResult: (result) => {
        setResults(prev => [...prev, result]);
        setProgress(prev => ({ ...prev, checked: prev.checked + 1 }));
      },
      onError: (err: Error) => {
        if (err instanceof StreamError && err.code === 'CANCELLED') {
          setError(null); // User cancelled, not an error
        } else {
          setError(err.message);
        }
        setIsStreaming(false);
      },
    });
    
    setIsStreaming(false);
  }, []);

  const abort = useCallback(() => {
    abortController.current?.abort();
    setIsStreaming(false);
  }, []);

  return { results, progress, isStreaming, error, start, abort };
}
```

**Verify:**
```bash
npx tsc --noEmit
# No errors
```

---

## Phase 2: Extract Upload Components

### Task 2.1: Refactor UploadZone into UploadDropZone
**What:** Extract the core upload logic into a focused component.

**File to modify:** `src/components/UploadZone.tsx`

**Changes:**
- Remove paste Markdown section (keep it simple)
- Rename to `UploadDropZone.tsx` if needed
- Ensure it only handles file selection, emits `onFile(file: File)`
- Keep drag-and-drop logic, file validation

**Files to update:**
- `src/components/UploadZone.tsx` (simplify)
- `src/app/page.tsx` (update imports)

**Verify:**
```bash
npm run build
# Build succeeds
```

---

### Task 2.2: Create Upload Page
**What:** Refactor `src/app/page.tsx` to use GraveyardContext and navigate to `/graveyard` after extraction.

**File to modify:** `src/app/page.tsx`

**New structure:**
```typescript
'use client';

import { useRouter } from 'next/navigation';
import { useGraveyard } from '@/contexts/GraveyardContext';
import { extractDocument, ApiError } from '@/lib/client/api';
import { UploadZone } from '@/components/UploadZone';
// ... existing imports

export default function UploadPage() {
  const router = useRouter();
  const { setFile, setExtractionResult, setIsExtracting, setError } = useGraveyard();
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setIsExtracting(true);
    setError(null);
    setLocalError(null);
    
    try {
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const [extracted, text] = await Promise.all([
        extractDocument(file, undefined),
        isPdf ? Promise.resolve(undefined) : file.text(),
      ]);
      
      setFile(file);
      setExtractionResult(extracted, text);
      
      // Navigate to graveyard page to start checking
      router.push('/graveyard');
    } catch (e) {
      const message = e instanceof ApiError 
        ? e.message 
        : 'Something went wrong. Please try again.';
      setError(message);
      setLocalError(message);
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <main className="mx-auto min-h-dvh w-full max-w-6xl px-4 pb-[clamp(7rem,24vh,15rem)] pt-8">
      <header className="mb-8 text-center">
        {/* Existing header */}
      </header>
      
      {localError && (
        <div role="alert" className="...">
          {localError}
        </div>
      )}
      
      <UploadZone onFile={handleFile} onDemo={handleDemoFile} />
      
      {/* Legend cards */}
    </main>
  );
}
```

**Verify:**
```bash
npm run build
npm run dev
# Visit http://localhost:3000, upload a file, verify navigation
```

---

## Phase 3: Create Graveyard Page Components

### Task 3.1: Create GraveyardStats Component
**What:** Four stat cards showing ghost/zombie/lost/living counts.

**File to create:** `src/components/graveyard/GraveyardStats.tsx`

**Content:**
```typescript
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
            className={`stone mossy tombstone border px-4 py-5 text-center ${style.border}`}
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
```

**Verify:**
```bash
npx tsc --noEmit
```

---

### Task 3.2: Create FilterBar Component
**What:** Filter tabs (All | Ghosts | Zombies | Lost | Living) and sort dropdown.

**File to create:** `src/components/graveyard/FilterBar.tsx`

**Content:**
```typescript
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
      <div role="tablist" className="flex flex-wrap gap-2">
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
              className={`min-h-10 rounded-full border px-4 py-2 text-sm transition ${
                isActive
                  ? 'border-status-living bg-status-living/10 text-status-living'
                  : 'border-night-600 text-mist-muted hover:border-mist-muted hover:text-mist'
              }`}
            >
              {emoji && <span aria-hidden="true">{emoji} </span>}
              {label} ({count})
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
          className="min-h-10 rounded-full border border-night-600 bg-night-900 px-4 py-2 text-sm text-mist"
        >
          <option value="position">Sort by position</option>
          <option value="domain">Sort by domain</option>
        </select>
      </div>
    </div>
  );
}
```

**Verify:**
```bash
npx tsc --noEmit
```

---

### Task 3.3: Create LinkList Component
**What:** Renders a collapsible section for one status with a list of LinkTombstone cards.

**File to create:** `src/components/graveyard/LinkList.tsx`

**Content:**
```typescript
'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { STATUS, type ResultStatus } from '../status';
import { LinkCard } from '../LinkCard';
import type { ClientLink, ClientResult } from '@/lib/client/api';

interface Props {
  status: ResultStatus;
  items: Array<{ link: ClientLink; result: ClientResult }>;
  selected: ReadonlySet<string>;
  onToggle: (linkId: string) => void;
  defaultOpen?: boolean;
}

export function LinkList({ status, items, selected, onToggle, defaultOpen = true }: Props) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const style = STATUS[status];
  
  if (items.length === 0) return null;

  return (
    <section aria-labelledby={`section-${status}-heading`} className="scroll-mt-6">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="group w-full text-left"
      >
        <h2 id={`section-${status}-heading`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span aria-hidden="true" className={`text-2xl sm:text-3xl ${status === 'living' ? 'flicker' : ''}`}>
            {style.emoji}
          </span>
          <span className={`font-spooky text-3xl tracking-wide sm:text-4xl ${style.text}`}>
            {style.plural}
          </span>
          <span className="font-display text-lg text-mist-muted tabular-nums">
            ({items.length})
          </span>
          <span className="ml-auto text-sm text-mist-faint group-hover:text-mist">
            {isOpen ? '▼' : '▶'}
          </span>
        </h2>
        <p className="mt-1 max-w-2xl text-pretty text-sm text-mist-muted">
          {style.blurb}
        </p>
      </button>
      
      <AnimatePresence>
        {isOpen && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-5 grid gap-5 overflow-hidden [perspective:1200px] md:grid-cols-2 xl:grid-cols-3"
          >
            {items.map(({ link, result }) => (
              <LinkCard
                key={link.id}
                link={link}
                result={result}
                selected={selected.has(link.id)}
                onToggle={() => onToggle(link.id)}
              />
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </section>
  );
}
```

**Verify:**
```bash
npx tsc --noEmit
```

---

### Task 3.4: Rename LinkCard to LinkTombstone (Optional)
**What:** Rename for consistency with the graveyard theme.

**Files to modify:**
- Rename `src/components/LinkCard.tsx` → `src/components/LinkTombstone.tsx`
- Update all imports in other files

**Verify:**
```bash
npm run build
```

---

### Task 3.5: Create Graveyard Page
**What:** New page at `/graveyard` that displays results and handles checking.

**File to create:** `src/app/graveyard/page.tsx`

**Content:**
```typescript
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useGraveyard } from '@/contexts/GraveyardContext';
import { useCheckStream } from '@/hooks/useCheckStream';
import { GraveyardStats } from '@/components/graveyard/GraveyardStats';
import { FilterBar } from '@/components/graveyard/FilterBar';
import { LinkList } from '@/components/graveyard/LinkList';
import { ScanProgress } from '@/components/ScanProgress';
import { ExportBar } from '@/components/ExportBar';
import { STATUS_ORDER, type ResultStatus } from '@/components/status';

type FilterValue = 'all' | ResultStatus;
type SortValue = 'position' | 'domain';

export default function GraveyardPage() {
  const router = useRouter();
  const {
    file,
    extractionResult,
    content,
    checkResults,
    selected,
    setIsChecking,
    setError,
    addCheckResult,
    toggleSelected,
    resetAll,
  } = useGraveyard();
  
  const { start: startChecking, abort: abortChecking, isStreaming, error: streamError } = useCheckStream();
  const [filter, setFilter] = useState<FilterValue>('all');
  const [sort, setSort] = useState<SortValue>('position');
  
  // Redirect if no document
  useEffect(() => {
    if (!extractionResult) {
      router.push('/');
    }
  }, [extractionResult, router]);
  
  // Start checking when page loads
  useEffect(() => {
    if (extractionResult && checkResults.length === 0) {
      setIsChecking(true);
      startChecking(extractionResult.links);
    }
  }, [extractionResult, checkResults.length, startChecking, setIsChecking]);
  
  // Accumulate results
  useEffect(() => {
    // This will be replaced by proper integration with useCheckStream
    // For now, useCheckStream returns results internally
  }, []);
  
  // Calculate counts
  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUS_ORDER.map(s => [s, 0])) as Record<ResultStatus, number>;
    for (const r of checkResults) c[r.status as ResultStatus]++;
    return c;
  }, [checkResults]);
  
  // Filter and sort
  const filteredLinks = useMemo(() => {
    if (!extractionResult) return [];
    
    let items = extractionResult.links
      .map(link => {
        const result = checkResults.find(r => r.linkId === link.id);
        return result ? { link, result } : null;
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    
    // Filter by status
    if (filter !== 'all') {
      items = items.filter(item => item.result.status === filter);
    }
    
    // Sort
    if (sort === 'domain') {
      items.sort((a, b) => {
        const domainA = new URL(a.link.url).hostname;
        const domainB = new URL(b.link.url).hostname;
        return domainA.localeCompare(domainB);
      });
    }
    // 'position' is already the natural order
    
    return items;
  }, [extractionResult, checkResults, filter, sort]);
  
  if (!extractionResult) return null;
  
  return (
    <main className="mx-auto min-h-dvh w-full max-w-6xl px-4 pb-[clamp(7rem,24vh,15rem)] pt-8">
      <header className="mb-8 text-center">
        <h1 className="font-spooky text-[clamp(2.75rem,11vw,5.5rem)]">
          🪦 Your Digital Graveyard
        </h1>
        <p className="mt-4 text-sm text-mist-muted">
          {extractionResult.filename}
        </p>
      </header>
      
      {streamError && (
        <div role="alert" className="mb-6 rounded-xl border border-status-ghost/50 bg-status-ghost/10 px-4 py-3 text-status-ghost">
          {streamError}
        </div>
      )}
      
      <div className="space-y-10">
        <ScanProgress
          filename={extractionResult.filename}
          total={extractionResult.links.length}
          counts={counts}
          checking={isStreaming}
          onCancel={abortChecking}
        />
        
        <GraveyardStats counts={counts} />
        
        <FilterBar
          filter={filter}
          sort={sort}
          onFilterChange={setFilter}
          onSortChange={setSort}
          counts={counts}
        />
        
        <div className="space-y-10">
          {STATUS_ORDER.map(status => {
            const items = filteredLinks.filter(item => item.result.status === status);
            return (
              <LinkList
                key={status}
                status={status}
                items={items}
                selected={selected}
                onToggle={toggleSelected}
                defaultOpen={status !== 'living'}
              />
            );
          })}
        </div>
        
        {!isStreaming && checkResults.length > 0 && (
          <ExportBar
            isReport={extractionResult.type === 'pdf'}
            fixCount={Array.from(selected).length}
            busy={false}
            onPreview={() => {/* TODO */}}
            onClosePreview={() => {/* TODO */}}
            onDownload={() => {/* TODO */}}
            batchCount={1}
            onDownloadAll={() => {/* TODO */}}
            onReset={() => {
              resetAll();
              router.push('/');
            }}
          />
        )}
      </div>
    </main>
  );
}
```

**Verify:**
```bash
npm run build
npm run dev
# Upload a file, verify graveyard page loads and checks links
```

---

## Phase 4: Extract Shared Components

### Task 4.1: Create ProgressBar Component
**What:** Extract the progress bar logic from ScanProgress.

**File to create:** `src/components/shared/ProgressBar.tsx`

**Content:**
```typescript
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
      <span
        aria-hidden="true"
        className="absolute -top-3 text-xl transition-[left] duration-500"
        style={{ left: `clamp(0px, calc(${percent}% - 0.9rem), calc(100% - 1.6rem))` }}
      >
        <span className={`inline-block ${checking ? 'ghost-bob' : ''}`}>
          {checking ? '👻' : '🪦'}
        </span>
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
```

**Update:** Modify `ScanProgress.tsx` to use this component.

**Verify:**
```bash
npm run build
```

---

### Task 4.2: Create ExportButton Component
**What:** Extract download button logic from ExportBar.

**File to create:** `src/components/shared/ExportButton.tsx`

**Content:**
```typescript
'use client';

import { useState } from 'react';
import { exportDocument, saveFile, ApiError, type ExtractedDocument, type ClientResult } from '@/lib/client/api';

interface Props {
  doc: ExtractedDocument;
  content: string | undefined;
  results: ClientResult[];
  selected: ReadonlySet<string>;
  isReport: boolean;
}

export function ExportButton({ doc, content, results, selected, isReport }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const handleDownload = async () => {
    setBusy(true);
    setError(null);
    
    try {
      const file = await exportDocument(doc, content, results, selected);
      saveFile(file);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Export failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };
  
  const what = isReport ? 'resurrection report' : 'fixed document';
  
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={handleDownload}
        className="pulse-glow min-h-11 rounded-full bg-status-living px-5 py-2 text-sm font-bold text-night"
      >
        <span aria-hidden="true">⚡ </span>
        {busy ? 'Preparing…' : `Download ${what}`}
      </button>
      {error && (
        <p className="mt-2 text-sm text-status-ghost">{error}</p>
      )}
    </div>
  );
}
```

**Update:** Modify `ExportBar.tsx` to use this component.

**Verify:**
```bash
npm run build
```

---

## Phase 5: Add Context Provider to Layout

### Task 5.1: Wrap App in GraveyardProvider
**What:** Add the context provider to the root layout.

**File to modify:** `src/app/layout.tsx`

**Changes:**
```typescript
import { GraveyardProvider } from '@/contexts/GraveyardContext';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${creepster.variable} ${fell.variable}`}>
      <body className="relative isolate font-sans antialiased">
        <GraveyardProvider>
          <Atmosphere />
          <Graveyard3D />
          <Spider className="left-[5%] hidden sm:block" />
          <Spider className="right-[22%] hidden xl:block [&_.spider-drop]:[animation-delay:-6s]" />
          <SpiritCursor />
          {children}
        </GraveyardProvider>
      </body>
    </html>
  );
}
```

**Verify:**
```bash
npm run build
npm run dev
# Test full flow: upload → graveyard → export
```

---

## Phase 6: Add Component Tests

### Task 6.1: Test GraveyardStats
**File to create:** `tests/components/GraveyardStats.test.tsx`

**Content:**
```typescript
import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GraveyardStats } from '@/components/graveyard/GraveyardStats';
import type { ResultStatus } from '@/components/status';

describe('GraveyardStats', () => {
  test('renders all four stat cards', () => {
    const counts: Record<ResultStatus, number> = {
      ghost: 5,
      zombie: 3,
      lost: 2,
      living: 10,
      error: 0,
    };
    
    render(<GraveyardStats counts={counts} />);
    
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('Ghosts')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('Zombies')).toBeInTheDocument();
  });
  
  test('shows singular labels for count of 1', () => {
    const counts: Record<ResultStatus, number> = {
      ghost: 1,
      zombie: 0,
      lost: 0,
      living: 0,
      error: 0,
    };
    
    render(<GraveyardStats counts={counts} />);
    
    expect(screen.getByText('Ghost')).toBeInTheDocument();
  });
});
```

---

### Task 6.2: Test FilterBar
**File to create:** `tests/components/FilterBar.test.tsx`

**Content:**
```typescript
import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterBar } from '@/components/graveyard/FilterBar';
import type { ResultStatus } from '@/components/status';

describe('FilterBar', () => {
  const counts: Record<ResultStatus, number> = {
    ghost: 5,
    zombie: 3,
    lost: 2,
    living: 10,
    error: 0,
  };

  test('renders all filter tabs', () => {
    const onFilterChange = vi.fn();
    const onSortChange = vi.fn();
    
    render(
      <FilterBar
        filter="all"
        sort="position"
        onFilterChange={onFilterChange}
        onSortChange={onSortChange}
        counts={counts}
      />
    );
    
    expect(screen.getByText(/All/)).toBeInTheDocument();
    expect(screen.getByText(/Ghosts/)).toBeInTheDocument();
    expect(screen.getByText(/Zombies/)).toBeInTheDocument();
  });
  
  test('calls onFilterChange when filter tab clicked', () => {
    const onFilterChange = vi.fn();
    const onSortChange = vi.fn();
    
    render(
      <FilterBar
        filter="all"
        sort="position"
        onFilterChange={onFilterChange}
        onSortChange={onSortChange}
        counts={counts}
      />
    );
    
    fireEvent.click(screen.getByText(/Ghosts/));
    expect(onFilterChange).toHaveBeenCalledWith('ghost');
  });
});
```

---

### Task 6.3: Test ProgressBar
**File to create:** `tests/components/ProgressBar.test.tsx`

**Content:**
```typescript
import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProgressBar } from '@/components/shared/ProgressBar';

describe('ProgressBar', () => {
  test('shows correct progress percentage', () => {
    render(<ProgressBar checked={50} total={100} checking={true} />);
    
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '50');
    expect(progressbar).toHaveAttribute('aria-valuemax', '100');
  });
  
  test('displays checked/total text', () => {
    render(<ProgressBar checked={25} total={80} checking={false} />);
    
    expect(screen.getByText('25 of 80 links checked')).toBeInTheDocument();
  });
  
  test('shows ghost emoji when checking', () => {
    const { container } = render(<ProgressBar checked={10} total={50} checking={true} />);
    
    expect(container.textContent).toContain('👻');
  });
});
```

**Verify:**
```bash
npm test tests/components
# All tests pass
```

---

## Phase 7: Verification and Cleanup

### Task 7.1: Run Full Build Check
**Command:**
```bash
npx tsc --noEmit && \
npx tsc --noEmit -p tests && \
npx eslint src tests mcp-wayback --max-warnings 0 && \
npx vitest run && \
npm run build
```

**Expected:** All checks pass.

---

### Task 7.2: Remove Old NecrolinkApp Component
**What:** Delete or archive the old single-component implementation.

**File to remove/archive:** `src/components/NecrolinkApp.tsx`

**Verify:** App still works after removal.

---

### Task 7.3: Update Documentation
**File to create:** `docs/ARCHITECTURE.md`

**Content:**
```markdown
# Frontend Architecture

## Overview
Necrolink uses a context-based React architecture with separate pages and reusable components.

## State Management
- **GraveyardContext**: Shared state across upload and graveyard pages
- Local component state for UI-only concerns (open/closed, hover states)

## Routing
- `/`: Upload page (file selection)
- `/graveyard`: Results page (link checking, status display, export)

## Component Hierarchy
```
GraveyardProvider (layout.tsx)
├── UploadPage (/)
│   └── UploadZone
└── GraveyardPage (/graveyard)
    ├── GraveyardStats
    ├── FilterBar
    ├── LinkList
    │   └── LinkTombstone (renamed from LinkCard)
    ├── ScanProgress
    │   └── ProgressBar
    └── ExportBar
        └── ExportButton
```

## Data Flow
1. User uploads file → `UploadPage` calls `/api/extract`
2. Navigate to `/graveyard` with extraction result in context
3. `GraveyardPage` auto-starts checking via `useCheckStream` hook
4. Results stream in via SSE, accumulate in context
5. User toggles selections, downloads via `/api/export`

## Adding Features
- **New status type**: Add to `LinkStatus` type, update `STATUS` object, add to `STATUS_ORDER`
- **New filter**: Add to `FilterBar`, update filtering logic in `GraveyardPage`
- **Global state**: Add to `GraveyardContext` interface and implementation
```

---

## Commit Plan

Each phase commits to GitHub with you as the author:

```bash
# After Task 1.1 & 1.2
git add src/contexts/GraveyardContext.tsx src/hooks/useCheckStream.ts
git commit -m "feat(ui): add GraveyardContext and useCheckStream hook"
git push

# After Task 2.1 & 2.2
git add src/app/page.tsx src/components/UploadZone.tsx
git commit -m "refactor(ui): refactor upload page to use context"
git push

# After Task 3.1-3.5
git add src/components/graveyard/ src/app/graveyard/
git commit -m "feat(ui): create graveyard page with stats, filters, and link list"
git push

# After Task 4.1 & 4.2
git add src/components/shared/
git commit -m "refactor(ui): extract ProgressBar and ExportButton components"
git push

# After Task 5.1
git add src/app/layout.tsx
git commit -m "feat(ui): add GraveyardProvider to layout"
git push

# After Task 6.1-6.3
git add tests/components/
git commit -m "test(ui): add component tests for GraveyardStats, FilterBar, ProgressBar"
git push

# After Task 7.2 & 7.3
git add docs/ARCHITECTURE.md
git rm src/components/NecrolinkApp.tsx
git commit -m "docs(ui): add architecture doc and remove legacy single-component app"
git push
```

---

## Summary

This plan refactors the existing single-component architecture into a maintainable, modular structure:

- ✅ **Separation of concerns**: Each component has one job
- ✅ **Shared state**: Context API for cross-page data
- ✅ **Reusable hooks**: `useCheckStream` encapsulates SSE logic
- ✅ **Page routing**: Upload and results on separate pages
- ✅ **Testable**: Small components with clear props
- ✅ **Maintainable**: Easy to add features, debug issues

**Total estimated time:** 4-6 hours of focused work.
