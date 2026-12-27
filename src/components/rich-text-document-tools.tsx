import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ArrowDown, ArrowUp, ListTree, MoreHorizontal, Replace, Search, X } from 'lucide-react';
import { CascadingMenu, type CascadingMenuItem } from './cascading-menu.js';
import { Input } from './forms.js';
import { Button, IconButton } from './primitives.js';
import { useTranslate } from './locale.js';
import type { RichTextDocument } from './rich-text-editor.js';
import { replaceRichTextMatches, richTextLines, richTextMatches, type RichTextHit } from './rich-text-find.js';

function lineRow(root: HTMLElement, id: string) {
  return root.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(id)}"]`);
}

/** Count inline objects and line breaks the same way the editor counts caret offsets. */
function matchRange(element: HTMLElement, hit: RichTextHit): Range | undefined {
  const owner = element.ownerDocument;
  const nodes = owner.createTreeWalker(element, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.parentElement?.closest('[data-inline-id]')) return NodeFilter.FILTER_REJECT;
      if (node.nodeType === Node.TEXT_NODE || node instanceof HTMLBRElement || (node as HTMLElement).dataset?.inlineId)
        return NodeFilter.FILTER_ACCEPT;
      return NodeFilter.FILTER_SKIP;
    },
  });
  let offset = 0,
    started = false;
  const range = owner.createRange();
  while (nodes.nextNode()) {
    const node = nodes.currentNode;
    const size = node.nodeType === Node.TEXT_NODE ? node.textContent!.length : 1;
    const end = offset + size;
    if (!started && hit.start >= offset && hit.start < end) {
      if (node.nodeType === Node.TEXT_NODE) range.setStart(node, hit.start - offset);
      else range.setStartBefore(node);
      started = true;
    }
    if (started && hit.end <= end) {
      if (node.nodeType === Node.TEXT_NODE) range.setEnd(node, hit.end - offset);
      else range.setEndAfter(node);
      return range;
    }
    offset = end;
  }
}

function matchElement(row: HTMLElement, hit: RichTextHit) {
  const cell = hit.line.cell;
  const item = cell ? row.querySelector<HTMLElement>(`[data-rich-cell="${cell[0]},${cell[1]}"]`) : row;
  const element = cell
    ? item?.querySelector<HTMLElement>('.cap-rich-table-cell-content')
    : row.querySelector<HTMLElement>('[contenteditable], .cap-rich-editor-block [data-block-type]');
  return { item, element };
}

