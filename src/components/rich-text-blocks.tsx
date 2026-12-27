import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  CheckSquare,
  Minus,
  MessageSquare,
  Sigma,
  Columns3,
  Files,
  Timer,
  Bell,
  MousePointer2,
  Table2,
} from 'lucide-react';
import { Button } from './primitives.js';
import { Checkbox, Input, Select, Textarea } from './forms.js';
import { NumberField } from './selection.js';
import { DatePicker } from './content.js';
import { richTextSafeLink } from './rich-text-links.js';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from './resizable-group.js';
import { ScrollArea } from './workbench.js';
import { RichTextFormula } from './rich-text-formula.js';
import { RichTextEmoji } from './rich-text-emoji.js';
import { useLocale, useTranslate } from './locale.js';
import type { RichTextBlock, RichTextDocument, RichTextJson, RichTextPreset } from './rich-text-editor.js';

export interface RichTextSubpage {
  id: string;
  title: string;
  href?: string;
}
export type RichTextButtonAction = 'OpenLink' | 'DuplicatePage' | 'FollowPage';
export interface RichTextBlockOptions {
  scheduleReminders?: boolean;
  renderEditor?: (props: {
    label: string;
    value: RichTextDocument;
    onValueChange: (value: RichTextDocument) => void;
    disabled: boolean;
    readOnly: boolean;
  }) => ReactNode;
  renderFormula?: (expression: string) => ReactNode;
  resolveSubpages?: (block: RichTextBlock) => readonly RichTextSubpage[];
  onNavigateSubpage?: (page: RichTextSubpage) => void;
  onReminder?: (block: RichTextBlock) => void;
  onCountdownComplete?: (block: RichTextBlock) => void;
  onButtonAction?: (action: RichTextButtonAction, block: RichTextBlock) => void;
}
type Context = Parameters<NonNullable<RichTextPreset['render']>>[0] & { editor?: ReactNode };
type RecordData = { [key: string]: RichTextJson };
const object = (data: RichTextJson | undefined): RecordData =>
  data && !Array.isArray(data) && typeof data === 'object' ? data : {};
