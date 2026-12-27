import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, ListOrdered, Pencil } from 'lucide-react';
import { CodeBlock, highlightCode, type CodeLanguage } from './code-block.js';
import { Select } from './forms.js';
import { IconButton } from './primitives.js';
import { useTranslate } from './locale.js';

const languages = [
  ['text', 'Plain text'],
  ['js', 'JavaScript'],
  ['ts', 'TypeScript'],
  ['tsx', 'TSX'],
  ['json', 'JSON'],
  ['css', 'CSS'],
  ['bash', 'Bash'],
  ['python', 'Python'],
  ['rust', 'Rust'],
  ['go', 'Go'],
  ['java', 'Java'],
  ['cpp', 'C++'],
  ['c', 'C'],
  ['csharp', 'C#'],
  ['kotlin', 'Kotlin'],
  ['swift', 'Swift'],
  ['dart', 'Dart'],
  ['php', 'PHP'],
  ['ruby', 'Ruby'],
  ['lua', 'Lua'],
  ['sql', 'SQL'],
  ['yaml', 'YAML'],
  ['toml', 'TOML'],
  ['html', 'HTML'],
  ['xml', 'XML'],
  ['markdown', 'Markdown'],
  ['diff', 'Diff'],
  ['dockerfile', 'Dockerfile'],
  ['powershell', 'PowerShell'],
] as const;
const aliases: Record<string, string> = {
  'plain text': 'text',
  plaintext: 'text',
  javascript: 'js',
  typescript: 'ts',
  shell: 'bash',
  sh: 'bash',
  py: 'python',
  rs: 'rust',
  'c++': 'cpp',
  'c#': 'csharp',
  rb: 'ruby',
  yml: 'yaml',
  md: 'markdown',
  'objective-c': 'c',
  scss: 'css',
  coffeescript: 'js',
  htmlbars: 'html',
  django: 'html',
};
export const normalizeRichTextCodeLanguage = (language: string) =>
  aliases[language.toLowerCase()] ?? language.toLowerCase();
