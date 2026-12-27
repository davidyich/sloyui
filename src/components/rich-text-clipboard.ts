import { richTextSafeLink } from './rich-text-links.js';
import {
  createRichTextBlock,
  type RichTextBlock,
  type RichTextDocument,
  type RichTextRun,
} from './rich-text-editor.js';
import { markdownToRichText, richTextToMarkdown, validRichTextMarkdownPayload } from './rich-text-markdown.js';
import { safeRichTextMediaUrl } from './rich-text-media.js';

export const RICH_TEXT_CLIPBOARD_MIME = 'application/x-sloy-rich-text+json';
export interface RichTextClipboardSelection {
  start: { id: string; offset: number };
  end: { id: string; offset: number };
}
const escape = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const safeLink = (value: string) => !!richTextSafeLink(value);
const safeColor = (value: string) =>
  /^(?:#[\da-f]{3,8}|(?:rgb|hsl)a?\([\d.,%\s+-]+\)|[a-z]+)$/i.test(value) &&
  !/^(?:url|expression|inherit|initial)$/i.test(value);
/** CSS colors are projected onto the kit's supported semantic hue names. */
function semanticColor(value: string): string | undefined {
  if (/^(neutral|red|orange|yellow|green|teal|blue|purple|pink|rose)$/i.test(value)) return value.toLowerCase();
  if (/^(white|black|gray|grey|silver)$/i.test(value)) return 'neutral';
  let rgb = value
    .match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)/i)
    ?.slice(1, 4)
    .map(Number);
  if (!rgb && /^#[a-f0-9]{3,6}$/i.test(value)) {
    const hex =
      value.slice(1).length === 3
        ? value
            .slice(1)
            .split('')
            .map((char) => char + char)
            .join('')
        : value.slice(1);
    if (hex.length === 6) rgb = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16));
  }
  if (!rgb) return undefined;
  const [r, g, b] = rgb.map((channel) => Math.min(255, Math.max(0, channel)) / 255),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min;
  if (delta < 0.08) return 'neutral';
  const hue = ((max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta) * 60 + 360) % 360;
  return hue < 15 || hue >= 345
    ? 'red'
    : hue < 45
      ? 'orange'
      : hue < 75
        ? 'yellow'
        : hue < 165
          ? 'green'
          : hue < 195
            ? 'teal'
            : hue < 255
              ? 'blue'
              : hue < 295
                ? 'purple'
                : 'pink';
}
const blocked = 'script,style,iframe,object,embed,link,meta,base,template,noscript,svg,math';

function freshDocument(value: unknown): RichTextDocument | null {
  if (
    !value ||
    typeof value !== 'object' ||
    !('blocks' in value) ||
    !Array.isArray(value.blocks) ||
    !value.blocks.every((block) => validRichTextMarkdownPayload(block))
  )
    return null;
  const refresh = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(refresh);
    if (!item || typeof item !== 'object') return item;
    const source = item as Record<string, unknown>;
    const next: Record<string, unknown> = Object.fromEntries(
      Object.entries(source)
        .filter(([key]) => !['__proto__', 'constructor', 'prototype'].includes(key))
        .map(([key, child]) => [key, refresh(child)])
    );
    if (typeof source.type === 'string' && ('content' in source || 'id' in source)) next.id = createRichTextBlock().id;
    return next;
  };
  return refresh(value) as RichTextDocument;
}

