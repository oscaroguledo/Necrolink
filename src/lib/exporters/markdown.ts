/**
 * Markdown export (spec 04): rewrite a document with resurrected links.
 *
 * Edits are spliced into the ORIGINAL text at the positions remark reports,
 * instead of re-serializing the AST (remark-stringify), which would reformat
 * the whole document (list markers, emphasis, escaping). Everything that is
 * not a changed link stays byte-for-byte identical. Links inside code are not
 * link nodes, so they are never touched.
 *
 * Exporting a Necrolink export again is idempotent: the old footer and notes
 * are dropped and old markers are replaced, never stacked.
 */

import { unified } from 'unified';
import remarkParse from 'remark-parse';
import { visit } from 'unist-util-visit';
import type { Root, Link, LinkReference, Definition, Html, Node as MdNode } from 'mdast';
import type { ExtractedLink } from '@/types/link';
import { ruleCursor, summaryLine, isArchiveUrl, NECROLINK_URL, type ReplacementRule, type ExportStats } from './replacement-map';

interface Edit {
  start: number;
  end: number;
  text: string;
}

export const MARKERS = { ghost: '👻→⏮️ ', zombie: '🧟 ', lost: '🪦 ' } as const;

/** Footnote label namespaced so it never collides with the author's own [^1]. */
export const footnoteLabel = (n: number) => `[^necrolink-${n}]`;

