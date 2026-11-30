/**
 * HTML export (spec 04): rewrite a page with resurrected links.
 *
 * Security: notes contain text from arbitrary websites (zombie reasons quote
 * page titles), so every inserted string is set with cheerio .text()/.attr(),
 * which escapes it. (The spec sketch interpolated it into HTML: stored XSS in
 * the user's exported file.) Footnote references go AFTER the link, not inside
 * it, because an <a> inside an <a> is invalid HTML.
 *
 * Exporting a Necrolink export again is idempotent: the old notes, footer,
 * styles, markers and references are replaced, never stacked.
 */

import * as cheerio from 'cheerio';
import type { ExtractedLink } from '@/types/link';
import { ruleCursor, summaryLine, isArchiveUrl, NECROLINK_URL, type ReplacementRule, type ExportStats } from './replacement-map';

const SKIP_SCHEME = /^(mailto:|tel:|javascript:|data:|#)/i;
const MARKER = { ghost: '👻→⏮️', zombie: '🧟', lost: '🪦' } as const;
const MARKER_TITLE = {
  ghost: 'Resurrected from the Internet Archive',
  zombie: 'This page may have changed since it was cited',
  lost: 'Dead link, no archived copy',
} as const;

/** Styles for the marks and notes; light and dark, and narrow screens. */
export const EXPORT_CSS = `
a[data-necrolink="ghost"] { color: #0f766e; text-decoration-style: dashed; }
a[data-necrolink="zombie"] { color: #b45309; text-decoration-style: wavy; }
a[data-necrolink="lost"] { color: #9f1239; text-decoration-line: line-through; }
.necrolink-marker { display: inline-block; text-decoration: none; }
.necrolink-ref { font-size: 0.75em; line-height: 0; }
#necrolink-notes { margin: 2em 0 1em; padding: 1em 1.25em; border-left: 4px solid #b45309; border-radius: 6px; background: #fffbeb; color: #1f2937; }
#necrolink-notes h2 { margin: 0 0 0.5em; font-size: 1.1em; }
#necrolink-notes ol { margin: 0; padding-left: 1.5em; }
#necrolink-notes li { margin: 0.35em 0; overflow-wrap: anywhere; }
#necrolink-footer { font-size: 0.875em; color: #6b7280; overflow-wrap: anywhere; }
@media (max-width: 600px) { #necrolink-notes { padding: 0.75em 0.9em; } #necrolink-notes ol { padding-left: 1.2em; } }
@media (prefers-color-scheme: dark) {
  a[data-necrolink="ghost"] { color: #5eead4; }
  a[data-necrolink="zombie"] { color: #fbbf24; }
  a[data-necrolink="lost"] { color: #fda4af; }
  #necrolink-notes { background: #292524; color: #f5f5f4; }
  #necrolink-footer { color: #a8a29e; }
}
`;

export function exportHtml(
  html: string,
  links: Pick<ExtractedLink, 'id' | 'originalUrl'>[],
  rules: ReplacementRule[],
  stats: ExportStats,
  now: Date = new Date()
): string {
  const isFullDocument = /<html[\s>]|<body[\s>]|<!doctype/i.test(html);
  const $ = cheerio.load(html, null, isFullDocument);
  const cursor = ruleCursor(links, rules);
  const notes: Array<{ n: number; type: 'zombie' | 'lost'; text: string }> = [];
  let keptGhosts = 0;

  // Remove the marker, reference and attributes an earlier export added to a link
  const unmark = ($a: ReturnType<typeof $>) => {
    $a.next('sup.necrolink-ref').remove();
    const marker = $a.children('.necrolink-marker').first();
    if (marker.length > 0) {
      marker.remove();
      const first = $a.contents().get(0);
      if (first && 'data' in first && typeof first.data === 'string') first.data = first.data.replace(/^ /, '');
    }
    if ($a.attr('title')?.startsWith('Archived copy from ')) $a.removeAttr('title');
    $a.removeAttr('data-necrolink').removeAttr('data-necrolink-original');
  };

  // An earlier export: drop its additions before reading the links
  const previous = $('#necrolink-footer').length > 0;
  if (previous) {
    const hr = $('#necrolink-notes, #necrolink-footer').first().prev('hr');
    // The newlines this exporter put around the <hr> go with it
    for (const [node, newline] of [[hr.get(0)?.prev, /\n$/], [hr.get(0)?.next, /^\n/]] as const) {
      if (node && 'data' in node && typeof node.data === 'string') node.data = node.data.replace(newline, '');
    }
    hr.remove();
    $('#necrolink-notes, #necrolink-footer, #necrolink-style').remove();
  }

  // Same order and filters as the HTML extractor, so occurrences line up
  $('a[href]').each((_, element) => {
    const $a = $(element);
    const href = $a.attr('href')?.trim();
    if (!href || SKIP_SCHEME.test(href)) return;

    const rule = cursor.next(href);
    const oldType = previous ? $a.attr('data-necrolink') : undefined;
    if (!rule) {
      // A link resurrected last time stays resurrected; other old marks go
      if (oldType === 'ghost' && isArchiveUrl(href)) keptGhosts++;
      else if (oldType) unmark($a);
      return;
    }
    if (oldType) unmark($a);

    const marker = $('<span>').addClass('necrolink-marker').attr('title', MARKER_TITLE[rule.type]).text(MARKER[rule.type]);
    $a.prepend(' ').prepend(marker);
    $a.attr('data-necrolink', rule.type);

    if (rule.type === 'ghost') {
      $a.attr('href', rule.newUrl!);
      $a.attr('data-necrolink-original', rule.originalUrl);
      if (rule.archivedAt) $a.attr('title', `Archived copy from ${rule.archivedAt.slice(0, 10)} (original: ${rule.originalUrl})`);
      return;
    }

    const n = rule.footnote!;
    const ref = $('<sup>').addClass('necrolink-ref').append($('<a>').attr('href', `#necrolink-note-${n}`).text(`[${n}]`));
    $a.after(ref);
    notes.push({ n, type: rule.type, text: rule.note ?? '' });
  });

  // Fragments have no <body>; append at the root instead
  const append = (content: string | ReturnType<typeof $>) => {
    if ($('body').length > 0) $('body').append(content);
    else $.root().append(content);
  };
  append('\n<hr>\n');
  if (notes.length > 0) {
    const list = $('<ol>');
    for (const note of notes) {
      const prefix = note.type === 'zombie' ? '🧟 This link may have changed: ' : '🪦 Lost soul: ';
      list.append($('<li>').attr('id', `necrolink-note-${note.n}`).attr('value', String(note.n)).text(prefix + note.text));
    }
    append($('<section>').attr('id', 'necrolink-notes').append($('<h2>').text('🪦 Necrolink Notes')).append(list));
  }

  const shown = { ...stats, ghosts: stats.ghosts + keptGhosts };
  const footer = $('<footer>').attr('id', 'necrolink-footer');
  const line = $('<p>').append($('<em>').append('Fixed by ').append($('<a>').attr('href', NECROLINK_URL).text('Necrolink')).append(` on ${now.toISOString().slice(0, 10)}: ${summaryLine(shown)}.`));
  append(footer.append(line));

  const style = $('<style>').attr('id', 'necrolink-style').text(EXPORT_CSS);
  if ($('head').length > 0) $('head').append(style);
  else append(style);

  return $.html();
}

