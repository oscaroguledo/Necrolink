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

const FIXABLE = new Set(['ghost', 'zombie', 'lost']);

export function GraveyardProvider({ children }: { children: ReactNode }) {
  const [file, setFile] = useState<File | null>(null);
  const [extractionResult, setExtractionResultState] = useState<ExtractedDocument | null>(null);
  const [content, setContent] = useState<string | undefined>(undefined);
  const [checkResults, setCheckResults] = useState<ClientResult[]>([]);
  const [progress, setProgressState] = useState({ checked: 0, total: 0 });
  const [isExtracting, setIsExtracting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const setExtractionResult = useCallback((result: ExtractedDocument | null, contentText?: string) => {
    setExtractionResultState(result);
    setContent(contentText);
    setCheckResults([]);
    setProgressState({ checked: 0, total: result?.links.length ?? 0 });
    setSelected(new Set());
  }, []);

  const addCheckResult = useCallback((result: ClientResult) => {
    setCheckResults(prev => [...prev, result]);
    setProgressState(prev => ({ ...prev, checked: prev.checked + 1 }));
    
    // Auto-select fixable links
    if (FIXABLE.has(result.status)) {
      setSelected(prev => new Set(prev).add(result.linkId));
    }
  }, []);

  const setProgress = useCallback((checked: number, total: number) => {
    setProgressState({ checked, total });
  }, []);

  const toggleSelected = useCallback((linkId: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(linkId)) {
        next.delete(linkId);
      } else {
        next.add(linkId);
      }
      return next;
    });
  }, []);

  const resetAll = useCallback(() => {
    setFile(null);
    setExtractionResultState(null);
    setContent(undefined);
    setCheckResults([]);
    setProgressState({ checked: 0, total: 0 });
    setIsExtracting(false);
    setIsChecking(false);
    setError(null);
    setSelected(new Set());
  }, []);

  const value: GraveyardState = {
    file,
    extractionResult,
    content,
    checkResults,
    progress,
    isExtracting,
    isChecking,
    error,
    selected,
    setFile,
    setExtractionResult,
    addCheckResult,
    setProgress,
    setIsExtracting,
    setIsChecking,
    setError,
    toggleSelected,
    resetAll,
  };

  return (
    <GraveyardContext.Provider value={value}>
      {children}
    </GraveyardContext.Provider>
  );
}

export function useGraveyard() {
  const context = useContext(GraveyardContext);
  if (!context) {
    throw new Error('useGraveyard must be used within GraveyardProvider');
  }
  return context;
}