/** Escape text so it renders literally in Markdown (no links, HTML or emphasis). */
export function escapeMarkdown(text: string): string {
  return text.replace(/[\\`*_[\]<>#|]/g, (c) => (c === '<' ? '&lt;' : c === '>' ? '&gt;' : `\\${c}`));
}

const OLD_MARKER_AFTER = /^(?:👻→⏮️ |🧟 |🪦 )/;
const OLD_MARKER_BEFORE = /(?:👻→⏮️ |🧟 |🪦 )$/;
const OLD_REF = /^\[\^necrolink-\d+\]/;
const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// The appendix a previous export added: separator, optional notes, footer line
const OLD_APPENDIX = new RegExp(
  `\\n\\n---\\n\\n(?:## 🪦 Necrolink Notes\\n\\n[\\s\\S]*?\\n\\n)?\\*Fixed by \\[Necrolink\\]\\(${escapeRegExp(NECROLINK_URL)}\\) on \\d{4}-\\d{2}-\\d{2}: [^\\n]*\\.\\*\\s*$`
);

/** Split off the appendix of an earlier Necrolink export, if there is one. */
export function stripOldAppendix(content: string): { body: string; previous: boolean } {
  const match = OLD_APPENDIX.exec(content);
  return match ? { body: content.slice(0, match.index), previous: true } : { body: content, previous: false };
}

const offsetOf = (node: MdNode | undefined, edge: 'start' | 'end') => node?.position?.[edge]?.offset;

/** Offsets of a link's text (between its brackets), from its children or the bracket. */
function textRange(content: string, node: Link | LinkReference): { start: number; end: number } | undefined {
  const nodeStart = offsetOf(node, 'start');
  if (nodeStart === undefined || content[nodeStart] !== '[') return undefined;
  const first = node.children[0];
  const last = node.children[node.children.length - 1];
  const start = offsetOf(first, 'start') ?? nodeStart + 1;
  const end = offsetOf(last, 'end') ?? content.indexOf(']', nodeStart);
  return end >= start ? { start, end } : undefined;
}

/**
 * Apply replacement rules to a Markdown document.
 * @param links the links extracted from this same content (for matching rules)
 */
export function exportMarkdown(
  content: string,
  links: Pick<ExtractedLink, 'id' | 'originalUrl'>[],
  rules: ReplacementRule[],
  stats: ExportStats,
  now: Date = new Date()
): string {
  const { body, previous } = stripOldAppendix(content);
  content = body;
  const tree = unified().use(remarkParse).parse(content) as Root;
  const definitions = new Map<string, string>();
  visit(tree, 'definition', (node: Definition) => {
    definitions.set(node.identifier.toLowerCase(), node.url);
  });

  const cursor = ruleCursor(links, rules);
  const edits: Edit[] = [];
  const notes: string[] = [];
  let keptGhosts = 0;

  // Same traversal and filters as the Markdown extractor, so occurrences line up
  visit(tree, (node) => {
    let url: string | undefined;
    if (node.type === 'link') url = (node as Link).url;
    else if (node.type === 'linkReference') url = definitions.get((node as LinkReference).identifier.toLowerCase());
    else if (node.type === 'html') url = /^<(https?:\/\/[^>]+)>$/.exec((node as Html).value)?.[1];
    if (!url || url.startsWith('#') || url.startsWith('mailto:')) return;

    const rule = cursor.next(url);
    const start = offsetOf(node, 'start');
    const end = offsetOf(node, 'end');
    if (start === undefined || end === undefined) return;

    const source = content.slice(start, end);
    const isAngleAutolink = source.startsWith('<');
    const range = node.type === 'html' || isAngleAutolink ? undefined : textRange(content, node as Link | LinkReference);

    // Marker and footnote reference left by an earlier export (only then)
    const oldMarker = !previous
      ? ''
      : range
        ? (OLD_MARKER_AFTER.exec(content.slice(range.start))?.[0] ?? '')
        : (OLD_MARKER_BEFORE.exec(content.slice(Math.max(0, start - 8), start))?.[0] ?? '');
    const oldRefLength = previous ? (OLD_REF.exec(content.slice(end))?.[0].length ?? 0) : 0;
    const markerStart = range ? range.start : start - oldMarker.length;
    const markerEnd = range ? range.start + oldMarker.length : start;

    if (!rule) {
      if (!oldMarker && !oldRefLength) return;
      // A link resurrected last time stays resurrected; other old marks go
      if (oldMarker === MARKERS.ghost && isArchiveUrl(url)) {
        keptGhosts++;
        return;
      }
      edits.push({ start: markerStart, end: markerEnd, text: '' });
      edits.push({ start: end, end: end + oldRefLength, text: '' });
      return;
    }

    const marker = MARKERS[rule.type];

    if (rule.type === 'ghost') {
      const newUrl = rule.newUrl!;
      if (oldRefLength) edits.push({ start: end, end: end + oldRefLength, text: '' });
      if (!range) {
        // <https://dead.example> → 👻→⏮️ <https://web.archive.org/...>
        edits.push({ start: markerStart, end, text: `${marker}<${newUrl}>` });
        return;
      }
      const label = content.slice(range.start + oldMarker.length, range.end);
      // Inline link: swap just the URL if it appears verbatim after "](";
      // otherwise (reference link, escaped URL) rewrite as an inline link
      const destStart = content.indexOf('](', range.end);
      const urlAt = node.type === 'link' && destStart !== -1 && destStart < end ? content.indexOf(url, destStart) : -1;
      if (urlAt !== -1 && urlAt + url.length <= end) {
        edits.push({ start: markerStart, end: markerEnd, text: marker });
        edits.push({ start: urlAt, end: urlAt + url.length, text: newUrl });
      } else {
        edits.push({ start, end, text: `[${marker}${label}](${newUrl})` });
      }
      return;
    }

    // Zombie or lost soul: keep the URL, mark it, add a footnote reference
    const n = rule.footnote!;
    edits.push({ start: markerStart, end: markerEnd, text: marker });
    edits.push({ start: end, end: end + oldRefLength, text: footnoteLabel(n) });
    const prefix = rule.type === 'zombie' ? '🧟 This link may have changed:' : '🪦 Lost soul:';
    notes.push(`${footnoteLabel(n)}: ${prefix} ${escapeMarkdown(rule.note ?? '')}`);
  });

  // Apply from the end so earlier offsets stay valid
  let output = content;
  for (const edit of edits.sort((a, b) => b.start - a.start || b.end - a.end)) {
    output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  }

  const date = now.toISOString().slice(0, 10);
  let appendix = '\n\n---\n\n';
  if (notes.length > 0) appendix += `## 🪦 Necrolink Notes\n\n${notes.join('\n\n')}\n\n`;
  const shown = { ...stats, ghosts: stats.ghosts + keptGhosts };
  appendix += `*Fixed by [Necrolink](${NECROLINK_URL}) on ${date}: ${summaryLine(shown)}.*\n`;
  return output.replace(/\s*$/, '') + appendix;
}
