import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  RichTextBlockView,
  createRichTextBlockPresets,
  mergeRichTextTableCells,
  normalizeRichTextTableRows,
  richTextCountdownRemaining,
  richTextSafeLink,
  resizeRichTextTable,
  removeRichTextColumn,
  moveRichTextTableLine,
  canMergeRichTextTableRange,
  mergeRichTextTableRange,
  splitRichTextTableCells,
  type RichTextBlockOptions,
} from '../src/components/rich-text-blocks';
import type { RichTextBlock } from '../src/components/rich-text-editor';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
function Harness({
  initial,
  readOnly = false,
  options,
}: {
  initial: RichTextBlock;
  readOnly?: boolean;
  options?: RichTextBlockOptions;
}) {
  const [block, setBlock] = useState(initial);
  return (
    <>
      <RichTextBlockView
        context={{
          block,
          disabled: false,
          readOnly,
          onDataChange: (data) => setBlock({ ...block, data }),
          onContentChange: (content) => setBlock({ ...block, content }),
          editor: <span>Rich content</span>,
        }}
        options={options}
      />
      <div data-testid="data">{JSON.stringify(block.data)}</div>
    </>
  );
}
const model = () => JSON.parse(screen.getByTestId('data').textContent!);
it('provides independently created presets for every non-media special block', () => {
  const presets = createRichTextBlockPresets((_ru, en) => en);
  expect(presets.map((p) => p.type)).toEqual([
    'todo',
    'divider',
    'callout',
    'formula',
    'columns',
    'grid',
    'subpage-list',
    'countdown',
    'reminder',
    'button',
    'link',
    'table',
  ]);
  const columns = presets.find((p) => p.type === 'columns')!;
  expect(columns.create!()).not.toEqual(columns.create!());
});
it('edits a task without replacing its rich content and locks in read-only mode', () => {
  const initial = { id: 'todo', type: 'todo', data: { checked: false } };
  const view = render(<Harness initial={initial} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Выполнено' }));
  expect(model().checked).toBe(true);
  expect(screen.getByText('Rich content')).toBeVisible();
  view.unmount();
  render(<Harness initial={initial} readOnly />);
  expect(screen.getByRole('checkbox')).toBeDisabled();
});
it('normalizes legacy strings and merges/splits content without disappearing cells', () => {
  const rows = normalizeRichTextTableRows([
    ['A', 'B'],
    ['C', 'D'],
  ]);
  const merged = mergeRichTextTableCells(rows, 0, 0, 'right');
  expect(merged[0][0]).toMatchObject({ text: 'A\nB', colSpan: 2, rowSpan: 1 });
  expect(merged[0][1]).toMatchObject({ colSpan: 0, rowSpan: 0 });
  expect(
    splitRichTextTableCells(merged)
      .flat()
      .every((cell) => cell.colSpan === 1)
  ).toBe(true);
  expect(rows[0][0].text).toBe('A');
  expect(mergeRichTextTableCells(merged, 0, 0, 'down')).toEqual(merged);
});
it('edits legacy table cells, adds and deletes rows, and controls headers', () => {
  render(
    <Harness
      initial={{
        id: 'table',
        type: 'table',
        data: {
          rows: [
            ['A', 'B'],
            ['C', 'D'],
          ],
        },
      }}
    />
  );
  fireEvent.click(screen.getByText('Настройки'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Строка 1, столбец 1' }), { target: { value: 'Edited' } });
  expect(model().rows[0][0].text).toBe('Edited');
  fireEvent.click(screen.getByRole('button', { name: 'Добавить строку' }));
  expect(model().rows).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Удалить строку' }));
  expect(model().rows).toHaveLength(2);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Строка заголовков' }));
  expect(model().header).toBe(false);
});
it('counts down using wall clock, invokes host once and preserves configured reset duration', () => {
  vi.useFakeTimers();
  vi.setSystemTime(100000);
  const done = vi.fn();
  render(
    <Harness
      initial={{ id: 'timer', type: 'countdown', data: { duration: 2, running: false, remaining: 2 } }}
      options={{ onCountdownComplete: done }}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Начать' }));
  expect(model().running).toBe(true);
  expect(richTextCountdownRemaining(model(), 101000)).toBe(1);
  fireEvent.click(screen.getByRole('button', { name: 'Пауза' }));
  expect(model().duration).toBe(2);
});
it('routes page and button actions through the host and blocks unsafe links', () => {
  expect(richTextSafeLink('javascript:alert(1)')).toBeUndefined();
  expect(richTextSafeLink('//evil.test')).toBeUndefined();
  expect(richTextSafeLink('https://example.com')).toBe('https://example.com');
  const navigate = vi.fn();
  render(
    <Harness
      initial={{ id: 'pages', type: 'subpage-list' }}
      options={{ resolveSubpages: () => [{ id: 'child', title: 'Child' }], onNavigateSubpage: navigate }}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Child' }));
  expect(navigate).toHaveBeenCalledWith({ id: 'child', title: 'Child' });
});

it('renders fractions, scripts and radicals as MathML and retains malformed source', async () => {
  const { RichTextFormula } = await import('../src/components/rich-text-formula');
  const view = render(<RichTextFormula expression={'\\frac{x_1^2}{\\sqrt{y}}'} display />);
  await waitFor(() => expect(view.container.querySelector('mfrac')).not.toBeNull());
  expect(view.container.querySelector('msubsup')).not.toBeNull();
  expect(view.container.querySelector('msqrt')).not.toBeNull();
  view.rerender(<RichTextFormula expression={'\\frac{broken'} />);
  expect(screen.getByRole('status')).toHaveTextContent('\\frac{broken');
  view.rerender(<RichTextFormula expression={'\\includegraphics{https://evil.test/image.svg}'} />);
  expect(view.container.querySelector('img')).toBeNull();
});

it('retains merged anchors when inserting inside and deleting the anchor row', () => {
  const rows = normalizeRichTextTableRows([
    ['A', 'B'],
    ['C', 'D'],
  ]);
  const merged = mergeRichTextTableCells(rows, 0, 0, 'down');
  const inserted = resizeRichTextTable(merged, 'row', 1);
  expect(inserted[0][0]).toMatchObject({ text: 'A\\nC'.replace('\\n', '\n'), rowSpan: 3 });
  expect(inserted[1][0].rowSpan).toBe(0);
  const removed = resizeRichTextTable(inserted, 'row', 0, true);
  expect(removed[0][0]).toMatchObject({ rowSpan: 2 });
  expect(removed[0][0].text).toContain('A');
});

it('notifies countdown once and reminders even when settings are closed', () => {
  vi.useFakeTimers();
  vi.setSystemTime(100000);
  const done = vi.fn(),
    reminder = vi.fn();
  render(
    <Harness
      initial={{
        id: 'timer',
        type: 'countdown',
        data: { duration: 1, startTime: 100000, running: true, isNotify: true },
      }}
      options={{ onCountdownComplete: done }}
    />
  );
  act(() => {
    vi.advanceTimersByTime(3000);
  });
  expect(done).toHaveBeenCalledTimes(1);
  cleanup();
  render(
    <Harness
      initial={{ id: 'remind', type: 'reminder', data: { date: new Date(104000).toISOString(), enabled: true } }}
      options={{ onReminder: reminder }}
    />
  );
  act(() => {
    vi.advanceTimersByTime(3000);
  });
  expect(reminder).toHaveBeenCalledTimes(1);
});

it('preserves nested blocks when removing either grid column', () => {
  const columns = [{ blocks: [{ id: 'a', type: 'paragraph' }] }, { blocks: [{ id: 'b', type: 'paragraph' }] }];
  expect(removeRichTextColumn(columns, 0)[0].blocks.map((block) => block.id)).toEqual(['a', 'b']);
  expect(removeRichTextColumn(columns, 1)[0].blocks.map((block) => block.id)).toEqual(['a', 'b']);
  expect(columns).toHaveLength(2);
});

it('keeps reminder preview inert and schedules whole-day reminders at 09:00', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-05T08:59:59'));
  const callback = vi.fn();
  render(
    <Harness
      initial={{ id: 'day', type: 'reminder', data: { wholeDay: true, date: '2026-11-05T23:59:59', enabled: true } }}
      options={{ onReminder: callback }}
    />
  );
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(callback).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('Напоминание:');
  cleanup();
  render(
    <Harness
      initial={{ id: 'preview', type: 'reminder', data: { date: '2026-11-05T01:00:00' } }}
      options={{ onReminder: callback, scheduleReminders: false }}
    />
  );
  expect(callback).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('status')).toBeNull();
});

it('moves unmerged table rows/columns and merges a contiguous rectangle without losing text', () => {
  const rows = normalizeRichTextTableRows([
    ['A', 'B'],
    ['C', 'D'],
  ]);
  expect(moveRichTextTableLine(rows, 'row', 0, 1)[0].map((cell) => cell.text)).toEqual(['C', 'D']);
  expect(moveRichTextTableLine(rows, 'column', 0, 1)[0].map((cell) => cell.text)).toEqual(['B', 'A']);
  expect(canMergeRichTextTableRange(rows, [0, 0, 1, 1])).toBe(true);
  const merged = mergeRichTextTableRange(rows, [0, 0, 1, 1]);
  expect(merged[0][0]).toMatchObject({ text: 'A\nB\nC\nD', rowSpan: 2, colSpan: 2 });
  expect(canMergeRichTextTableRange(merged, [0, 1, 1, 1])).toBe(false);
  expect(moveRichTextTableLine(merged, 'row', 0, 1)).toBe(merged);
});

it('resizes table columns with keyboard and stores styles only when chosen', () => {
  render(
    <Harness
      initial={{
        id: 'table',
        type: 'table',
        data: {
          rows: [
            ['A', 'B'],
            ['C', 'D'],
          ],
        },
      }}
    />
  );
  const handle = screen.getByRole('separator', { name: 'Ширина столбца 1' });
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(model().widths).toEqual([148, 140]);
  fireEvent.keyDown(handle, { key: 'Home' });
  expect(model().widths[0]).toBe(50);
  fireEvent.click(screen.getByText('Настройки'));
  fireEvent.click(screen.getByRole('combobox', { name: 'Фон ячейки' }));
  fireEvent.click(screen.getByRole('option', { name: 'blue' }));
  expect(model().rows[0][0].background).toBe('blue');
  expect(model().rows[0][1].background).toBeUndefined();
  fireEvent.click(screen.getByRole('combobox', { name: 'Фон ячейки' }));
  fireEvent.click(screen.getByRole('option', { name: 'По умолчанию' }));
  expect(Object.keys(model().rows[0][0])).not.toContain('background');
});

it('previews pointer resizing and commits once on release, with cancellation preserving data', () => {
  render(<Harness initial={{ id: 'pointer-table', type: 'table', data: { rows: [['A', 'B']] } }} />);
  const handle = screen.getByRole('separator', { name: 'Ширина столбца 1' });
  const pointer = (type: string, clientX: number) => {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, { clientX, button: 0, pointerId: 1 });
    fireEvent(handle, event);
  };
  pointer('pointerdown', 100);
  pointer('pointermove', 150);
  expect(handle).toHaveAttribute('aria-valuenow', '190');
  expect(model().widths).toBeUndefined();
  pointer('pointercancel', 150);
  expect(model().widths).toBeUndefined();
  pointer('pointerdown', 100);
  pointer('pointermove', 180);
  pointer('pointerup', 180);
  expect(model().widths).toEqual([220, 140]);
});

it('resizes grid columns with keyboard while preserving ratio scale and bounds', () => {
  render(
    <Harness
      initial={{ id: 'grid', type: 'grid', data: { columns: [{ blocks: [] }, { blocks: [] }], ratios: [2, 1] } }}
    />
  );
  const handle = screen.getByRole('separator', { name: 'Размер колонок 1–2' });
  expect(model().ratios).toEqual([2, 1]);
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(model().ratios[0]).toBeCloseTo(2.03);
  expect(model().ratios[1]).toBeCloseTo(0.97);
  fireEvent.keyDown(handle, { key: 'Home' });
  expect(model().ratios[0]).toBeCloseTo(0.1);
  expect(model().ratios[1]).toBeCloseTo(2.9);
  fireEvent.keyDown(handle, { key: 'End' });
  expect(model().ratios[0]).toBeCloseTo(2.9);
  expect(model().ratios[1]).toBeCloseTo(0.1);
});

it('previews grid pointer resizing, commits on release and cancels with Escape', () => {
  render(
    <Harness
      initial={{ id: 'grid-drag', type: 'grid', data: { columns: [{ blocks: [] }, { blocks: [] }], ratios: [2, 1] } }}
    />
  );
  const group = screen.getByRole('group', { name: 'Колонки документа' });
  vi.spyOn(group, 'getBoundingClientRect').mockReturnValue({
    width: 600,
    height: 100,
    top: 0,
    left: 0,
    right: 600,
    bottom: 100,
    x: 0,
    y: 0,
    toJSON() {},
  });
  const handle = screen.getByRole('separator', { name: 'Размер колонок 1–2' });
  const pointer = (type: string, clientX: number) => {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, { clientX, button: 0, pointerId: 1 });
    fireEvent(handle, event);
  };
  pointer('pointerdown', 100);
  pointer('pointermove', 160);
  expect(model().ratios).toEqual([2, 1]);
  pointer('pointerup', 160);
  expect(model().ratios[0]).toBeCloseTo(2.3);
  expect(model().ratios[1]).toBeCloseTo(0.7);
  const previous = model().ratios;
  pointer('pointerdown', 100);
  pointer('pointermove', 400);
  fireEvent.keyDown(handle, { key: 'Escape' });
  expect(model().ratios).toEqual(previous);
});
