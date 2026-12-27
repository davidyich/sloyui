import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { RichTextEditor, type RichTextDocument } from '../src/components/rich-text-editor';

function Note({ initial }: { initial: RichTextDocument }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <RichTextEditor value={value} onValueChange={setValue} label="Note" />
      <output data-testid="document">{JSON.stringify(value)}</output>
    </>
  );
}

it('replaces only the empty paragraph, retains its identity and undoes the insertion in one step', async () => {
  const user = userEvent.setup();
  const initial = {
    blocks: [
      { id: 'before', type: 'paragraph', content: [{ text: 'First' }] },
      { id: 'empty', type: 'paragraph', content: [] },
      { id: 'after', type: 'paragraph', content: [{ text: 'Last' }] },
    ],
  };
  render(<Note initial={initial} />);
  await user.click(screen.getByRole('button', { name: 'Добавить блок 2' }));
  const picker = screen.getByRole('menu', { name: 'Вставить блок' });
  await user.click(within(picker).getByRole('menuitem', { name: /^Таблица$/ }));
  const stored = () => JSON.parse(screen.getByTestId('document').textContent!) as RichTextDocument;
  expect(stored().blocks.map((block) => [block.id, block.type])).toEqual([
    ['before', 'paragraph'],
    ['empty', 'table'],
    ['after', 'paragraph'],
  ]);
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Note, блок 1' }), { key: 'z', ctrlKey: true });
  expect(stored()).toEqual(initial);
});

it('cancels insertion into a virtual first paragraph without writing the document', async () => {
  const user = userEvent.setup();
  render(<Note initial={{ blocks: [] }} />);
  const trigger = screen.getByRole('button', { name: 'Добавить блок 1' });
  await user.click(trigger);
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('menu', { name: 'Вставить блок' })).toBeNull();
  expect(screen.getByTestId('document').textContent).toBe('{"blocks":[]}');
  expect(trigger).toHaveFocus();
  await user.keyboard('{Enter}');
  const menu = screen.getByRole('menu', { name: 'Вставить блок' });
  await user.click(within(menu).getByRole('menuitem', { name: /^Заголовок 2$/ }));
  expect(
    JSON.parse(screen.getByTestId('document').textContent!).blocks.map((block: { type: string }) => block.type)
  ).toEqual(['heading2']);
});
