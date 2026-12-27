import type { RichTextBlock, RichTextDocument, RichTextRun } from './rich-text-editor.js';
import { nestedDocumentPaths } from './rich-text-drag.js';
import { sliceRichTextRuns } from './rich-text-shortcuts.js';

type Path = (string | number)[];
export interface RichTextLine {
  id: string;
  path: Path;
  cell?: [number, number];
  text: string;
  heading?: number;
  runs?: RichTextRun[];
}
export interface RichTextHit {
  line: RichTextLine;
  start: number;
  end: number;
}

function getAt(object: unknown, path: Path): any {
  return path.reduce<any>((value, key) => value?.[key], object);
}

/** Use document paths as well as IDs so ordinary Markdown table cells remain editable. */
export function richTextLines(document: RichTextDocument): RichTextLine[] {
  const lines: RichTextLine[] = [];
  const visit = (blocks: RichTextBlock[], parent: Path) => {
    blocks.forEach((block, index) => {
      const base = [...parent, index],
        id = block.id;
      if (block.content?.length) {
        const runs = block.content;
        const text = runs.map((run) => (run.inline ? '\uFFFC' : run.text)).join('');
        const level = /^heading([1-6])$/.exec(block.type);
        lines.push({ id, path: [...base, 'content'], runs, text, heading: level ? Number(level[1]) : undefined });
      }
      const rows = getAt(block, ['data', 'rows']);
      if (block.type === 'table' && Array.isArray(rows)) {
        rows.forEach((row: unknown, r: number) => {
          if (!Array.isArray(row)) return;
          row.forEach((cell, c) => {
            const path = [...base, 'data', 'rows', r, c];
            if (Array.isArray(cell?.blocks)) visit(cell.blocks, [...path, 'blocks']);
            else if (cell?.colSpan !== 0 && cell?.rowSpan !== 0) {
              if (typeof cell === 'string') lines.push({ id, path, cell: [r, c], text: cell });
              else if (typeof cell?.text === 'string')
                lines.push({ id, path: [...path, 'text'], cell: [r, c], text: cell.text });
            }
          });
        });
      }
      for (const child of nestedDocumentPaths(block)) {
        if (child[1] !== 'rows') visit(getAt(block, child), [...base, ...child]);
      }
    });
  };
  visit(document.blocks, ['blocks']);
  return lines;
}
export function richTextMatches(lines: RichTextLine[], query: string): RichTextHit[] {
  if (!query || query.includes('\uFFFC')) return [];
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const expr = new RegExp(literal, 'giu');
  return lines.flatMap((line) =>
    Array.from(line.text.matchAll(expr), (match) => ({
      line,
      start: match.index!,
      end: match.index! + match[0].length,
    }))
  );
}
export function replaceRichTextMatches(
  document: RichTextDocument,
  hits: RichTextHit[],
  replacement: string
): RichTextDocument {
  if (!hits.length) return document;
  const changed = structuredClone(document);
  const groups = new Map<RichTextLine, RichTextHit[]>();
  for (const hit of hits) {
    const group = groups.get(hit.line);
    if (group) group.push(hit);
    else groups.set(hit.line, [hit]);
  }
  const richCells = new Set<{ text: string; blocks: RichTextBlock[] }>();
  for (const [line, matches] of groups) {
    for (let i = 1; i < line.path.length; i++) {
      if (line.path[i] === 'blocks' && line.path[i - 3] === 'rows')
        richCells.add(getAt(changed, line.path.slice(0, i)));
    }
    const holder = getAt(changed, line.path.slice(0, -1)),
      key = line.path[line.path.length - 1];
    let offset = 0;
    if (line.runs) {
      const result: RichTextRun[] = [];
      for (const { start, end } of matches) {
        result.push(...sliceRichTextRuns(line.runs, offset, start));
        const style = sliceRichTextRuns(line.runs, start, start + 1)[0];
        if (replacement) result.push({ ...style, text: replacement });
        offset = end;
      }
      holder[key] = [...result, ...sliceRichTextRuns(line.runs, offset, line.text.length)];
    } else {
      const pieces: string[] = [];
      for (const { start, end } of matches) {
        pieces.push(line.text.slice(offset, start), replacement);
        offset = end;
      }
      holder[key] = pieces.join('') + line.text.slice(offset);
    }
  }
  for (const cell of richCells) {
    cell.text = cell.blocks.map((block) => (block.content ?? []).map((run) => run.text).join('')).join('\n');
  }
  return changed;
}
