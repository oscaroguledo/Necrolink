'use client';

import { useState, useCallback, useRef } from 'react';
import { streamCheckResults, StreamError, type LinkToCheck } from '@/lib/client/stream-check-results';
import type { CheckResult } from '@/types/link';

interface UseCheckStreamResult {
  results: CheckResult[];
  progress: { checked: number; total: number };
  isStreaming: boolean;
  error: string | null;
  start: (links: LinkToCheck[]) => Promise<void>;
  abort: () => void;
}

export function useCheckStream(
  onResult?: (result: CheckResult) => void
): UseCheckStreamResult {
  const [results, setResults] = useState<CheckResult[]>([]);
  const [progress, setProgress] = useState({ checked: 0, total: 0 });
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortController = useRef<AbortController | null>(null);

  const start = useCallback(async (links: LinkToCheck[]) => {
    // Reset state
    setResults([]);
    setProgress({ checked: 0, total: links.length });
    setError(null);
    setIsStreaming(true);
    
    // Create abort controller
    abortController.current = new AbortController();
    
    // Stream results
    await streamCheckResults('/api/check', links, {
      signal: abortController.current.signal,
      onResult: (result) => {
        const checkResult = result as unknown as CheckResult;
        setResults(prev => [...prev, checkResult]);
        setProgress(prev => ({ ...prev, checked: prev.checked + 1 }));
        
        // Call external callback if provided
        if (onResult) {
          onResult(checkResult);
        }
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
  }, [onResult]);

  const abort = useCallback(() => {
    abortController.current?.abort();
    setIsStreaming(false);
  }, []);

  return { results, progress, isStreaming, error, start, abort };
}