const text = (value: RichTextJson | undefined, fallback = '') => (typeof value === 'string' ? value : fallback);
const number = (value: RichTextJson | undefined, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const documentValue = (value: RichTextJson | undefined): RichTextDocument => {
  const blocks = object(value).blocks;
  return {
    blocks: Array.isArray(blocks)
      ? (blocks.filter(
          (block) =>
            block &&
            typeof block === 'object' &&
            !Array.isArray(block) &&
            typeof block.id === 'string' &&
            typeof block.type === 'string'
        ) as unknown as RichTextBlock[])
      : [],
  };
};
function BlockSettings({ children }: { children: ReactNode }) {
  const t = useTranslate();
  return (
    <details className="cap-rich-settings">
      <summary>{t('Настройки', 'Settings')}</summary>
      <div className="cap-rich-block-settings">{children}</div>
    </details>
  );
}
const json = (value: unknown) => value as RichTextJson;
const emptyDocument = (): RichTextDocument => ({
  blocks: [
    {
      id: globalThis.crypto?.randomUUID?.() ?? `block-${Math.random().toString(36).slice(2)}`,
      type: 'paragraph',
      content: [],
    },
  ],
});
export { richTextSafeLink } from './rich-text-links.js';

function Nested({
  value,
  onChange,
  label,
  context,
  options,
}: {
  value: RichTextDocument;
  onChange: (value: RichTextDocument) => void;
  label: string;
  context: Context;
  options: RichTextBlockOptions;
}) {
  const t = useTranslate();
  if (options.renderEditor)
    return options.renderEditor({
      label,
      value,
      onValueChange: onChange,
      readOnly: context.readOnly,
      disabled: context.disabled,
    });
  return (
    <Textarea
      label={label}
      value={value.blocks.map((block) => (block.content ?? []).map((run) => run.text).join('')).join('\n')}
      disabled={context.disabled}
      readOnly={context.readOnly}
      hint={t(
        'Для форматирования вложенных блоков подключите renderEditor.',
        'Provide renderEditor to format nested blocks.'
      )}
      onChange={(event) =>
        onChange({
          blocks: [{ id: value.blocks[0]?.id ?? 'text', type: 'paragraph', content: [{ text: event.target.value }] }],
        })
      }
    />
  );
}
function BlockView({ context, options }: { context: Context; options: RichTextBlockOptions }) {
  const t = useTranslate(),
    { block, disabled, readOnly, onDataChange } = context;
  const data = object(block.data),
    locked = disabled || readOnly;
  const update = (patch: RecordData) => {
    if (!locked) onDataChange({ ...data, ...patch });
  };
  const content = context.editor ?? <span>{(block.content ?? []).map((run) => run.text).join('')}</span>;
  if (block.type === 'divider') return <hr className="cap-rich-divider" />;
  if (block.type === 'todo')
    return (
      <div className="cap-rich-todo" data-checked={Boolean(data.checked ?? data.done)}>
        <Checkbox
          label={<span className="cap-sr-only">{t('Выполнено', 'Completed')}</span>}
          checked={Boolean(data.checked ?? data.done)}
          disabled={locked}
          onChange={(event) => update({ checked: event.target.checked, done: event.target.checked })}
        />
        {content}
      </div>
    );
  if (block.type === 'callout' || block.type === 'quote') {
    const nested = Array.isArray(data.children) ? { blocks: data.children as unknown as RichTextBlock[] } : undefined;
    return (
      <div
        className={`cap-rich-${block.type}`}
        data-accent={text(data.tone, 'neutral')}
        data-colored={(block.type === 'callout' && text(data.tone, 'neutral') !== 'neutral') || undefined}
      >
        {block.type === 'callout' && (
          <span
            className="cap-rich-callout-marker"
            data-accent={text(data.borderColor, text(data.tone, 'neutral'))}
            aria-hidden="true"
          />
        )}
        {block.type === 'callout' && !locked && (
          <BlockSettings>
            <RichTextEmoji value={text(data.icon ?? data.emoji, '💡')} onChange={(icon) => update({ icon })} />
            <Select
              size="sm"
              label={t('Цвет', 'Color')}
              value={text(data.tone, 'neutral')}
              options={['neutral', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'].map((value) => ({
                value,
                label: value,
              }))}
              onValueChange={(tone) => update({ tone })}
            />
            <Select
              size="sm"
              label={t('Цвет границы', 'Border color')}
              value={text(data.borderColor, text(data.tone, 'neutral'))}
              options={['neutral', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'].map((value) => ({
                value,
                label: value,
              }))}
              onValueChange={(borderColor) => update({ borderColor })}
            />
            <Select
              size="sm"
              label={t('Цвет текста', 'Text color')}
              value={text(data.textColor, 'neutral')}
              options={['neutral', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'].map((value) => ({
                value,
                label: value,
              }))}
              onValueChange={(textColor) => update({ textColor })}
            />
          </BlockSettings>
        )}
        <div
          className="cap-rich-callout-body"
          data-accent={text(data.textColor, 'neutral')}
          data-colored={text(data.textColor, 'neutral') !== 'neutral' || undefined}
        >
          {block.type === 'callout' && <span aria-hidden="true">{text(data.icon ?? data.emoji, '💡')}</span>}
          {nested ? (
            <Nested
              label={t('Содержимое', 'Content')}
              value={nested}
              onChange={(value) => update({ children: json(value.blocks) })}
              context={context}
              options={options}
            />
          ) : (
            content
          )}
        </div>
      </div>
    );
  }
  if (block.type === 'formula')
    return (
      <div className="cap-rich-formula">
        {!locked && (
          <BlockSettings>
            <Textarea
              label={t('Формула (LaTeX)', 'Formula (LaTeX)')}
              value={text(data.expression)}
              disabled={disabled}
              readOnly={readOnly}
              onChange={(event) => update({ expression: event.target.value })}
            />
            <Checkbox
              label={t('Отдельная строка', 'Display math')}
              checked={data.display !== false}
              onChange={(event) => update({ display: event.target.checked })}
            />
          </BlockSettings>
        )}
        <output aria-label={t('Формула', 'Formula')}>
          {options.renderFormula?.(text(data.expression)) ?? (
            <RichTextFormula expression={text(data.expression)} display={data.display !== false} />
          )}
        </output>
      </div>
    );
  if (block.type === 'columns' || block.type === 'grid') return <RichGrid context={context} options={options} />;
  if (block.type === 'subpage-list') {
    const pages =
      options.resolveSubpages?.(block) ??
      (Array.isArray(data.pages) ? (data.pages as unknown as RichTextSubpage[]) : []);
    return (
      <nav className="cap-rich-subpages" aria-label={t('Дочерние страницы', 'Subpages')}>
        {pages.length ? (
          pages.map((page) =>
            options.onNavigateSubpage ? (
              <Button key={page.id} disabled={disabled} onClick={() => options.onNavigateSubpage?.(page)}>
                {page.title}
              </Button>
            ) : richTextSafeLink(page.href ?? '') ? (
              <a
                key={page.id}
                href={richTextSafeLink(page.href!)}
                aria-disabled={disabled || undefined}
                onClick={(event) => {
                  if (disabled) event.preventDefault();
                }}
              >
                {page.title}
              </a>
            ) : (
              <span key={page.id}>{page.title}</span>
            )
          )
        ) : (
          <span className="cap-rich-muted">{t('Нет дочерних страниц', 'No subpages')}</span>
        )}
      </nav>
    );
  }
  if (block.type === 'countdown') return <Countdown context={context} options={options} />;
  if (block.type === 'reminder') return <Reminder context={context} options={options} />;
  if (block.type === 'button') {
    const action = text(data.action, 'OpenLink') as RichTextButtonAction,
      href = richTextSafeLink(text(data.url ?? data.src));
    const variant = ['primary', 'secondary', 'ghost', 'outline', 'accent', 'accent-secondary'].includes(
      text(data.appearance)
    )
      ? (text(data.appearance) as 'primary' | 'secondary' | 'ghost' | 'outline' | 'accent' | 'accent-secondary')
      : 'accent';
    return (
      <div className="cap-rich-button-block" data-accent={text(data.color, 'blue')}>
        {!locked && (
          <BlockSettings>
            <Input
              label={t('Текст кнопки', 'Button text')}
              value={text(data.label, t('Открыть', 'Open'))}
              onChange={(event) => update({ label: event.target.value })}
            />
            <Select
              label={t('Вид кнопки', 'Appearance')}
              value={variant}
              options={['primary', 'secondary', 'ghost', 'outline', 'accent', 'accent-secondary'].map((value) => ({
                value,
                label: value,
              }))}
              onValueChange={(appearance) => update({ appearance })}
            />
            <Select
              label={t('Цвет', 'Color')}
              value={text(data.color, 'blue')}
              options={['neutral', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'].map((value) => ({
                value,
                label: value,
              }))}
              onValueChange={(color) => update({ color })}
            />
            <Select
              label={t('Действие', 'Action')}
              value={action}
              options={[
                { value: 'OpenLink', label: t('Открыть ссылку', 'Open link') },
                ...(options.onButtonAction
                  ? [
                      { value: 'DuplicatePage', label: t('Создать копию страницы', 'Duplicate page') },
                      { value: 'FollowPage', label: t('Следить за страницей', 'Follow page') },
                    ]
                  : []),
              ]}
              onValueChange={(value) => update({ action: value })}
            />
            {action === 'OpenLink' && (
              <Input
                label="URL"
                value={text(data.url ?? data.src)}
                error={
                  text(data.url ?? data.src) && !href ? t('Введите безопасную ссылку', 'Enter a valid link') : undefined
                }
                onChange={(event) => update({ url: event.target.value })}
              />
            )}
          </BlockSettings>
        )}
        {action === 'OpenLink' && href && !options.onButtonAction ? (
          <a
            className="cap-button cap-rich-button-link"
            data-variant={variant}
            data-size="md"
            href={href}
            aria-disabled={disabled || undefined}
            onClick={(event) => {
              if (disabled) event.preventDefault();
            }}
          >
            {text(data.label, t('Открыть', 'Open'))}
          </a>
        ) : (
          <Button
            variant={variant}
            disabled={disabled || (action === 'OpenLink' ? !href : !options.onButtonAction)}
            onClick={() => options.onButtonAction?.(action, block)}
          >
            {text(data.label, t('Открыть', 'Open'))}
          </Button>
        )}
      </div>
    );
  }
  if (block.type === 'table') return <RichTable context={context} options={options} />;
  return content;
}