/** HTML is parsed inertly, never injected into the live page. Active elements and unsafe destinations are discarded. */
export function htmlToRichText(html: string): RichTextDocument {
  const dom = new DOMParser().parseFromString(html, 'text/html');
  const internal = dom.querySelector('[data-sloy-rich-text]')?.getAttribute('data-sloy-rich-text');
  if (internal) {
    try {
      const document = freshDocument(JSON.parse(decodeURIComponent(internal)));
      if (document) return document;
    } catch {
      /* Continue with the readable external fallback. */
    }
  }
  dom.querySelectorAll(blocked).forEach((node) => node.remove());
  dom.querySelectorAll('*').forEach((node) => {
    const handlers = Array.from(node.attributes).filter((attribute) => /^on/i.test(attribute.name));
    if (handlers.length && ['IMG', 'VIDEO', 'AUDIO', 'SOURCE'].includes(node.tagName)) node.remove();
    else handlers.forEach((attribute) => node.removeAttribute(attribute.name));
  });
  const blocks: RichTextBlock[] = [];
  const runs = (node: Node, inherited: Omit<RichTextRun, 'text'> = {}): RichTextRun[] => {
    if (node.nodeType === Node.TEXT_NODE)
      return node.textContent ? [{ ...inherited, text: node.textContent.replace(/\s+/g, ' ') }] : [];
    if (!(node instanceof Element)) return [];
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') return [{ ...inherited, text: '\n' }];
    if (tag === 'ul' || tag === 'ol') return [];
    if (tag === 'img') {
      const src = node.getAttribute('src') ?? '';
      return safeRichTextMediaUrl(src, true)
        ? [
            {
              ...inherited,
              text: '\uFFFC',
              inline: {
                id: createRichTextBlock().id,
                type: 'image',
                data: { src, name: node.getAttribute('alt') ?? '', caption: node.getAttribute('title') ?? '' },
              },
            },
          ]
        : [];
    }
    const marks = [...(inherited.marks ?? [])];
    const mark = (
      {
        strong: 'bold',
        b: 'bold',
        em: 'italic',
        i: 'italic',
        s: 'strike',
        del: 'strike',
        strike: 'strike',
        u: 'underline',
        code: 'code',
      } as Record<string, NonNullable<RichTextRun['marks']>[number]>
    )[tag];
    if (mark && !marks.includes(mark)) marks.push(mark);
    const next = { ...inherited, ...(marks.length ? { marks } : {}) };
    const href = node.getAttribute('href');
    if (tag === 'a' && href && safeLink(href)) next.link = href;
    if (node instanceof HTMLElement) {
      const color = node.getAttribute('data-cap-color') ?? node.style.color;
      const highlight = node.getAttribute('data-cap-highlight') ?? node.style.backgroundColor;
      if (color && safeColor(color)) {
        const semantic = semanticColor(color);
        if (semantic) next.color = semantic;
      }
      if (highlight && safeColor(highlight)) {
        const semantic = semanticColor(highlight);
        if (semantic) next.highlight = semantic;
      }
      if (Number.parseInt(node.style.fontWeight) >= 600 || node.style.fontWeight === 'bold')
        next.marks = [...new Set([...(next.marks ?? []), 'bold' as const])];
      if (node.style.fontStyle === 'italic') next.marks = [...new Set([...(next.marks ?? []), 'italic' as const])];
    }
    return Array.from(node.childNodes).flatMap((child) => runs(child, next));
  };
  const append = (type: string, content: RichTextRun[], element?: Element, indent = 0) => {
    const block = createRichTextBlock(type, content);
    if (indent) block.indent = indent;
    const align = element instanceof HTMLElement ? element.style.textAlign : '';
    if (align === 'left' || align === 'center' || align === 'right') block.align = align;
    blocks.push(block);
    return block;
  };
  const walk = (node: Node, indent = 0) => {
    if (!(node instanceof Element)) {
      if (node.textContent?.trim()) append('paragraph', runs(node), undefined, indent);
      return;
    }
    const tag = node.tagName.toLowerCase();
    if (tag === 'ul' || tag === 'ol') {
      Array.from(node.children)
        .filter((child) => child.tagName === 'LI')
        .forEach((li) => {
          const checkbox = li.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
          const block = append(checkbox ? 'todo' : tag === 'ol' ? 'numbered' : 'bullet', runs(li), li, indent);
          if (checkbox) block.data = { checked: checkbox.checked || checkbox.hasAttribute('checked') };
          Array.from(li.children)
            .filter((child) => ['UL', 'OL'].includes(child.tagName))
            .forEach((child) => walk(child, indent + 1));
        });
      return;
    }
    if (tag === 'table') {
      const rows = Array.from(node.querySelectorAll('tr')).map((row) =>
        Array.from(row.children)
          .filter((cell) => ['TD', 'TH'].includes(cell.tagName))
          .map((cell) => {
            const text = (cell as HTMLElement).innerText ?? cell.textContent ?? '';
            const colSpan = Math.max(1, Math.min(100, Number(cell.getAttribute('colspan')) || 1)),
              rowSpan = Math.max(1, Math.min(100, Number(cell.getAttribute('rowspan')) || 1));
            return colSpan > 1 || rowSpan > 1 ? { text, colSpan, rowSpan } : text;
          })
      );
      const block = append('table', [], node, indent);
      block.data = { rows, header: !!node.querySelector('th') };
      return;
    }
    if (tag === 'pre') {
      const block = append('code', [{ text: node.textContent ?? '' }], node, indent);
      const language = node.querySelector('code')?.className.match(/language-([\w+-]+)/)?.[1];
      if (language) block.data = { codeLanguage: language };
      return;
    }
    if (tag === 'hr') {
      append('divider', [], node, indent);
      return;
    }
    if (tag === 'img') {
      const media = runs(node)[0]?.inline?.data;
      if (media) {
        const block = append('image', [], node, indent);
        block.data = media;
      }
      return;
    }
    if (/^h[1-6]$/.test(tag)) {
      append(`heading${tag[1]}`, runs(node), node, indent);
      return;
    }
    if (tag === 'blockquote') {
      append('quote', runs(node), node, indent);
      return;
    }
    if (tag === 'p' || tag === 'figcaption') {
      append('paragraph', runs(node), node, indent);
      return;
    }
    const children = Array.from(node.childNodes);
    const containsBlocks = children.some(
      (child) =>
        child instanceof Element && /^(?:DIV|P|H[1-6]|UL|OL|TABLE|PRE|BLOCKQUOTE|HR|FIGURE)$/.test(child.tagName)
    );
    if (containsBlocks || tag === 'figure') {
      let pending: Node[] = [];
      const flush = () => {
        if (pending.some((item) => item.textContent?.trim() || (item instanceof Element && item.tagName === 'IMG')))
          append(
            'paragraph',
            pending.flatMap((item) => runs(item)),
            node,
            indent
          );
        pending = [];
      };
      children.forEach((child) => {
        if (
          child instanceof Element &&
          /^(?:DIV|P|H[1-6]|UL|OL|TABLE|PRE|BLOCKQUOTE|HR|FIGURE|IMG)$/.test(child.tagName)
        ) {
          flush();
          walk(child, indent);
        } else pending.push(child);
      });
      flush();
    } else {
      const content = runs(node);
      if (content.some((run) => run.text.trim())) append('paragraph', content, node, indent);
    }
  };
  Array.from(dom.body.childNodes).forEach((node) => walk(node));
  return {
    blocks: blocks.filter(
      (block) =>
        !['paragraph', 'heading1', 'heading2', 'heading3', 'heading4', 'heading5', 'heading6'].includes(block.type) ||
        block.content?.some((run) => run.text.trim())
    ),
  };
}

