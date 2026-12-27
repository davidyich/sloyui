import {
  createElement,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useContext,
  createContext,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type ClipboardEvent,
  type RefObject,
} from 'react';
import {
  Bold,
  Italic,
  Strikethrough,
  Code2,
  Pilcrow,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  AlignLeft,
  Palette,
  Copy,
  CopyPlus,
  Scissors,
  Underline,
  List,
  ListOrdered,
  Quote,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Undo2,
  Redo2,
  GripVertical,
  Ellipsis,
  FileText,
} from 'lucide-react';
import { Button, Icon, IconButton, type IconSource } from './primitives.js';
import { RichTextCode } from './rich-text-code.js';
import { richTextToMarkdown, markdownToRichText, type RichTextMarkdownSource } from './rich-text-markdown.js';
import { useTranslate } from './locale.js';
import { FloatingActionBar, ScrollArea } from './workbench.js';
import { createPortal, flushSync } from 'react-dom';
import { RichTextDocumentTools } from './rich-text-document-tools.js';
import { ExplicitTooltipContext } from './tooltip-context.js';
import { richTextInsertionItems, isEmptyRichTextParagraph } from './rich-text-insertion-menu.js';
import { richTextBlockIcon, richTextBlockIconAccent } from './rich-text-block-icon.js';
import { richTextColorItems, richTextLayoutItems } from './rich-text-format-menu.js';
import { ContextToolbar } from './rich-text-context-toolbar.js';
import {
  createRichTextBlockPresets,
  RichTextBlockView,
  normalizeRichTextTableRows,
  useRichTextReminderSchedule,
  richTextSafeLink,
  type RichTextBlockOptions,
} from './rich-text-blocks.js';
import { createRichTextMediaPresets, richTextFilesToBlocks } from './rich-text-media.js';
import { RichTextFormula } from './rich-text-formula.js';
import { resolveRichTextMediaUrl, type RichTextAssetResolver } from './rich-text-media.js';
import {
  duplicateRichTextBlock,
  findBlockPath,
  richTextDocumentTitleId,
  nestedDocumentPaths,
  transferRichTextBlock,
  unwrapRichTextQuote,
  wrapRichTextQuote,
} from './rich-text-drag.js';
import { CascadingMenu, type CascadingMenuItem } from './cascading-menu.js';
import { Input } from './forms.js';
import { applyRichTextInlineShortcut, sliceRichTextRuns } from './rich-text-shortcuts.js';
import { createRichTextClipboard, richTextFromClipboard } from './rich-text-clipboard.js';
import { childSurfaceContains } from './overlay-foundations.js';
import {
  Dialog,
  OverlayPortal,
  useAnchoredOverlay,
  useOverlayDismiss,
  useOverlayPresence,
  useOverlayScope,
} from './overlays.js';

export type RichTextMark = 'bold' | 'italic' | 'strike' | 'code' | 'underline';
export interface RichTextInline {
  id: string;
  type: 'formula' | 'button' | 'reminder' | 'link' | 'image';
  data?: RichTextJson;
}
export interface RichTextRun {
  inline?: RichTextInline;
  text: string;
  marks?: RichTextMark[];
  color?: string;
  highlight?: string;
  link?: string;
}
export type RichTextBlockType =
  'paragraph' | 'heading1' | 'heading2' | 'heading3' | 'bullet' | 'numbered' | 'quote' | 'code' | (string & {});
export type RichTextJson = null | boolean | number | string | RichTextJson[] | { [key: string]: RichTextJson };
export interface RichTextBlock {
  id: string;
  type: RichTextBlockType;
  align?: 'left' | 'center' | 'right';
  background?: string;
  color?: string;
  indent?: number;
  content?: RichTextRun[];
  data?: RichTextJson;
  markdown?: RichTextMarkdownSource;
}
export interface RichTextDocument {
  blocks: RichTextBlock[];
}
export interface RichTextPreset {
  type: string;
  label: string;
  keywords?: string[];
  icon?: IconSource;
  create?: () => Pick<RichTextBlock, 'content' | 'data'>;
  render?: (context: {
    block: RichTextBlock;
    disabled: boolean;
    readOnly: boolean;
    editor: ReactNode;
    onContentChange: (runs: RichTextRun[]) => void;
    onDataChange: (data: RichTextJson) => void;
  }) => ReactNode;
}
export interface RichTextEditorProps {
  label: string;
  value: RichTextDocument;
  onValueChange: (value: RichTextDocument) => void;
  presets?: RichTextPreset[];
  showBlockStyle?: boolean;
  /** A leading root heading1 is a fixed document title. Set false for freely reorderable generic documents. */
  lockDocumentTitle?: boolean;
  resolveAssetUrl?: RichTextAssetResolver;
  blockOptions?: RichTextBlockOptions;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  showToolbar?: boolean;
  uiVariant?: 'classic' | 'context';
  /** Inline aligns the text column with its host. Reserve space for the grip in the leading gutter. */
  layout?: 'document' | 'inline';
  onCommentRequest?: (text: string) => void;
  toolbarSize?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const builtins = (t: (ru: string, en: string) => string): RichTextPreset[] => [
  { type: 'paragraph', label: t('Текст', 'Text'), keywords: ['paragraph', 'text'], icon: Pilcrow },
  { type: 'heading1', label: t('Заголовок 1', 'Heading 1'), keywords: ['h1', 'heading'], icon: Heading1 },
  { type: 'heading2', label: t('Заголовок 2', 'Heading 2'), keywords: ['h2', 'heading'], icon: Heading2 },
  { type: 'heading3', label: t('Заголовок 3', 'Heading 3'), keywords: ['h3', 'heading'], icon: Heading3 },
  { type: 'heading4', label: t('Заголовок 4', 'Heading 4'), keywords: ['h4', 'heading'], icon: Heading4 },
  { type: 'heading5', label: t('Заголовок 5', 'Heading 5'), keywords: ['h5', 'heading'], icon: Heading5 },
  { type: 'heading6', label: t('Заголовок 6', 'Heading 6'), keywords: ['h6', 'heading'], icon: Heading6 },
  { type: 'toggle', label: t('Сворачиваемый блок', 'Toggle'), keywords: ['toggle', 'details'], icon: List },
  { type: 'bullet', label: t('Маркированный список', 'Bullet list'), keywords: ['list', 'bullet'], icon: List },
  {
    type: 'numbered',
    label: t('Нумерованный список', 'Numbered list'),
    keywords: ['list', 'ordered'],
    icon: ListOrdered,
  },
  { type: 'quote', label: t('Цитата', 'Quote'), keywords: ['blockquote'], icon: Quote },
  { type: 'code', label: t('Код', 'Code'), keywords: ['pre', 'code'], icon: Code2 },
];
const marks: RichTextMark[] = ['bold', 'italic', 'strike', 'code', 'underline'];
const markTags: Record<RichTextMark, string> = {
  bold: 'STRONG',
  italic: 'EM',
  strike: 'S',
  code: 'CODE',
  underline: 'U',
};
let nextId = 0;
export function createRichTextBlock(type: RichTextBlockType = 'paragraph', content: RichTextRun[] = []): RichTextBlock {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `cap-rich-${++nextId}`,
    type,
    content,
  };
}
const inlineAtoms = new WeakMap<HTMLElement, RichTextInline>();
function inlineLabel(atom: RichTextInline) {
  const data = atom.data && typeof atom.data === 'object' && !Array.isArray(atom.data) ? atom.data : {};
  return String(data.label || data.name || data.expression || data.text || data.date || data.url || atom.type);
}
const InlineOptions = /* @__PURE__ */ createContext<
  (RichTextBlockOptions & { resolveAssetUrl?: RichTextAssetResolver }) | undefined
>(undefined);
function InlineReminder({ atom }: { atom: RichTextInline }) {
  const options = useContext(InlineOptions),
    t = useTranslate();
  const due = useRichTextReminderSchedule(atom, options?.onReminder, options?.scheduleReminders !== false);
  return (
    <span data-accent={due ? 'red' : undefined} role={due ? 'status' : undefined}>
      {due ? t('Напоминание · ', 'Reminder · ') : ''}
      {inlineLabel(atom)}
    </span>
  );
}
function InlinePreview({ atom }: { atom: RichTextInline }) {
  const options = useContext(InlineOptions);
  const data = atom.data && typeof atom.data === 'object' && !Array.isArray(atom.data) ? atom.data : {};
  if (atom.type === 'reminder') return <InlineReminder atom={atom} />;
  if (atom.type === 'formula' && data.expression) return <RichTextFormula expression={String(data.expression)} />;
  if (atom.type === 'image') {
    const src = typeof data.src === 'string' && resolveRichTextMediaUrl(data.src, true, options?.resolveAssetUrl);
    if (src)
      return (
        <img
          className="cap-rich-inline-image"
          src={src}
          alt={String(data.name ?? '')}
          title={String(data.caption ?? '')}
          style={{ width: typeof data.width === 'number' ? data.width : undefined }}
        />
      );
  }
  return <>{inlineLabel(atom)}</>;
}
function rangeLength(range: Range) {
  const fragment = range.cloneContents();
  fragment.querySelectorAll('[data-inline-id]').forEach((chip) => {
    chip.textContent = '\uFFFC';
  });
  return fragment.textContent?.length ?? 0;
}
function runText(run: RichTextRun) {
  return run.inline ? inlineLabel(run.inline) : run.text;
}
export function richTextPlainText(value: RichTextDocument): string {
  return value.blocks.map((block) => (block.content ?? []).map(runText).join('')).join('\n');
}
function normalizeRuns(runs: RichTextRun[]): RichTextRun[] {
  const result: RichTextRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const sorted = marks.filter((mark) => run.marks?.includes(mark));
    const last = result[result.length - 1];
    if (
      last &&
      !run.inline &&
      !last.inline &&
      JSON.stringify([last.marks ?? [], last.color, last.highlight, last.link]) ===
        JSON.stringify([sorted, run.color, run.highlight, run.link])
    )
      last.text += run.text;
    else result.push({ ...run, ...(sorted.length ? { marks: sorted } : { marks: undefined }) });
  }
  return result;
}
function readRuns(root: HTMLElement): RichTextRun[] {
  const found: RichTextRun[] = [];
  const visit = (node: Node, active: RichTextMark[], attrs: Pick<RichTextRun, 'color' | 'highlight' | 'link'> = {}) => {
    if (node.nodeType === Node.TEXT_NODE) {
      found.push({ text: node.textContent ?? '', marks: active, ...attrs });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as HTMLElement;
    const inline = inlineAtoms.get(element);
    if (inline) {
      found.push({ text: '\uFFFC', inline });
      return;
    }
    if (element.tagName === 'BR') {
      found.push({ text: '\n', marks: active, ...attrs });
      return;
    }
    const added =
      marks.find((mark) => markTags[mark] === element.tagName) ??
      (element.tagName === 'B'
        ? 'bold'
        : element.tagName === 'I'
          ? 'italic'
          : element.tagName === 'DEL'
            ? 'strike'
            : undefined);
    const next = added ? [...active, added] : active;
    const nextAttrs = {
      ...attrs,
      ...(element.dataset.capColor ? { color: element.dataset.capColor } : {}),
      ...(element.dataset.capHighlight ? { highlight: element.dataset.capHighlight } : {}),
      ...(element.tagName === 'A' ? { link: element.getAttribute('href') ?? undefined } : {}),
    };
    element.childNodes.forEach((child) => visit(child, next, nextAttrs));
  };
  root.childNodes.forEach((child) => visit(child, []));
  return normalizeRuns(found);
}
function writeRuns(root: HTMLElement, runs: RichTextRun[]) {
  root.replaceChildren();
  for (const run of runs) {
    if (run.inline) {
      const chip = document.createElement('span');
      chip.className = 'cap-rich-editor-inline';
      chip.contentEditable = 'false';
      chip.tabIndex = 0;
      chip.dataset.inlineId = run.inline.id;
      chip.dataset.label = inlineLabel(run.inline);
      chip.setAttribute('role', 'button');
      chip.setAttribute('aria-label', chip.dataset.label);
      inlineAtoms.set(chip, run.inline);
      root.append(chip);
      continue;
    }
    let node: Node = document.createTextNode(run.text);
    for (const mark of run.marks ?? []) {
      if (!marks.includes(mark)) continue;
      const wrapper = document.createElement(markTags[mark].toLowerCase());
      wrapper.append(node);
      node = wrapper;
    }
    for (const [key, attr] of [
      ['color', 'capColor'],
      ['highlight', 'capHighlight'],
    ] as const) {
      if (run[key]) {
        const wrapper = document.createElement('span');
        wrapper.dataset[attr] = run[key];
        wrapper.dataset.accent = run[key];
        wrapper.append(node);
        node = wrapper;
      }
    }
    if (run.link && richTextSafeLink(run.link)) {
      const wrapper = document.createElement('a');
      wrapper.setAttribute('href', run.link);
      wrapper.append(node);
      node = wrapper;
    }
    root.append(node);
  }
}
function offsets(root: HTMLElement): [number, number] | null {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const start = range.cloneRange();
  start.selectNodeContents(root);
  start.setEnd(range.startContainer, range.startOffset);
  const end = range.cloneRange();
  end.selectNodeContents(root);
  end.setEnd(range.endContainer, range.endOffset);
  return [rangeLength(start), rangeLength(end)];
}
function setCaret(root: HTMLElement, start: number, end = start) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  const locate = (target: number): [Node, number] => {
    let remaining = target;
    const stack = Array.from(root.childNodes).reverse();
    while (stack.length) {
      const node = stack.pop()!;
      if (node instanceof HTMLElement && inlineAtoms.has(node)) {
        if (remaining <= 1)
          return [
            node.parentNode!,
            Array.prototype.indexOf.call(node.parentNode!.childNodes, node) + (remaining > 0 ? 1 : 0),
          ];
        remaining--;
      } else if (node instanceof Text) {
        if (remaining <= node.length) return [node, remaining];
        remaining -= node.length;
      } else stack.push(...Array.from(node.childNodes).reverse());
    }
    return [root, root.childNodes.length];
  };
  const a = locate(start),
    b = locate(end);
  range.setStart(a[0], a[1]);
  range.setEnd(b[0], b[1]);
  selection.removeAllRanges();
  selection.addRange(range);
}
function splitRuns(runs: RichTextRun[], point: number): [RichTextRun[], RichTextRun[]] {
  const before: RichTextRun[] = [],
    after: RichTextRun[] = [];
  let count = 0;
  for (const run of runs) {
    const cut = Math.max(0, Math.min(run.text.length, point - count));
    if (cut) before.push({ ...run, text: run.text.slice(0, cut) });
    if (cut < run.text.length) after.push({ ...run, text: run.text.slice(cut) });
    count += run.text.length;
  }
  return [normalizeRuns(before), normalizeRuns(after)];
}
function sameRuns(a: RichTextRun[], b: RichTextRun[]) {
  return JSON.stringify(normalizeRuns(a)) === JSON.stringify(normalizeRuns(b));
}
function renderStaticRuns(runs: RichTextRun[]): ReactNode {
  return runs.map((run, index) => {
    if (run.inline)
      return (
        <button key={index} type="button" className="cap-rich-editor-inline-preview" data-inline-id={run.inline.id}>
          <InlinePreview atom={run.inline} />
        </button>
      );
    let content: ReactNode = run.text;
    for (const mark of run.marks ?? []) content = createElement(markTags[mark].toLowerCase(), null, content);
    if (run.color)
      content = (
        <span data-cap-color={run.color} data-accent={run.color}>
          {content}
        </span>
      );
    if (run.highlight)
      content = (
        <span data-cap-highlight={run.highlight} data-accent={run.highlight}>
          {content}
        </span>
      );
    return (
      <span key={index}>{run.link && richTextSafeLink(run.link) ? <a href={run.link}>{content}</a> : content}</span>
    );
  });
}