function RichGrid({ context, options }: { context: Context; options: RichTextBlockOptions }) {
  const t = useTranslate(),
    data = object(context.block.data),
    locked = context.disabled || context.readOnly;
  const columns = Array.isArray(data.columns) ? data.columns.map(documentValue) : [emptyDocument(), emptyDocument()];
  const ratios = columns.map((_, index) =>
    Math.max(0.1, Array.isArray(data.ratios) ? number(data.ratios[index], 1) : 1)
  );
  const total = ratios.reduce((sum, value) => sum + value, 0),
    percentages = ratios.map((value) => (value / total) * 100);
  const [draft, setDraft] = useState<number[] | null>(null);
  useEffect(() => {
    setDraft(null);
  }, [data.ratios, columns.length]);
  const update = (patch: RecordData) => {
    if (!locked) context.onDataChange({ ...data, ...patch });
  };
  return (
    <div className="cap-rich-grid-shell">
      <ResizablePanelGroup
        className="cap-rich-grid-resizable"
        label={t('Колонки документа', 'Document columns')}
        layout={draft ?? percentages}
        disabled={locked}
        onLayoutChange={setDraft}
        onLayoutCommit={(values) => {
          update({ ratios: values.map((value) => Math.round((value / 100) * total * 10000) / 10000) });
          setDraft(null);
        }}
      >
        {columns.flatMap((value, index) => [
          <ResizablePanel
            key={`panel-${index}`}
            minSize={(0.1 / total) * 100}
            className="cap-rich-grid-column"
            label={`${t('Колонка', 'Column')} ${index + 1}`}
          >
            <Nested
              label={`${t('Колонка', 'Column')} ${index + 1}`}
              value={value}
              onChange={(next) => update({ columns: json(columns.map((column, i) => (i === index ? next : column))) })}
              context={context}
              options={options}
            />
            {!locked && (
              <NumberField
                size="sm"
                label={`${t('Пропорция колонки', 'Column ratio')} ${index + 1}`}
                min={0.1}
                max={1000}
                step={0.01}
                value={ratios[index]}
                onValueChange={(ratio) => {
                  setDraft(null);
                  update({ ratios: ratios.map((value, i) => (i === index ? ratio : value)) });
                }}
              />
            )}
            {!locked && columns.length > 1 && (
              <Button
                size="sm"
                onClick={() => {
                  setDraft(null);
                  update({
                    columns: json(removeRichTextColumn(columns, index)),
                    ratios: ratios.filter((_, i) => i !== index),
                  });
                }}
              >
                {t('Убрать колонку, сохранив содержимое', 'Remove column and keep content')}
              </Button>
            )}
          </ResizablePanel>,
          ...(index < columns.length - 1 && !locked
            ? [
                <ResizableHandle
                  key={`handle-${index}`}
                  appearance="grip"
                  label={`${t('Размер колонок', 'Resize columns')} ${index + 1}–${index + 2}`}
                />,
              ]
            : []),
        ])}
      </ResizablePanelGroup>
      {!locked && (
        <Button
          size="sm"
          disabled={columns.length >= 6}
          onClick={() => {
            setDraft(null);
            update({ columns: json([...columns, emptyDocument()]), ratios: [...ratios, 1] });
          }}
        >
          {t('Добавить колонку', 'Add column')}
        </Button>
      )}
    </div>
  );
}

