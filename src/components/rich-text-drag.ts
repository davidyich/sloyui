import type { RichTextBlock, RichTextDocument } from './rich-text-editor.js';
type Path = (string | number)[];
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
/** Enumerate actual nested documents in the same order as their editor surfaces. */
export function nestedDocumentPaths(block: RichTextBlock): Path[] {
  const data = object(block.data) ? block.data : {},
    result: Path[] = [];
  if (Array.isArray(data.children)) result.push(['data', 'children']);
  if (Array.isArray(data.columns))
    data.columns.forEach((column, i) => {
      if (object(column) && Array.isArray(column.blocks)) result.push(['data', 'columns', i, 'blocks']);
    });
  if (Array.isArray(data.rows))
    data.rows.forEach((row, r) => {
      if (Array.isArray(row))
        row.forEach((cell, c) => {
          if (object(cell) && Array.isArray(cell.blocks)) result.push(['data', 'rows', r, c, 'blocks']);
        });
    });
  return result;
}
function at(value: unknown, path: Path): any {
  return path.reduce<any>((current, key) => current?.[key], value);
}
export function findBlockPath(document: RichTextDocument, id: string): Path | undefined {
  const visit = (blocks: RichTextBlock[], path: Path): Path | undefined => {
    for (let index = 0; index < blocks.length; index++) {
      const block = blocks[index],
        blockPath = [...path, index];
      if (block.id === id) return blockPath;
      for (const nested of nestedDocumentPaths(block)) {
        const found = visit(at(block, nested), [...blockPath, ...nested]);
        if (found) return found;
      }
    }
    return undefined;
  };
  return visit(document.blocks, ['blocks']);
}
/** Only a leading heading1 in the root document is treated as its default title. */
export function richTextDocumentTitleId(document: RichTextDocument, lockDocumentTitle = true): string | undefined {
  return lockDocumentTitle && document.blocks[0]?.type === 'heading1' ? document.blocks[0].id : undefined;
}
/** Transfer through a single immutable root change. Reject drops into a descendant. */
export function transferRichTextBlock(
  document: RichTextDocument,
  id: string,
  destination: Path,
  beforeId: string | null,
  options: { lockDocumentTitle?: boolean } = {}
): RichTextDocument | null {
  const titleId = richTextDocumentTitleId(document, options.lockDocumentTitle !== false);
  if (titleId && (id === titleId || (destination.length === 1 && destination[0] === 'blocks' && beforeId === titleId)))
    return null;
  const source = findBlockPath(document, id);
  if (!source || (destination.length >= source.length && source.every((part, i) => destination[i] === part)))
    return null;
  const next = structuredClone(document),
    sourceBlocks = at(next, source.slice(0, -1)) as RichTextBlock[],
    item = sourceBlocks?.[source.at(-1) as number];
  const targetBlocks = at(next, destination) as RichTextBlock[];
  if (!item || !Array.isArray(targetBlocks)) return null;
  if (beforeId === id) return null;
  const before = beforeId === null ? targetBlocks.length : targetBlocks.findIndex((block) => block.id === beforeId);
  if (before < 0) return null;
  const same = sourceBlocks === targetBlocks,
    index = source.at(-1) as number;
  sourceBlocks.splice(index, 1);
  targetBlocks.splice(same && index < before ? before - 1 : before, 0, item);
  return next;
}
/** Copy structural IDs while leaving page references and other user data untouched. */
export function duplicateRichTextBlock(block: RichTextBlock, makeId: () => string): RichTextBlock {
  const copy = structuredClone(block);
  const refresh = (node: RichTextBlock) => {
    node.id = makeId();
    for (const run of node.content ?? []) if (run.inline) run.inline.id = makeId();
    for (const path of nestedDocumentPaths(node)) for (const child of at(node, path) as RichTextBlock[]) refresh(child);
  };
  refresh(copy);
  return copy;
}
export function wrapRichTextQuote(blocks: RichTextBlock[], ids: readonly string[], id: string): RichTextBlock[] | null {
  const selected = new Set(ids),
    first = blocks.findIndex((block) => selected.has(block.id));
  if (first < 0) return null;
  const children = blocks.filter((block) => selected.has(block.id));
  if (children.length !== selected.size || children.some((child, index) => blocks[first + index] !== child))
    return null;
  return [
    ...blocks.slice(0, first),
    { id, type: 'quote', data: { children: children as unknown as import('./rich-text-editor.js').RichTextJson } },
    ...blocks.slice(first + children.length),
  ];
}
export function unwrapRichTextQuote(blocks: RichTextBlock[], id: string): RichTextBlock[] | null {
  const index = blocks.findIndex((block) => block.id === id),
    data = index < 0 ? null : blocks[index].data;
  if (!object(data) || !Array.isArray(data.children)) return null;
  return [...blocks.slice(0, index), ...(data.children as unknown as RichTextBlock[]), ...blocks.slice(index + 1)];
}
