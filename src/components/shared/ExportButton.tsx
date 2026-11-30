'use client';

import { useState } from 'react';
import { exportDocument, saveFile, ApiError, type ExtractedDocument, type ClientResult } from '@/lib/client/api';

interface Props {
  doc: ExtractedDocument;
  content: string | undefined;
  results: ClientResult[];
  selected: ReadonlySet<string>;
  isReport: boolean;
  onError?: (error: string) => void;
}

export function ExportButton({ doc, content, results, selected, isReport, onError }: Props) {
  const [busy, setBusy] = useState(false);
  
  const handleDownload = async () => {
    setBusy(true);
    
    try {
      const file = await exportDocument(doc, content, results, selected);
      saveFile(file);
    } catch (e) {
      const message = e instanceof ApiError 
        ? e.message 
        : 'Export failed. Please try again.';
      
      if (onError) {
        onError(message);
      }
    } finally {
      setBusy(false);
    }
  };
  
  const what = isReport ? 'resurrection report' : 'fixed document';
  
  return (
    <button
      type="button"
      disabled={busy}
      onClick={handleDownload}
      className="pulse-glow min-h-11 rounded-full bg-status-living px-5 py-2 text-sm font-bold text-night shadow-[0_0_24px_rgba(52,211,153,0.45)] transition hover:bg-emerald-200 hover:shadow-[0_0_36px_rgba(52,211,153,0.65)] disabled:opacity-50"
    >
      <span aria-hidden="true">⚡ </span>
      {busy ? 'Preparing…' : `Download ${what}`}
    </button>
  );
}