export function richTextCountdownRemaining(data: RecordData, now = Date.now()): number {
  const duration = Math.max(0, number(data.runDuration, number(data.duration)));
  if (!data.running) return Math.max(0, number(data.remaining, duration));
  const target =
    data.timingType === 'date' && text(data.targetDate)
      ? Date.parse(text(data.targetDate))
      : number(data.startTime, number(data.startedAt)) + duration * 1000;
  return Number.isFinite(target) ? Math.max(0, Math.ceil((target - now) / 1000)) : 0;
}
function Countdown({ context, options }: { context: Context; options: RichTextBlockOptions }) {
  const t = useTranslate(),
    data = object(context.block.data),
    locked = context.disabled || context.readOnly;
  const [now, setNow] = useState(Date.now),
    notified = useRef<string>('');
  const remaining = richTextCountdownRemaining(data, now),
    running = Boolean(data.running);
  const update = (patch: RecordData) => {
    if (!locked) context.onDataChange({ ...data, ...patch });
  };
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => {
    const key = `${data.startTime}:${data.targetDate}`;
    if (running && remaining === 0 && data.isNotify !== false && notified.current !== key) {
      notified.current = key;
      options.onCountdownComplete?.(context.block);
    }
  }, [running, remaining, data.startTime, data.targetDate, data.isNotify, context.block, options]);
  const days = Math.floor(remaining / 86400),
    hours = Math.floor(remaining / 3600) % 24,
    minutes = Math.floor(remaining / 60) % 60,
    seconds = remaining % 60;
  return (
    <div className="cap-rich-countdown" data-accent={text(data.color, 'orange')}>
      <output className="cap-rich-countdown-digits" aria-label={t('Осталось времени', 'Time remaining')}>
        {[days, hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')}
      </output>
      {running && remaining === 0 && <span role="status">{t('Время истекло', 'Time is up')}</span>}
      {!locked && (
        <>
          <BlockSettings>
            <Select
              label={t('Режим', 'Mode')}
              value={text(data.timingType, 'duration')}
              options={[
                { value: 'duration', label: t('Длительность', 'Duration') },
                { value: 'date', label: t('Дата окончания', 'End date') },
              ]}
              onValueChange={(timingType) => update({ timingType, running: false })}
            />
            {data.timingType === 'date' ? (
              <>
                <DatePicker
                  label={t('Дата окончания', 'End date')}
                  value={text(data.targetDate).slice(0, 10)}
                  onValueChange={(date) =>
                    update({ targetDate: `${date}T${text(data.time, '00:00')}:00`, running: false })
                  }
                />
                <Input
                  label={t('Время (ЧЧ:ММ)', 'Time (HH:MM)')}
                  value={text(data.time, '00:00')}
                  onChange={(event) => {
                    const time = event.target.value;
                    update({
                      time,
                      ...(/^\d{2}:\d{2}$/.test(time) && text(data.targetDate)
                        ? { targetDate: `${text(data.targetDate).slice(0, 10)}T${time}:00` }
                        : {}),
                      running: false,
                    });
                  }}
                />
              </>
            ) : (
              <>
                {[
                  [t('Дни', 'Days'), 86400, 999],
                  [t('Часы', 'Hours'), 3600, 23],
                  [t('Минуты', 'Minutes'), 60, 59],
                  [t('Секунды', 'Seconds'), 1, 59],
                ].map(([label, unit, max], index) => {
                  const duration = number(data.duration, 60),
                    factor = Number(unit),
                    value =
                      index === 0
                        ? Math.floor(duration / factor)
                        : Math.floor(duration / factor) % (index === 1 ? 24 : 60);
                  return (
                    <NumberField
                      key={String(label)}
                      label={String(label)}
                      min={0}
                      max={Number(max)}
                      value={value}
                      onValueChange={(next) => {
                        const total = Math.max(0, duration + (next - value) * factor);
                        update({ duration: total, remaining: total, running: false });
                      }}
                    />
                  );
                })}
              </>
            )}
            <Select
              label={t('Цвет', 'Color')}
              value={text(data.color, 'orange')}
              options={['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'neutral'].map((value) => ({
                value,
                label: value,
              }))}
              onValueChange={(color) => update({ color })}
            />
            <Checkbox
              label={t('Сообщить о завершении', 'Notify when finished')}
              checked={data.isNotify !== false}
              onChange={(event) => update({ isNotify: event.target.checked })}
            />
          </BlockSettings>
          <div className="cap-rich-block-actions">
            <Button
              disabled={
                !running &&
                ((data.timingType !== 'date' && number(data.duration) <= 0) ||
                  (data.timingType === 'date' &&
                    (!Number.isFinite(Date.parse(text(data.targetDate))) || Date.parse(text(data.targetDate)) <= now)))
              }
              onClick={() => {
                const duration = running ? remaining : number(data.remaining, number(data.duration, 60));
                setNow(Date.now());
                update(
                  running
                    ? { running: false, remaining }
                    : { running: true, runDuration: duration, startTime: Date.now() }
                );
              }}
            >
              {running ? t('Пауза', 'Pause') : t('Начать', 'Start')}
            </Button>
            <Button onClick={() => update({ running: false, remaining: number(data.duration), startTime: 0 })}>
              {t('Сбросить', 'Reset')}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
/** Mount once per reminder; configuration previews set scheduleReminders=false. */
export function useRichTextReminderSchedule(
  block: RichTextBlock,
  onReminder?: (block: RichTextBlock) => void,
  enabled = true
): boolean {
  const data = object(block.data),
    timestamp = Date.parse(text(data.date));
  const [due, setDue] = useState(false),
    notified = useRef('');
  const wholeDay = Boolean(data.wholeDay);
  const notifyAt =
    (wholeDay && Number.isFinite(timestamp)
      ? new Date(`${text(data.date).slice(0, 10)}T09:00:00`).getTime()
      : timestamp) -
    number(data.minutesBefore) * 60000;
  useEffect(() => {
    if (!enabled || data.enabled === false || !Number.isFinite(notifyAt)) {
      setDue(false);
      return;
    }
    const key = `${block.id}:${notifyAt}`;
    const check = () => {
      const expired = Date.now() >= notifyAt;
      setDue(expired);
      if (expired && notified.current !== key) {
        notified.current = key;
        onReminder?.(block);
      }
    };
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [enabled, data.enabled, notifyAt, block, onReminder]);
  return due;
}
function Reminder({ context, options }: { context: Context; options: RichTextBlockOptions }) {
  const t = useTranslate(),
    locale = useLocale(),
    data = object(context.block.data),
    locked = context.disabled || context.readOnly;
  const expire = text(data.date),
    timestamp = Date.parse(expire),
    wholeDay = Boolean(data.wholeDay);
  const due = useRichTextReminderSchedule(context.block, options.onReminder, options.scheduleReminders !== false);
  const update = (patch: RecordData) => {
    if (!locked) context.onDataChange({ ...data, ...patch });
  };
  const display = Number.isFinite(timestamp)
    ? wholeDay
      ? new Date(timestamp).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-US')
      : new Date(timestamp).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US')
    : t('Выберите дату', 'Choose a date');
  return (
    <div className="cap-rich-reminder" data-accent={due ? 'red' : 'blue'}>
      <time dateTime={expire}>{display}</time>
      {due && (
        <span role="status">
          {t('Напоминание: ', 'Reminder: ')}
          {text(data.text) || display}
        </span>
      )}
      {data.enabled === false && <span className="cap-rich-muted">{t('Напоминание выключено', 'Reminder off')}</span>}
      {!locked && (
        <BlockSettings>
          <DatePicker
            label={t('Дата напоминания', 'Reminder date')}
            value={expire.slice(0, 10)}
            onValueChange={(date) =>
              update({ date: `${date}T${wholeDay ? '23:59:59' : `${text(data.time, '09:00')}:00`}` })
            }
          />
          <Checkbox
            label={t('Весь день', 'All day')}
            checked={wholeDay}
            onChange={(event) =>
              update({
                wholeDay: event.target.checked,
                ...(expire
                  ? {
                      date: `${expire.slice(0, 10)}T${event.target.checked ? '23:59:59' : `${text(data.time, '09:00')}:00`}`,
                    }
                  : {}),
              })
            }
          />
          {!wholeDay && (
            <Input
              label={t('Время (ЧЧ:ММ)', 'Time (HH:MM)')}
              value={text(data.time, '09:00')}
              onChange={(event) => {
                const time = event.target.value;
                update({
                  time,
                  ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(time) && expire
                    ? { date: `${expire.slice(0, 10)}T${time}:00` }
                    : {}),
                });
              }}
            />
          )}
          <Select
            label={t('Напомнить', 'Notify')}
            value={data.enabled === false ? 'off' : number(data.minutesBefore)}
            options={[
              { value: 'off', label: t('Не напоминать', 'Off') },
              ...(wholeDay ? [0, 1440, 2880, 10080] : [0, 5, 15, 30, 60, 120, 1440, 2880, 10080]).map((value) => ({
                value: String(value),
                label: value
                  ? `${value} ${t('мин. до события', 'min before')}`
                  : wholeDay
                    ? t('В этот день в 09:00', 'On the day at 09:00')
                    : t('В момент события', 'At event time'),
              })),
            ]}
            onValueChange={(value) =>
              update(value === 'off' ? { enabled: false } : { enabled: true, minutesBefore: Number(value) })
            }
          />
          <Input
            label={t('Текст напоминания', 'Reminder text')}
            value={text(data.text)}
            onChange={(event) => update({ text: event.target.value })}
          />
        </BlockSettings>
      )}
    </div>
  );
}

export interface RichTextTableCell {
  text: string;
  rowSpan?: number;
  colSpan?: number;
  blocks?: RichTextBlock[];
  color?: string;
  background?: string;
  align?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
}
export type RichTextTableRows = RichTextTableCell[][];
export function normalizeRichTextTableRows(value: unknown): RichTextTableRows {
  if (!Array.isArray(value) || !value.length)
    return [
      [{ text: '' }, { text: '' }],
      [{ text: '' }, { text: '' }],
    ];
  const width = Math.max(1, ...value.map((row) => (Array.isArray(row) ? row.length : 0)));
  return value.map((row, rowIndex) =>
    Array.from({ length: width }, (_, index) => {
      const cell = Array.isArray(row) ? row[index] : undefined;
      if (typeof cell === 'string') return { text: cell };
      const data = object(cell);
      return {
        text: text(data.text),
        rowSpan: Math.min(value.length - rowIndex, Math.max(0, Math.floor(number(data.rowSpan ?? data.rowspan, 1)))),
        colSpan: Math.min(width - index, Math.max(0, Math.floor(number(data.colSpan ?? data.colspan, 1)))),
        ...(text(data.color) ? { color: text(data.color) } : {}),
        ...(text(data.background) ? { background: text(data.background) } : {}),
        ...(['left', 'center', 'right'].includes(text(data.align))
          ? { align: text(data.align) as 'left' | 'center' | 'right' }
          : {}),
        ...(['top', 'middle', 'bottom'].includes(text(data.verticalAlign))
          ? { verticalAlign: text(data.verticalAlign) as 'top' | 'middle' | 'bottom' }
          : {}),
        ...(Array.isArray(data.blocks) ? { blocks: data.blocks as unknown as RichTextBlock[] } : {}),
      };
    })
  );
}
/** Splits all spans before structural changes so no content becomes an orphaned covered slot. */
export function splitRichTextTableCells(rows: RichTextTableRows): RichTextTableRows {
  return rows.map((row) => row.map((cell) => ({ ...cell, rowSpan: 1, colSpan: 1 })));
}
export function mergeRichTextTableCells(
  rows: RichTextTableRows,
  row: number,
  column: number,
  direction: 'right' | 'down'
): RichTextTableRows {
  const result = rows.map((cells) => cells.map((cell) => ({ ...cell })));
  const anchor = result[row]?.[column];
  if (!anchor || anchor.colSpan === 0 || anchor.rowSpan === 0) return result;
  const height = anchor.rowSpan ?? 1,
    width = anchor.colSpan ?? 1;
  const nextRow = direction === 'down' ? row + height : row;
  const nextColumn = direction === 'right' ? column + width : column;
  const neighbor = result[nextRow]?.[nextColumn];
  if (
    !neighbor ||
    neighbor.colSpan === 0 ||
    neighbor.rowSpan === 0 ||
    (direction === 'right' ? (neighbor.rowSpan ?? 1) !== height : (neighbor.colSpan ?? 1) !== width)
  )
    return result;
  const anchorText = anchor.text;
  anchor.text = [anchor.text, neighbor.text].filter(Boolean).join('\n');
  if (anchor.blocks || neighbor.blocks)
    anchor.blocks = [
      ...(anchor.blocks ??
        (anchorText ? [{ id: emptyDocument().blocks[0].id, type: 'paragraph', content: [{ text: anchorText }] }] : [])),
      ...(neighbor.blocks ??
        (neighbor.text
          ? [{ id: emptyDocument().blocks[0].id, type: 'paragraph', content: [{ text: neighbor.text }] }]
          : [])),
    ];
  const spanHeight = direction === 'down' ? height + (neighbor.rowSpan ?? 1) : height;
  const spanWidth = direction === 'right' ? width + (neighbor.colSpan ?? 1) : width;
  anchor.rowSpan = spanHeight;
  anchor.colSpan = spanWidth;
  for (let r = row; r < row + spanHeight; r++)
    for (let c = column; c < column + spanWidth; c++)
      if (r !== row || c !== column) result[r][c] = { text: '', rowSpan: 0, colSpan: 0 };
  return result;
}
function RichTable({ context, options }: { context: Context; options: RichTextBlockOptions }) {
  const t = useTranslate(),
    data = object(context.block.data),
    rows = normalizeRichTextTableRows(data.rows),
    locked = context.disabled || context.readOnly;
  const [selected, setSelected] = useState<[number, number]>([0, 0]),
    [rangeEnd, setRangeEnd] = useState<[number, number]>([0, 0]);
  const [draftWidths, setDraftWidths] = useState<number[] | null>(null);
  const resize = useRef<{ column: number; x: number; width: number; widths: number[] } | null>(null);
  const rowIndex = Math.min(selected[0], rows.length - 1),
    columnIndex = Math.min(selected[1], rows[0].length - 1);
  const widths =
    draftWidths ??
    rows[0].map((_, i) => Math.max(50, Math.min(1200, Array.isArray(data.widths) ? number(data.widths[i], 140) : 140)));
  const update = (next: RichTextTableRows, patch: RecordData = {}) => {
    if (!locked) context.onDataChange({ ...data, ...patch, rows: json(next) });
  };
  const selectedCell = rows[rowIndex][columnIndex];
  const rect: [number, number, number, number] = [
    Math.min(rowIndex, rangeEnd[0]),
    Math.min(columnIndex, rangeEnd[1]),
    Math.min(rows.length - 1, Math.max(rowIndex, rangeEnd[0])),
    Math.min(rows[0].length - 1, Math.max(columnIndex, rangeEnd[1])),
  ];
  const inRange = (r: number, c: number) => r >= rect[0] && r <= rect[2] && c >= rect[1] && c <= rect[3];
  const patchCells = (patch: Partial<RichTextTableCell>) =>
    update(
      rows.map((row, r) =>
        row.map((cell, c) =>
          inRange(r, c)
            ? (Object.fromEntries(
                Object.entries({ ...cell, ...patch }).filter(([, value]) => value !== undefined)
              ) as unknown as RichTextTableCell)
            : cell
        )
      )
    );
  const spans = rows.some((row) => row.some((cell) => (cell.rowSpan ?? 1) !== 1 || (cell.colSpan ?? 1) !== 1));
  const move = (axis: 'row' | 'column', to: number) => {
    const from = axis === 'row' ? rowIndex : columnIndex;
    const patch: RecordData = {};
    if (axis === 'column') {
      if (Array.isArray(data.widths)) {
        const next = [...widths];
        next.splice(to, 0, next.splice(from, 1)[0]);
        patch.widths = next;
      }
      if (Array.isArray(data.alignment)) {
        const next = [...data.alignment];
        next.splice(to, 0, next.splice(from, 1)[0]);
        patch.alignment = next;
      }
    }
    update(moveRichTextTableLine(rows, axis, from, to), patch);
    const next: [number, number] = axis === 'row' ? [to, columnIndex] : [rowIndex, to];
    setSelected(next);
    setRangeEnd(next);
  };
  const resizeColumn = (column: number, width: number) => {
    const next = [...widths];
    next[column] = Math.max(50, Math.min(1200, Math.round(width)));
    update(rows, { widths: next });
  };
  const sizeTable = Boolean(draftWidths || data.widths),
    tableWidth = widths.reduce((sum, width) => sum + width, 0);
  return (
    <div className="cap-rich-table-shell cap-markdown-v2-table">
      <ScrollArea label={t('Таблица', 'Table')} axis="horizontal" scrollbar="auto" className="cap-rich-table-scroll">
        <table
          className="cap-rich-table"
          style={sizeTable ? { tableLayout: 'fixed', width: tableWidth, minWidth: tableWidth } : undefined}
        >
          {sizeTable && (
            <colgroup>
              {widths.map((width, index) => (
                <col key={index} style={{ width }} />
              ))}
            </colgroup>
          )}
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => {
                  if (cell.colSpan === 0 || cell.rowSpan === 0) return null;
                  const Tag =
                    (data.header !== false && r === 0) || (data.headerColumn === true && c === 0) ? 'th' : 'td';
                  const label = `${t('Строка', 'Row')} ${r + 1}, ${t('столбец', 'column')} ${c + 1}`;
                  const setCell = () => {
                    setSelected([r, c]);
                    setRangeEnd([r, c]);
                  };
                  return (
                    <Tag
                      key={c}
                      data-rich-cell={`${r},${c}`}
                      rowSpan={cell.rowSpan || 1}
                      colSpan={cell.colSpan || 1}
                      scope={Tag === 'th' ? (r === 0 ? 'col' : 'row') : undefined}
                      data-selected={(!locked && inRange(r, c)) || undefined}
                      data-accent={cell.background}
                      data-background={Boolean(cell.background) || undefined}
                      style={{
                        textAlign:
                          cell.align ??
                          (Array.isArray(data.alignment) && typeof data.alignment[c] === 'string'
                            ? String(data.alignment[c]).endsWith(':')
                              ? String(data.alignment[c]).startsWith(':')
                                ? 'center'
                                : 'right'
                              : 'left'
                            : undefined),
                        verticalAlign: cell.verticalAlign,
                      }}
                      onFocus={setCell}
                      onPointerDown={(event) => {
                        if (!locked && event.shiftKey) {
                          event.preventDefault();
                          setRangeEnd([r, c]);
                        }
                      }}
                      onClick={(event) => {
                        if (event.shiftKey) setRangeEnd([r, c]);
                        else setCell();
                      }}
                    >
                      <div
                        className="cap-rich-table-cell-content"
                        data-accent={cell.color}
                        data-colored={Boolean(cell.color) || undefined}
                      >
                        {cell.blocks ? (
                          <Nested
                            label={label}
                            context={context}
                            options={options}
                            value={{ blocks: cell.blocks }}
                            onChange={(value) =>
                              update(
                                rows.map((line, ri) =>
                                  line.map((valueCell, ci) =>
                                    ri === r && ci === c
                                      ? {
                                          ...valueCell,
                                          blocks: value.blocks,
                                          text: value.blocks
                                            .map((block) => (block.content ?? []).map((run) => run.text).join(''))
                                            .join('\n'),
                                        }
                                      : valueCell
                                  )
                                )
                              )
                            }
                          />
                        ) : locked ? (
                          cell.text
                        ) : (
                          <Textarea
                            aria-label={label}
                            rows={1}
                            value={cell.text}
                            onChange={(event) =>
                              update(
                                rows.map((line, ri) =>
                                  line.map((valueCell, ci) =>
                                    ri === r && ci === c ? { ...valueCell, text: event.target.value } : valueCell
                                  )
                                )
                              )
                            }
                          />
                        )}
                      </div>
                      {!locked && r === 0 && (
                        <div
                          className="cap-rich-table-resize"
                          role="separator"
                          aria-label={`${t('Ширина столбца', 'Column width')} ${c + 1}`}
                          aria-orientation="vertical"
                          aria-valuemin={50}
                          aria-valuemax={1200}
                          aria-valuenow={widths[c]}
                          tabIndex={0}
                          onPointerDown={(event) => {
                            if (event.button !== 0) return;
                            event.preventDefault();
                            event.stopPropagation();
                            resize.current = { column: c, x: event.clientX, width: widths[c], widths: [...widths] };
                            event.currentTarget.setPointerCapture?.(event.pointerId);
                          }}
                          onPointerMove={(event) => {
                            const drag = resize.current;
                            if (!drag || drag.column !== c) return;
                            const next = [...drag.widths];
                            next[c] = Math.max(50, Math.min(1200, Math.round(drag.width + event.clientX - drag.x)));
                            resize.current = { ...drag, widths: next };
                            setDraftWidths(next);
                          }}
                          onPointerUp={(event) => {
                            const drag = resize.current;
                            if (!drag) return;
                            resize.current = null;
                            update(rows, { widths: drag.widths });
                            setDraftWidths(null);
                            event.currentTarget.releasePointerCapture?.(event.pointerId);
                          }}
                          onPointerCancel={() => {
                            resize.current = null;
                            setDraftWidths(null);
                          }}
                          onKeyDown={(event) => {
                            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(event.key)) return;
                            event.preventDefault();
                            event.stopPropagation();
                            if (event.key === 'Escape') {
                              resize.current = null;
                              setDraftWidths(null);
                              return;
                            }
                            resizeColumn(
                              c,
                              event.key === 'Home'
                                ? 50
                                : event.key === 'End'
                                  ? 1200
                                  : widths[c] + (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 20 : 8)
                            );
                          }}
                        />
                      )}
                    </Tag>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>
      {!locked && (
        <BlockSettings>
          <div className="cap-rich-block-actions">
            <Button size="sm" onClick={() => update(resizeRichTextTable(rows, 'row', rowIndex + 1))}>
              {t('Добавить строку', 'Add row')}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                const nextWidths = [...widths];
                nextWidths.splice(columnIndex + 1, 0, 140);
                update(resizeRichTextTable(rows, 'column', columnIndex + 1), data.widths ? { widths: nextWidths } : {});
              }}
            >
              {t('Добавить столбец', 'Add column')}
            </Button>
            <Button
              size="sm"
              disabled={rows.length <= 1}
              onClick={() => update(resizeRichTextTable(rows, 'row', rowIndex, true))}
            >
              {t('Удалить строку', 'Delete row')}
            </Button>
            <Button
              size="sm"
              disabled={rows[0].length <= 1}
              onClick={() =>
                update(
                  resizeRichTextTable(rows, 'column', columnIndex, true),
                  data.widths ? { widths: widths.filter((_, i) => i !== columnIndex) } : {}
                )
              }
            >
              {t('Удалить столбец', 'Delete column')}
            </Button>
            <Button size="sm" disabled={spans || rowIndex === 0} onClick={() => move('row', rowIndex - 1)}>
              {t('Строку выше', 'Move row up')}
            </Button>
            <Button
              size="sm"
              disabled={spans || rowIndex === rows.length - 1}
              onClick={() => move('row', rowIndex + 1)}
            >
              {t('Строку ниже', 'Move row down')}
            </Button>
            <Button size="sm" disabled={spans || columnIndex === 0} onClick={() => move('column', columnIndex - 1)}>
              {t('Столбец влево', 'Move column left')}
            </Button>
            <Button
              size="sm"
              disabled={spans || columnIndex === rows[0].length - 1}
              onClick={() => move('column', columnIndex + 1)}
            >
              {t('Столбец вправо', 'Move column right')}
            </Button>
            <Button
              size="sm"
              disabled={!canMergeRichTextTableRange(rows, rect)}
              onClick={() => update(mergeRichTextTableRange(rows, rect))}
            >
              {t('Объединить выделенные ячейки', 'Merge selected cells')}
            </Button>
            <Button
              size="sm"
              disabled={columnIndex + (selectedCell.colSpan ?? 1) >= rows[0].length}
              onClick={() => update(mergeRichTextTableCells(rows, rowIndex, columnIndex, 'right'))}
            >
              {t('Объединить справа', 'Merge right')}
            </Button>
            <Button
              size="sm"
              disabled={rowIndex + (selectedCell.rowSpan ?? 1) >= rows.length}
              onClick={() => update(mergeRichTextTableCells(rows, rowIndex, columnIndex, 'down'))}
            >
              {t('Объединить снизу', 'Merge down')}
            </Button>
            <Button
              size="sm"
              disabled={Boolean(selectedCell.blocks)}
              onClick={() =>
                update(
                  rows.map((row, r) =>
                    row.map((cell, c) =>
                      r === rowIndex && c === columnIndex
                        ? { ...cell, blocks: [{ ...emptyDocument().blocks[0], content: [{ text: cell.text }] }] }
                        : cell
                    )
                  )
                )
              }
            >
              {t('Форматировать ячейку', 'Rich text cell')}
            </Button>
            <Button
              size="sm"
              disabled={(selectedCell.colSpan ?? 1) === 1 && (selectedCell.rowSpan ?? 1) === 1}
              onClick={() => update(splitRichTextTableCells(rows))}
            >
              {t('Разделить ячейки', 'Split cells')}
            </Button>
          </div>
          <div className="cap-rich-block-settings">
            <Select
              label={t('Цвет текста ячейки', 'Cell text color')}
              value={selectedCell.color ?? ''}
              options={[
                { value: '', label: t('По умолчанию', 'Default') },
                ...['neutral', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'].map((value) => ({
                  value,
                  label: value,
                })),
              ]}
              onValueChange={(color) => patchCells({ color: color || undefined })}
            />
            <Select
              label={t('Фон ячейки', 'Cell background')}
              value={selectedCell.background ?? ''}
              options={[
                { value: '', label: t('По умолчанию', 'Default') },
                ...['neutral', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple'].map((value) => ({
                  value,
                  label: value,
                })),
              ]}
              onValueChange={(background) => patchCells({ background: background || undefined })}
            />
            <Select
              label={t('Выравнивание ячейки', 'Cell alignment')}
              value={selectedCell.align ?? 'left'}
              options={[
                { value: 'left', label: t('Слева', 'Left') },
                { value: 'center', label: t('По центру', 'Center') },
                { value: 'right', label: t('Справа', 'Right') },
              ]}
              onValueChange={(align) =>
                patchCells({ align: align === 'left' ? undefined : (align as 'center' | 'right') })
              }
            />
            <Select
              label={t('Вертикальное выравнивание', 'Vertical alignment')}
              value={selectedCell.verticalAlign ?? 'top'}
              options={[
                { value: 'top', label: t('Сверху', 'Top') },
                { value: 'middle', label: t('По центру', 'Middle') },
                { value: 'bottom', label: t('Снизу', 'Bottom') },
              ]}
              onValueChange={(verticalAlign) =>
                patchCells({
                  verticalAlign: verticalAlign === 'top' ? undefined : (verticalAlign as 'middle' | 'bottom'),
                })
              }
            />
            <Checkbox
              label={t('Строка заголовков', 'Header row')}
              checked={data.header !== false}
              onChange={(event) => update(rows, { header: event.target.checked })}
            />
            <Checkbox
              label={t('Столбец заголовков', 'Header column')}
              checked={data.headerColumn === true}
              onChange={(event) => update(rows, { headerColumn: event.target.checked })}
            />
          </div>
          <span className="cap-rich-muted">
            {t(
              'Shift + щелчок выделяет диапазон ячеек. Перемещение строк и столбцов доступно после разделения объединённых ячеек.',
              'Shift-click selects a cell range. Split merged cells to move rows and columns.'
            )}
          </span>
        </BlockSettings>
      )}
    </div>
  );
}

