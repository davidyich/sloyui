import { safeRichTextMediaUrl } from './rich-text-media.js';
import {
  createRichTextBlock,
  type RichTextBlock,
  type RichTextDocument,
  type RichTextRun,
} from './rich-text-editor.js';

/** Exact source is retained until its corresponding rich block is deliberately edited. */
export interface RichTextMarkdownSource {
  source: string;
  fingerprint: string;
  prefix: string;
  suffix: string;
  newline: string;
  language?: string;
  marker?: string;
}
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export function validRichTextMarkdownPayload(
  value: unknown,
  depth = 0
): value is Record<string, unknown> & { type: string; content?: RichTextRun[] } {
  if (depth > 32 || !isRecord(value) || typeof value.type !== 'string' || !value.type) return false;
  if (
    value.content !== undefined &&
    (!Array.isArray(value.content) ||
      !value.content.every(
        (run) =>
          isRecord(run) &&
          typeof run.text === 'string' &&
          (run.marks === undefined ||
            (Array.isArray(run.marks) &&
              run.marks.every((mark) => ['bold', 'italic', 'strike', 'code', 'underline'].includes(mark)))) &&
          ['color', 'highlight', 'link'].every((key) => run[key] === undefined || typeof run[key] === 'string') &&
          (run.inline === undefined ||
            (isRecord(run.inline) &&
              typeof run.inline.id === 'string' &&
              ['formula', 'button', 'reminder', 'link', 'image'].includes(String(run.inline.type))))
      ))
  )
    return false;
  if (value.data !== undefined) {
    const validateNested = (item: unknown, level: number): boolean => {
      if (level > 32) return false;
      if (Array.isArray(item)) return item.every((child) => validateNested(child, level + 1));
      if (!isRecord(item)) return true;
      if (
        'blocks' in item &&
        (!Array.isArray(item.blocks) || !item.blocks.every((block) => validRichTextMarkdownPayload(block, level + 1)))
      )
        return false;
      return Object.values(item).every((child) => validateNested(child, level + 1));
    };
    if (!validateNested(value.data, depth)) return false;
    const data = value.data;
    if (isRecord(data)) {
      if (
        ['image', 'file'].includes(value.type) &&
        ['src', 'name', 'mime', 'caption'].some((key) => data[key] !== undefined && typeof data[key] !== 'string')
      )
        return false;
      if (
        value.type === 'table' &&
        data.rows !== undefined &&
        (!Array.isArray(data.rows) ||
          !data.rows.every(
            (row) =>
              Array.isArray(row) &&
              row.every((cell) => typeof cell === 'string' || (isRecord(cell) && typeof cell.text === 'string'))
          ))
      )
        return false;
    }
  }
  return (
    (value.align === undefined || ['left', 'center', 'right'].includes(String(value.align))) &&
    ['background', 'color'].every((key) => value[key] === undefined || typeof value[key] === 'string') &&
    (value.indent === undefined || (typeof value.indent === 'number' && Number.isFinite(value.indent)))
  );
}
const plain = (block: RichTextBlock) => (block.content ?? []).map((run) => run.text).join('');
const fingerprint = (block: RichTextBlock) =>
  JSON.stringify([
    block.type,
    block.content ?? [],
    block.data ?? null,
    block.align,
    block.background,
    block.color,
    block.indent,
  ]);
