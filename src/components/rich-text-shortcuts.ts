import { richTextSafeLink } from './rich-text-links.js';
import type { RichTextMark, RichTextRun } from './rich-text-editor.js';

export interface RichTextInlineShortcutOptions {
  blockType?: string;
  isComposing?: boolean;
  /** Supply a unique ID when a conversion creates a formula object. */ inlineId?: string;
}
export interface RichTextInlineShortcutResult {
  content: RichTextRun[];
  caret: number;
}
const escaped = (source: string, position: number) => {
  let count = 0;
  while (position > 0 && source[--position] === '\\') count++;
  return count % 2 === 1;
};
const boundary = (character: string | undefined) => !character || /\s/.test(character);
export function sliceRichTextRuns(runs: RichTextRun[], start: number, end: number): RichTextRun[] {
  const result: RichTextRun[] = [];
  let offset = 0;
  for (const run of runs) {
    const length = run.inline ? 1 : run.text.length;
    const from = Math.max(0, start - offset),
      to = Math.min(length, end - offset);
    if (to > from)
      result.push({
        ...run,
        text: run.inline ? '\uFFFC' : run.text.slice(from, to),
        ...(run.marks ? { marks: [...run.marks] } : {}),
      });
    offset += length;
  }
  return result;
}
function stableId(source: string, caret: number) {
  let hash = 2166136261;
  for (const character of source) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return `formula-${caret}-${(hash >>> 0).toString(36)}`;
}

/** A single, pure conversion at the caret; offsets count inline objects as one character. */
export function applyRichTextInlineShortcut(
  content: RichTextRun[],
  caret: number,
  options: RichTextInlineShortcutOptions = {}
): RichTextInlineShortcutResult | null {
  if (
    options.isComposing ||
    options.blockType === 'code' ||
    options.blockType === 'source' ||
    options.blockType === 'markdown-source'
  )
    return null;
  const source = content.map((run) => (run.inline ? '\uFFFC' : run.text)).join('');
  if (!Number.isInteger(caret) || caret < 1 || caret > source.length) return null;
  // Each typed closing delimiter triggers immediately. A trailing space is kept outside the formatted span.
  const end = source[caret - 1] === ' ' ? caret - 1 : caret,
    before = source.slice(0, end),
    after = source.slice(end);
  const replace = (start: number, replacement: RichTextRun[]): RichTextInlineShortcutResult => ({
    content: [
      ...sliceRichTextRuns(content, 0, start),
      ...replacement,
      ...sliceRichTextRuns(content, end, source.length),
    ],
    caret: start + replacement.reduce((length, run) => length + (run.inline ? 1 : run.text.length), 0) + caret - end,
  });
  const protectedRange = (start: number, stop: number) =>
    sliceRichTextRuns(content, start, stop).some((run) => run.inline || run.marks?.includes('code') || run.link);
  // Typed Markdown links. Match the URL's parentheses so a balanced URL can itself contain parentheses.
  if (before.endsWith(')') && !escaped(source, end - 1)) {
    let depth = 1,
      open = end - 2;
    for (; open >= 0; open--) {
      if (escaped(source, open)) continue;
      if (source[open] === ')') depth++;
      if (source[open] === '(' && --depth === 0) break;
    }
    if (open > 0 && source[open - 1] === ']' && !escaped(source, open - 1)) {
      let labelStart = open - 2;
      for (; labelStart >= 0 && (source[labelStart] !== '[' || escaped(source, labelStart)); labelStart--);
      const href = richTextSafeLink(source.slice(open + 1, end - 1).replace(/\\([()\\])/g, '$1'));
      if (
        labelStart >= 0 &&
        source[labelStart - 1] !== '!' &&
        !escaped(source, labelStart) &&
        labelStart + 1 < open - 1 &&
        href &&
        !protectedRange(labelStart, end)
      ) {
        return replace(
          labelStart,
          sliceRichTextRuns(content, labelStart + 1, open - 1).map((run) => ({ ...run, link: href }))
        );
      }
    }
  }
  for (const delimiter of ['$$', '$']) {
    if (!before.endsWith(delimiter)) continue;
    const close = end - delimiter.length,
      open = before.lastIndexOf(delimiter, close - delimiter.length);
    if (open < 0 || escaped(source, open) || escaped(source, close)) continue;
    const inner = source.slice(open + delimiter.length, close);
    if (
      !inner.trim() ||
      inner.startsWith('$') ||
      inner.endsWith('$') ||
      source[open - 1] === '$' ||
      !boundary(source[open - 1]) ||
      !boundary(after[0]) ||
      protectedRange(open, end)
    )
      continue;
    const first = sliceRichTextRuns(content, open + delimiter.length, close)[0] ?? { text: '' };
    return replace(open, [
      {
        ...first,
        text: '\uFFFC',
        inline: {
          id: options.inlineId ?? stableId(source, caret),
          type: 'formula',
          data: { expression: inner, display: delimiter === '$$' },
        },
      },
    ]);
  }
  const rules: [string, RichTextMark[], boolean][] = [
    ['***', ['bold', 'italic'], false],
    ['___', ['bold', 'italic'], true],
    ['**', ['bold'], false],
    ['__', ['bold'], true],
    ['*', ['italic'], false],
    ['_', ['italic'], true],
    ['~~', ['strike'], false],
    ['~', ['underline'], true],
    ['`', ['code'], false],
  ];
  for (const [delimiter, marks, bounded] of rules) {
    if (!before.endsWith(delimiter)) continue;
    const close = end - delimiter.length,
      open = before.lastIndexOf(delimiter, close - delimiter.length),
      character = delimiter[0];
    if (open < 0 || escaped(source, open) || escaped(source, close)) continue;
    const inner = source.slice(open + delimiter.length, close);
    if (
      !inner ||
      /^\s/.test(inner) ||
      inner.startsWith(character) ||
      inner.endsWith(character) ||
      source[open - 1] === character ||
      source[end] === character ||
      inner.includes('\n')
    )
      continue;
    if (bounded && (!boundary(source[open - 1]) || !boundary(after[0]))) continue;
    if (protectedRange(open, end)) continue;
    const runs = sliceRichTextRuns(content, open + delimiter.length, close);
    if (runs.every((run) => marks.every((mark) => run.marks?.includes(mark)))) continue;
    return replace(
      open,
      runs.map((run) => ({ ...run, marks: [...new Set([...(run.marks ?? []), ...marks])] }))
    );
  }
  // Quiet turns a URL followed by a typed space into a link, leaving punctuation outside it.
  if (caret !== end) {
    const match = /(?:^|\s)((?:https?:\/\/|www\.)[^\s]+)$/i.exec(before);
    if (match) {
      const label = match[1].replace(/[.,;:!?\])}'"。，；：！？）】、]+$/g, ''),
        start = end - match[1].length;
      const href = richTextSafeLink(/^www\./i.test(label) ? `https://${label}` : label);
      if (
        href &&
        label.length > (/^www\./i.test(label) ? 5 : label.indexOf('://') + 4) &&
        !protectedRange(start, start + label.length)
      ) {
        const linked = sliceRichTextRuns(content, start, start + label.length).map((run) => ({ ...run, link: href }));
        return {
          content: [
            ...sliceRichTextRuns(content, 0, start),
            ...linked,
            ...sliceRichTextRuns(content, start + label.length, source.length),
          ],
          caret,
        };
      }
    }
  }
  return null;
}