const commonKeywords = /* @__PURE__ */ new Set(
  /* @__PURE__ */ 'abstract as async await break case catch class const continue default defer delete do else enum export extends false final finally fn for from func function goto if impl import in interface is let loop match mod module mut namespace new nil none null of package private protected pub public raise readonly return self static struct super switch this throw trait true try type typeof use val var virtual void when where while with yield'.split(
    ' '
  )
);
const pythonKeywords = /* @__PURE__ */ new Set(
  /* @__PURE__ */ 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield'.split(
    ' '
  )
);
const sqlKeywords = /* @__PURE__ */ new Set(
  /* @__PURE__ */ 'select from where join inner outer left right on as and or not in is null insert into values update set delete create alter drop table view index group by order having limit offset distinct union all case when then else end asc desc primary key references begin commit rollback'.split(
    ' '
  )
);
/** Reuses CodeBlock tokens for its languages; extra Quiet languages use conservative escaped tokens. */
export function highlightRichTextCode(source: string, rawLanguage: string): ReactNode {
  const language = normalizeRichTextCodeLanguage(rawLanguage);
  if (['text', 'js', 'ts', 'tsx', 'json', 'css', 'bash'].includes(language))
    return highlightCode(source, language as CodeLanguage);
  if (!languages.some(([value]) => value === language)) return source;
  if (language === 'diff')
    return source.split(/(\n)/).map((line, index) =>
      line.startsWith('+') || line.startsWith('-') ? (
        <span
          key={index}
          className={line.startsWith('+') ? 'cap-code-string' : 'cap-code-keyword'}
          data-token={line.startsWith('+') ? 'string' : 'keyword'}
        >
          {line}
        </span>
      ) : (
        line
      )
    );
  const hashComments = ['python', 'ruby', 'bash', 'powershell', 'yaml', 'toml', 'dockerfile'].includes(language);
  const markup = ['html', 'xml'].includes(language),
    sql = language === 'sql',
    python = language === 'python';
  const matcher = new RegExp(
    `<!--(?:[\\s\\S]*?)-->|\\/\\*[\\s\\S]*?\\*\\/|${hashComments ? '#[^\\n]*|' : ''}${sql || language === 'lua' ? '--[^\\n]*|' : ''}\\/\\/[^\\n]*|"""[\\s\\S]*?"""|'''[\\s\\S]*?'''|"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|${markup ? '<\\/?[A-Za-z][\\w:-]*|' : ''}\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b|[A-Za-z_$][\\w$]*|[^\\w\\s]`,
    'g'
  );
  const output: ReactNode[] = [];
  let offset = 0,
    index = 0;
  for (const match of source.matchAll(matcher)) {
    const token = match[0],
      start = match.index!;
    if (start > offset) output.push(source.slice(offset, start));
    let kind: string | undefined;
    if (
      /^(?:\/\/|\/\*|<!--)/.test(token) ||
      (hashComments && token.startsWith('#')) ||
      ((sql || language === 'lua') && token.startsWith('--'))
    )
      kind = 'comment';
    else if (/^["']/.test(token)) kind = 'string';
    else if (/^\d/.test(token)) kind = 'number';
    else if (markup && token.startsWith('<')) kind = 'tag';
    else if ((sql ? sqlKeywords : python ? pythonKeywords : commonKeywords).has(sql ? token.toLowerCase() : token))
      kind = 'keyword';
    else if (['true', 'false', 'null', 'nil', 'None', 'True', 'False'].includes(token)) kind = 'boolean';
    else if (
      /^[A-Za-z_$]/.test(token) &&
      (/^\s*\(/.test(source.slice(start + token.length)) ||
        ((markup || ['yaml', 'toml'].includes(language)) && /^\s*[:=]/.test(source.slice(start + token.length))))
    )
      kind = 'property';
    else if (/^[A-Z][A-Za-z0-9_]*$/.test(token) && !sql) kind = 'variable';
    output.push(
      kind ? (
        <span key={index++} className={`cap-code-${kind}`} data-token={kind}>
          {token}
        </span>
      ) : (
        token
      )
    );
    offset = start + token.length;
  }
  if (offset < source.length) output.push(source.slice(offset));
  return output;
}

function CodeSurface({
  source,
  language,
  editor,
  wrap,
  lineNumbers,
  label,
}: {
  source: string;
  language: string;
  editor?: ReactNode;
  wrap: boolean;
  lineNumbers: boolean;
  label: string;
}) {
  const root = useRef<HTMLDivElement>(null),
    ghost = useRef<HTMLPreElement>(null),
    measure = useRef<HTMLDivElement>(null),
    gutter = useRef<HTMLDivElement>(null);
  const [composing, setComposing] = useState(false),
    [lineHeights, setLineHeights] = useState<number[]>([]);
  const lines = source.split('\n');
  useLayoutEffect(() => {
    const node =
      root.current?.querySelector<HTMLElement>('[contenteditable]') ??
      root.current?.querySelector<HTMLElement>('.cap-rich-code-static');
    if (!node) return;
    const scroll = () => {
      if (ghost.current) ghost.current.style.transform = `translate(${-node.scrollLeft}px, ${-node.scrollTop}px)`;
      if (gutter.current) gutter.current.style.transform = `translateY(${-node.scrollTop}px)`;
    };
    const resize = () => {
      scroll();
      if (measure.current) {
        measure.current.style.width = `${node.clientWidth}px`;
        setLineHeights([...measure.current.children].map((line) => line.getBoundingClientRect().height));
      }
    };
    node.setAttribute('spellcheck', 'false');
    node.addEventListener('scroll', scroll, { passive: true });
    resize();
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize);
    observer?.observe(node);
    return () => {
      node.removeEventListener('scroll', scroll);
      observer?.disconnect();
    };
  }, [source, wrap, editor, lineNumbers]);
  return (
    <div
      ref={root}
      className="cap-rich-code-surface"
      data-wrap={wrap || undefined}
      data-editable={Boolean(editor) || undefined}
      data-composing={composing || undefined}
      data-numbered={lineNumbers || undefined}
      onCompositionStartCapture={() => setComposing(true)}
      onCompositionEndCapture={() => setComposing(false)}
    >
      {lineNumbers && (
        <div className="cap-rich-code-gutter-clip" aria-hidden="true">
          <div ref={gutter} className="cap-rich-code-gutter">
            {lines.map((_, index) => (
              <span key={index} style={lineHeights[index] ? { height: lineHeights[index] } : undefined}>
                {index + 1}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="cap-rich-code-content">
        {editor ? (
          <>
            <div className="cap-rich-code-overlay" aria-hidden="true">
              <pre ref={ghost}>
                {highlightRichTextCode(source, language)}
                {'\n'}
              </pre>
            </div>
            <div className="cap-rich-code-editing">{editor}</div>
          </>
        ) : (
          <pre className="cap-rich-code-static" tabIndex={0} aria-label={label}>
            <code>{highlightRichTextCode(source, language)}</code>
          </pre>
        )}
        {lineNumbers && (
          <div ref={measure} className="cap-rich-code-measure" aria-hidden="true">
            {lines.map((line, index) => (
              <span key={index}>{line || '\u200b'}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export interface RichTextCodeProps {
  source: string;
  language: string;
  onLanguageChange?: (language: string) => void;
  editor?: ReactNode;
  disabled?: boolean;
  readOnly?: boolean;
  sourceOnly?: boolean;
  wrap?: boolean;
  onWrapChange?: (wrap: boolean) => void;
  lineNumbers?: boolean;
  onLineNumbersChange?: (lineNumbers: boolean) => void;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  caption?: string;
  onEditCaption?: () => void;
}
/** The actual contenteditable node stays owned by RichTextEditor; highlighting never rewrites its DOM. */
export function RichTextCode({
  source,
  language,
  onLanguageChange,
  editor,
  disabled = false,
  readOnly = false,
  sourceOnly = false,
  wrap = false,
  onWrapChange,
  lineNumbers = false,
  onLineNumbersChange,
  collapsed = false,
  onCollapsedChange,
  caption,
  onEditCaption,
}: RichTextCodeProps) {
  const t = useTranslate(),
    editable = !disabled && !readOnly;
  const [localWrap, setLocalWrap] = useState(wrap),
    [localNumbers, setLocalNumbers] = useState(lineNumbers),
    [localCollapsed, setLocalCollapsed] = useState(collapsed);
  const wrapping = editable ? wrap : localWrap,
    numbered = editable ? lineNumbers : localNumbers,
    folded = editable ? collapsed : localCollapsed;
  useEffect(() => {
    setLocalWrap(wrap);
  }, [wrap]);
  useEffect(() => {
    setLocalNumbers(lineNumbers);
  }, [lineNumbers]);
  useEffect(() => {
    setLocalCollapsed(collapsed);
  }, [collapsed]);
  const normalized = normalizeRichTextCodeLanguage(language),
    known = languages.find(([value]) => value === normalized),
    languageLabel = known?.[1] ?? language;
  const options = languages.map(([value, label]) => ({
    value,
    label: value === 'text' ? t('Обычный текст', 'Plain text') : label,
  }));
  if (!known) options.push({ value: language as 'text', label: language });
  return (
    <CodeBlock
      filename={caption}
      label={sourceOnly ? t('Markdown · исходный блок', 'Markdown · source block') : undefined}
      language="text"
      showLanguageSelector={false}
      wrap={wrapping}
      onWrapChange={(value) => {
        setLocalWrap(value);
        if (editable) onWrapChange?.(value);
      }}
      copyable={!disabled}
      showActionsMenu={!disabled}
      variant="surface"
      className="cap-rich-code"
      actions={
        <>
          {editable && !sourceOnly && onEditCaption && (
            <IconButton
              size="sm"
              variant="ghost"
              icon={Pencil}
              label={t('Подпись к коду', 'Code caption')}
              onClick={onEditCaption}
            />
          )}{' '}
          {!sourceOnly &&
            (editable ? (
              <Select
                aria-label={t('Язык кода', 'Code language')}
                size="xs"
                variant="ghost"
                value={known ? normalized : language}
                options={options}
                onValueChange={(value) => onLanguageChange?.(value)}
              />
            ) : (
              <span className="cap-rich-code-language">
                {normalized === 'text' ? t('Обычный текст', 'Plain text') : languageLabel}
              </span>
            ))}
          <IconButton
            size="sm"
            variant="ghost"
            disabled={disabled}
            icon={ListOrdered}
            label={t('Номера строк', 'Line numbers')}
            aria-pressed={numbered}
            onClick={() => {
              setLocalNumbers(!numbered);
              if (editable) onLineNumbersChange?.(!numbered);
            }}
          />
          <IconButton
            size="sm"
            variant="ghost"
            disabled={disabled}
            icon={folded ? ChevronRight : ChevronDown}
            label={folded ? t('Развернуть код', 'Expand code') : t('Свернуть код', 'Collapse code')}
            aria-expanded={!folded}
            onClick={() => {
              setLocalCollapsed(!folded);
              if (editable) onCollapsedChange?.(!folded);
            }}
          />
        </>
      }
      editor={
        folded ? (
          <span className="cap-rich-code-collapsed">
            {source.split('\n').length} {t('стр.', 'lines')}
          </span>
        ) : (
          <CodeSurface
            source={source}
            language={sourceOnly ? 'text' : language}
            editor={editor}
            wrap={wrapping}
            lineNumbers={numbered}
            label={caption ?? t('Код', 'Code')}
          />
        )
      }
    >
      {source}
    </CodeBlock>
  );
}