/** Built-in serializable blocks. Host callbacks own navigation and external notifications. */
export function createRichTextBlockPresets(
  t: (ru: string, en: string) => string,
  options: RichTextBlockOptions = {}
): RichTextPreset[] {
  const preset = (
    type: string,
    label: string,
    icon: RichTextPreset['icon'],
    data: () => RichTextJson
  ): RichTextPreset => ({
    type,
    label,
    icon,
    keywords: [type],
    create: () => ({ content: [], data: data() }),
    render: (context) => <RichTextBlockView context={context} options={options} />,
  });
  return [
    preset('todo', t('Задача', 'To-do'), CheckSquare, () => ({ checked: false })),
    preset('divider', t('Разделитель', 'Divider'), Minus, () => ({})),
    preset('callout', t('Выноска', 'Callout'), MessageSquare, () => ({ icon: '💡', tone: 'neutral' })),
    preset('formula', t('Формула', 'Formula'), Sigma, () => ({ expression: '' })),
    preset('columns', t('Колонки', 'Columns'), Columns3, () => ({ columns: json([emptyDocument(), emptyDocument()]) })),
    preset('grid', t('Сетка', 'Grid'), Columns3, () => ({ columns: json([emptyDocument(), emptyDocument()]) })),
    preset('subpage-list', t('Дочерние страницы', 'Subpage list'), Files, () => ({ pages: [] })),
    preset('countdown', t('Обратный отсчёт', 'Countdown'), Timer, () => ({
      duration: 60,
      running: false,
      remaining: 60,
      isNotify: true,
      color: 'orange',
      timingType: 'duration',
    })),
    preset('reminder', t('Напоминание', 'Reminder'), Bell, () => ({
      date: '',
      time: '09:00',
      enabled: true,
      minutesBefore: 0,
    })),
    preset('button', t('Кнопка', 'Button'), MousePointer2, () => ({
      label: t('Открыть', 'Open'),
      action: 'OpenLink',
      url: '',
    })),
    preset('link', t('Ссылка', 'Link'), MousePointer2, () => ({ label: '', url: '' })),
    preset('table', t('Таблица', 'Table'), Table2, () => ({
      rows: [
        ['', ''],
        ['', ''],
      ],
      header: true,
    })),
  ];
}
/** Also usable in a host configuration dialog for inline formula, reminder and button objects. */
export function RichTextBlockView({ context, options = {} }: { context: Context; options?: RichTextBlockOptions }) {
  const t = useTranslate(),
    data = object(context.block.data),
    locked = context.disabled || context.readOnly;
  if (context.block.type === 'link') {
    const href = richTextSafeLink(text(data.url));
    return (
      <div className="cap-rich-link-block">
        {!locked && (
          <BlockSettings>
            <Input
              label={t('Текст ссылки', 'Link text')}
              value={text(data.label)}
              onChange={(event) => context.onDataChange({ ...data, label: event.target.value })}
            />
            <Input
              label="URL"
              value={text(data.url)}
              error={text(data.url) && !href ? t('Введите безопасную ссылку', 'Enter a valid link') : undefined}
              onChange={(event) => context.onDataChange({ ...data, url: event.target.value })}
            />
          </BlockSettings>
        )}
        {href ? (
          <a
            href={href}
            aria-disabled={context.disabled || undefined}
            onClick={(event) => {
              if (context.disabled) event.preventDefault();
            }}
          >
            {text(data.label) || href}
          </a>
        ) : (
          <span>{text(data.label) || t('Ссылка не задана', 'No link set')}</span>
        )}
      </div>
    );
  }
  return <BlockView context={context} options={options} />;
}