interface Props {
  root: RefObject<HTMLElement | null>;
  value: RichTextDocument;
  writable: boolean;
  onChange: (value: RichTextDocument) => void;
}
export function RichTextDocumentTools({ root, value, writable, onChange }: Props) {
  const t = useTranslate(),
    anchor = useRef<HTMLButtonElement>(null),
    field = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const [mode, setMode] = useState<'find' | 'replace' | null>(null);
  const [query, setQuery] = useState(''),
    [replacement, setReplacement] = useState(''),
    [index, setIndex] = useState(0);
  const lines = useMemo(() => (menu || mode ? richTextLines(value) : []), [value, menu, mode]);
  const hits = useMemo(() => (mode ? richTextMatches(lines, query) : []), [lines, query, mode]);
  const current = Math.min(index, Math.max(0, hits.length - 1));
  const focusedBeforeFind = useRef<HTMLElement | null>(null);
  const open = (next: 'find' | 'replace') => {
    const selection = root.current?.ownerDocument.getSelection();
    if (selection?.anchorNode && root.current?.contains(selection.anchorNode)) {
      const selected = selection.toString();
      if (selected && !/[\r\n]/.test(selected)) setQuery(selected);
    }
    if (!mode) focusedBeforeFind.current = document.activeElement as HTMLElement | null;
    setMenu(false);
    setMode(next);
    setIndex(0);
    requestAnimationFrame(() => {
      field.current?.focus({ preventScroll: true });
      field.current?.select();
    });
  };
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const keyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.isComposing) return;
      const key = event.key.toLowerCase();
      const replace = writable && key === 'h' && (!event.metaKey || event.shiftKey);
      if (key !== 'f' && !replace) return;
      event.preventDefault();
      event.stopPropagation();
      openRef.current(replace ? 'replace' : 'find');
    };
    node.addEventListener('keydown', keyDown, true);
    return () => node.removeEventListener('keydown', keyDown, true);
  }, [root, writable]);
  useLayoutEffect(() => {
    const host = root.current,
      registry = globalThis.CSS?.highlights;
    if (!host || !hits.length || !registry || typeof Highlight === 'undefined') return;
    const highlight = registry.get('cap-rich-find-all') ?? new Highlight();
    const ranges: Range[] = [];
    const rows = new Map(
      Array.from(host.querySelectorAll<HTMLElement>('[data-block-id]'), (row) => [row.dataset.blockId, row])
    );
    // Keep a common single-character search from allocating a DOM Range for every letter.
    // Navigation and replacement still use all matches, and the current match is always painted.
    for (const hit of hits.slice(0, 1000)) {
      const row = rows.get(hit.line.id);
      if (!row) continue;
      const element = matchElement(row, hit).element;
      const range = element && matchRange(element, hit);
      if (range) {
        highlight.add(range);
        ranges.push(range);
      }
    }
    registry.set('cap-rich-find-all', highlight);
    return () => {
      for (const range of ranges) highlight.delete(range);
      if (highlight.size === 0) registry.delete('cap-rich-find-all');
    };
  }, [hits, root]);
  const hit = hits[current];
  useLayoutEffect(() => {
    if (!hit || !root.current) return;
    const row = lineRow(root.current, hit.line.id);
    if (!row) return;
    const { item, element } = matchElement(row, hit);
    if (!item) return;
    item.dataset.findCurrent = 'true';
    item.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const registry = globalThis.CSS?.highlights;
    const range = element && registry && typeof Highlight !== 'undefined' && matchRange(element, hit);
    const highlight = range && (registry.get('cap-rich-find') ?? new Highlight());
    if (range && highlight) {
      highlight.priority = 1;
      highlight.add(range);
      registry.set('cap-rich-find', highlight);
    }
    return () => {
      delete item.dataset.findCurrent;
      if (range && highlight) {
        highlight.delete(range);
        if (highlight.size === 0) registry.delete('cap-rich-find');
      }
    };
  }, [hit, root]);
  const step = (delta: number) => {
    if (hits.length) setIndex((current + delta + hits.length) % hits.length);
  };
  const close = () => {
    setMode(null);
    const previous = focusedBeforeFind.current;
    (previous?.isConnected && root.current?.contains(previous) ? previous : anchor.current)?.focus({
      preventScroll: true,
    });
  };
  const replace = (all: boolean) => {
    if (!hit || !writable) return;
    onChange(replaceRichTextMatches(value, all ? hits : [hit], replacement));
    if (all) setIndex(0);
  };
  const headings = lines.filter((line) => line.heading);
  const items: CascadingMenuItem[] = [
    { id: 'find', label: t('Найти в документе', 'Find in document'), icon: Search, onSelect: () => open('find') },
  ];
  if (writable)
    items.push({
      id: 'replace',
      label: t('Найти и заменить', 'Find and replace'),
      icon: Replace,
      onSelect: () => open('replace'),
    });
  if (headings.length)
    items.push({
      id: 'headings',
      label: t('Оглавление', 'Table of contents'),
      icon: ListTree,
      children: headings.map((line) => ({
        id: line.id,
        label: (
          <span style={{ paddingInlineStart: `calc(var(--cap-space-2) * ${line.heading! - 1})` }}>{line.text}</span>
        ),
        onSelect: () => {
          const row = root.current && lineRow(root.current, line.id);
          if (row) {
            const node = row.querySelector<HTMLElement>('[contenteditable],h1,h2,h3,h4,h5,h6') ?? row;
            if (!node.hasAttribute('tabindex') && !node.isContentEditable) node.tabIndex = -1;
            requestAnimationFrame(() => {
              node.focus({ preventScroll: true });
              row.scrollIntoView?.({ block: 'nearest' });
            });
          }
        },
      })),
    });
  return (
    <div className="cap-rich-document-tools">
      <IconButton
        className="cap-rich-document-trigger"
        size="sm"
        variant="ghost"
        icon={MoreHorizontal}
        label={t('Навигация по документу', 'Document navigation')}
        aria-haspopup="menu"
        aria-expanded={menu}
        ref={anchor}
        onClick={() => setMenu(!menu)}
      />
      <CascadingMenu
        open={menu}
        onOpenChange={setMenu}
        anchorRef={anchor}
        label={t('Навигация по документу', 'Document navigation')}
        items={items}
        translucent
      />
      {mode && (
        <div
          className="cap-rich-find-panel cap-surface"
          data-surface="glass"
          role="search"
          aria-label={t('Поиск по документу', 'Document search')}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
            if (event.target === field.current && event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              step(event.shiftKey ? -1 : 1);
            }
          }}
        >
          <div className="cap-rich-find-row">
            <Input
              ref={field}
              size="sm"
              value={query}
              aria-label={t('Найти', 'Find')}
              placeholder={t('Найти', 'Find')}
              onChange={(event) => {
                setQuery(event.target.value);
                setIndex(0);
              }}
            />
            <span role="status" className="cap-rich-find-count">
              {query ? (hits.length ? `${current + 1}/${hits.length}` : t('Нет совпадений', 'No matches')) : ''}
            </span>
            <IconButton
              size="sm"
              variant="ghost"
              label={t('Предыдущее совпадение', 'Previous match')}
              icon={ArrowUp}
              disabled={!hit}
              onClick={() => step(-1)}
            />
            <IconButton
              size="sm"
              variant="ghost"
              label={t('Следующее совпадение', 'Next match')}
              icon={ArrowDown}
              disabled={!hit}
              onClick={() => step(1)}
            />
            <IconButton size="sm" variant="ghost" label={t('Закрыть поиск', 'Close search')} icon={X} onClick={close} />
          </div>
          {mode === 'replace' && writable && (
            <div className="cap-rich-find-row">
              <Input
                size="sm"
                aria-label={t('Заменить на', 'Replace with')}
                placeholder={t('Заменить на', 'Replace with')}
                value={replacement}
                onChange={(event) => setReplacement(event.target.value)}
              />
              <Button size="sm" disabled={!hit} onClick={() => replace(false)}>
                {t('Заменить', 'Replace')}
              </Button>
              <Button size="sm" disabled={!hit} onClick={() => replace(true)}>
                {t('Заменить все', 'Replace all')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