/** Restores internal rich data first, then portable HTML, then Markdown/plain text. */
export function richTextFromClipboard(data: {
  getData: (format: string) => string;
  types?: readonly string[];
}): RichTextDocument | null {
  const custom = data.getData(RICH_TEXT_CLIPBOARD_MIME);
  if (custom) {
    try {
      const document = freshDocument(JSON.parse(custom));
      if (document) return document;
    } catch {
      /* Fall through. */
    }
  }
  const html = data.getData('text/html');
  if (html) {
    const document = htmlToRichText(html);
    if (document.blocks.length) return document;
  }
  const markdown = data.getData('text/markdown'),
    plain = data.getData('text/plain');
  const declared = data.types?.includes('text/markdown');
  return markdown && (declared || (!data.types && markdown !== html && markdown !== plain))
    ? markdownToRichText(markdown, { extensions: true })
    : null;
}

/** All formats carry the same selected fragment. Complete blocks retain their exact Markdown source. */
export function createRichTextClipboard(
  document: RichTextDocument,
  selection?: RichTextClipboardSelection
): Record<string, string> {
  let blocks = structuredClone(document.blocks);
  if (selection) {
    let from = blocks.findIndex((block) => block.id === selection.start.id),
      to = blocks.findIndex((block) => block.id === selection.end.id);
    let start = selection.start.offset,
      end = selection.end.offset;
    if (from < 0 || to < 0) return {};
    if (from > to || (from === to && start > end)) {
      [from, to] = [to, from];
      [start, end] = [end, start];
    }
    blocks = blocks.slice(from, to + 1).map((block, index, selected) => {
      const length = (block.content ?? []).reduce((total, run) => total + run.text.length, 0);
      const low = index === 0 ? Math.max(0, start) : 0,
        high = index === selected.length - 1 ? Math.min(length, end) : length;
      if (low === 0 && high === length) return block;
      let offset = 0;
      const content = (block.content ?? []).flatMap((run) => {
        const begin = Math.max(0, low - offset),
          finish = Math.min(run.text.length, high - offset);
        offset += run.text.length;
        return begin < finish ? [{ ...run, text: run.text.slice(begin, finish) }] : [];
      });
      const { markdown: _markdown, ...partial } = block;
      return { ...partial, content };
    });
  }
  const value = { blocks },
    markdown = richTextToMarkdown(value),
    plain = blocks
      .map((block) =>
        (block.content ?? [])
          .map((run) =>
            run.inline?.type === 'image' ? String((run.inline.data as { name?: string })?.name ?? '') : run.text
          )
          .join('')
      )
      .join('\n');
  const inline = (runs: RichTextRun[]) =>
    runs
      .map((run) => {
        let text = escape(run.text);
        if (run.inline?.type === 'image') {
          const data = run.inline.data as { src?: string; name?: string };
          const src = data?.src && safeRichTextMediaUrl(data.src, true);
          return src ? `<img src="${escape(src)}" alt="${escape(data.name ?? '')}">` : '';
        }
        for (const mark of run.marks ?? []) {
          const tag = ({ bold: 'strong', italic: 'em', strike: 's', underline: 'u', code: 'code' } as const)[mark];
          if (tag) text = `<${tag}>${text}</${tag}>`;
        }
        if (run.color && safeColor(run.color)) text = `<span style="color:${escape(run.color)}">${text}</span>`;
        if (run.highlight && safeColor(run.highlight))
          text = `<span style="background-color:${escape(run.highlight)}">${text}</span>`;
        if (run.link && safeLink(run.link)) text = `<a href="${escape(run.link)}">${text}</a>`;
        return text;
      })
      .join('');
  const fallback = blocks
    .map((block) => {
      const data = block.data && typeof block.data === 'object' && !Array.isArray(block.data) ? block.data : {};
      if (block.type === 'image' || block.type === 'file') {
        const src = typeof data.src === 'string' && safeRichTextMediaUrl(data.src, block.type === 'image');
        return src
          ? block.type === 'image'
            ? `<figure><img src="${escape(src)}" alt="${escape(String(data.name ?? ''))}">${data.caption ? `<figcaption>${escape(String(data.caption))}</figcaption>` : ''}</figure>`
            : `<p><a href="${escape(src)}">${escape(String(data.name ?? 'File'))}</a></p>`
          : '';
      }
      if (block.type === 'divider') return '<hr>';
      if (block.type === 'table' && Array.isArray(data.rows))
        return `<table>${data.rows
          .map(
            (row, index) =>
              `<tr>${
                Array.isArray(row)
                  ? row
                      .map((cell) => {
                        const value =
                          cell && typeof cell === 'object' && !Array.isArray(cell)
                            ? cell
                            : { text: String(cell ?? '') };
                        const tag = index === 0 && data.header !== false ? 'th' : 'td';
                        const colSpan = typeof value.colSpan === 'number' ? Math.max(1, Math.floor(value.colSpan)) : 1,
                          rowSpan = typeof value.rowSpan === 'number' ? Math.max(1, Math.floor(value.rowSpan)) : 1;
                        return `<${tag} colspan="${colSpan}" rowspan="${rowSpan}">${escape(String(value.text ?? ''))}</${tag}>`;
                      })
                      .join('')
                  : ''
              }</tr>`
          )
          .join('')}</table>`;
      if (block.type === 'bullet' || block.type === 'numbered' || block.type === 'todo') {
        const list = block.type === 'numbered' ? 'ol' : 'ul';
        return `<${list}><li>${block.type === 'todo' ? `<input type="checkbox" disabled${data.checked || data.done ? ' checked' : ''}>` : ''}${inline(block.content ?? [])}</li></${list}>`;
      }
      const tag = /^heading[1-6]$/.test(block.type)
        ? `h${block.type.slice(-1)}`
        : block.type === 'quote'
          ? 'blockquote'
          : block.type === 'code'
            ? 'pre'
            : 'p';
      return `<${tag}${block.align ? ` style="text-align:${block.align}"` : ''}>${block.type === 'formula' ? escape(String(data.expression ?? '')) : inline(block.content ?? [])}</${tag}>`;
    })
    .join('');
  return {
    [RICH_TEXT_CLIPBOARD_MIME]: JSON.stringify(value),
    'text/html': `<div data-sloy-rich-text="${escape(encodeURIComponent(JSON.stringify(value)))}">${fallback}</div>`,
    'text/markdown': markdown,
    'text/plain': plain || markdown,
  };
}