function Editable({
  block,
  listNumber,
  label,
  placeholder,
  disabled,
  readOnly,
  slashListId,
  activeOptionId,
  onInput,
  onKeyDown,
  onPaste,
  onFocus,
}: {
  block: RichTextBlock;
  listNumber?: number;
  label: string;
  placeholder?: string;
  disabled: boolean;
  readOnly: boolean;
  slashListId?: string;
  activeOptionId?: string;
  onInput: (element: HTMLElement, event: InputEvent) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
  onFocus: (element: HTMLElement) => void;
}) {
  const t = useTranslate();
  const ref = useRef<HTMLElement>(null);
  const [chips, setChips] = useState<HTMLElement[]>([]);
  const editing = !disabled && !readOnly;
  useLayoutEffect(() => {
    const element = ref.current;
    if (editing && element && !sameRuns(readRuns(element), block.content ?? [])) {
      const caret = document.activeElement === element ? offsets(element) : null;
      writeRuns(element, block.content ?? []);
      if (caret) setCaret(element, caret[0], caret[1]);
      setChips(Array.from(element.querySelectorAll<HTMLElement>('[data-inline-id]')));
    }
  }, [block.content, editing]);
  const editProps = {
    ref: (node: HTMLElement | null) => {
      ref.current = node;
    },
    contentEditable: true,
    suppressContentEditableWarning: true,
    role: 'textbox',
    'aria-label': label,
    'aria-multiline': ['code', 'markdown-source'].includes(block.type) ? true : undefined,
    'aria-controls': slashListId,
    'aria-activedescendant': activeOptionId,
    'aria-autocomplete': slashListId ? ('list' as const) : undefined,
    'data-block-type': block.type,
    'data-accent': block.color,
    'data-block-ink': block.color,
    'data-placeholder': placeholder,
    spellCheck: !['code', 'markdown-source'].includes(block.type),
    onInput: (event: React.FormEvent<HTMLElement>) => onInput(event.currentTarget, event.nativeEvent as InputEvent),
    onKeyDown,
    onPaste,
    onFocus: (event: React.FocusEvent<HTMLElement>) => onFocus(event.currentTarget),
  } as const;
  const tag = /^heading[1-6]$/.test(block.type)
    ? 'h' + block.type.slice(-1)
    : block.type === 'quote'
      ? 'blockquote'
      : block.type === 'code'
        ? 'pre'
        : 'p';
  if (editing) {
    const textbox = (
      <>
        <div {...editProps} />
        {chips.map((chip) => {
          const atom = inlineAtoms.get(chip);
          return atom ? createPortal(<InlinePreview atom={atom} />, chip, atom.id) : null;
        })}
      </>
    );
    if (block.type === 'bullet')
      return (
        <ul>
          <li>{textbox}</li>
        </ul>
      );
    if (block.type === 'numbered')
      return (
        <ol start={listNumber}>
          <li>{textbox}</li>
        </ol>
      );
    if (block.type === 'toggle')
      return (
        <details open className="cap-markdown-v2-toggle">
          <summary>{t('Сворачиваемый блок', 'Toggle')}</summary>
          {textbox}
        </details>
      );
    return textbox;
  }
  const content = renderStaticRuns(block.content ?? []),
    disabledProps = {
      'aria-disabled': disabled || undefined,
      'data-block-ink': block.color,
      'data-accent': block.color,
    };
  if (block.type === 'toggle')
    return (
      <details open className="cap-markdown-v2-toggle">
        <summary>{t('Сворачиваемый блок', 'Toggle')}</summary>
        <p {...disabledProps}>{content}</p>
      </details>
    );
  if (block.type === 'bullet')
    return (
      <ul>
        <li data-block-type={block.type} {...disabledProps}>
          {content}
        </li>
      </ul>
    );
  if (block.type === 'numbered')
    return (
      <ol start={listNumber}>
        <li data-block-type={block.type} {...disabledProps}>
          {content}
        </li>
      </ol>
    );
  return createElement(tag, { 'data-block-type': block.type, ...disabledProps }, content);
}