/** Inserts/removes a row or column while retaining spanning anchors and their content. */
export function resizeRichTextTable(
  rows: RichTextTableRows,
  axis: 'row' | 'column',
  index: number,
  remove = false
): RichTextTableRows {
  const count = axis === 'row' ? rows.length : (rows[0]?.length ?? 0);
  if ((remove && count <= 1) || index < 0 || index > count || (remove && index === count)) return rows;
  const height = rows.length + (axis === 'row' ? (remove ? -1 : 1) : 0);
  const width = (rows[0]?.length ?? 1) + (axis === 'column' ? (remove ? -1 : 1) : 0);
  const result: RichTextTableRows = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({ text: '', rowSpan: 1, colSpan: 1 }))
  );
  for (let r = 0; r < rows.length; r++)
    for (let c = 0; c < rows[r].length; c++) {
      const cell = rows[r][c];
      if (cell.colSpan === 0 || cell.rowSpan === 0) continue;
      let nr = r,
        nc = c,
        rs = Math.min(cell.rowSpan ?? 1, rows.length - r),
        cs = Math.min(cell.colSpan ?? 1, rows[r].length - c);
      let start = axis === 'row' ? r : c,
        span = axis === 'row' ? rs : cs;
      if (remove) {
        if (start <= index && start + span > index) {
          span--;
          if (!span) continue;
        }
        if (start > index) start--;
      } else if (start >= index) start++;
      else if (start + span > index) span++;
      if (axis === 'row') {
        nr = start;
        rs = span;
      } else {
        nc = start;
        cs = span;
      }
      result[nr][nc] = { ...cell, rowSpan: rs, colSpan: cs };
      for (let y = nr; y < nr + rs; y++)
        for (let x = nc; x < nc + cs; x++)
          if (y !== nr || x !== nc) result[y][x] = { text: '', rowSpan: 0, colSpan: 0 };
    }
  return result;
}