const inlinePattern = /\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|`[^`\n]+`|\*[^*\n]+\*|_[^_\n]+_/g;
function inline(text: string): RichTextRun[] | null {
  // Links, images, HTML, escapes and nested syntax remain explicit Markdown source.
  if (/[\\[\]<>]/.test(text)) return null;
  const runs: RichTextRun[] = [];
  let cursor = 0;
  for (const match of text.matchAll(inlinePattern)) {
    const index = match.index ?? 0,
      token = match[0];
    const before = text.slice(cursor, index);
    if (/[*~`]/.test(before)) return null;
    if (before) runs.push({ text: before });
    const width = /^(\*\*|__|~~)/.test(token) ? 2 : 1;
    const mark = token[0] === '`' ? 'code' : token.startsWith('~~') ? 'strike' : width === 2 ? 'bold' : 'italic';
    const content = token.slice(width, -width);
    if (/[*~`]/.test(content)) return null;
    runs.push({ text: content, marks: [mark] });
    cursor = index + token.length;
  }
  const tail = text.slice(cursor);
  if (/[*~`]/.test(tail)) return null;
  if (tail) runs.push({ text: tail });
  return runs;
}
const lineText = (line: string) => line.replace(/(?:\r\n|\n|\r)$/, '');
const special = (text: string) => /^(?: {0,3}(?:#{1,6}\s|(?:`{3,}|~{3,})|>|[-+*]\s|\d+[.)]\s)|\s*$)/.test(text);

/** Parses only a deliberately small editable subset; every other construct is an opaque source block. */
export function markdownToRichText(source: string, options: { extensions?: boolean } = {}): RichTextDocument {
  const extensions = options.extensions ?? false;
  const lines = source.match(/[^\r\n]*(?:\r\n|\n|\r|$)/g)?.filter((line) => line !== '') ?? [];
  const blocks: RichTextBlock[] = [],
    newline = source.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  let index = 0,
    prefix = '';
  if (lines[0]?.startsWith('\uFEFF')) {
    lines[0] = lines[0].slice(1);
    prefix = '\uFEFF';
  }
  while (index < lines.length) {
    const line = lineText(lines[index]);
    if (!line.trim()) {
      prefix += lines[index++];
      continue;
    }
    if (extensions && line.startsWith('<!-- sloy:block ') && line.endsWith(' -->')) {
      const close = lines.findIndex(
        (candidate, position) => position > index && lineText(candidate) === '<!-- /sloy:block -->'
      );
      if (close >= 0) {
        try {
          const payload = JSON.parse(line.slice(16, -4));
          if (validRichTextMarkdownPayload(payload)) {
            const block = createRichTextBlock(payload.type, payload.content ?? []);
            for (const key of ['data', 'align', 'background', 'color', 'indent'] as const)
              if (payload[key] !== undefined) Object.assign(block, { [key]: payload[key] });
            const body = lines.slice(index, close + 1).join('');
            block.markdown = {
              source: prefix + body,
              prefix,
              suffix: body.match(/(?:\r\n|\n|\r)$/)?.[0] ?? '',
              newline,
              fingerprint: fingerprint(block),
            };
            blocks.push(block);
            prefix = '';
            index = close + 1;
            continue;
          }
        } catch {
          /* Unknown or malformed extensions stay editable source. */
        }
      }
    }
    const start = index,
      fence = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    let type: RichTextBlock['type'] = 'paragraph',
      text = line,
      language: string | undefined,
      marker: string | undefined;
    let mediaData: RichTextBlock['data'];
    let tableRows: string[][] | undefined;
    let tableAlignment: string[] | undefined;
    const tableLine = (value: string) =>
      value
        .replace(/^\s*\||\|\s*$/g, '')
        .split(/(?<!\\)\|/)
        .map((cell) =>
          cell
            .trim()
            .replace(/\\\|/g, '|')
            .replace(/<br\s*\/?>/gi, '\n')
        );
    const image = extensions
      ? line.match(/^!\[((?:\\.|[^\]\\])*)\]\((<[^>\n]+>|(?:\\.|[^\s)])+)(?: "((?:\\.|[^"\\])*)")?\)$/)
      : null;
    const imageUrl = image?.[2].replace(/^<|>$/g, '').replace(/\\([()\\])/g, '$1');
    const todo = extensions ? line.match(/^[-+*] \[([ xX])\] ?(.*)$/) : null;
    if (image && imageUrl && safeRichTextMediaUrl(imageUrl, true)) {
      type = 'image';
      text = '';
      mediaData = { src: imageUrl, name: image[1].replace(/\\([\[\]\\])/g, '$1'), caption: image[3] ?? '' };
      index++;
    } else if (todo) {
      type = 'todo';
      text = todo[2];
      mediaData = { checked: todo[1].toLowerCase() === 'x' };
      index++;
    } else if (extensions && /^\$\$/.test(line)) {
      const single = line.match(/^\$\$(.*?)\$\$\s*$/);
      if (single) {
        type = 'formula';
        text = '';
        mediaData = { expression: single[1] };
        index++;
      } else if (line.trim() === '$$') {
        index++;
        const begin = index;
        while (index < lines.length && lineText(lines[index]).trim() !== '$$') index++;
        if (index < lines.length) {
          type = 'formula';
          text = '';
          mediaData = { expression: lines.slice(begin, index).map(lineText).join('\n') };
          index++;
        } else {
          type = 'markdown-source';
          text = lines.slice(start, index).map(lineText).join('\n');
        }
      } else {
        type = 'markdown-source';
        index++;
      }
    } else if (extensions && line === '<details>' && lineText(lines[index + 1] ?? '') === '<summary>Toggle</summary>') {
      index += 2;
      const begin = index;
      while (index < lines.length && lineText(lines[index]) !== '</details>') index++;
      if (index < lines.length) {
        type = 'toggle';
        text = lines.slice(begin, index).map(lineText).join('\n');
        index++;
      } else {
        type = 'markdown-source';
        text = lines.slice(start, index).map(lineText).join('\n');
      }
    } else if (extensions && /^> \[!NOTE\]$/.test(line)) {
      type = 'callout';
      index++;
      const content: string[] = [];
      while (index < lines.length && /^>/.test(lineText(lines[index])))
        content.push(lineText(lines[index++]).replace(/^> ?/, ''));
      text = content.join('\n');
    } else if (
      extensions &&
      line.includes('|') &&
      index + 1 < lines.length &&
      tableLine(lineText(lines[index + 1])).every((cell) => /^:?-{3,}:?$/.test(cell))
    ) {
      tableRows = [tableLine(line)];
      tableAlignment = tableLine(lineText(lines[index + 1]));
      index += 2;
      while (index < lines.length && lineText(lines[index]).trim() && lineText(lines[index]).includes('|'))
        tableRows.push(tableLine(lineText(lines[index++])));
      type = 'table';
      text = '';
    } else if (
      extensions &&
      /^---\s*$/.test(line) &&
      (index + 1 === lines.length || !lineText(lines[index + 1]).trim())
    ) {
      type = 'divider';
      text = '';
      index++;
    } else if (fence) {
      marker = fence[1];
      language = fence[2].trim();
      index++;
      while (
        index < lines.length &&
        !new RegExp(`^ {0,3}${marker[0]}{${marker.length},}\\s*$`).test(lineText(lines[index]))
      )
        index++;
      if (index < lines.length) {
        type = 'code';
        text = lines
          .slice(start + 1, index)
          .join('')
          .replace(/(?:\r\n|\n|\r)$/, '');
        index++;
      } else {
        type = 'markdown-source';
        text = lines
          .slice(start, index)
          .join('')
          .replace(/(?:\r\n|\n|\r)$/, '');
      }
    } else {
      const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/),
        bullet = line.match(/^([-+*]) ([^ ].*)?$/),
        ordered = line.match(/^(\d+)\. ([^ ].*)?$/),
        quote = line.match(/^> ?(.*)$/);
      if (heading) {
        type = `heading${heading[1].length}`;
        text = heading[2];
        index++;
      } else if (bullet && !/^[-+*] \[[ xX]\]/.test(line)) {
        type = 'bullet';
        text = bullet[2] ?? '';
        index++;
      } else if (ordered) {
        type = 'numbered';
        text = ordered[2] ?? '';
        index++;
      } else if (quote && !/^> ?(?:>|\[!)/.test(line)) {
        type = 'quote';
        text = quote[1];
        index++;
      } else {
        index++;
        while (index < lines.length && lineText(lines[index]).trim() && !special(lineText(lines[index]))) {
          if (
            extensions &&
            lineText(lines[index]).includes('|') &&
            index + 1 < lines.length &&
            tableLine(lineText(lines[index + 1])).every((cell) => /^:?-{3,}:?$/.test(cell))
          )
            break;
          index++;
        }
        text = lines.slice(start, index).map(lineText).join('\n');
        // Tables, indented code, horizontal rules, HTML, reference definitions, nested lists etc.
        if (
          /\|/.test(text) ||
          / {2}(?:\n|$)/.test(text) ||
          /^\s{2,}|^#{4,}|^[=\-_*]{3,}\s*$|^\||\n\s*\||^\[|^>|^[-+*] \[|^\d+[)] /m.test(text) ||
          /\n[^\n]+\n[=-]+\s*$/.test(text) ||
          / {2}$/.test(line)
        )
          type = 'markdown-source';
      }
    }
    let content =
      type === 'code' || type === 'markdown-source' ? [{ text }] : extensions ? inlineExtended(text) : inline(text);
    if (!content) {
      type = 'markdown-source';
      text = lines.slice(start, index).map(lineText).join('\n');
      content = [{ text }];
    }
    const body = lines.slice(start, index).join(''),
      ending = body.match(/(?:\r\n|\n|\r)$/)?.[0] ?? '';
    const block = createRichTextBlock(type, content);
    if (mediaData) block.data = mediaData;
    if (tableRows) block.data = { rows: tableRows, alignment: tableAlignment ?? [] };
    if (type === 'code' && language) block.data = { codeLanguage: language };
    block.markdown = {
      source: prefix + body,
      prefix,
      suffix: ending,
      newline,
      language,
      marker,
      fingerprint: fingerprint(block),
    };
    blocks.push(block);
    prefix = '';
  }
  if (prefix && blocks.length) {
    const last = blocks.at(-1)!;
    last.markdown!.source += prefix;
    last.markdown!.suffix += prefix;
  }
  if (prefix && !blocks.length) {
    const block = createRichTextBlock('markdown-source', [{ text: prefix }]);
    block.markdown = { source: prefix, prefix: '', suffix: '', newline, fingerprint: fingerprint(block) };
    blocks.push(block);
  }
  return { blocks };
}
function inlineExtended(text: string): RichTextRun[] | null {
  const opener =
    /<span data-cap-(color|highlight)="(red|teal|blue|yellow|orange|green|rose|pink|purple)">|<u>|\[([^\]\n]+)\]\(((?:https?:|mailto:|tel:|\/|#)[^\s)]*)\)|!\[((?:\\.|[^\]\\])*)\]\((<[^>\n]+>|(?:\\.|[^\s)])+)(?: "((?:\\.|[^"\\])*)")?\)|\*\*\*|\*\*|~~|\*|`/g;
  const runs: RichTextRun[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    opener.lastIndex = cursor;
    const match = opener.exec(text);
    if (!match) {
      const tail = inline(text.slice(cursor));
      if (!tail) return null;
      runs.push(...tail);
      break;
    }
    const before = inline(text.slice(cursor, match.index));
    if (!before) return null;
    runs.push(...before);
    const token = match[0],
      start = match.index + token.length;
    let end: number, length: number;
    if (match[5] !== undefined) {
      const src = match[6].replace(/^<|>$/g, '').replace(/\\([()\\])/g, '$1');
      if (!safeRichTextMediaUrl(src, true)) return null;
      runs.push({
        text: '\uFFFC',
        inline: {
          id: createRichTextBlock('image').id,
          type: 'image',
          data: {
            src,
            name: match[5].replace(/\\([\[\]\\])/g, '$1'),
            caption: (match[7] ?? '').replace(/\\(["\\])/g, '$1'),
          },
        },
      });
      cursor = start;
      continue;
    }
    if (match[3] !== undefined) {
      const inside = inlineExtended(match[3]);
      if (!inside) return null;
      runs.push(...inside.map((run) => ({ ...run, link: match[4] })));
      cursor = start;
      continue;
    }
    if (token.startsWith('<span')) {
      const tags = /<span\b[^>]*>|<\/span>/g;
      tags.lastIndex = start;
      let depth = 1;
      let close: RegExpExecArray | null = null;
      while (depth && (close = tags.exec(text))) depth += close[0].startsWith('</') ? -1 : 1;
      if (depth || !close) return null;
      end = close.index;
      length = close[0].length;
    } else {
      const closing = token === '<u>' ? '</u>' : token;
      end = text.indexOf(closing, start);
      length = closing.length;
      if (end < 0) return null;
    }
    const inside = token === '`' ? [{ text: text.slice(start, end) }] : inlineExtended(text.slice(start, end));
    if (!inside) return null;
    const activeMarks =
      token === '<u>'
        ? ['underline']
        : token === '***'
          ? ['bold', 'italic']
          : token === '**'
            ? ['bold']
            : token === '*'
              ? ['italic']
              : token === '~~'
                ? ['strike']
                : token === '`'
                  ? ['code']
                  : [];
    runs.push(
      ...inside.map((run) => ({
        ...run,
        ...(match[1]
          ? { [match[1]]: match[2] }
          : { marks: [...(run.marks ?? []), ...activeMarks] as RichTextRun['marks'] }),
      }))
    );
    cursor = end + length;
  }
  return runs;
}
function serializeInline(runs: RichTextRun[]): string {
  return runs
    .map((run) => {
      if (run.inline?.type === 'image') {
        const data = run.inline.data as { src?: string; name?: string; caption?: string } | undefined;
        const src = data?.src && safeRichTextMediaUrl(data.src, true);
        if (src)
          return `![${(data?.name ?? '').replace(/[\[\]\\]/g, '\\$&')}](${src.replace(/[()\s]/g, (char) => encodeURIComponent(char))}${data?.caption ? ` "${data.caption.replace(/["\\]/g, '\\$&')}"` : ''})`;
        return data?.name ?? 'Image';
      }
      let text = run.text.replace(/[\\`*_~<>[\]]/g, '\\$&');
      if (run.marks?.includes('code')) {
        const size = Math.max(1, ...Array.from(run.text.matchAll(/`+/g), (match) => match[0].length + 1));
        const delimiter = '`'.repeat(size);
        const pad = /^`|`$|^ .* $/.test(run.text) ? ' ' : '';
        text = `${delimiter}${pad}${run.text}${pad}${delimiter}`;
      }
      if (run.marks?.includes('bold')) text = `**${text}**`;
      if (run.marks?.includes('italic')) text = `*${text}*`;
      if (run.marks?.includes('strike')) text = `~~${text}~~`;
      if (run.marks?.includes('underline')) text = `<u>${text}</u>`;
      if (run.link && /^(https?:|mailto:|tel:|\/|#)/i.test(run.link))
        text = `[${text}](${run.link.replace(/[()\s]/g, (char) => encodeURIComponent(char))})`;
      if (run.color && /^(red|teal|blue|yellow|orange|green|rose|pink|purple)$/.test(run.color))
        text = `<span data-cap-color="${run.color}">${text}</span>`;
      if (run.highlight && /^(red|teal|blue|yellow|orange|green|rose|pink|purple)$/.test(run.highlight))
        text = `<span data-cap-highlight="${run.highlight}">${text}</span>`;
      return text;
    })
    .join('');
}
/** Serializes changed blocks while leaving every untouched byte, gap and unsupported construct intact. */
export function richTextToMarkdown(document: RichTextDocument): string {
  let result = '';
  document.blocks.forEach((block, index) => {
    const original = block.markdown;
    if (
      original &&
      (original.fingerprint === fingerprint(block) ||
        (!block.align &&
          !block.background &&
          !block.color &&
          !block.indent &&
          original.fingerprint === JSON.stringify([block.type, block.content ?? [], block.data ?? null])))
    ) {
      if (result && !/[\r\n]$/.test(result) && !/^[\r\n]/.test(original.source))
        result += original.newline + original.newline;
      result += original.source;
      return;
    }
    const newline = original?.newline ?? '\n',
      prefix = original?.prefix ?? (index ? (/[\r\n]$/.test(result) ? newline : newline + newline) : ''),
      suffix = original?.suffix ?? newline;
    let body: string;
    if (block.type === 'table') {
      const table = block.data as { rows?: (string | { text: string })[][]; alignment?: string[] } | undefined;
      const rows = table?.rows ?? [['']];
      const width = Math.max(1, ...rows.map((row) => row.length));
      const line = (row: (string | { text: string })[]) =>
        `| ${Array.from({ length: width }, (_, i) => (typeof row[i] === 'string' ? (row[i] as string) : ((row[i] as { text?: string })?.text ?? '')).replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')).join(' | ')} |`;
      body = [
        line(rows[0] ?? []),
        line(Array.from({ length: width }, (_, i) => table?.alignment?.[i] ?? '---')),
        ...rows.slice(1).map(line),
      ].join(newline);
    } else if (block.type === 'todo')
      body = `- [${(block.data as { checked?: boolean; done?: boolean })?.checked || (block.data as { done?: boolean })?.done ? 'x' : ' '}] ${serializeInline(block.content ?? [])}`;
    else if (block.type === 'formula')
      body = `$$${newline}${(block.data as { expression?: string })?.expression ?? plain(block)}${newline}$$`;
    else if (block.type === 'image') {
      const data = block.data as { src?: string; name?: string; caption?: string };
      const src = data?.src && safeRichTextMediaUrl(data.src, true);
      body = src
        ? `![${(data.name ?? '').replace(/[\[\]\\]/g, '\\$&')}](${src.replace(/[()\s]/g, (char) => encodeURIComponent(char))}${data.caption ? ` "${data.caption.replace(/["\\]/g, '\\$&')}"` : ''})`
        : (data?.name ?? 'Image');
    } else if (block.type === 'divider') body = '---';
    else if (block.type === 'toggle')
      body = `<details>${newline}<summary>Toggle</summary>${newline}${serializeInline(block.content ?? [])}${newline}</details>`;
    else if (block.type === 'callout')
      body = `> [!NOTE]${newline}> ${serializeInline(block.content ?? []).replace(/\n/g, `${newline}> `)}`;
    else if (block.type === 'markdown-source') body = plain(block);
    else if (block.type === 'code') {
      const text = plain(block),
        fenceCharacter = original?.marker?.[0] === '~' ? '~' : '`';
      const longest = Math.max(
        0,
        ...Array.from(text.matchAll(new RegExp(`${fenceCharacter}+`, 'g')), (match) => match[0].length)
      );
      const fence = fenceCharacter.repeat(Math.max(3, original?.marker?.length ?? 3, longest + 1));
      const data = block.data as { codeLanguage?: string } | undefined;
      body = `${fence}${data?.codeLanguage ?? original?.language ?? ''}${newline}${text}${text.endsWith('\n') || text.endsWith('\r') ? '' : newline}${fence}`;
    } else {
      const text = serializeInline(block.content ?? []);
      const marker = /^heading[1-6]$/.test(block.type)
        ? '#'.repeat(Number(block.type.slice(-1))) + ' '
        : block.type === 'bullet'
          ? '- '
          : block.type === 'numbered'
            ? '1. '
            : block.type === 'quote'
              ? '> '
              : '';
      body = marker + text;
      if (block.type === 'paragraph')
        body = body
          .replace(/^( {0,3})([#>+\-])(?=\s|$)/gm, '$1\\$2')
          .replace(/^( {0,3})(\d+)([.)])(?=\s)/gm, '$1$2\\$3');
      if (block.type === 'quote') body = body.replace(/\n/g, `${newline}> `);
    }
    const data = block.data && typeof block.data === 'object' && !Array.isArray(block.data) ? block.data : {};
    const standardKeys: Record<string, string[]> = {
      code: ['codeLanguage'],
      todo: ['checked', 'done'],
      formula: ['expression'],
      image: ['src', 'name', 'caption'],
      table: ['rows', 'alignment', 'header'],
    };
    const extraData = Object.keys(data).some((key) => !(standardKeys[block.type] ?? []).includes(key));
    const tableNeedsExtension =
      block.type === 'table' &&
      (data.header === false ||
        (Array.isArray(data.rows) &&
          data.rows.some(
            (row) =>
              Array.isArray(row) &&
              row.some(
                (cell) =>
                  cell &&
                  typeof cell === 'object' &&
                  !Array.isArray(cell) &&
                  (cell.blocks ||
                    cell.color ||
                    cell.background ||
                    cell.align ||
                    cell.verticalAlign ||
                    (cell.colSpan !== undefined && cell.colSpan !== 1) ||
                    (cell.rowSpan !== undefined && cell.rowSpan !== 1))
              )
          )));
    const extended =
      ![
        'paragraph',
        'heading1',
        'heading2',
        'heading3',
        'heading4',
        'heading5',
        'heading6',
        'bullet',
        'numbered',
        'quote',
        'code',
        'markdown-source',
        'divider',
        'todo',
        'formula',
        'image',
        'table',
      ].includes(block.type) ||
      block.content?.some((run) => run.inline) ||
      block.align ||
      block.background ||
      block.color ||
      block.indent ||
      extraData ||
      tableNeedsExtension;
    if (extended) {
      const { markdown: _source, id: _id, ...payload } = block;
      const metadata = JSON.stringify(payload).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

      body = `<!-- sloy:block ${metadata} -->${newline}${body}${newline}<!-- /sloy:block -->`;
    }
    if (result && !/[\r\n]$/.test(result) && !/^[\r\n]/.test(prefix)) result += newline;
    result += prefix + body + suffix;
  });
  return result;
}

/** Textareas normalize line endings. Keep exact untouched source around the user's edit. */
export function preserveMarkdownSourceEdit(previous: string, edited: string): string {
  const units = previous.match(/\r\n|\r|[^\r]/g) ?? [];
  const normalized = units.map((unit) => (unit === '\r\n' || unit === '\r' ? '\n' : unit)).join('');
  const next = edited.replace(/\r\n|\r/g, '\n');
  let start = 0;
  while (start < normalized.length && start < next.length && normalized[start] === next[start]) start++;
  let end = 0;
  while (
    end < normalized.length - start &&
    end < next.length - start &&
    normalized[normalized.length - end - 1] === next[next.length - end - 1]
  )
    end++;
  const newline = previous.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  return (
    units.slice(0, start).join('') +
    next.slice(start, next.length - end).replace(/\n/g, newline) +
    (end ? units.slice(units.length - end).join('') : '')
  );
}
