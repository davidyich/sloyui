import { safeRichTextMediaUrl } from './rich-text-media.js';
export interface RichTextDocumentCover {
  src?: string;
  preset?: 'neutral' | 'blue' | 'green' | 'yellow' | 'orange' | 'red' | 'pink' | 'purple';
  emoji?: string;
  alt?: string;
  x?: number;
  y?: number;
}
export interface RichTextCoverSource {
  body: string;
  cover?: RichTextDocumentCover;
  header?: string;
  newline: string;
}
/** Only the exact optional document header is interpreted. Unknown/malformed comments remain original Markdown. */
export function readRichTextCover(source: string): RichTextCoverSource {
  const newline = source.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const match = source.match(/^(\uFEFF?)<!-- sloy:cover (.*?) -->(\r\n|\n|\r|$)/);
  if (match) {
    try {
      const value = JSON.parse(match[2]);
      if (
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        (value.src === undefined || (typeof value.src === 'string' && safeRichTextMediaUrl(value.src, true))) &&
        (value.preset === undefined ||
          ['neutral', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'].includes(value.preset)) &&
        (value.emoji === undefined || (typeof value.emoji === 'string' && value.emoji.length <= 32)) &&
        (value.src || value.preset || value.emoji) &&
        (value.alt === undefined || typeof value.alt === 'string') &&
        ['x', 'y'].every(
          (key) =>
            value[key] === undefined ||
            (typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= 0 && value[key] <= 100)
        )
      )
        return { body: match[1] + source.slice(match[0].length), cover: value, header: match[0], newline };
    } catch {
      /* Preserve opaque source. */
    }
  }
  return { body: source, newline };
}
export function writeRichTextCover(
  body: string,
  cover: RichTextDocumentCover | undefined,
  original?: RichTextCoverSource
): string {
  if (!cover || (!cover.src && !cover.preset && !cover.emoji)) return body;
  cover = { ...cover };
  if (!cover.src) delete cover.src;
  if (!cover.emoji) delete cover.emoji;
  if (!cover.preset) delete cover.preset;
  const bom = body.startsWith('\uFEFF') ? '\uFEFF' : '',
    content = bom ? body.slice(1) : body;
  if (original?.header && JSON.stringify(original.cover) === JSON.stringify(cover))
    return original.header + (content && !/[\r\n]$/.test(original.header) ? original.newline : '') + content;
  const newline = original?.newline ?? body.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  return `${bom}<!-- sloy:cover ${JSON.stringify(cover).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')} -->${newline}${content}`;
}