/** Removing a layout column keeps its blocks in the adjacent column, in document order. */
export function removeRichTextColumn(columns: RichTextDocument[], index: number): RichTextDocument[] {
  if (columns.length <= 1 || !columns[index]) return columns;
  const result = columns.map((column) => ({ blocks: [...column.blocks] }));
  const target = index > 0 ? index - 1 : 1;
  result[target].blocks =
    index > 0
      ? [...result[target].blocks, ...result[index].blocks]
      : [...result[index].blocks, ...result[target].blocks];
  result.splice(index, 1);
  return result;
}

export function moveRichTextTableLine(
  rows: RichTextTableRows,
  axis: 'row' | 'column',
  from: number,
  to: number
): RichTextTableRows {
  const length = axis === 'row' ? rows.length : (rows[0]?.length ?? 0);
  if (
    from < 0 ||
    to < 0 ||
    from >= length ||
    to >= length ||
    rows.some((row) => row.some((cell) => (cell.rowSpan ?? 1) !== 1 || (cell.colSpan ?? 1) !== 1))
  )
    return rows;
  const result = rows.map((row) => row.map((cell) => ({ ...cell })));
  if (axis === 'row') result.splice(to, 0, result.splice(from, 1)[0]);
  else result.forEach((row) => row.splice(to, 0, row.splice(from, 1)[0]));
  return result;
}
export function canMergeRichTextTableRange(
  rows: RichTextTableRows,
  [top, left, bottom, right]: [number, number, number, number]
): boolean {
  if (
    top < 0 ||
    left < 0 ||
    bottom >= rows.length ||
    right >= (rows[0]?.length ?? 0) ||
    bottom < top ||
    right < left ||
    (top === bottom && left === right)
  )
    return false;
  for (let r = 0; r < rows.length; r++)
    for (let c = 0; c < rows[r].length; c++) {
      const cell = rows[r][c];
      if (cell.rowSpan === 0 || cell.colSpan === 0) continue;
      const endRow = r + (cell.rowSpan ?? 1) - 1,
        endColumn = c + (cell.colSpan ?? 1) - 1;
      if (
        r <= bottom &&
        endRow >= top &&
        c <= right &&
        endColumn >= left &&
        (r < top || c < left || endRow > bottom || endColumn > right)
      )
        return false;
    }
  return true;
}
export function mergeRichTextTableRange(
  rows: RichTextTableRows,
  rect: [number, number, number, number]
): RichTextTableRows {
  if (!canMergeRichTextTableRange(rows, rect)) return rows;
  const [top, left, bottom, right] = rect,
    result = rows.map((row) => row.map((cell) => ({ ...cell })));
  const cells: RichTextTableCell[] = [];
  for (let r = top; r <= bottom; r++)
    for (let c = left; c <= right; c++) {
      const cell = rows[r][c];
      if (cell.rowSpan !== 0 && cell.colSpan !== 0) cells.push(cell);
      result[r][c] = { text: '', rowSpan: 0, colSpan: 0 };
    }
  result[top][left] = {
    ...rows[top][left],
    text: cells
      .map((cell) => cell.text)
      .filter(Boolean)
      .join('\n'),
    rowSpan: bottom - top + 1,
    colSpan: right - left + 1,
    ...(cells.some((cell) => cell.blocks)
      ? {
          blocks: cells.flatMap(
            (cell, index) =>
              cell.blocks ??
              (cell.text
                ? [{ id: emptyDocument().blocks[0].id, type: 'paragraph', content: [{ text: cell.text }] }]
                : [])
          ),
        }
      : {}),
  };
  return result;
}
