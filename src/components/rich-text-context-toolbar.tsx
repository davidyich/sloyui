import { useState, useRef, useLayoutEffect, type CSSProperties, type ComponentProps, type KeyboardEvent } from 'react';
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Palette,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code2,
  ChevronDown,
  Table2,
  Link,
  MessageSquare,
  RemoveFormatting,
  Pilcrow,
} from 'lucide-react';
import { IconButton, Button, Icon } from './primitives.js';
import { Tooltip } from './overlays.js';
import { richTextColorItems, richTextLayoutItems } from './rich-text-format-menu.js';
import { CascadingMenu } from './cascading-menu.js';
import { richTextSafeLink } from './rich-text-blocks.js';
import { Input } from './forms.js';
import { MovingHighlight } from './moving-highlight.js';
import { useTranslate } from './locale.js';
import type { RichTextMark, RichTextPreset } from './rich-text-editor.js';

function ContextIconButton({ title, ...props }: ComponentProps<typeof IconButton>) {
  return (
    <Tooltip content={title ?? props.label}>
      <IconButton {...props} />
    </Tooltip>
  );
}

export function ContextToolbar({
  attributes,
  selectedMarks,
  presets,
  blockType,
  alignment,
  onAlign,
  canIndent,
  canOutdent,
  onIndent,
  onType,
  onMark,
  onAttribute,
  onTable,
  onComment,
  toolbarSize = 'xs',
}: {
  alignment?: 'left' | 'center' | 'right';
  canIndent: boolean;
  canOutdent: boolean;
  onIndent: (delta: 1 | -1) => void;
  onAlign: (align: 'left' | 'center' | 'right') => void;
  toolbarSize?: ComponentProps<typeof IconButton>['size'];
  attributes: { color?: string | null; highlight?: string | null };
  selectedMarks: RichTextMark[];
  presets: RichTextPreset[];
  blockType: string;
  onType: (type: string) => void;
  onMark: (mark: RichTextMark) => void;
  onAttribute: (key: 'color' | 'highlight' | 'link' | 'clear' | 'clearColors', value?: string) => void;
  onTable: (rows: number, columns: number) => void;
  onComment?: () => void;
}) {
  const t = useTranslate();
  const toolbar = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<'type' | 'table' | 'link' | 'align' | 'colors' | null>(null);
  const typeTrigger = useRef<HTMLButtonElement>(null),
    colorTrigger = useRef<HTMLButtonElement>(null),
    alignTrigger = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState([2, 2]);
  const [url, setUrl] = useState('');
  const root = useRef<HTMLDivElement>(null),
    menuRef = useRef<HTMLElement>(null);
  const [menuPosition, setMenuPosition] = useState<CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => {
    if (menu !== 'table' && menu !== 'link') return;
    const update = () => {
      const anchor = root.current?.getBoundingClientRect(),
        panel = menuRef.current;
      if (!anchor || !panel) return;
      const bounds = panel.getBoundingClientRect(),
        gap = 6,
        gutter = 12;
      const top =
        anchor.bottom + gap + bounds.height <= window.innerHeight - gutter
          ? anchor.bottom + gap
          : Math.max(gutter, anchor.top - gap - bounds.height);
      setMenuPosition({
        position: 'fixed',
        left: Math.max(gutter, Math.min(anchor.left, window.innerWidth - bounds.width - gutter)),
        top,
        visibility: 'visible',
      });
    };
    update();
    const panel = menuRef.current;
    const focus =
      menu === 'table'
        ? panel?.querySelector<HTMLElement>('[tabindex="0"]')
        : panel?.querySelector<HTMLElement>('input,button');
    focus?.focus({ preventScroll: true });
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [menu]);
  const preserve = (event: React.MouseEvent<HTMLButtonElement>) => event.preventDefault();
  const gridKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const [r, c] = size;
    const next =
      event.key === 'ArrowRight'
        ? [r, Math.min(8, c + 1)]
        : event.key === 'ArrowLeft'
          ? [r, Math.max(1, c - 1)]
          : event.key === 'ArrowDown'
            ? [Math.min(8, r + 1), c]
            : event.key === 'ArrowUp'
              ? [Math.max(1, r - 1), c]
              : event.key === 'Home'
                ? [1, 1]
                : event.key === 'End'
                  ? [8, 8]
                  : null;
    if (next) {
      event.preventDefault();
      setSize(next);
      const parent = event.currentTarget.parentElement;
      parent?.querySelector<HTMLButtonElement>(`[data-cell="${next[0]}-${next[1]}"]`)?.focus();
    }
  };
  return (
    <div
      ref={root}
      className="cap-markdown-v2-context"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menu) {
          event.preventDefault();
          event.stopPropagation();
          setMenu(null);
        }
      }}
    >
      <div
        ref={toolbar}
        className="cap-markdown-v2-toolbar cap-shared-hover"
        data-size={toolbarSize}
        style={{ '--cap-control-height': `var(--cap-size-control-${toolbarSize})` } as CSSProperties}
        role="toolbar"
        aria-label={t('Формат выделенного текста', 'Selected text formatting')}
        data-surface="glass"
      >
        <MovingHighlight root={toolbar} hover target=".cap-button" />
        <Button
          ref={typeTrigger}
          className="cap-markdown-v2-type"
          variant="ghost"
          size={toolbarSize}
          trailing={<ChevronDown size={12} />}
          aria-haspopup="menu"
          aria-expanded={menu === 'type'}
          onMouseDown={preserve}
          onClick={() => setMenu(menu === 'type' ? null : 'type')}
        >
          {presets.find((p) => p.type === blockType)?.label ?? t('Текст', 'Text')}
        </Button>
        <IconButton
          ref={alignTrigger}
          label={t('Выравнивание и отступ', 'Alignment and indent')}
          icon={alignment === 'center' ? AlignCenter : alignment === 'right' ? AlignRight : AlignLeft}
          variant="ghost"
          size={toolbarSize}
          aria-haspopup="menu"
          aria-expanded={menu === 'align'}
          onMouseDown={preserve}
          onClick={() => setMenu(menu === 'align' ? null : 'align')}
        />
        <ContextIconButton
          label={t('Вставить таблицу', 'Insert table')}
          title={t('Вставить таблицу', 'Insert table')}
          icon={Table2}
          variant="ghost"
          size={toolbarSize}
          aria-expanded={menu === 'table'}
          onMouseDown={preserve}
          onClick={() => setMenu(menu === 'table' ? null : 'table')}
        />
        <span className="cap-markdown-v2-separator" />
        {(
          [
            { mark: 'bold', icon: Bold, label: t('Полужирный (⌘/Ctrl+B)', 'Bold (⌘/Ctrl+B)') },
            { mark: 'italic', icon: Italic, label: t('Курсив (⌘/Ctrl+I)', 'Italic (⌘/Ctrl+I)') },
            { mark: 'underline', icon: Underline, label: t('Подчёркнутый (⌘/Ctrl+U)', 'Underline (⌘/Ctrl+U)') },
            { mark: 'strike', icon: Strikethrough, label: t('Зачёркнутый', 'Strikethrough') },
          ] as const
        ).map((item) => (
          <ContextIconButton
            key={item.mark}
            label={item.label}
            title={item.label}
            icon={item.icon}
            aria-pressed={selectedMarks.includes(item.mark)}
            variant="ghost"
            size={toolbarSize}
            onMouseDown={preserve}
            onClick={() => onMark(item.mark)}
          />
        ))}
        <ContextIconButton
          label={t('Ссылка', 'Link')}
          title={t('Ссылка', 'Link')}
          icon={Link}
          variant="ghost"
          size={toolbarSize}
          aria-expanded={menu === 'link'}
          onMouseDown={preserve}
          onClick={() => setMenu(menu === 'link' ? null : 'link')}
        />
        <IconButton
          ref={colorTrigger}
          label={t('Цвета', 'Colors')}
          icon={Palette}
          variant="ghost"
          size={toolbarSize}
          aria-haspopup="menu"
          aria-expanded={menu === 'colors'}
          onMouseDown={preserve}
          onClick={() => setMenu(menu === 'colors' ? null : 'colors')}
        />
        <ContextIconButton
          label={t('Строчный код', 'Inline code')}
          title={t('Строчный код', 'Inline code')}
          icon={Code2}
          variant="ghost"
          size={toolbarSize}
          onMouseDown={preserve}
          onClick={() => onMark('code')}
        />
        {onComment && (
          <ContextIconButton
            label={t('Комментировать выделение', 'Comment on selection')}
            title={t('Комментировать выделение', 'Comment on selection')}
            icon={MessageSquare}
            variant="ghost"
            size={toolbarSize}
            onMouseDown={preserve}
            onClick={onComment}
          />
        )}
        <ContextIconButton
          label={t('Очистить форматирование', 'Clear formatting')}
          title={t('Очистить форматирование', 'Clear formatting')}
          icon={RemoveFormatting}
          variant="ghost"
          size={toolbarSize}
          onMouseDown={preserve}
          onClick={() => onAttribute('clear')}
        />
      </div>
      <CascadingMenu
        open={menu === 'type'}
        onOpenChange={(open) => {
          if (!open) setMenu(null);
        }}
        anchorRef={typeTrigger}
        translucent
        label={t('Тип блока', 'Block type')}
        items={presets.map((p) => ({
          id: p.type,
          label: p.label,
          icon: p.icon ?? Pilcrow,
          checked: p.type === blockType,
          onSelect: () => onType(p.type),
        }))}
      />
      <CascadingMenu
        open={menu === 'align'}
        onOpenChange={(open) => {
          if (!open) setMenu(null);
        }}
        anchorRef={alignTrigger}
        translucent
        label={t('Выравнивание и отступ', 'Alignment and indent')}
        items={richTextLayoutItems(t, alignment, canIndent, canOutdent, onAlign, onIndent)}
      />
      <CascadingMenu
        open={menu === 'colors'}
        onOpenChange={(open) => {
          if (!open) setMenu(null);
        }}
        anchorRef={colorTrigger}
        translucent
        label={t('Цвета', 'Colors')}
        items={richTextColorItems(
          t,
          { color: attributes.color, background: attributes.highlight },
          (field, hue) => onAttribute(field === 'color' ? 'color' : 'highlight', hue),
          () => onAttribute('clearColors')
        )}
      />
      {menu === 'table' && (
        <div
          ref={(node) => {
            menuRef.current = node;
          }}
          style={menuPosition}
          className="cap-markdown-v2-menu cap-markdown-v2-table-picker"
          aria-label={t('Размер таблицы', 'Table size')}
        >
          <span aria-live="polite">
            {size[0]} × {size[1]}
          </span>
          <div
            className="cap-markdown-v2-grid"
            role="group"
            aria-label={t('Выберите строки и столбцы', 'Choose rows and columns')}
          >
            {Array.from({ length: 64 }, (_, index) => {
              const r = Math.floor(index / 8) + 1,
                c = (index % 8) + 1;
              return (
                <button
                  type="button"
                  key={index}
                  data-cell={`${r}-${c}`}
                  tabIndex={r === size[0] && c === size[1] ? 0 : -1}
                  data-active={(r <= size[0] && c <= size[1]) || undefined}
                  aria-label={`${r} × ${c}`}
                  onMouseEnter={() => setSize([r, c])}
                  onMouseDown={preserve}
                  onFocus={() => setSize([r, c])}
                  onKeyDown={gridKey}
                  onClick={() => {
                    onTable(r, c);
                    setMenu(null);
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
      {menu === 'link' && (
        <form
          ref={(node) => {
            menuRef.current = node;
          }}
          style={menuPosition}
          className="cap-markdown-v2-menu cap-markdown-v2-link"
          onSubmit={(event) => {
            event.preventDefault();
            if (!url || richTextSafeLink(url)) {
              onAttribute('link', url);
              setMenu(null);
            }
          }}
        >
          <Input
            label={t('Адрес ссылки', 'Link URL')}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://"
            size="sm"
          />
          <Button size="sm" type="submit" disabled={Boolean(url) && !richTextSafeLink(url)}>
            {t('Применить', 'Apply')}
          </Button>
        </form>
      )}
    </div>
  );
}
