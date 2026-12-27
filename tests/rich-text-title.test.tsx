import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichTextEditor, type RichTextDocument } from '../src/components/rich-text-editor';
afterEach(cleanup);
const initial: RichTextDocument = {
  blocks: [
    { id: 'title', type: 'heading1', content: [{ text: 'Document' }] },
    { id: 'body', type: 'paragraph', content: [{ text: 'Body' }] },
    { id: 'last', type: 'paragraph', content: [{ text: 'Last' }] },
  ],
};
function Editor({
  document = initial,
  lock = true,
  showStyle = false,
  readOnly = false,
}: {
  document?: RichTextDocument;
  lock?: boolean;
  showStyle?: boolean;
  readOnly?: boolean;
}) {
  const [value, setValue] = useState(document);
  return (
    <>
      <RichTextEditor
        label="Note"
        value={value}
        onValueChange={setValue}
        lockDocumentTitle={lock}
        showBlockStyle={showStyle}
        readOnly={readOnly}
      />
      <div data-testid="model">{JSON.stringify(value)}</div>
    </>
  );
}
const model = (): RichTextDocument => JSON.parse(screen.getByTestId('model').textContent!);
it('keeps the leading root heading editable without a draggable grip and allows keyboard/context actions', async () => {
  const user = userEvent.setup(),
    view = render(<Editor />);
  const row = view.container.querySelector('[data-document-title]')!;
  expect(row.querySelector('.cap-rich-editor-handle')).toBeNull();
  expect(row.querySelector('.lucide-ellipsis')).not.toBeNull();
  const title = screen.getByRole('textbox', { name: 'Note, блок 1' });
  await user.click(title);
  await user.keyboard('{End}');
  await user.type(title, '!');
  expect(
    model()
      .blocks[0].content?.map((run) => run.text)
      .join('')
  ).toContain('!');
  fireEvent.keyDown(title, { key: 'F10', shiftKey: true });
  expect(screen.getByRole('menu', { name: 'Действия с блоком' })).toBeVisible();
  expect(screen.getByRole('menuitem', { name: 'Переместить вниз' })).toBeDisabled();
  await user.keyboard('{Escape}');
  fireEvent.contextMenu(title, { clientX: 20, clientY: 30 });
  expect(screen.getByRole('menu', { name: 'Действия с блоком' })).toBeVisible();
});
it('blocks click and keyboard moves of body before title while allowing other moves', async () => {
  const user = userEvent.setup();
  render(<Editor />);
  const body = screen.getByRole('button', { name: 'Действия с блоком 2' });
  fireEvent.keyDown(body, { key: 'ArrowUp', altKey: true });
  expect(model().blocks.map((block) => block.id)).toEqual(['title', 'body', 'last']);
  const text = screen.getByRole('textbox', { name: 'Note, блок 2' });
  fireEvent.keyDown(text, { key: 'ArrowUp', ctrlKey: true, shiftKey: true });
  expect(model().blocks[0].id).toBe('title');
  await user.click(body);
  expect(screen.getByRole('menuitem', { name: 'Переместить вверх' })).toBeDisabled();
  await user.keyboard('{Escape}');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Действия с блоком 3' }), { key: 'ArrowUp', altKey: true });
  expect(model().blocks.map((block) => block.id)).toEqual(['title', 'last', 'body']);
});
it('supports freely reorderable generic documents through opt-out and normal first paragraphs', () => {
  const view = render(<Editor lock={false} />);
  expect(view.container.querySelector('[data-document-title]')).toBeNull();
  fireEvent.keyDown(screen.getByRole('button', { name: 'Действия с блоком 1' }), { key: 'ArrowDown', altKey: true });
  expect(model().blocks[0].id).toBe('body');
  view.unmount();
  render(<Editor document={{ blocks: initial.blocks.slice(1) }} />);
  fireEvent.keyDown(screen.getByRole('button', { name: 'Действия с блоком 1' }), { key: 'ArrowDown', altKey: true });
  expect(model().blocks[0].id).toBe('last');
});
it('leaves the first nested heading draggable and does not treat it as another document title', () => {
  render(
    <Editor
      document={{
        blocks: [
          initial.blocks[0],
          {
            id: 'quote',
            type: 'quote',
            data: {
              children: [
                { id: 'nested-title', type: 'heading1', content: [{ text: 'Nested' }] },
                { id: 'nested-body', type: 'paragraph', content: [{ text: 'Nested body' }] },
              ],
            },
          },
        ],
      }}
    />
  );
  const nested = screen.getByRole('textbox', { name: 'Содержимое, блок 1' }).closest('[data-rich-editor]')!;
  const action = within(nested as HTMLElement).getByRole('button', { name: 'Действия с блоком 1' });
  expect(action).toHaveClass('cap-rich-editor-handle');
  fireEvent.keyDown(action, { key: 'ArrowDown', altKey: true });
  expect((model().blocks[1].data as { children: { id: string }[] }).children.map((block) => block.id)).toEqual([
    'nested-body',
    'nested-title',
  ]);
});
it('renders type icons alongside unchanged grip controls, without visible type labels', () => {
  const view = render(<Editor showStyle lock={false} />);
  const icon = screen.getByRole('img', { name: 'Заголовок 1' });
  expect(icon).toHaveAttribute('title', 'Заголовок 1');
  expect(icon).toHaveAttribute('data-accent', 'blue');
  expect(icon.textContent).toBe('');
  expect(
    screen.getByRole('button', { name: 'Действия с блоком 2' }).querySelector('.lucide-grip-vertical')
  ).not.toBeNull();
  expect(view.container.querySelector('.cap-rich-editor-style')).toBeNull();
  expect(icon.closest('button')).toHaveAttribute('data-compound', 'true');
  expect(icon.closest('button')?.querySelector('.lucide-grip-vertical')).not.toBeNull();
});