function SlashMenuOverlay({
  anchor,
  panel,
  open,
  id,
  options,
  activeIndex,
  onSelect,
  onClose,
}: {
  anchor: RefObject<HTMLElement | null>;
  panel: RefObject<HTMLDivElement | null>;
  open: boolean;
  id: string;
  options: RichTextPreset[];
  activeIndex: number;
  onSelect: (type: string) => void;
  onClose: () => void;
}) {
  const t = useTranslate();
  const scopeAnchor = useMemo(
    () => ({
      get current() {
        return anchor.current;
      },
    }),
    [anchor, open]
  );
  const scope = useOverlayScope(scopeAnchor, open),
    position = useAnchoredOverlay(open, anchor, panel, { side: 'bottom' }),
    present = useOverlayPresence(open);
  useOverlayDismiss(open, panel, anchor, (restore) => {
    onClose();
    if (restore) requestAnimationFrame(() => anchor.current?.focus());
  });
  useEffect(() => {
    if (open) panel.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, open, panel]);
  if (!present) return null;
  return (
    <OverlayPortal anchor={anchor} panel={panel}>
      <div
        ref={panel}
        id={id}
        className="cap-rich-editor-slash"
        role="listbox"
        aria-label={t('Тип блока', 'Block type')}
        data-state={open ? 'open' : 'closed'}
        aria-hidden={!open || undefined}
        inert={!open}
        style={position}
        {...scope}
      >
        <ScrollArea
          label={t('Блоки', 'Blocks')}
          className="cap-rich-slash-scroll"
          fade
          fadeSize={14}
          viewportProps={{ tabIndex: -1 }}
        >
          {options.length ? (
            options.map((item, index) => (
              <button
                key={item.type}
                id={`${id}-${index}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                className="cap-rich-editor-option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onSelect(item.type)}
              >
                {item.icon && (
                  <span className="cap-rich-editor-option-icon">
                    <Icon name={item.icon} />
                  </span>
                )}
                <span>{item.label}</span>
              </button>
            ))
          ) : (
            <div className="cap-rich-editor-no-results">{t('Ничего не найдено', 'No results')}</div>
          )}
        </ScrollArea>
      </div>
    </OverlayPortal>
  );
}

type DragRoot = {
  root: React.RefObject<HTMLElement | null>;
  value: React.RefObject<RichTextDocument>;
  commit: (value: RichTextDocument) => void;
  lockDocumentTitle?: boolean;
  record?: boolean | string;
  undo?: () => void;
  redo?: () => void;
};
const DragRootContext = /* @__PURE__ */ createContext<DragRoot | null>(null);
interface BlockDrag {
  id: string;
  pointerId: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  started: boolean;
  beforeId: string | null;
  destination?: (string | number)[];
  marker?: HTMLElement;
  selection: { id: string; start: number; end: number } | null;
  handle: HTMLButtonElement;
}

export function RichTextEditor({
  label,
  value,
  onValueChange,
  presets = [],
  showBlockStyle = false,
  lockDocumentTitle = true,
  blockOptions,
  resolveAssetUrl,
  placeholder,
  disabled = false,
  readOnly = false,
  toolbarSize = 'sm',
  showToolbar = false,
  uiVariant = 'classic',
  layout = 'document',
  onCommentRequest,
  className,
}: RichTextEditorProps) {
  const t = useTranslate();
  const explicitTooltip = useContext(ExplicitTooltipContext);
  const parentDragRoot = useContext(DragRootContext);
  const titleId = !parentDragRoot ? richTextDocumentTitleId(value, lockDocumentTitle) : undefined;
  const uid = useId();
  const valueRef = useRef(value);
  const history = useRef<RichTextDocument[]>([]);
  const future = useRef<RichTextDocument[]>([]);
  const savedSelection = useRef<{ id: string; start: number; end: number } | null>(null);
  const lastInput = useRef<{ id: string; at: number } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [railTyping, setRailTyping] = useState(false);
  const [railPointer, setRailPointer] = useState(false);
  const [railContained, setRailContained] = useState(false);
  const [slash, setSlash] = useState<string | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [revision, setRevision] = useState(0);
  const [menuId, setMenuId] = useState<string | null>(null),
    menuAnchor = useRef<HTMLButtonElement>(null);
  const [emptyPicker, setEmptyPicker] = useState<{ id: string } | null>(null);
  const emptyPickerAnchor = useRef<HTMLButtonElement | null>(null);
  const openEmptyBlockPicker = (id: string, anchor: HTMLButtonElement) => {
    emptyPickerAnchor.current = anchor;
    setMenuId(null);
    setSlash(null);
    setSelectionToolbar(null);
    setActiveId(id);
    setEmptyPicker((current) => (current?.id === id ? null : { id }));
  };
  const [captionId, setCaptionId] = useState<string | null>(null);
  const [menuPoint, setMenuPoint] = useState<{ x: number; y: number }>();
  const [inlineEdit, setInlineEdit] = useState<{ blockId: string; inlineId: string } | null>(null);
  const [linkEdit, setLinkEdit] = useState<{
    id: string;
    start: number;
    end: number;
    text: string;
    url: string;
  } | null>(null);
  const [dragView, setDragView] = useState<{ id: string; beforeId: string | null } | null>(null),
    drag = useRef<BlockDrag | null>(null);
  const suppressClick = useRef(false),
    [announcement, setAnnouncement] = useState('');
  const emptyBlock = useRef<RichTextBlock>(createRichTextBlock());
  const editorRoot = useRef<HTMLElement | null>(null),
    slashAnchor = useRef<HTMLElement | null>(null),
    slashPanel = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    setRailContained(Boolean(editorRoot.current?.parentElement?.closest('.cap-rich-callout,.cap-rich-table')));
  }, [parentDragRoot]);
  const selectionAnchor = useRef<HTMLSpanElement | null>(null),
    selectionPanel = useRef<HTMLDivElement | null>(null);
  const pointerSelection = useRef<{ pointerId: number; node: Node; offset: number; blockId: string } | null>(null);
  const multiSelection = useRef<{ startId: string; endId: string; start: number; end: number } | null>(null);
  const entireDocument = useRef(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionToolbar, setSelectionToolbar] = useState<{ id: string; left: number; top: number } | null>(null);
  valueRef.current = value;
  const allPresets = useMemo(() => {
    const nested = (
      props: Pick<RichTextEditorProps, 'label' | 'value' | 'onValueChange' | 'disabled' | 'readOnly'>
    ) => (
      <RichTextEditor
        {...props}
        blockOptions={blockOptions}
        resolveAssetUrl={resolveAssetUrl}
        presets={presets}
        uiVariant={uiVariant}
        showBlockStyle={showBlockStyle}
      />
    );
    const available = [
      ...builtins(t),
      ...createRichTextBlockPresets(t, { ...blockOptions, renderEditor: nested }),
      ...createRichTextMediaPresets(t, resolveAssetUrl, value.blocks),
      ...presets,
    ];
    return [...new Map(available.map((preset) => [preset.type, preset])).values()];
  }, [t, presets, blockOptions, resolveAssetUrl, uiVariant, showBlockStyle, value.blocks]);
  const filtered = useMemo(
    () =>
      slash === null
        ? []
        : allPresets.filter((preset) =>
            `${preset.label} ${preset.type} ${(preset.keywords ?? []).join(' ')}`
              .toLocaleLowerCase()
              .includes(slash.toLocaleLowerCase())
          ),
    [allPresets, slash]
  );
  const active = value.blocks.find((block) => block.id === activeId) ?? value.blocks[0];
  const editable = !disabled && !readOnly;
  const writable = useRef(editable);
  writable.current = editable;
  const rowFor = (id: string) =>
    Array.from(
      editorRoot.current?.querySelectorAll<HTMLElement>(':scope > .cap-rich-editor-document > [data-block-id]') ?? []
    ).find((row) => row.dataset.blockId === id);
  const elementFor = (id: string) => {
    const element = rowFor(id)?.querySelector<HTMLElement>('[contenteditable="true"]');
    return element?.closest('[data-rich-editor]') === editorRoot.current ? element : null;
  };
  const handleFor = (id: string) =>
    rowFor(id)?.querySelector<HTMLButtonElement>(':scope > .cap-rich-editor-row-actions [data-rich-block-actions]');
  const captureSelection = () => {
    for (const block of valueRef.current.blocks) {
      const element = elementFor(block.id),
        range = element && offsets(element);
      if (range) return { id: block.id, start: range[0], end: range[1] };
    }
    return null;
  };
  const restoreSelection = (selection: BlockDrag['selection']) => {
    const element = selection && elementFor(selection.id);
    if (element) {
      element.focus({ preventScroll: true });
      setCaret(element, selection!.start, selection!.end);
    }
  };
  const syncSelection = () => {
    const selection = window.getSelection(),
      root = editorRoot.current;
    if (
      uiVariant === 'context' &&
      (selectionPanel.current?.contains(document.activeElement) ||
        childSurfaceContains(selectionPanel.current, document.activeElement))
    )
      return;
    if (!editable || !root || !selection?.rangeCount || selection.isCollapsed) {
      entireDocument.current = false;
      multiSelection.current = null;
      setSelectedIds((previous) => (previous.length ? [] : previous));
      setSelectionToolbar(null);
      return;
    }
    const range = selection.getRangeAt(0),
      start =
        range.startContainer.nodeType === Node.ELEMENT_NODE
          ? (range.startContainer as Element)
          : range.startContainer.parentElement;
    const documentRows = root.querySelector(':scope > .cap-rich-editor-document');
    if (
      documentRows &&
      range.startContainer === documentRows &&
      range.endContainer === documentRows &&
      range.startOffset === 0 &&
      range.endOffset === documentRows.childNodes.length
    ) {
      const blocks = valueRef.current.blocks;
      if (blocks.length) {
        const last = blocks.at(-1)!;
        entireDocument.current = true;
        multiSelection.current = {
          startId: blocks[0].id,
          start: 0,
          endId: last.id,
          end: (last.content ?? []).reduce((n, r) => n + r.text.length, 0),
        };
        const ids = blocks.map((block) => block.id);
        setSelectedIds((previous) => (previous.join() === ids.join() ? previous : ids));
        setSelectionToolbar(null);
        return;
      }
    }
    entireDocument.current = false;
    const end =
      range.endContainer.nodeType === Node.ELEMENT_NODE
        ? (range.endContainer as Element)
        : range.endContainer.parentElement;
    const element = start?.closest<HTMLElement>('[contenteditable]');
    const endElement = end?.closest<HTMLElement>('[contenteditable]');
    if (element?.closest('[data-rich-editor]') !== root || endElement?.closest('[data-rich-editor]') !== root) {
      setSelectionToolbar(null);
      multiSelection.current = null;
      setSelectedIds((previous) => (previous.length ? [] : previous));
      return;
    }
    if (element && endElement && element !== endElement) {
      const startId = element.closest<HTMLElement>('[data-block-id]')?.dataset.blockId,
        endId = endElement.closest<HTMLElement>('[data-block-id]')?.dataset.blockId;
      if (startId && endId) {
        const prefix = range.cloneRange();
        prefix.selectNodeContents(element);
        prefix.setEnd(range.startContainer, range.startOffset);
        const suffix = range.cloneRange();
        suffix.selectNodeContents(endElement);
        suffix.setEnd(range.endContainer, range.endOffset);
        multiSelection.current = { startId, endId, start: rangeLength(prefix), end: rangeLength(suffix) };
        const blocks = valueRef.current.blocks,
          a = blocks.findIndex((block) => block.id === startId),
          b = blocks.findIndex((block) => block.id === endId);
        const ids = blocks.slice(a, b + 1).map((block) => block.id);
        setSelectedIds((previous) => (previous.join() === ids.join() ? previous : ids));
      }
      if (uiVariant === 'context' && startId) {
        const rect =
          typeof range.getBoundingClientRect === 'function'
            ? range.getBoundingClientRect()
            : element.getBoundingClientRect();
        setSelectionToolbar({ id: startId, left: rect.left + rect.width / 2, top: rect.bottom });
      } else setSelectionToolbar(null);
      return;
    }
    multiSelection.current = null;
    setSelectedIds((previous) => (previous.length ? [] : previous));
    if (!element || !root.contains(element) || !element.contains(end) || !offsets(element)) {
      setSelectionToolbar(null);
      return;
    }
    const rangeOffsets = offsets(element),
      block = element.closest<HTMLElement>('[data-block-id]');
    if (['code', 'markdown-source'].includes(block?.dataset.blockType ?? '')) {
      setSelectionToolbar(null);
      return;
    }
    if (!rangeOffsets || rangeOffsets[0] === rangeOffsets[1] || !block?.dataset.blockId) {
      setSelectionToolbar(null);
      return;
    }
    const rect =
      typeof range.getBoundingClientRect === 'function'
        ? range.getBoundingClientRect()
        : element.getBoundingClientRect();
    savedSelection.current = { id: block.dataset.blockId, start: rangeOffsets[0], end: rangeOffsets[1] };
    setActiveId(block.dataset.blockId);
    const next = {
      id: block.dataset.blockId,
      left: rect.left + rect.width / 2,
      top: uiVariant === 'context' ? rect.bottom : rect.top,
    };
    setSelectionToolbar((previous) =>
      previous &&
      previous.id === next.id &&
      Math.abs(previous.left - next.left) < 1 &&
      Math.abs(previous.top - next.top) < 1
        ? previous
        : next
    );
  };
  useEffect(() => {
    document.addEventListener('selectionchange', syncSelection);
    window.addEventListener('scroll', syncSelection, true);
    window.addEventListener('resize', syncSelection);
    syncSelection();
    return () => {
      document.removeEventListener('selectionchange', syncSelection);
      window.removeEventListener('scroll', syncSelection, true);
      window.removeEventListener('resize', syncSelection);
    };
  }, [editable, uiVariant]);
  const caretAtPoint = (x: number, y: number) => {
    const owner = document as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    const position = owner.caretPositionFromPoint?.(x, y);
    if (position) return { node: position.offsetNode, offset: position.offset };
    const range = owner.caretRangeFromPoint?.(x, y);
    return range ? { node: range.startContainer, offset: range.startOffset } : null;
  };
  const extendPointerSelection = (event: React.PointerEvent<HTMLElement>) => {
    const anchor = pointerSelection.current,
      point = caretAtPoint(event.clientX, event.clientY),
      root = editorRoot.current;
    if (
      !anchor ||
      anchor.pointerId !== event.pointerId ||
      !point ||
      !root?.contains(point.node) ||
      !root.contains(anchor.node)
    )
      return;
    const element = point.node.nodeType === Node.ELEMENT_NODE ? (point.node as Element) : point.node.parentElement;
    if (
      element?.closest('[data-rich-editor]') !== root ||
      !element?.closest('[contenteditable]') ||
      element.closest<HTMLElement>('[data-block-id]')?.dataset.blockId === anchor.blockId
    )
      return;
    const apply = () => {
      if (!root.contains(anchor.node) || !root.contains(point.node)) return;
      window.getSelection()?.setBaseAndExtent(anchor.node, anchor.offset, point.node, point.offset);
      syncSelection();
    };
    apply();
    // Browser selection normally stays inside its first editing host. Apply after its native drag step too.
    requestAnimationFrame(() => {
      if (event.type === 'pointerup' || pointerSelection.current === anchor) apply();
    });
  };
  useEffect(() => {
    const clear = () => {
      pointerSelection.current = null;
    };
    document.addEventListener('pointerup', clear);
    document.addEventListener('pointercancel', clear);
    return () => {
      document.removeEventListener('pointerup', clear);
      document.removeEventListener('pointercancel', clear);
    };
  }, []);
  const focusBlock = (id: string, point = 0) => {
    const element = elementFor(id);
    if (element) {
      element.focus();
      setCaret(element, point);
    } else handleFor(id)?.focus();
  };
  const commit = (next: RichTextDocument, record: boolean | string = true) => {
    if (
      next === valueRef.current ||
      (next.blocks.length === valueRef.current.blocks.length &&
        next.blocks.every((block, index) => block === valueRef.current.blocks[index]))
    )
      return;
    if (parentDragRoot) {
      const previous = parentDragRoot.record;
      parentDragRoot.record = previous ?? record;
      valueRef.current = next;
      try {
        flushSync(() => {
          onValueChange(next);
          setRevision((item) => item + 1);
        });
      } finally {
        parentDragRoot.record = previous;
      }
      return;
    }
    record = ownDragRoot.current.record ?? record;
    const now = Date.now(),
      mergeInput = typeof record === 'string' && lastInput.current?.id === record && now - lastInput.current.at < 800;
    if (record && !mergeInput) {
      history.current.push(valueRef.current);
      if (history.current.length > 100) history.current.shift();
      future.current = [];
    }
    lastInput.current = typeof record === 'string' ? { id: record, at: now } : null;
    valueRef.current = next;
    flushSync(() => {
      onValueChange(next);
      setRevision((item) => item + 1);
    });
  };
  const ownDragRoot = useRef<DragRoot>({ root: editorRoot, value: valueRef, commit });
  ownDragRoot.current.commit = commit;
  ownDragRoot.current.lockDocumentTitle = lockDocumentTitle;
  const dragRoot = parentDragRoot ?? ownDragRoot.current;
  const replace = (id: string, edit: (block: RichTextBlock) => RichTextBlock, record: boolean | string = true) =>
    commit(
      {
        blocks: (valueRef.current.blocks.length ? valueRef.current.blocks : [emptyBlock.current]).map((block) =>
          block.id === id ? edit(block) : block
        ),
      },
      record
    );
  const insert = (afterId: string | null, type: string = 'paragraph') => {
    const preset = allPresets.find((item) => item.type === type),
      seed = preset?.create?.() ?? {};
    const block = { ...createRichTextBlock(type), ...seed };
    const blocks = [...valueRef.current.blocks],
      index = afterId ? blocks.findIndex((item) => item.id === afterId) + 1 : blocks.length;
    blocks.splice(index, 0, block);
    commit({ blocks });
    setActiveId(block.id);
    setSlash(null);
    focusBlock(block.id);
  };
  const changeType = (type: string, id = active?.id, fromSlash = false) => {
    if (!id) {
      insert(null, type);
      return;
    }
    const current =
      valueRef.current.blocks.find((item) => item.id === id) ??
      (!valueRef.current.blocks.length && emptyBlock.current.id === id ? emptyBlock.current : undefined);
    if (!current) return;
    const text = (current.content ?? []).map((run) => run.text).join('');
    const selection = captureSelection() ?? savedSelection.current;
    if (current.type === type && !fromSlash) {
      if (selection?.id === id && elementFor(id)) restoreSelection(selection);
      else handleFor(id)?.focus();
      return;
    }
    const focusNested = (blockId: string) =>
      requestAnimationFrame(() => {
        const row = Array.from(editorRoot.current?.querySelectorAll<HTMLElement>('[data-block-id]') ?? []).find(
          (item) => item.dataset.blockId === blockId
        );
        row?.querySelector<HTMLElement>('[contenteditable=true]')?.focus({ preventScroll: true });
      });
    if (!fromSlash && current.type === 'quote' && type !== 'quote') {
      const unwrapped = unwrapRichTextQuote(valueRef.current.blocks, id);
      if (unwrapped) {
        const children = (current.data as unknown as { children: RichTextBlock[] }).children;
        commit({ blocks: unwrapped });
        setSlash(null);
        if (children[0]) focusNested(children[0].id);
        return;
      }
    }
    if (!fromSlash && type === 'quote' && current.type !== 'quote') {
      const wrapped = wrapRichTextQuote(valueRef.current.blocks, [id], createRichTextBlock().id);
      if (wrapped) {
        commit({ blocks: wrapped });
        setSlash(null);
        focusNested(id);
        return;
      }
    }
    const preset = allPresets.find((item) => item.type === type),
      seed = preset?.create?.() ?? {};
    if (fromSlash) {
      const end = selection?.id === id ? selection.end : text.length;
      const match = text.slice(0, end).match(/\/[^/\n]{0,64}$/);
      if (!match) {
        setSlash(null);
        return;
      }
      const start = end - match[0].length;
      if (start > 0 || end < text.length) {
        const [left, tail] = splitRuns(current.content ?? [], start),
          [, right] = splitRuns(tail, end - start);
        if (['formula', 'button', 'reminder', 'link'].includes(type)) {
          const atom: RichTextInline = {
            id: createRichTextBlock().id,
            type: type as RichTextInline['type'],
            data: seed.data,
          };
          replace(id, (block) => ({
            ...block,
            content: normalizeRuns([...left, { text: '\uFFFC', inline: atom }, ...right]),
          }));
          setInlineEdit({ blockId: id, inlineId: atom.id });
        } else {
          const next = { ...createRichTextBlock(type), ...seed };
          const items = [...valueRef.current.blocks],
            index = items.findIndex((block) => block.id === id);
          items.splice(
            index,
            1,
            { ...current, content: left },
            next,
            ...(right.length ? [createRichTextBlock('paragraph', right)] : [])
          );
          commit({ blocks: items });
          focusBlock(next.id);
        }
        setSlash(null);
        return;
      }
    }
    replace(id, (block) => ({
      ...block,
      type,
      content: fromSlash ? (seed.content ?? []) : (block.content ?? seed.content),
      data: seed.data,
    }));
    setSlash(null);
    if (!fromSlash && selection?.id === id && elementFor(id)) restoreSelection(selection);
    else if (elementFor(id)) focusBlock(id);
    else handleFor(id)?.focus();
  };
  const emptyTarget =
    emptyPicker &&
    (value.blocks.length ? value.blocks : [emptyBlock.current]).find(
      (block) => block.id === emptyPicker.id && isEmptyRichTextParagraph(block)
    );
  useEffect(() => {
    if (emptyPicker && (!editable || !emptyTarget || slash !== null || menuId)) setEmptyPicker(null);
  }, [editable, emptyPicker, emptyTarget, menuId, slash]);
  const chooseEmptyBlock = (type: string) => {
    if (!emptyTarget || !editable) return;
    const seed = allPresets.find((preset) => preset.type === type)?.create?.() ?? {};
    replace(emptyTarget.id, (block) => ({ ...block, type, content: seed.content ?? [], data: seed.data }));
    requestAnimationFrame(() => focusBlock(emptyTarget.id));
  };
  const remove = (id: string) => {
    const blocks = valueRef.current.blocks,
      index = blocks.findIndex((item) => item.id === id);
    if (index < 0) return;
    const next = blocks.filter((item) => item.id !== id);
    if (!next.length) next.push(createRichTextBlock());
    commit({ blocks: next });
    setActiveId(next[Math.max(0, index - 1)].id);
    focusBlock(next[Math.max(0, index - 1)].id, 99999);
  };
  const move = (id: string, delta: number, focusHandle = false) => {
    const blocks = [...valueRef.current.blocks],
      index = blocks.findIndex((item) => item.id === id),
      target = index + delta;
    if (index < 0 || target < 0 || target >= blocks.length || (titleId && (id === titleId || target === 0))) return;
    const selection = captureSelection() ?? savedSelection.current;
    const [block] = blocks.splice(index, 1);
    blocks.splice(target, 0, block);
    commit({ blocks });
    if (focusHandle) {
      restoreSelection(selection);
      handleFor(id)?.focus({ preventScroll: true });
    } else if (selection) restoreSelection(selection);
    else focusBlock(id);
    setAnnouncement(`${t('Блок перемещён', 'Block moved')}: ${target + 1} ${t('из', 'of')} ${blocks.length}`);
  };
  const finishDrag = (cancel = false) => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    setDragView(null);
    current.marker?.remove();
    if (current.handle.hasPointerCapture?.(current.pointerId)) current.handle.releasePointerCapture(current.pointerId);
    if (!current.started) return;
    suppressClick.current = true;
    if (!cancel && editable) {
      const next =
        current.destination &&
        transferRichTextBlock(dragRoot.value.current, current.id, current.destination, current.beforeId, {
          lockDocumentTitle: dragRoot.lockDocumentTitle,
        });
      if (next) {
        dragRoot.commit(next);
        setAnnouncement(t('Блок перемещён', 'Block moved'));
        requestAnimationFrame(() => {
          const row = Array.from(dragRoot.root.current?.querySelectorAll<HTMLElement>('[data-block-id]') ?? []).find(
            (item) => item.dataset.blockId === current.id
          );
          row?.querySelector<HTMLElement>('[contenteditable=true]')?.focus({ preventScroll: true });
        });
      }
    } else setAnnouncement(t('Перемещение отменено', 'Move cancelled'));
    current.handle.focus({ preventScroll: true });
    restoreSelection(current.selection);
  };
  const updateDrag = () => {
    const current = drag.current,
      root = editorRoot.current;
    if (!current?.started || !root) return;
    const outer = dragRoot.root.current,
      target =
        typeof document.elementFromPoint === 'function'
          ? document.elementFromPoint(current.x, current.y)?.closest<HTMLElement>('[data-rich-editor]')
          : root;
    if (!outer || !target || !outer.contains(target) || target.dataset.disabled) {
      current.marker?.remove();
      current.marker = undefined;
      current.destination = undefined;
      return;
    }
    let destination: (string | number)[] = ['blocks'];
    if (target !== outer) {
      const owner = target.parentElement?.closest<HTMLElement>('[data-block-id]'),
        ownerId = owner?.dataset.blockId;
      const ownerPath = ownerId && findBlockPath(dragRoot.value.current, ownerId);
      if (!owner || !ownerPath) {
        current.destination = undefined;
        return;
      }
      const block = ownerPath.reduce<any>((value, key) => value?.[key], dragRoot.value.current);
      const surfaces = Array.from(owner.querySelectorAll<HTMLElement>('[data-rich-editor]')).filter(
        (node) => node.parentElement?.closest('[data-block-id]') === owner
      );
      const nested = nestedDocumentPaths(block)[surfaces.indexOf(target)];
      if (!nested) {
        current.destination = undefined;
        return;
      }
      destination = [...ownerPath, ...nested];
    }
    const sourcePath = findBlockPath(dragRoot.value.current, current.id);
    if (
      sourcePath &&
      destination.length >= sourcePath.length &&
      sourcePath.every((part, index) => destination[index] === part)
    ) {
      current.marker?.remove();
      current.marker = undefined;
      current.destination = undefined;
      return;
    }
    const rows = Array.from(
      target.querySelectorAll<HTMLElement>(':scope > .cap-rich-editor-document > [data-block-id]')
    );
    const targetBlocks = destination.reduce<any>(
      (value, key) => value?.[key],
      dragRoot.value.current
    ) as RichTextBlock[];
    const realRows = rows.filter((row) => targetBlocks?.some((block) => block.id === row.dataset.blockId));
    let before = realRows.find(
      (row) => current.y < row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2
    );
    const rootTitleId = richTextDocumentTitleId(dragRoot.value.current, dragRoot.lockDocumentTitle !== false);
    if (rootTitleId && destination.length === 1 && before?.dataset.blockId === rootTitleId)
      before = realRows.find((row) => row.dataset.blockId !== rootTitleId);
    current.beforeId = before?.dataset.blockId ?? null;
    current.destination = destination;
    current.marker?.remove();
    const marker = document.createElement('span');
    marker.className = 'cap-rich-editor-drop-marker';
    marker.dataset.testid = 'block-drop-marker';
    marker.setAttribute('aria-hidden', 'true');
    const host = before ?? realRows.at(-1) ?? rows[0];
    if (host) {
      if (!before) marker.dataset.position = 'end';
      host.appendChild(marker);
      current.marker = marker;
    }
    setDragView((previous) =>
      previous?.id === current.id ? previous : { id: current.id, beforeId: current.beforeId }
    );
  };
  useEffect(() => {
    if (!dragView) return;
    let frame = 0;
    const tick = () => {
      const current = drag.current;
      if (!current?.started) return;
      let scroller = editorRoot.current?.parentElement;
      while (
        scroller &&
        !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))
      )
        scroller = scroller.parentElement;
      const rect = scroller?.getBoundingClientRect(),
        top = Math.max(0, rect?.top ?? 0),
        bottom = Math.min(window.innerHeight, rect?.bottom ?? window.innerHeight);
      const amount = current.y < top + 40 ? -10 : current.y > bottom - 40 ? 10 : 0;
      if (amount) {
        if (scroller) scroller.scrollTop += amount;
        else window.scrollBy(0, amount);
        updateDrag();
      }
      frame = requestAnimationFrame(tick);
    };
    const cancel = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        finishDrag(true);
      }
    };
    const blur = () => finishDrag(true);
    frame = requestAnimationFrame(tick);
    document.addEventListener('keydown', cancel, true);
    window.addEventListener('blur', blur);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', cancel, true);
      window.removeEventListener('blur', blur);
    };
  }, [Boolean(dragView)]);
  useEffect(() => {
    if (!editable || (drag.current && !value.blocks.some((block) => block.id === drag.current?.id))) finishDrag(true);
    if (
      !editable ||
      (menuId && !(value.blocks.length ? value.blocks : [emptyBlock.current]).some((block) => block.id === menuId))
    )
      setMenuId(null);
  }, [editable, value.blocks, menuId]);
  const restoreHistoryFocus = (id: string | undefined) => {
    if (!id) return;
    requestAnimationFrame(() => {
      const row = Array.from(editorRoot.current?.querySelectorAll<HTMLElement>('[data-block-id]') ?? []).find(
        (item) => item.dataset.blockId === id
      );
      row?.querySelector<HTMLElement>('[contenteditable=true]')?.focus({ preventScroll: true });
    });
  };
  const focusedHistoryBlock = () =>
    (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-block-id]')?.dataset.blockId;
  const undo = () => {
    const previous = history.current.pop();
    if (!previous) return;
    const id = focusedHistoryBlock();
    future.current.push(valueRef.current);
    commit(previous, false);
    setSlash(null);
    restoreHistoryFocus(id);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    const id = focusedHistoryBlock();
    history.current.push(valueRef.current);
    commit(next, false);
    setSlash(null);
    restoreHistoryFocus(id);
  };
  if (!parentDragRoot) {
    dragRoot.undo = undo;
    dragRoot.redo = redo;
  }
  const editSelected = (edit: (run: RichTextRun) => RichTextRun) => {
    if (!editable) return;
    const multi = multiSelection.current,
      single = captureSelection() ?? savedSelection.current;
    if (!multi && (!single || single.start === single.end)) return;
    const blocks = valueRef.current.blocks,
      startId = multi?.startId ?? single!.id,
      endId = multi?.endId ?? single!.id;
    const a = blocks.findIndex((block) => block.id === startId),
      b = blocks.findIndex((block) => block.id === endId);
    const selection = window.getSelection();
    const next = blocks.map((block, index) => {
      if (index < a || index > b || ['code', 'markdown-source'].includes(block.type)) return block;
      const start = index === a ? (multi?.start ?? single!.start) : 0;
      const end =
        index === b ? (multi?.end ?? single!.end) : (block.content ?? []).reduce((n, run) => n + run.text.length, 0);
      const [left, tail] = splitRuns(block.content ?? [], start),
        [middle, right] = splitRuns(tail, end - start);
      return { ...block, content: normalizeRuns([...left, ...middle.map(edit), ...right]) };
    });
    commit({ blocks: next });
    if (multi) {
      const first = elementFor(startId),
        last = elementFor(endId);
      if (first && last) {
        setCaret(first, multi.start);
        const start = window.getSelection()?.getRangeAt(0).cloneRange();
        setCaret(last, multi.end);
        const finish = window.getSelection()?.getRangeAt(0);
        if (start && finish && selection) {
          start.setEnd(finish.endContainer, finish.endOffset);
          selection.removeAllRanges();
          selection.addRange(start);
        }
      }
    } else restoreSelection(single);
  };
  const selectedRuns = () => {
    const multi = multiSelection.current,
      single = captureSelection() ?? savedSelection.current;
    if (!multi && (!single || single.start === single.end)) return [];
    const blocks = valueRef.current.blocks,
      a = blocks.findIndex((b) => b.id === (multi?.startId ?? single!.id)),
      b = blocks.findIndex((b) => b.id === (multi?.endId ?? single!.id));
    return blocks.slice(a, b + 1).flatMap((block, index) => {
      const start = index === 0 ? (multi?.start ?? single!.start) : 0;
      const end =
        index === b - a
          ? (multi?.end ?? single!.end)
          : (block.content ?? []).reduce((n, run) => n + run.text.length, 0);
      const [, tail] = splitRuns(block.content ?? [], start);
      return splitRuns(tail, end - start)[0];
    });
  };
  const contextRuns = uiVariant === 'context' && selectionToolbar ? selectedRuns() : [];
  const selectedAttributes = {
    color: contextRuns.every((run) => run.color === contextRuns[0]?.color) ? contextRuns[0]?.color : null,
    highlight: contextRuns.every((run) => run.highlight === contextRuns[0]?.highlight)
      ? contextRuns[0]?.highlight
      : null,
  };
  const layoutIds = new Set(selectedIds.length ? selectedIds : [savedSelection.current?.id ?? active?.id]);
  const layoutBlocks = selectionToolbar ? value.blocks.filter((block) => layoutIds.has(block.id)) : [];
  const changeSelectionLayout = (edit: (block: RichTextBlock) => RichTextBlock) =>
    commit({
      blocks: valueRef.current.blocks.map((block) => (layoutIds.has(block.id) ? edit(block) : block)),
    });
  const selectedMarks = marks.filter(
    (mark) => contextRuns.length > 0 && contextRuns.every((run) => run.marks?.includes(mark))
  );
  const format = (mark: RichTextMark) => {
    if (uiVariant === 'context') {
      const runs = selectedRuns(),
        remove = runs.length > 0 && runs.every((run) => run.marks?.includes(mark));
      editSelected((run) => ({
        ...run,
        marks: marks.filter((item) => (item === mark ? !remove : run.marks?.includes(item))),
      }));
      return;
    }
    if (!active || !editable || ['code', 'markdown-source'].includes(active.type)) return;
    const element = elementFor(active.id),
      live = element && offsets(element);
    const selection =
      live?.[0] !== live?.[1]
        ? live
        : savedSelection.current?.id === active.id
          ? ([savedSelection.current.start, savedSelection.current.end] as [number, number])
          : live;
    if (!element || !selection || selection[0] === selection[1]) return;
    const source = readRuns(element),
      [left, tail] = splitRuns(source, selection[0]),
      [middle, right] = splitRuns(tail, selection[1] - selection[0]);
    const removeMark = middle.every((run) => run.marks?.includes(mark));
    const changed = middle.map((run) => ({
      ...run,
      marks: marks.filter((item) => (item !== mark && run.marks?.includes(item)) || (item === mark && !removeMark)),
    }));
    const result = normalizeRuns([...left, ...changed, ...right]);
    writeRuns(element, result);
    setCaret(element, selection[0], selection[1]);
    replace(active.id, (block) => ({ ...block, content: result }));
    savedSelection.current = null;
  };
  const formatBlock = (id: string, mark: RichTextMark) => {
    const block = valueRef.current.blocks.find((item) => item.id === id),
      element = elementFor(id);
    if (!block || !element || !editable) return;
    const source = block.content ?? [],
      selected = savedSelection.current;
    const start = selected?.id === id && selected.start !== selected.end ? selected.start : 0;
    const end =
      selected?.id === id && selected.start !== selected.end
        ? selected.end
        : source.reduce((length, run) => length + run.text.length, 0);
    const [left, tail] = splitRuns(source, start),
      [middle, right] = splitRuns(tail, end - start);
    const removeMark = middle.every((run) => run.marks?.includes(mark));
    const content = normalizeRuns([
      ...left,
      ...middle.map((run) => ({
        ...run,
        marks: marks.filter((item) => (item === mark ? !removeMark : run.marks?.includes(item))),
      })),
      ...right,
    ]);
    replace(id, (current) => ({ ...current, content }));
    // The open formatting panel owns focus. Retain the text range for its next command or a grip drag.
    savedSelection.current = selected?.id === id && selected.start !== selected.end ? { id, start, end } : null;
  };
  const preserveSelection = (event: React.MouseEvent<HTMLButtonElement>) => {
    const node = active && elementFor(active.id),
      range = node && offsets(node);
    if (active && range) savedSelection.current = { id: active.id, start: range[0], end: range[1] };
    event.preventDefault();
  };
  const selectionToolbarOpen = selectionToolbar !== null && editable && !menuId && !dragView;
  const selectionScopeAnchor = useMemo(
    () => ({
      get current() {
        return selectionAnchor.current;
      },
    }),
    [selectionToolbarOpen]
  );
  const selectionScope = useOverlayScope(selectionScopeAnchor, selectionToolbarOpen),
    selectionPosition = useAnchoredOverlay(selectionToolbarOpen, selectionAnchor, selectionPanel, {
      align: 'center',
      side: uiVariant === 'context' ? 'bottom' : 'top',
    });
  useOverlayDismiss(selectionToolbarOpen, selectionPanel, selectionAnchor, (restore) => {
    const selectedId = selectionToolbar?.id;
    setSelectionToolbar(null);
    if (restore && selectedId) requestAnimationFrame(() => focusBlock(selectedId, savedSelection.current?.start ?? 0));
  });
  const multiSelectionText = () => {
    const selected = multiSelection.current;
    if (!selected) return null;
    const source = valueRef.current.blocks,
      a = source.findIndex((block) => block.id === selected.startId),
      b = source.findIndex((block) => block.id === selected.endId);
    if (a < 0 || b < a) return null;
    return source
      .slice(a, b + 1)
      .map((block, index) => {
        const text = (block.content ?? []).map((run) => run.text).join('');
        return text.slice(index === 0 ? selected.start : 0, index === b - a ? selected.end : undefined);
      })
      .join('\n');
  };
  const writeSelection = (event: ClipboardEvent<HTMLElement>, cut = false) => {
    const target = event.target as Element;
    if (
      target.closest('input, textarea') ||
      target.closest('[data-rich-editor]') !== editorRoot.current ||
      (!editable && cut)
    )
      return;
    const multi = multiSelection.current,
      single = captureSelection();
    if (!multi && (!single || single.start === single.end)) return;
    const selection = multi
      ? { start: { id: multi.startId, offset: multi.start }, end: { id: multi.endId, offset: multi.end } }
      : { start: { id: single!.id, offset: single!.start }, end: { id: single!.id, offset: single!.end } };
    const formats = createRichTextClipboard(valueRef.current, selection);
    event.preventDefault();
    for (const [type, content] of Object.entries(formats)) event.clipboardData.setData(type, content);
    if (!cut || replaceMultiSelection('') || !single) return;
    replace(single.id, (block) => {
      const [before, tail] = splitRuns(block.content ?? [], single.start);
      const [, after] = splitRuns(tail, single.end - single.start);
      return { ...block, content: normalizeRuns([...before, ...after]) };
    });
    focusBlock(single.id, single.start);
  };
  const replaceMultiSelection = (text: string) => {
    const selected = multiSelection.current;
    if (!selected) return false;
    const blocks = [...valueRef.current.blocks],
      a = blocks.findIndex((block) => block.id === selected.startId),
      b = blocks.findIndex((block) => block.id === selected.endId);
    if (entireDocument.current) {
      const replacement = createRichTextBlock('paragraph', text ? [{ text }] : []);
      entireDocument.current = false;
      multiSelection.current = null;
      setSelectedIds([]);
      window.getSelection()?.removeAllRanges();
      commit({ blocks: [replacement] });
      focusBlock(replacement.id, text.length);
      return true;
    }
    if (a < 0 || b <= a) return false;
    const [before] = splitRuns(blocks[a].content ?? [], selected.start),
      [, after] = splitRuns(blocks[b].content ?? [], selected.end);
    const content = normalizeRuns([...before, { text }, ...after]);
    blocks.splice(a, b - a + 1, { ...blocks[a], content });
    multiSelection.current = null;
    setSelectedIds([]);
    window.getSelection()?.removeAllRanges();
    commit({ blocks });
    focusBlock(selected.startId, selected.start + text.length);
    return true;
  };
  useEffect(() => {
    const root = editorRoot.current;
    const beforeInput = (event: InputEvent) => {
      if (!editable || event.isComposing || !multiSelection.current) return;
      if (event.inputType.startsWith('insert') && event.data !== null) {
        event.preventDefault();
        replaceMultiSelection(event.data);
      } else if (event.inputType.startsWith('delete')) {
        event.preventDefault();
        replaceMultiSelection('');
      }
    };
    root?.addEventListener('beforeinput', beforeInput);
    return () => root?.removeEventListener('beforeinput', beforeInput);
  });
  const insertFiles = async (files: File[], targetId?: string) => {
    if (!files.length || !editable) return;
    const mountedRoot = editorRoot.current;
    try {
      const added = await richTextFilesToBlocks(files);
      if (!added.length || !writable.current || !mountedRoot || editorRoot.current !== mountedRoot) return;
      const items = [...valueRef.current.blocks];
      const index = items.findIndex((block) => block.id === targetId);
      if (targetId && index < 0 && targetId !== emptyBlock.current.id) return;
      const empty =
        index >= 0 && items[index].type === 'paragraph' && !(items[index].content ?? []).some((run) => run.text);
      items.splice(empty ? index : index >= 0 ? index + 1 : items.length, empty ? 1 : 0, ...added);
      commit({ blocks: items });
      focusBlock(added[0].id);
    } catch {
      setAnnouncement(t('Не удалось прочитать файл', 'Could not read file'));
    }
  };
  const paste = (event: ClipboardEvent<HTMLElement>) => {
    if (!editable) return;
    event.preventDefault();
    const targetId = event.currentTarget.closest<HTMLElement>('[data-block-id]')?.dataset.blockId;
    const files = Array.from(event.clipboardData.files ?? []);
    if (files.length) {
      void insertFiles(files, targetId);
      return;
    }
    const text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
    const current = valueRef.current.blocks,
      multi = multiSelection.current;
    const block = current.find((item) => item.id === (multi?.startId ?? targetId));
    const rich =
      !['code', 'markdown-source'].includes(block?.type ?? '') &&
      (richTextFromClipboard(event.clipboardData) ??
        (text.includes('\n') || /^!\[/.test(text) ? markdownToRichText(text, { extensions: true }) : null));
    if (targetId && rich && rich.blocks.length) {
      const range = offsets(event.currentTarget),
        a = Math.max(
          0,
          current.findIndex((item) => item.id === (multi?.startId ?? targetId))
        );
      const b = multi ? current.findIndex((item) => item.id === multi.endId) : a;
      if (b < a) return;
      const [before] = splitRuns(current[a]?.content ?? [], multi?.start ?? range?.[0] ?? 0);
      const [, after] = splitRuns(current[b]?.content ?? [], multi?.end ?? range?.[1] ?? 0);
      const parts = [...rich.blocks];
      let caretId = parts.at(-1)!.id,
        caret = (parts.at(-1)!.content ?? []).reduce((n, r) => n + r.text.length, 0);
      if (
        !entireDocument.current &&
        parts[0].type === 'paragraph' &&
        block &&
        (before.length || after.length || !parts[0].markdown)
      ) {
        const first = parts[0];
        parts[0] = { ...block, content: normalizeRuns([...before, ...(first.content ?? [])]) };
        if (parts.length === 1) {
          caretId = block.id;
          caret += before.reduce((n, r) => n + r.text.length, 0);
        }
      } else if (before.length && block) parts.unshift({ ...block, content: before });
      if (after.length) {
        const last = parts.at(-1)!;
        if (last.type === 'paragraph')
          parts[parts.length - 1] = { ...last, content: normalizeRuns([...(last.content ?? []), ...after]) };
        else parts.push(createRichTextBlock('paragraph', after));
      }
      const blocks = [...current];
      blocks.splice(a, b - a + 1, ...parts);
      entireDocument.current = false;
      multiSelection.current = null;
      setSelectedIds([]);
      setSlash(null);
      commit({ blocks });
      focusBlock(caretId, caret);
      return;
    }
    if (replaceMultiSelection(text)) return;
    const selection = window.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!event.currentTarget.contains(range.commonAncestorContainer)) return;
    range.deleteContents();
    const node = document.createTextNode(text);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    event.currentTarget.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const keydown = (event: KeyboardEvent<HTMLElement>, block: RichTextBlock) => {
    if (!editable) return;
    if (event.nativeEvent.isComposing) return;
    const key = event.key.toLowerCase(),
      mod = event.metaKey || event.ctrlKey;
    if (mod && key === 'a' && valueRef.current.blocks.length > 1) {
      const rows = editorRoot.current?.querySelector(':scope > .cap-rich-editor-document');
      if (rows) {
        event.preventDefault();
        const range = document.createRange();
        range.selectNodeContents(rows);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        syncSelection();
      }
      return;
    }
    if (multiSelection.current && ['Backspace', 'Delete', 'Enter'].includes(event.key)) {
      event.preventDefault();
      replaceMultiSelection(event.key === 'Enter' ? '\n' : '');
      return;
    }
    if (multiSelection.current && event.key === 'Escape') {
      event.preventDefault();
      const id = multiSelection.current.startId;
      multiSelection.current = null;
      setSelectedIds([]);
      focusBlock(id);
      return;
    }
    if (slash !== null && block.id === activeId) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setSlashIndex(
          (index) => (index + (event.key === 'ArrowDown' ? 1 : -1) + filtered.length) % Math.max(filtered.length, 1)
        );
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        setSlash(null);
        return;
      }
      if ((event.key === 'Enter' || event.key === 'Tab') && filtered.length) {
        event.preventDefault();
        changeType(filtered[Math.min(slashIndex, filtered.length - 1)].type, block.id, true);
        return;
      }
    }
    if (mod && key === 'z') {
      event.preventDefault();
      event.shiftKey ? dragRoot.redo?.() : dragRoot.undo?.();
      return;
    }
    if (mod && key === 'y') {
      event.preventDefault();
      redo();
      return;
    }
    if (uiVariant === 'context' && mod && key === 'u') {
      event.preventDefault();
      format('underline');
      return;
    }
    if (mod && ['b', 'i'].includes(key) && !['code', 'markdown-source'].includes(block.type)) {
      event.preventDefault();
      format(key === 'b' ? 'bold' : 'italic');
      return;
    }
    if (mod && event.shiftKey && ['arrowup', 'arrowdown'].includes(key)) {
      event.preventDefault();
      move(block.id, key === 'arrowup' ? -1 : 1);
      return;
    }
    const element = event.currentTarget,
      position = offsets(element);
    const text = readRuns(element)
      .map((run) => run.text)
      .join('');
    if (mod && event.shiftKey && ['l', 'e', 'r'].includes(key)) {
      event.preventDefault();
      const align = ({ l: 'left', e: 'center', r: 'right' } as const)[key as 'l' | 'e' | 'r'];
      replace(block.id, (current) => ({ ...current, align }));
      return;
    }
    if (mod && event.shiftKey && key === 'x') {
      event.preventDefault();
      format('strike');
      return;
    }
    if (mod && key === 'k' && position) {
      event.preventDefault();
      setLinkEdit({
        id: block.id,
        start: position[0],
        end: position[1],
        text: text.slice(...position),
        url: selectedRuns()[0]?.link ?? '',
      });
      return;
    }
    if (event.key === 'Tab' && ['paragraph', 'bullet', 'numbered', 'todo'].includes(block.type)) {
      if (event.shiftKey ? !!block.indent : valueRef.current.blocks.findIndex((item) => item.id === block.id) > 0) {
        event.preventDefault();
        replace(block.id, (item) => ({
          ...item,
          indent: Math.min(8, Math.max(0, (item.indent ?? 0) + (event.shiftKey ? -1 : 1))),
        }));
        return;
      }
    }
    if (mod && event.altKey && /^[0-6]$/.test(key)) {
      event.preventDefault();
      changeType(key === '0' ? 'paragraph' : 'heading' + key, block.id);
      return;
    }
    const shortcut =
      mod && event.altKey
        ? ({ t: 'todo', c: 'code' } as Record<string, string>)[key]
        : mod && event.shiftKey
          ? ({ Digit7: 'numbered', Digit8: 'bullet', Period: 'quote' } as Record<string, string>)[event.code]
          : undefined;
    if (shortcut) {
      event.preventDefault();
      changeType(shortcut, block.id);
      return;
    }
    if (
      event.key === ' ' &&
      block.type === 'paragraph' &&
      position?.[0] === position?.[1] &&
      position?.[1] === text.length
    ) {
      const heading = text.match(/^#{1,6}$/),
        fence = text.match(/^`{3}(?:\s*([\w+-]+))?$/);
      const type = heading
        ? 'heading' + text.length
        : fence
          ? 'code'
          : (
              {
                '-': 'bullet',
                '*': 'bullet',
                '1.': 'numbered',
                '>': 'quote',
                '[]': 'todo',
                '[ ]': 'todo',
                '[x]': 'todo',
                '---': 'divider',
              } as Record<string, string>
            )[text];
      if (type) {
        event.preventDefault();
        replace(block.id, (current): RichTextBlock => ({
          ...current,
          type,
          content: [],
          data: fence
            ? { codeLanguage: fence[1] ?? 'text' }
            : type === 'todo'
              ? { checked: text === '[x]' }
              : undefined,
        }));
        setSlash(null);
        focusBlock(block.id);
        return;
      }
    }
    if (event.shiftKey && !mod && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      const selection = window.getSelection(),
        source = valueRef.current.blocks;
      const focusElement =
        selection?.focusNode?.nodeType === Node.ELEMENT_NODE
          ? (selection.focusNode as Element)
          : selection?.focusNode?.parentElement;
      const focusId = focusElement?.closest<HTMLElement>('[data-block-id]')?.dataset.blockId ?? block.id;
      const index = source.findIndex((item) => item.id === focusId);
      const direction = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1;
      const length = (block.content ?? []).reduce((count, run) => count + run.text.length, 0);
      const crosses =
        ['ArrowUp', 'ArrowDown'].includes(event.key) ||
        (direction < 0 ? position?.[0] === 0 : position?.[1] === length);
      const target = crosses && source[index + direction] && elementFor(source[index + direction].id);
      if (target && selection?.anchorNode) {
        event.preventDefault();
        const anchorNode = selection.anchorNode,
          anchorOffset = selection.anchorOffset;
        const targetPoint = direction < 0 ? (target.textContent?.length ?? 0) : 0;
        setCaret(target, targetPoint);
        const focusNode = selection.focusNode,
          focusOffset = selection.focusOffset;
        if (focusNode) selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
        syncSelection();
        return;
      }
    }

    if (!event.shiftKey && !mod && !event.altKey && position && position[0] === position[1]) {
      const index = valueRef.current.blocks.findIndex((item) => item.id === block.id);
      const previous = valueRef.current.blocks[index - 1],
        next = valueRef.current.blocks[index + 1];
      const backward = position[0] === 0 && ['ArrowLeft', 'ArrowUp'].includes(event.key);
      const forward = position[0] === text.length && ['ArrowRight', 'ArrowDown'].includes(event.key);
      if ((backward && previous) || (forward && next)) {
        event.preventDefault();
        focusBlock(backward ? previous.id : next.id, backward ? 99999 : 0);
        return;
      }
      if (
        event.key === 'Delete' &&
        position[0] === text.length &&
        next &&
        elementFor(next.id) &&
        !['code', 'markdown-source'].includes(next.type)
      ) {
        event.preventDefault();
        const items = [...valueRef.current.blocks];
        items.splice(index, 2, {
          ...block,
          content: normalizeRuns([...(block.content ?? []), ...(next.content ?? [])]),
        });
        commit({ blocks: items });
        focusBlock(block.id, text.length);
        return;
      }
    }
    if (event.key === 'Enter' && (['code', 'markdown-source'].includes(block.type) ? mod : !event.shiftKey)) {
      event.preventDefault();
      const current = readRuns(element),
        start = position?.[0] ?? current.map((run) => run.text.length).reduce((a, b) => a + b, 0),
        end = position?.[1] ?? start;
      if (current.every((run) => !run.text) && ['bullet', 'numbered', 'todo', 'quote'].includes(block.type)) {
        changeType('paragraph', block.id);
        return;
      }
      const [before, tail] = splitRuns(current, start),
        [, after] = splitRuns(tail, end - start);
      const newBlock = createRichTextBlock(
        block.type.startsWith('heading') || ['quote', 'code', 'markdown-source'].includes(block.type)
          ? 'paragraph'
          : block.type,
        after
      );
      const blocks = [...valueRef.current.blocks],
        index = blocks.findIndex((item) => item.id === block.id);
      if (block.indent) newBlock.indent = block.indent;
      blocks.splice(Math.max(0, index), 1, { ...block, content: before }, newBlock);
      commit({ blocks });
      setActiveId(newBlock.id);
      setSlash(null);
      focusBlock(newBlock.id);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const current = readRuns(element),
        start = position?.[0] ?? current.reduce((length, run) => length + run.text.length, 0),
        end = position?.[1] ?? start;
      const [before, tail] = splitRuns(current, start),
        [, after] = splitRuns(tail, end - start);
      const content = normalizeRuns([...before, { text: '\n' }, ...after]);
      writeRuns(element, content);
      setCaret(element, start + 1);
      replace(block.id, (item) => ({ ...item, content }));
      return;
    }
    if (event.key === 'Backspace' && position?.[0] === 0 && position[1] === 0 && block.type === 'paragraph' && text) {
      const items = [...valueRef.current.blocks],
        index = items.findIndex((item) => item.id === block.id),
        previous = items[index - 1];
      if (previous && elementFor(previous.id) && !['code', 'markdown-source'].includes(previous.type)) {
        event.preventDefault();
        const offset = (previous.content ?? []).reduce((n, run) => n + run.text.length, 0);
        items.splice(index - 1, 2, {
          ...previous,
          content: normalizeRuns([...(previous.content ?? []), ...(block.content ?? [])]),
        });
        commit({ blocks: items });
        focusBlock(previous.id, offset);
        return;
      }
    }
    if (event.key === 'Backspace' && position?.[0] === 0 && position[1] === 0 && !readRuns(element).length) {
      if (block.type !== 'paragraph') {
        event.preventDefault();
        changeType('paragraph', block.id);
      } else if (valueRef.current.blocks.length > 1) {
        event.preventDefault();
        remove(block.id);
      }
    }
  };
  const blocks = value.blocks.length ? value.blocks : [emptyBlock.current];
  const counts = new Map<number, number>();
  const listNumbers = blocks.map((block) => {
    const level = block.indent ?? 0;
    for (const depth of counts.keys()) if (depth > level) counts.delete(depth);
    if (block.type !== 'numbered') {
      counts.delete(level);
      return undefined;
    }
    const number = (counts.get(level) ?? 0) + 1;
    counts.set(level, number);
    return number;
  });
  const editingInline = blocks
    .find((block) => block.id === inlineEdit?.blockId)
    ?.content?.find((run) => run.inline?.id === inlineEdit?.inlineId)?.inline;
  const menuBlock = blocks.find((block) => block.id === menuId),
    menuIndex = blocks.findIndex((block) => block.id === menuId);
  const menuItems: CascadingMenuItem[] = [];
  if (menuBlock) {
    const typeGroup = t('Тип блока', 'Block type');
    const formatGroup =
      savedSelection.current?.id === menuId && savedSelection.current.start !== savedSelection.current.end
        ? t('Формат выделения', 'Selection format')
        : t('Формат блока', 'Block format');
    const actions = t('Действия', 'Actions');
    const textTypes = ['paragraph', 'heading1', 'heading2', 'heading3', 'heading4', 'heading5', 'heading6'];
    const listTypes = ['bullet', 'numbered', 'todo'];
    const typeItem = (p: RichTextPreset): CascadingMenuItem => ({
      id: p.type,
      label: p.label,
      icon: richTextBlockIcon(p.type, p.icon),
      checked: p.type === menuBlock.type,
      onSelect: () => changeType(p.type, menuBlock.id),
    });
    const setStyle = (style: Partial<RichTextBlock>) => replace(menuBlock.id, (block) => ({ ...block, ...style }));
    const copyBlock = async (cut = false) => {
      try {
        await navigator.clipboard.writeText(richTextToMarkdown({ blocks: [menuBlock] }));
        if (cut && writable.current && valueRef.current.blocks.find((block) => block.id === menuBlock.id) === menuBlock)
          remove(menuBlock.id);
      } catch {
        setAnnouncement(t('Не удалось скопировать блок', 'Could not copy block'));
      }
    };
    const range = savedSelection.current;
    const blockRuns = menuBlock.content ?? [];
    const formatRuns =
      range?.id === menuBlock.id && range.start !== range.end
        ? sliceRichTextRuns(blockRuns, range.start, range.end)
        : blockRuns;
    const textShape = [...textTypes, ...listTypes, 'quote'].includes(menuBlock.type);
    const customType = presets.some((preset) => preset.type === menuBlock.type);
    const codeShape = menuBlock.type === 'code',
      calloutShape = menuBlock.type === 'callout' && !customType;
    const convertible = textShape || codeShape || calloutShape || customType;
    const children =
      calloutShape &&
      menuBlock.data &&
      typeof menuBlock.data === 'object' &&
      !Array.isArray(menuBlock.data) &&
      Array.isArray(menuBlock.data.children)
        ? (menuBlock.data.children as unknown as RichTextBlock[])
        : [];
    const simpleCallout = children.every((child) => [...textTypes, ...listTypes].includes(child.type));
    if (convertible) {
      const turnTypes = [
        ...textTypes,
        ...listTypes,
        ...(calloutShape ? [] : ['code', 'quote']),
        ...(codeShape ? [] : ['callout']),
      ];
      const turnPresets = turnTypes.flatMap((type) => allPresets.find((preset) => preset.type === type) ?? []);
      for (const preset of presets) {
        if (!calloutShape && !turnPresets.some((item) => item.type === preset.type)) turnPresets.push(preset);
      }
      const turnCallout = (type: string) => {
        if (type === 'callout') {
          if (children.length) {
            const index = valueRef.current.blocks.findIndex((block) => block.id === menuBlock.id);
            if (index < 0) return;
            const next = [...valueRef.current.blocks];
            next.splice(index, 1, ...children);
            commit({ blocks: next });
            requestAnimationFrame(() => focusBlock(children[0].id));
          } else {
            replace(menuBlock.id, (block) => ({ ...block, type: 'paragraph', data: undefined }));
            requestAnimationFrame(() => focusBlock(menuBlock.id));
          }
          return;
        }
        replace(menuBlock.id, (block) => {
          const data = block.data && typeof block.data === 'object' && !Array.isArray(block.data) ? block.data : {};
          const nested = children.length
            ? children.map((child) =>
                child.type === type ? child : { ...child, type, data: type === 'todo' ? { checked: false } : undefined }
              )
            : [createRichTextBlock(type, block.content ?? [])];
          return { ...block, content: [], data: { ...data, children: nested as unknown as RichTextJson } };
        });
      };
      menuItems.push(
        ...turnPresets.map((preset): CascadingMenuItem => {
          const checked =
            calloutShape && preset.type !== 'callout'
              ? children.length > 0 && children.every((child) => child.type === preset.type)
              : preset.type === menuBlock.type;
          return {
            ...typeItem(preset),
            group: typeGroup,
            presentation: 'icon',
            checked,
            disabled: calloutShape && preset.type !== 'callout' && !simpleCallout,
            onSelect: () => (calloutShape ? turnCallout(preset.type) : changeType(preset.type, menuBlock.id)),
          };
        })
      );
    }
    menuItems.push({
      id: 'layout',
      group: formatGroup,
      label: t('Выравнивание и отступ', 'Alignment and indent'),
      icon: AlignLeft,
      children: richTextLayoutItems(
        t,
        menuBlock.align ?? 'left',
        (menuBlock.indent ?? 0) < 8,
        (menuBlock.indent ?? 0) > 0,
        (align) => setStyle({ align }),
        (delta) => setStyle({ indent: Math.min(8, Math.max(0, (menuBlock.indent ?? 0) + delta)) })
      ),
    });
    if (textShape)
      menuItems.push({
        id: 'colors',
        group: formatGroup,
        label: t('Цвета', 'Colors'),
        icon: Palette,
        children: richTextColorItems(
          t,
          { color: menuBlock.color, background: menuBlock.background },
          (field, hue) => setStyle({ [field]: hue }),
          () => setStyle({ color: undefined, background: undefined })
        ),
      });
    if (textShape || codeShape)
      menuItems.push({
        id: 'format',
        group: formatGroup,
        label: t('Формат', 'Format'),
        icon: Bold,
        children: [
          { id: 'bold', label: t('Полужирный', 'Bold'), icon: Bold },
          { id: 'italic', label: t('Курсив', 'Italic'), icon: Italic },
          { id: 'underline', label: t('Подчёркнутый', 'Underline'), icon: Underline },
          { id: 'strike', label: t('Зачёркнутый', 'Strikethrough'), icon: Strikethrough },
          { id: 'code', label: t('Строчный код', 'Inline code'), icon: Code2 },
        ].map((item) => ({
          ...item,
          presentation: 'icon' as const,
          group: t('Начертание', 'Text style'),
          keepOpen: true,
          checkRole: 'checkbox' as const,
          checked: formatRuns.length > 0 && formatRuns.every((run) => run.marks?.includes(item.id as RichTextMark)),
          disabled: !elementFor(menuBlock.id) || codeShape || !menuBlock.content?.length,
          onSelect: () => formatBlock(menuBlock.id, item.id as RichTextMark),
        })),
      });
    if (codeShape)
      menuItems.push({
        id: 'caption',
        group: formatGroup,
        label: t('Подпись к коду', 'Code caption'),
        onSelect: () => setCaptionId(menuBlock.id),
      });
    menuItems.push(
      {
        id: 'cut',
        group: actions,
        label: t('Вырезать', 'Cut'),
        icon: Scissors,
        onSelect: () => {
          void copyBlock(true);
        },
      },
      {
        id: 'copy',
        group: actions,
        label: t('Копировать', 'Copy'),
        icon: Copy,
        onSelect: () => {
          void copyBlock();
        },
      },
      {
        id: 'remove',
        group: actions,
        label: t('Удалить блок', 'Delete block'),
        icon: Trash2,
        danger: true,
        onSelect: () => remove(menuBlock.id),
      },
      ...(menuBlock.type === 'table'
        ? (() => {
            const data =
              menuBlock.data && typeof menuBlock.data === 'object' && !Array.isArray(menuBlock.data)
                ? menuBlock.data
                : {};
            const group = t('Таблица', 'Table');
            const updateTable = (patch: Record<string, RichTextJson>) =>
              replace(menuBlock.id, (block) => ({
                ...block,
                data: {
                  ...(block.data && typeof block.data === 'object' && !Array.isArray(block.data) ? block.data : {}),
                  ...patch,
                },
              }));
            const rows = normalizeRichTextTableRows(data.rows),
              count = rows[0].length;
            const widths = Array.from({ length: count }, (_, i) =>
              Array.isArray(data.widths) && typeof data.widths[i] === 'number'
                ? Math.max(50, Math.min(1200, data.widths[i] as number))
                : 140
            );
            const width = Math.round(widths.reduce((sum, item) => sum + item, 0) / count);
            return [
              {
                id: 'table-header',
                group,
                label: t('Строка заголовков', 'Header row'),
                icon: 'table' as const,
                checked: data.header !== false,
                checkRole: 'checkbox' as const,
                keepOpen: true,
                onSelect: () => updateTable({ header: data.header === false }),
              },
              {
                id: 'table-header-column',
                group,
                label: t('Столбец заголовков', 'Header column'),
                icon: 'table' as const,
                checked: data.headerColumn === true,
                checkRole: 'checkbox' as const,
                keepOpen: true,
                onSelect: () => updateTable({ headerColumn: data.headerColumn !== true }),
              },
              {
                id: 'table-distribute',
                group,
                label: t('Выровнять ширину столбцов', 'Distribute column widths'),
                icon: 'sliders' as const,
                keepOpen: true,
                onSelect: () => updateTable({ widths: Array(count).fill(width) }),
              },
            ];
          })()
        : []),
      {
        id: 'below',
        group: t('Добавление', 'Insert'),
        label: t('Добавить ниже', 'Insert below'),
        icon: Plus,
        children: richTextInsertionItems(allPresets, t, (type) => insert(menuBlock.id, type)),
      },
      {
        id: 'duplicate',
        group: t('Другие действия', 'More actions'),
        presentation: 'icon',
        label: t('Дублировать', 'Duplicate'),
        icon: CopyPlus,
        onSelect: () => {
          const next = [...valueRef.current.blocks],
            copy = duplicateRichTextBlock(menuBlock, () => createRichTextBlock().id);
          next.splice(menuIndex + 1, 0, copy);
          commit({ blocks: next });
          focusBlock(copy.id);
        },
      },
      {
        id: 'up',
        group: t('Другие действия', 'More actions'),
        presentation: 'icon',
        label: t('Переместить вверх', 'Move up'),
        icon: ArrowUp,
        disabled: menuIndex === 0 || Boolean(titleId && (menuBlock.id === titleId || menuIndex === 1)),
        onSelect: () => move(menuBlock.id, -1, true),
      },
      {
        id: 'down',
        group: t('Другие действия', 'More actions'),
        presentation: 'icon',
        label: t('Переместить вниз', 'Move down'),
        icon: ArrowDown,
        disabled: menuIndex === blocks.length - 1 || menuBlock.id === titleId,
        onSelect: () => move(menuBlock.id, 1, true),
      }
    );
  }
  return (
    <DragRootContext.Provider value={dragRoot}>
      <InlineOptions.Provider value={{ ...blockOptions, resolveAssetUrl }}>
        <section
          ref={editorRoot}
          className={`cap-rich-editor${uiVariant === 'context' ? ' cap-markdown-v2' : ''}${className ? ` ${className}` : ''}`}
          data-rich-editor={uid}
          data-layout={layout === 'inline' ? layout : undefined}
          data-rail-root={!parentDragRoot || undefined}
          data-disabled={disabled || undefined}
          data-rail-typing={railTyping || undefined}
          data-rail-pointer={railPointer || undefined}
          data-rail-suspended={slash !== null || Boolean(dragView) || undefined}
          aria-label={label}
          onInputCapture={() => setRailTyping(true)}
          onPointerMoveCapture={() => {
            setRailTyping(false);
            setRailPointer(true);
          }}
          onDragOver={(event) => {
            if (
              editable &&
              event.dataTransfer.types.includes('Files') &&
              (event.target as Element).closest('[data-rich-editor]') === editorRoot.current
            )
              event.preventDefault();
          }}
          onDrop={(event) => {
            if (
              !editable ||
              !event.dataTransfer.files.length ||
              (event.target as Element).closest('[data-rich-editor]') !== editorRoot.current
            )
              return;
            event.preventDefault();
            const id = (event.target as Element).closest<HTMLElement>('[data-block-id]')?.dataset.blockId;
            void insertFiles(Array.from(event.dataTransfer.files), id);
          }}
          onClick={(event) => {
            const target = (event.target as Element).closest<HTMLElement>('[data-inline-id]');
            const id = target?.closest<HTMLElement>('[data-block-id]')?.dataset.blockId;
            if (
              !disabled &&
              id &&
              target?.dataset.inlineId &&
              target.closest('[data-rich-editor]') === editorRoot.current
            )
              setInlineEdit({ blockId: id, inlineId: target.dataset.inlineId });
          }}
          onKeyDownCapture={(event) => {
            setRailPointer(false);
            const el = event.target as HTMLElement;
            if (editable && el.dataset.inlineId && ['Enter', ' '].includes(event.key)) {
              event.preventDefault();
              el.click();
            }
          }}
          onPointerDownCapture={(event) => {
            const target = event.target as Element;
            if (target.closest('[data-rich-editor]') !== editorRoot.current) return;
            const block = target.closest<HTMLElement>('[contenteditable]')?.closest<HTMLElement>('[data-block-id]');
            const point =
              editable && event.button === 0 && block?.dataset.blockId
                ? caretAtPoint(event.clientX, event.clientY)
                : null;
            if (point && block?.dataset.blockId)
              pointerSelection.current = { pointerId: event.pointerId, ...point, blockId: block.dataset.blockId };
          }}
          onPointerMove={extendPointerSelection}
          onPointerUp={extendPointerSelection}
          onBeforeInput={(event) => {
            const native = event.nativeEvent as InputEvent;
            if (
              !native.isComposing &&
              (event.target as Element).closest('[contenteditable=true]') &&
              (event.target as Element).closest('[data-rich-editor]') === editorRoot.current &&
              multiSelection.current &&
              native.inputType?.startsWith('insert') &&
              native.data !== null
            ) {
              event.preventDefault();
              replaceMultiSelection(native.data);
            }
          }}
          onCopy={(event) => writeSelection(event)}
          onCut={(event) => writeSelection(event, true)}
          onBlurCapture={(event) => {
            const target = event.relatedTarget as Node | null;
            if (!event.currentTarget.contains(target) && !slashPanel.current?.contains(target)) setSlash(null);
          }}
        >
          {!parentDragRoot && !disabled && (
            <RichTextDocumentTools root={editorRoot} value={value} writable={editable} onChange={commit} />
          )}
          {showToolbar && uiVariant === 'classic' && (
            <div className="cap-rich-editor-tools">
              <FloatingActionBar
                label={`${label}: ${t('форматирование', 'formatting')}`}
                position="static"
                size={toolbarSize}
                rovingFocus={false}
              >
                <IconButton
                  label={t('Отменить', 'Undo')}
                  icon={Undo2}
                  variant="ghost"
                  size="sm"
                  disabled={!editable || !history.current.length}
                  onClick={undo}
                />
                <IconButton
                  label={t('Повторить', 'Redo')}
                  icon={Redo2}
                  variant="ghost"
                  size="sm"
                  disabled={!editable || !future.current.length}
                  onClick={redo}
                />
                <span className="cap-rich-editor-divider" aria-hidden="true" />
                <IconButton
                  label={t('Полужирный', 'Bold')}
                  icon={Bold}
                  variant="ghost"
                  size="sm"
                  disabled={!editable}
                  onMouseDown={preserveSelection}
                  onClick={() => format('bold')}
                />
                <IconButton
                  label={t('Курсив', 'Italic')}
                  icon={Italic}
                  variant="ghost"
                  size="sm"
                  disabled={!editable}
                  onMouseDown={preserveSelection}
                  onClick={() => format('italic')}
                />
                <IconButton
                  label={t('Зачёркнутый', 'Strikethrough')}
                  icon={Strikethrough}
                  variant="ghost"
                  size="sm"
                  disabled={!editable}
                  onMouseDown={preserveSelection}
                  onClick={() => format('strike')}
                />
                <IconButton
                  label={t('Строчный код', 'Inline code')}
                  icon={Code2}
                  variant="ghost"
                  size="sm"
                  disabled={!editable}
                  onMouseDown={preserveSelection}
                  onClick={() => format('code')}
                />
                <span className="cap-rich-editor-divider" aria-hidden="true" />
                <IconButton
                  label={t('Новый блок', 'New block')}
                  icon={Plus}
                  variant="ghost"
                  size="sm"
                  disabled={!editable}
                  onClick={() => insert(active?.id ?? null)}
                />
              </FloatingActionBar>
            </div>
          )}
          <span className="cap-sr-only" id={`${uid}-handle-help`}>
            {t(
              'Перетащите для перемещения. Нажмите для меню. Alt+↑/↓ перемещает блок, Escape отменяет перетаскивание.',
              'Drag to move. Click for menu. Alt+↑/↓ moves the block, Escape cancels dragging.'
            )}
          </span>
          <span className="cap-sr-only" role="status" aria-live="polite">
            {announcement}
          </span>
          <div
            className="cap-rich-editor-document"
            data-revision={revision}
            data-dragging={Boolean(dragView) || undefined}
          >
            {blocks.map((block, index) => {
              const preset = allPresets.find((item) => item.type === block.type);
              const custom =
                block.type === 'quote' && (block.data as { children?: unknown })?.children
                  ? (context: Parameters<NonNullable<RichTextPreset['render']>>[0]) => (
                      <RichTextBlockView
                        context={context}
                        options={{
                          ...blockOptions,
                          renderEditor: (props) => (
                            <RichTextEditor
                              {...props}
                              uiVariant={uiVariant}
                              presets={presets}
                              blockOptions={blockOptions}
                              resolveAssetUrl={resolveAssetUrl}
                              showBlockStyle={showBlockStyle}
                            />
                          ),
                        }}
                      />
                    )
                  : preset?.render;
              const sourceBlock = ['code', 'markdown-source'].includes(block.type);
              const emptyRail = isEmptyRichTextParagraph(block);
              const codeText = (block.content ?? []).map((run) => run.text).join('');
              const codeData = block.data as
                | {
                    codeLanguage?: string;
                    wrap?: boolean;
                    caption?: string;
                    lineNumbers?: boolean;
                    collapsed?: boolean;
                  }
                | undefined;
              const rawLanguage = codeData?.codeLanguage ?? block.markdown?.language ?? 'text';
              const editor = (
                <Editable
                  block={block}
                  listNumber={listNumbers[index]}
                  label={`${label}, ${t('блок', 'block')} ${index + 1}`}
                  placeholder={
                    index === 0
                      ? (placeholder ?? t('Начните писать или введите /', 'Start writing or type /'))
                      : t('Введите / для выбора блока', 'Type / to choose a block')
                  }
                  disabled={disabled}
                  readOnly={readOnly}
                  slashListId={slash !== null && activeId === block.id ? `${uid}-slash` : undefined}
                  activeOptionId={
                    slash !== null && activeId === block.id && filtered.length
                      ? `${uid}-slash-${Math.min(slashIndex, filtered.length - 1)}`
                      : undefined
                  }
                  onInput={(element, event) => {
                    const runs = readRuns(element);
                    const content = sourceBlock ? [{ text: runs.map((run) => run.text).join('') }] : runs;
                    const text = content.map((run) => run.text).join('');
                    const caret = offsets(element)?.[0] ?? text.length;
                    const typed = !event.inputType || event.inputType === 'insertText';
                    const shortcut =
                      typed && !sourceBlock && !event.isComposing
                        ? applyRichTextInlineShortcut(content, caret, {
                            blockType: block.type,
                            inlineId:
                              text[caret - 1] === '$' || text.slice(0, caret).endsWith('$ ')
                                ? createRichTextBlock().id
                                : undefined,
                          })
                        : null;
                    replace(block.id, (current) => ({ ...current, content }), block.id);
                    if (shortcut) {
                      replace(block.id, (current) => ({ ...current, content: shortcut.content }));
                      setCaret(element, shortcut.caret);
                    }
                    const query =
                      !sourceBlock &&
                      !shortcut &&
                      !event.isComposing &&
                      text.slice(0, caret).match(/(?:^|\s)\/([^/\s]{0,64})$/);
                    setActiveId(block.id);
                    setSlash(query ? query[1] : null);
                    setSlashIndex(0);
                  }}
                  onKeyDown={(event) => keydown(event, block)}
                  onPaste={paste}
                  onFocus={(element) => {
                    slashAnchor.current = element;
                    setActiveId(block.id);
                  }}
                />
              );
              return (
                <div
                  className="cap-rich-editor-row"
                  data-show-style={showBlockStyle || undefined}
                  data-document-title={block.id === titleId || undefined}
                  data-editable={editable || undefined}
                  data-rail-contained={railContained || undefined}
                  onKeyDown={(event) => {
                    if (
                      !editable ||
                      (event.target as Element).closest('[data-rich-editor]') !== editorRoot.current ||
                      !(event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))
                    )
                      return;
                    const action = handleFor(block.id);
                    if (!action) return;
                    event.preventDefault();
                    savedSelection.current = captureSelection();
                    menuAnchor.current = action;
                    setMenuPoint(undefined);
                    setActiveId(block.id);
                    setMenuId(block.id);
                    setSlash(null);
                  }}
                  style={{
                    paddingInlineStart: block.indent
                      ? `min(${Math.min(8, Math.max(0, block.indent))}em, 30%)`
                      : undefined,
                  }}
                  onContextMenu={(event) => {
                    if (!editable || (event.target as Element).closest('[data-rich-editor]') !== editorRoot.current)
                      return;
                    const handle = handleFor(block.id);
                    if (!handle) return;
                    event.preventDefault();
                    savedSelection.current = captureSelection();
                    menuAnchor.current = handle;
                    setMenuPoint({ x: event.clientX, y: event.clientY });
                    setActiveId(block.id);
                    setMenuId(block.id);
                    setSlash(null);
                  }}
                  data-block-id={block.id}
                  data-block-type={block.type}
                  data-selected={selectedIds.includes(block.id) || undefined}
                  data-dragging={dragView?.id === block.id || undefined}
                  data-menu-open={menuId === block.id || emptyPicker?.id === block.id || undefined}
                  key={block.id}
                >
                  {editable && (
                    <div className="cap-rich-editor-row-actions">
                      <ExplicitTooltipContext.Provider value={layout === 'inline' || explicitTooltip}>
                        <Button
                          className={`cap-rich-editor-block-action cap-rich-editor-rail${block.id === titleId ? ' cap-rich-editor-title-action' : emptyRail ? ' cap-rich-editor-add-action' : ' cap-rich-editor-handle'}`}
                          data-rich-block-actions="true"
                          data-compound={(showBlockStyle && !emptyRail && block.id !== titleId) || undefined}
                          aria-label={`${emptyRail ? t('Добавить блок', 'Add block') : t('Действия с блоком', 'Block actions')} ${index + 1}`}
                          size="xs"
                          variant="ghost"
                          aria-describedby={
                            [
                              showBlockStyle && !emptyRail && block.id !== titleId
                                ? `${uid}-block-type-${index}`
                                : undefined,
                              block.id === titleId || emptyRail ? undefined : `${uid}-handle-help`,
                            ]
                              .filter(Boolean)
                              .join(' ') || undefined
                          }
                          aria-haspopup="menu"
                          aria-expanded={emptyRail ? emptyPicker?.id === block.id : menuId === block.id}
                          aria-controls={
                            emptyRail && emptyPicker?.id === block.id
                              ? `${uid}-empty-picker`
                              : menuId === block.id
                                ? `${uid}-block-menu`
                                : undefined
                          }
                          onPointerDown={(event) => {
                            if (event.button !== 0 || event.isPrimary === false) return;
                            if (emptyRail) {
                              event.preventDefault();
                              suppressClick.current = true;
                              openEmptyBlockPicker(block.id, event.currentTarget);
                              return;
                            }
                            if (block.id === titleId) return;
                            const live = captureSelection();
                            const selection =
                              menuId === block.id &&
                              savedSelection.current?.id === block.id &&
                              (!live || live.start === live.end)
                                ? savedSelection.current
                                : live;
                            savedSelection.current = selection;
                            event.preventDefault();
                            suppressClick.current = true;
                            setMenuPoint(undefined);
                            menuAnchor.current = event.currentTarget;
                            setActiveId(block.id);
                            setSlash(null);
                            setMenuId((current) => (current === block.id ? null : block.id));
                            drag.current = {
                              id: block.id,
                              pointerId: event.pointerId,
                              x: event.clientX,
                              y: event.clientY,
                              startX: event.clientX,
                              startY: event.clientY,
                              started: false,
                              beforeId: block.id,
                              selection,
                              handle: event.currentTarget,
                            };
                            event.currentTarget.setPointerCapture?.(event.pointerId);
                          }}
                          onPointerMove={(event) => {
                            const current = drag.current;
                            if (!current || current.pointerId !== event.pointerId) return;
                            current.x = event.clientX;
                            current.y = event.clientY;
                            if (
                              !current.started &&
                              (['touch', 'pen'].includes(event.pointerType)
                                ? Math.hypot(current.x - current.startX, current.y - current.startY) >= 6
                                : Math.hypot(current.x - current.startX, current.y - current.startY) > 2)
                            ) {
                              current.started = true;
                              setMenuId(null);
                              setSlash(null);
                              setAnnouncement(
                                t('Перемещение блока. Escape — отмена.', 'Moving block. Escape cancels.')
                              );
                            }
                            updateDrag();
                          }}
                          onPointerUp={(event) => {
                            if (drag.current?.pointerId === event.pointerId) finishDrag();
                          }}
                          onPointerCancel={() => finishDrag(true)}
                          onLostPointerCapture={() => finishDrag(true)}
                          onClick={(event) => {
                            if (suppressClick.current && event.detail !== 0) {
                              suppressClick.current = false;
                              return;
                            }
                            if (emptyRail) {
                              openEmptyBlockPicker(block.id, event.currentTarget);
                              return;
                            }
                            savedSelection.current = captureSelection() ?? savedSelection.current;
                            setMenuPoint(undefined);
                            menuAnchor.current = event.currentTarget;
                            setActiveId(block.id);
                            setSlash(null);
                            setMenuId((current) => (current === block.id ? null : block.id));
                          }}
                          onKeyDown={(event) => {
                            if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key)) {
                              event.preventDefault();
                              move(block.id, event.key === 'ArrowUp' ? -1 : 1, true);
                            } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
                              event.preventDefault();
                              if (emptyRail) {
                                openEmptyBlockPicker(block.id, event.currentTarget);
                                return;
                              }
                              savedSelection.current = captureSelection();
                              setMenuPoint(undefined);
                              menuAnchor.current = event.currentTarget;
                              setActiveId(block.id);
                              setSlash(null);
                              setMenuId(block.id);
                            }
                          }}
                        >
                          {showBlockStyle && !emptyRail && block.id !== titleId && (
                            <span
                              id={`${uid}-block-type-${index}`}
                              className="cap-rich-editor-type-icon"
                              role="img"
                              aria-label={preset?.label ?? block.type}
                              title={preset?.label ?? block.type}
                              data-accent={richTextBlockIconAccent(block.type)}
                            >
                              <Icon name={richTextBlockIcon(block.type, preset?.icon)} size={14} />
                            </span>
                          )}
                          <Icon name={block.id === titleId ? Ellipsis : emptyRail ? Plus : GripVertical} size={14} />
                        </Button>
                      </ExplicitTooltipContext.Provider>
                    </div>
                  )}
                  <div
                    className="cap-rich-editor-block"
                    style={{ textAlign: block.align }}
                    data-block-align={block.align}
                    data-block-background={block.background}
                    data-block-color={block.color}
                  >
                    {block.background && (
                      <span className="cap-rich-editor-backdrop" aria-hidden="true" data-accent={block.background} />
                    )}
                    {custom ? (
                      custom({
                        block,
                        disabled,
                        readOnly,
                        editor,
                        onContentChange: (content) =>
                          editable && replace(block.id, (current) => ({ ...current, content })),
                        onDataChange: (data) => editable && replace(block.id, (current) => ({ ...current, data })),
                      })
                    ) : sourceBlock ? (
                      <RichTextCode
                        source={codeText}
                        language={rawLanguage}
                        sourceOnly={block.type === 'markdown-source'}
                        disabled={disabled}
                        readOnly={readOnly}
                        wrap={codeData?.wrap}
                        lineNumbers={codeData?.lineNumbers}
                        collapsed={codeData?.collapsed}
                        caption={codeData?.caption}
                        onEditCaption={() => setCaptionId(block.id)}
                        onWrapChange={(wrap) =>
                          editable && replace(block.id, (current) => ({ ...current, data: { ...codeData, wrap } }))
                        }
                        onLineNumbersChange={(lineNumbers) =>
                          editable &&
                          replace(block.id, (current) => ({ ...current, data: { ...codeData, lineNumbers } }))
                        }
                        onCollapsedChange={(collapsed) =>
                          editable && replace(block.id, (current) => ({ ...current, data: { ...codeData, collapsed } }))
                        }
                        onLanguageChange={(codeLanguage) =>
                          editable &&
                          replace(block.id, (current) => ({ ...current, data: { ...codeData, codeLanguage } }))
                        }
                        editor={editable ? editor : undefined}
                      />
                    ) : (
                      editor
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {captionId && editable && (
            <Dialog
              open
              title={t('Подпись к коду', 'Code caption')}
              onOpenChange={(open) => {
                if (!open) setCaptionId(null);
              }}
            >
              <Input
                label={t('Подпись', 'Caption')}
                value={String(
                  (blocks.find((block) => block.id === captionId)?.data as { caption?: string })?.caption ?? ''
                )}
                onChange={(event) =>
                  replace(captionId, (current) => ({
                    ...current,
                    data: { ...(current.data as object), caption: event.target.value },
                  }))
                }
              />
            </Dialog>
          )}
          {editingInline && inlineEdit && (
            <Dialog
              open={!disabled}
              onOpenChange={(open) => {
                if (!open) setInlineEdit(null);
              }}
              title={allPresets.find((p) => p.type === editingInline.type)?.label ?? editingInline.type}
            >
              {(editingInline.type === 'reminder'
                ? (context: Parameters<NonNullable<RichTextPreset['render']>>[0]) => (
                    <RichTextBlockView context={context} options={{ ...blockOptions, scheduleReminders: false }} />
                  )
                : allPresets.find((p) => p.type === editingInline.type)?.render)?.({
                block: { ...editingInline, content: [] },
                disabled,
                readOnly,
                editor: null,
                onContentChange: () => {},
                onDataChange: (data) => {
                  if (editable)
                    replace(inlineEdit.blockId, (block) => ({
                      ...block,
                      content: block.content?.map((run) =>
                        run.inline?.id === editingInline.id ? { ...run, inline: { ...editingInline, data } } : run
                      ),
                    }));
                },
              })}
            </Dialog>
          )}
          {editable && linkEdit && (
            <Dialog
              open
              title={t('Ссылка', 'Link')}
              onOpenChange={(open) => {
                if (!open) setLinkEdit(null);
              }}
            >
              <form
                className="cap-rich-editor-link-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const url = richTextSafeLink(linkEdit.url);
                  if (!url) return;
                  const label = linkEdit.text || url;
                  replace(linkEdit.id, (block) => {
                    const [left, tail] = splitRuns(block.content ?? [], linkEdit.start),
                      [middle, right] = splitRuns(tail, linkEdit.end - linkEdit.start);
                    const linked =
                      middle.map((run) => run.text).join('') === label
                        ? middle.map((run) => ({ ...run, link: url }))
                        : [{ text: label, link: url }];
                    return { ...block, content: normalizeRuns([...left, ...linked, ...right]) };
                  });
                  setLinkEdit(null);
                  requestAnimationFrame(() => focusBlock(linkEdit.id, linkEdit.start + label.length));
                }}
              >
                <Input
                  label={t('Текст ссылки', 'Link text')}
                  value={linkEdit.text}
                  onChange={(event) => setLinkEdit({ ...linkEdit, text: event.target.value })}
                />
                <Input
                  label={t('Адрес ссылки', 'Link URL')}
                  value={linkEdit.url}
                  onChange={(event) => setLinkEdit({ ...linkEdit, url: event.target.value })}
                />
                <Button type="submit" disabled={!richTextSafeLink(linkEdit.url)}>
                  {t('Применить', 'Apply')}
                </Button>
              </form>
            </Dialog>
          )}
          <SlashMenuOverlay
            anchor={slashAnchor}
            panel={slashPanel}
            open={slash !== null && Boolean(activeId)}
            id={`${uid}-slash`}
            options={slash === null ? [] : filtered}
            activeIndex={slashIndex}
            onSelect={(type) => {
              if (activeId) changeType(type, activeId, true);
            }}
            onClose={() => setSlash(null)}
          />
          <CascadingMenu
            id={`${uid}-empty-picker`}
            anchorRef={emptyPickerAnchor}
            placement="right-start"
            anchorGap={4}
            open={Boolean(emptyTarget) && editable}
            translucent
            label={t('Вставить блок', 'Insert block')}
            items={emptyTarget ? richTextInsertionItems(allPresets, t, chooseEmptyBlock) : []}
            onOpenChange={(open) => {
              if (!open) setEmptyPicker(null);
            }}
          />
          <CascadingMenu
            anchorRef={menuAnchor}
            placement="right-start"
            anchorGap={4}
            point={menuPoint}
            translucent
            open={Boolean(menuId) && editable}
            id={`${uid}-block-menu`}
            label={t('Действия с блоком', 'Block actions')}
            items={menuItems}
            onOpenChange={(open) => {
              if (!open) setMenuId(null);
            }}
          />
          {selectionToolbarOpen && selectionToolbar && (
            <>
              <span
                ref={selectionAnchor}
                className="cap-rich-editor-selection-anchor"
                aria-hidden="true"
                style={{ left: selectionToolbar.left, top: selectionToolbar.top }}
              />
              <OverlayPortal anchor={selectionAnchor} panel={selectionPanel}>
                <div
                  ref={selectionPanel}
                  className={`cap-rich-editor-selection-toolbar${uiVariant === 'context' ? ' cap-markdown-v2-overlay' : ''}`}
                  data-state="open"
                  style={selectionPosition}
                  {...selectionScope}
                >
                  {uiVariant === 'context' ? (
                    <ContextToolbar
                      toolbarSize={toolbarSize}
                      attributes={selectedAttributes}
                      selectedMarks={selectedMarks}
                      presets={allPresets.filter((p) =>
                        [
                          'paragraph',
                          'heading1',
                          'heading2',
                          'heading3',
                          'heading4',
                          'heading5',
                          'heading6',
                          'quote',
                          'code',
                          'bullet',
                          'numbered',
                          'todo',
                          'callout',
                        ].includes(p.type)
                      )}
                      alignment={
                        layoutBlocks.every((block) => (block.align ?? 'left') === (layoutBlocks[0]?.align ?? 'left'))
                          ? (layoutBlocks[0]?.align ?? 'left')
                          : undefined
                      }
                      canIndent={layoutBlocks.some((block) => (block.indent ?? 0) < 8)}
                      canOutdent={layoutBlocks.some((block) => (block.indent ?? 0) > 0)}
                      onAlign={(align) => changeSelectionLayout((block) => ({ ...block, align }))}
                      onIndent={(delta) =>
                        changeSelectionLayout((block) => ({
                          ...block,
                          indent: Math.min(8, Math.max(0, (block.indent ?? 0) + delta)),
                        }))
                      }
                      blockType={active?.type ?? 'paragraph'}
                      onType={(type) => {
                        const ids = multiSelection.current
                          ? selectedIds
                          : ([savedSelection.current?.id ?? active?.id].filter(Boolean) as string[]);
                        if (ids.length === 1) changeType(type, ids[0]);
                        else if (type === 'quote') {
                          const wrapped = wrapRichTextQuote(valueRef.current.blocks, ids, createRichTextBlock().id);
                          if (wrapped) {
                            commit({ blocks: wrapped });
                            multiSelection.current = null;
                            setSelectedIds([]);
                            setSelectionToolbar(null);
                            requestAnimationFrame(() => {
                              const row = Array.from(
                                editorRoot.current?.querySelectorAll<HTMLElement>('[data-block-id]') ?? []
                              ).find((item) => item.dataset.blockId === ids[0]);
                              row?.querySelector<HTMLElement>('[contenteditable=true]')?.focus({ preventScroll: true });
                            });
                          }
                        } else
                          commit({
                            blocks: valueRef.current.blocks.map((block) =>
                              ids.includes(block.id) ? { ...block, type } : block
                            ),
                          });
                      }}
                      onMark={format}
                      onAttribute={(key, val) =>
                        editSelected((run) =>
                          key === 'clear'
                            ? { text: run.text, ...(run.inline ? { inline: run.inline } : {}) }
                            : key === 'clearColors'
                              ? { ...run, color: undefined, highlight: undefined }
                              : { ...run, [key]: val || undefined }
                        )
                      }
                      onTable={(rows, columns) => {
                        const block = {
                          ...createRichTextBlock('table'),
                          data: { rows: Array.from({ length: rows }, () => Array(columns).fill('')) },
                        };
                        const blocks = [...valueRef.current.blocks];
                        blocks.splice(Math.max(0, blocks.findIndex((b) => b.id === active?.id) + 1), 0, block);
                        commit({ blocks });
                        setSelectionToolbar(null);
                      }}
                      onComment={
                        onCommentRequest
                          ? () => onCommentRequest(multiSelectionText() ?? window.getSelection()?.toString() ?? '')
                          : undefined
                      }
                    />
                  ) : (
                    <FloatingActionBar
                      label={`${label}: ${t('выделенный текст', 'selected text')}`}
                      position="static"
                      size={toolbarSize}
                      rovingFocus={false}
                    >
                      <IconButton
                        label={t('Полужирный', 'Bold')}
                        icon={Bold}
                        variant="ghost"
                        size="sm"
                        onMouseDown={preserveSelection}
                        onClick={() => format('bold')}
                      />
                      <IconButton
                        label={t('Курсив', 'Italic')}
                        icon={Italic}
                        variant="ghost"
                        size="sm"
                        onMouseDown={preserveSelection}
                        onClick={() => format('italic')}
                      />
                      <IconButton
                        label={t('Зачёркнутый', 'Strikethrough')}
                        icon={Strikethrough}
                        variant="ghost"
                        size="sm"
                        onMouseDown={preserveSelection}
                        onClick={() => format('strike')}
                      />
                      <IconButton
                        label={t('Строчный код', 'Inline code')}
                        icon={Code2}
                        variant="ghost"
                        size="sm"
                        onMouseDown={preserveSelection}
                        onClick={() => format('code')}
                      />
                    </FloatingActionBar>
                  )}
                </div>
              </OverlayPortal>
            </>
          )}
          {editable && uiVariant === 'classic' && (
            <div className="cap-rich-editor-footer">
              <Button
                variant="ghost"
                size="sm"
                leading={<Plus size={15} />}
                onClick={() => insert(blocks.at(-1)?.id ?? null)}
              >
                {t('Добавить блок', 'Add block')}
              </Button>
              <span className="cap-rich-editor-hint">
                {t('/ — тип блока · ⌘/Ctrl+B/I — формат', '/ — block type · ⌘/Ctrl+B/I — format')}
              </span>
            </div>
          )}
        </section>
      </InlineOptions.Provider>
    </DragRootContext.Provider>
  );
}
