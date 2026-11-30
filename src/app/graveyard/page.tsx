'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useGraveyard } from '@/contexts/GraveyardContext';
import { useCheckStream } from '@/hooks/useCheckStream';
import { GraveyardStats } from '@/components/graveyard/GraveyardStats';
import { FilterBar, type FilterValue, type SortValue } from '@/components/graveyard/FilterBar';
import { LinkList } from '@/components/graveyard/LinkList';
import { ScanProgress } from '@/components/ScanProgress';
import { ExportBar } from '@/components/ExportBar';
import { STATUS_ORDER, type ResultStatus } from '@/components/status';
import { exportDocument, exportBatch, saveFile, ApiError, type ClientLink, type ClientResult } from '@/lib/client/api';

export default function GraveyardPage() {
  const router = useRouter();
  const {
    extractionResult,
    content,
    checkResults,
    selected,
    scannedDocuments,
    setIsChecking,
    addCheckResult,
    toggleSelected,
    saveScannedDocument,
    resetAll,
  } = useGraveyard();
  
  const { start: startChecking, abort: abortChecking, isStreaming } = useCheckStream((result) => {
    // Convert CheckResult (Date) to ClientResult (string) for context
    const clientResult: ClientResult = {
      ...result,
      checkedAt: result.checkedAt.toISOString(),
    };
    addCheckResult(clientResult);
  });
  const [filter, setFilter] = useState<FilterValue>('all');
  const [sort, setSort] = useState<SortValue>('position');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | undefined>(undefined);
  
  // Redirect if no document
  useEffect(() => {
    if (!extractionResult) {
      router.push('/');
    }
  }, [extractionResult, router]);
  
  // Start checking when page loads (only if we haven't checked yet)
  useEffect(() => {
    if (extractionResult && checkResults.length === 0 && !isStreaming) {
      setIsChecking(true);
      const links = extractionResult.links.map(l => ({
        id: l.id,
        url: l.url,
        citationDate: l.citationDate ? new Date(l.citationDate) : undefined,
      }));
      startChecking(links).finally(() => setIsChecking(false));
    }
  }, [extractionResult, checkResults.length, isStreaming, startChecking, setIsChecking]);
  
  // Calculate counts
  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUS_ORDER.map(s => [s, 0])) as Record<ResultStatus, number>;
    for (const r of checkResults) {
      if (r.status in c) {
        c[r.status as ResultStatus]++;
      }
    }
    return c;
  }, [checkResults]);
  
  // Group links by status
  const groupedLinks = useMemo(() => {
    if (!extractionResult) return new Map();
    
    type LinkItem = { link: ClientLink; result: ClientResult };
    const groups = new Map<ResultStatus, LinkItem[]>();
    
    for (const link of extractionResult.links) {
      const result = checkResults.find(r => r.linkId === link.id);
      if (!result) continue;
      
      const status = result.status as ResultStatus;
      if (!groups.has(status)) {
        groups.set(status, []);
      }
      groups.get(status)!.push({ link, result: result as ClientResult });
    }
    
    return groups;
  }, [extractionResult, checkResults]);
  
  // Filter and sort
  const displayedStatuses = useMemo(() => {
    if (filter === 'all') {
      return STATUS_ORDER;
    }
    return [filter as ResultStatus];
  }, [filter]);
  
  // Sort items within each group
  const sortedGroups = useMemo(() => {
    type LinkItem = { link: ClientLink; result: ClientResult };
    const sorted = new Map<ResultStatus, LinkItem[]>();
    
    for (const [status, items] of groupedLinks) {
      const sortedItems = [...items];
      
      if (sort === 'domain') {
        sortedItems.sort((a, b) => {
          try {
            const domainA = new URL(a.link.url).hostname;
            const domainB = new URL(b.link.url).hostname;
            return domainA.localeCompare(domainB);
          } catch {
            return 0;
          }
        });
      }
      // 'position' is already the natural order from extraction
      
      sorted.set(status, sortedItems);
    }
    
    return sorted;
  }, [groupedLinks, sort]);
  
  const handleExport = async (mode: 'preview' | 'download' | 'batch') => {
    if (!extractionResult) return;
    
    setExporting(true);
    setExportError(null);
    
    try {
      if (mode === 'batch') {
        // Save current document first
        saveScannedDocument();
        
        // Build array including current document
        const current = {
          doc: extractionResult,
          content,
          results: checkResults,
          selected,
        };
        const all = scannedDocuments.has(extractionResult.filename)
          ? Array.from(scannedDocuments.values())
          : [...Array.from(scannedDocuments.values()), current];
        
        const file = await exportBatch(all);
        saveFile(file);
      } else {
        const file = await exportDocument(
          extractionResult,
          content,
          checkResults,
          selected
        );
        
        if (mode === 'download') {
          saveFile(file);
        } else {
          const previewText = file.text.length > 200_000
            ? `${file.text.slice(0, 200_000)}\n\n… (preview truncated)`
            : file.text;
          setPreview(previewText);
        }
      }
    } catch (e) {
      const message = e instanceof ApiError
        ? e.message
        : 'The export failed. Please try again.';
      setExportError(message);
    } finally {
      setExporting(false);
    }
  };
  
  const handleReset = () => {
    // Save current document before resetting
    if (checkResults.length > 0) {
      saveScannedDocument();
    }
    resetAll();
    router.push('/');
  };
  
  if (!extractionResult) return null;
  
  const fixCount = Array.from(selected).length;
  const isDone = !isStreaming && checkResults.length > 0;
  // Count total documents: scanned + current if checked
  const batchCount = scannedDocuments.size + (checkResults.length > 0 ? 1 : 0);
  
  return (
    <main className="mx-auto min-h-dvh w-full max-w-6xl px-4 pb-[clamp(7rem,24vh,15rem)] pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <header className="mb-8 text-center sm:mb-12">
        <h1 className="font-spooky text-[clamp(2.75rem,11vw,5.5rem)] leading-none">
          <span className="inline-flex items-center gap-2 sm:gap-4">
            <span aria-hidden="true" className="text-[0.8em]">🪦</span>
            <span>Your Digital Graveyard</span>
          </span>
        </h1>
        <p className="mt-4 text-sm text-mist-muted">
          <span aria-hidden="true">📜 </span>
          {extractionResult.filename}
        </p>
      </header>
      
      {exportError && (
        <div role="alert" className="mx-auto mb-6 max-w-2xl rounded-xl border border-status-ghost/50 bg-status-ghost/10 px-4 py-3 text-status-ghost">
          <span aria-hidden="true">🦇 </span>
          {exportError}
        </div>
      )}
      
      <div className="space-y-10 sm:space-y-12">
        <ScanProgress
          filename={extractionResult.filename}
          total={extractionResult.links.length}
          counts={counts}
          checking={isStreaming}
          onCancel={abortChecking}
        />
        
        {checkResults.length > 0 && (
          <>
            <GraveyardStats counts={counts} />
            
            <FilterBar
              filter={filter}
              sort={sort}
              onFilterChange={setFilter}
              onSortChange={setSort}
              counts={counts}
            />
          </>
        )}
        
        <div className="space-y-10">
          {displayedStatuses.map(status => {
            const items = sortedGroups.get(status) ?? [];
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
        
        {isDone && (
          <ExportBar
            isReport={extractionResult.type === 'pdf'}
            fixCount={fixCount}
            busy={exporting}
            preview={preview}
            onPreview={() => handleExport('preview')}
            onClosePreview={() => setPreview(undefined)}
            onDownload={() => handleExport('download')}
            batchCount={batchCount}
            onDownloadAll={() => handleExport('batch')}
            onReset={handleReset}
          />
        )}
      </div>
    </main>
  );
}