it('never starts title dragging and clamps body drops to the first position after title', () => {
  const view = render(<Editor />);
  view.container.querySelectorAll<HTMLElement>('.cap-rich-editor-row').forEach((row, index) => {
    row.getBoundingClientRect = () => ({
      top: index * 40,
      bottom: index * 40 + 30,
      height: 30,
      left: 0,
      right: 300,
      width: 300,
      x: 0,
      y: index * 40,
      toJSON() {},
    });
  });
  const pointer = (element: HTMLElement, type: string, y: number) =>
    fireEvent(element, new MouseEvent(type, { bubbles: true, button: 0, clientX: 10, clientY: y }));
  const titleAction = screen.getByRole('button', { name: 'Действия с блоком 1' });
  pointer(titleAction, 'pointerdown', 5);
  pointer(titleAction, 'pointermove', 120);
  pointer(titleAction, 'pointerup', 120);
  expect(model().blocks.map((block) => block.id)).toEqual(['title', 'body', 'last']);
  expect(screen.queryByTestId('block-drop-marker')).toBeNull();
  const bodyAction = screen.getByRole('button', { name: 'Действия с блоком 3' });
  pointer(bodyAction, 'pointerdown', 85);
  pointer(bodyAction, 'pointermove', 0);
  pointer(bodyAction, 'pointerup', 0);
  expect(model().blocks.map((block) => block.id)).toEqual(['title', 'last', 'body']);
});

it('keeps type glyphs off by default and removes the entire rail in read-only documents', () => {
  const view = render(<Editor />);
  expect(view.container.querySelector('.cap-rich-editor-type-icon')).toBeNull();
  expect(view.container.querySelectorAll('.cap-rich-editor-rail')).toHaveLength(3);
  view.rerender(<Editor showStyle readOnly />);
  expect(view.container.querySelector('.cap-rich-editor-row-actions')).toBeNull();
});

it('shows a plus for an actually empty paragraph and never starts block dragging from it', async () => {
  const user = userEvent.setup();
  render(<Editor document={{ blocks: [{ id: 'empty', type: 'paragraph', content: [] }] }} showStyle />);
  const plus = screen.getByRole('button', { name: 'Добавить блок 1' });
  expect(plus.querySelector('.lucide-plus')).not.toBeNull();
  expect(plus.querySelector('.cap-rich-editor-type-icon')).toBeNull();
  fireEvent(plus, new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 10, clientY: 10 }));
  fireEvent(plus, new MouseEvent('pointermove', { bubbles: true, button: 0, clientX: 10, clientY: 100 }));
  expect(screen.queryByTestId('block-drop-marker')).toBeNull();
  expect(plus).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('menu', { name: 'Вставить блок' })).toBeVisible();
});

it('treats whitespace as content and records typing until a pointer moves', () => {
  const view = render(<Editor document={{ blocks: [{ id: 'space', type: 'paragraph', content: [{ text: ' ' }] }] }} />);
  expect(
    screen.getByRole('button', { name: 'Действия с блоком 1' }).querySelector('.lucide-grip-vertical')
  ).not.toBeNull();
  const text = screen.getByRole('textbox');
  fireEvent.input(text, { inputType: 'insertText' });
  expect(view.container.querySelector('[data-rich-editor]')).toHaveAttribute('data-rail-typing', 'true');
  fireEvent.pointerMove(text);
  expect(view.container.querySelector('[data-rich-editor]')).not.toHaveAttribute('data-rail-typing');
});

it('opens on press and distinguishes the desktop >2px drag threshold from touch tolerance', () => {
  render(<Editor />);
  const handle = screen.getByRole('button', { name: 'Действия с блоком 2' });
  const pointer = (type: string, x: number, pointerType = 'mouse') => {
    const event = new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: 45 });
    Object.assign(event, { pointerType, pointerId: 7 });
    fireEvent(handle, event);
  };
  pointer('pointerdown', 10);
  expect(screen.getByRole('menu', { name: 'Действия с блоком' })).toBeVisible();
  pointer('pointermove', 12);
  expect(screen.queryByTestId('block-drop-marker')).toBeNull();
  pointer('pointermove', 13);
  expect(screen.queryByTestId('block-drop-marker')).not.toBeNull();
  expect(screen.queryByRole('menu')).toBeNull();
  pointer('pointercancel', 13);
  pointer('pointerdown', 10, 'touch');
  pointer('pointermove', 13, 'touch');
  expect(screen.queryByTestId('block-drop-marker')).toBeNull();
  pointer('pointermove', 16, 'touch');
  expect(screen.queryByTestId('block-drop-marker')).not.toBeNull();
  pointer('pointercancel', 16, 'touch');
  expect(model().blocks.map((block) => block.id)).toEqual(['title', 'body', 'last']);
});
