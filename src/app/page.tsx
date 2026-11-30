'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useGraveyard } from '@/contexts/GraveyardContext';
import { extractDocument, exportBatch, saveFile, ApiError } from '@/lib/client/api';
import { DEMO_DOCUMENT, DEMO_FILENAME } from '@/lib/client/demo';
import { MotionConfig } from 'framer-motion';
import { UploadZone } from '@/components/UploadZone';
import { KeptDocuments } from '@/components/KeptDocuments';
import { SlimeDrips } from '@/components/effects/SlimeDrips';
import { Tilt } from '@/components/effects/Tilt';
import { STATUS } from '@/components/status';

export default function UploadPage() {
  const router = useRouter();
  const { setFile, setExtractionResult, setIsExtracting, setError, scannedDocuments, forgetAllScanned } = useGraveyard();
  const [localError, setLocalError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleFile = async (file: File) => {
    setExtracting(true);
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
      setExtracting(false);
      setIsExtracting(false);
    }
  };

  const downloadKept = async () => {
    setDownloading(true);
    setLocalError(null);
    try {
      saveFile(await exportBatch(Array.from(scannedDocuments.values())));
    } catch (e) {
      setLocalError(e instanceof ApiError ? e.message : 'The export failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleDemo = () => {
    const file = new File([DEMO_DOCUMENT], DEMO_FILENAME, {
      type: 'text/markdown',
    });
    handleFile(file);
  };

  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto min-h-dvh w-full max-w-6xl px-4 pb-[clamp(7rem,24vh,15rem)] pt-8 sm:px-6 sm:pt-12 lg:px-8">
        <header className="mb-8 text-center sm:mb-12">
          <h1 className="font-spooky text-[clamp(2.75rem,11vw,5.5rem)] leading-none">
            <span className="spooky-title title-flicker inline-flex items-center gap-2 sm:gap-4">
              <span
                aria-hidden="true"
                className="ghost-bob inline-block text-[0.8em]"
              >
                👻
              </span>
              <span className="relative">
                Necrolink
                <SlimeDrips />
              </span>
            </span>
          </h1>
          <p className="mx-auto mt-7 max-w-xl text-pretty text-base text-mist-muted [text-shadow:0_2px_12px_#000] sm:mt-9 sm:text-lg">
            Find the dead and zombie links in your papers, then raise them from
            the Internet Archive.
          </p>
        </header>

        {localError && (
          <div
            role="alert"
            className="mx-auto mb-6 flex max-w-2xl items-start gap-3 rounded-xl border border-status-ghost/50 bg-status-ghost/10 px-4 py-3 text-status-ghost"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              🦇
            </span>
            <p>{localError}</p>
          </div>
        )}

        {extracting ? (
          <section
            aria-labelledby="digging-heading"
            className="mx-auto max-w-2xl text-center"
          >
            <p aria-hidden="true" className="dig inline-block text-5xl sm:text-6xl">
              ⚰️
            </p>
            <h2
              id="digging-heading"
              className="mt-4 font-display text-2xl text-mist sm:text-3xl"
              aria-live="polite"
            >
              Digging up the links…
            </h2>
            <p className="mt-2 text-sm text-mist-muted">
              Reading your document. Nothing is stored.
            </p>
            <div
              aria-hidden="true"
              className="mt-10 flex items-end justify-center gap-3 sm:gap-5"
            >
              {[0, 0.25, 0.5].map((delay, i) => (
                <div
                  key={i}
                  className="tombstone stone rise-up w-20 border border-night-600 sm:w-28"
                  style={{
                    height: `${[5.5, 7, 6][i]}rem`,
                    animationDelay: `${delay}s`,
                  }}
                >
                  <div className="mx-auto mt-6 h-2 w-10 rounded bg-night-600/80 sm:w-14" />
                  <div className="mx-auto mt-2 h-2 w-8 rounded bg-night-600/60 sm:w-10" />
                </div>
              ))}
            </div>
          </section>
        ) : (
          <>
            <UploadZone
              onFile={handleFile}
              onDemo={handleDemo}
              disabled={extracting}
            />

            {scannedDocuments.size > 0 && (
              <KeptDocuments
                documents={Array.from(scannedDocuments.values())}
                busy={downloading}
                onDownload={downloadKept}
                onForget={forgetAllScanned}
              />
            )}
            
            <ul
              className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 text-sm [perspective:1000px] sm:mt-14 sm:gap-4 lg:grid-cols-4"
              aria-label="What Necrolink finds"
            >
              {(['ghost', 'zombie', 'lost', 'living'] as const).map((s) => (
                <li key={s} className="list-none">
                  <Tilt
                    max={10}
                    className={`tombstone stone mossy h-full border px-3 pb-5 pt-5 text-center sm:px-4 ${STATUS[s].border}`}
                  >
                    <ScanLegend status={s} />
                  </Tilt>
                </li>
              ))}
            </ul>
          </>
        )}

        <footer className="mt-16 text-pretty text-center text-xs text-mist-faint sm:mt-20">
          Archived copies come from the{' '}
          <a
            href="https://web.archive.org/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-mist"
          >
            Internet Archive Wayback Machine
          </a>
          . Built for Kiroween 2026.
        </footer>
      </main>
    </MotionConfig>
  );
}

function ScanLegend({
  status,
}: {
  status: 'ghost' | 'zombie' | 'lost' | 'living';
}) {
  const text = {
    ghost: ['👻', 'Ghosts', 'Dead links, raised from the archive'],
    zombie: ['🧟', 'Zombies', 'Still load, but the content changed'],
    lost: ['🪦', 'Lost souls', 'Dead, with no archived copy'],
    living: ['🕯️', 'Living', 'Still breathing. Nothing to fix'],
  }[status];
  return (
    <>
      <p
        aria-hidden="true"
        className={`text-2xl sm:text-3xl ${status === 'living' ? 'flicker' : ''}`}
      >
        {text[0]}
      </p>
      <p
        className={`engraved mt-2 font-display text-lg ${STATUS[status].text}`}
      >
        {text[1]}
      </p>
      <p className="mt-1 text-pretty text-xs text-mist-muted sm:text-sm">
        {text[2]}
      </p>
    </>
  );
}
