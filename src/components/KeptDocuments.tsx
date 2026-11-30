import type { ScannedDocument } from '@/lib/client/api';

/** Documents checked earlier, waiting to be downloaded together. */
export function KeptDocuments({
  documents,
  busy,
  onDownload,
  onForget,
}: {
  documents: ScannedDocument[];
  busy: boolean;
  onDownload: () => void;
  onForget: () => void;
}) {
  return (
    <section
      aria-labelledby="kept-heading"
      className="stone mx-auto mt-6 max-w-2xl rounded-xl border border-night-600 p-4 sm:p-5"
    >
      <h2 id="kept-heading" className="font-display text-lg text-mist">
        <span aria-hidden="true">⚱️ </span>
        {documents.length} checked{' '}
        {documents.length === 1 ? 'document' : 'documents'} in the crypt
      </h2>
      <ul className="mt-2 space-y-1 text-sm text-mist-muted">
        {documents.map((d) => (
          <li key={d.doc.filename} className="truncate" title={d.doc.filename}>
            <span aria-hidden="true">📜 </span>
            {d.doc.filename}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={busy}
          onClick={onDownload}
          className="min-h-11 rounded-full bg-status-living px-5 py-2 text-sm font-bold text-night hover:bg-emerald-200 disabled:opacity-50"
        >
          {busy ? 'Preparing…' : 'Download all (.zip)'}
        </button>
        <button
          type="button"
          onClick={onForget}
          className="min-h-11 rounded-full px-4 py-2 text-sm text-mist-muted hover:text-mist"
        >
          Forget them
        </button>
      </div>
    </section>
  );
}
