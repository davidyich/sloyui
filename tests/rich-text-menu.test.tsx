import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichTextEditor, type RichTextDocument } from '../src/components/rich-text-editor';
afterEach(cleanup);
function Host({ initial }: { initial: RichTextDocument }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <RichTextEditor label="Note" value={value} onValueChange={setValue} />
      <output data-testid="model">{JSON.stringify(value)}</output>
    </>
  );
}
const read = () => JSON.parse(screen.getByTestId('model').textContent!) as RichTextDocument;
it('places type grid and common actions in the block menu', async () => {
  const user = userEvent.setup();
  render(<Host initial={{ blocks: [{ id: 'p', type: 'paragraph', content: [{ text: 'Text' }] }] }} />);
  await user.click(screen.getByRole('button', { name: 'Действия с блоком 1' }));
  const menu = screen.getByRole('menu', { name: 'Действия с блоком' });
  const grid = within(menu).getByRole('group', { name: 'Тип блока' });
  expect(within(grid).getByRole('menuitemradio', { name: 'Текст' })).toHaveAttribute('aria-checked', 'true');
  expect(within(grid).getByRole('menuitemradio', { name: 'Заголовок 2' })).toBeInTheDocument();
  const labels = within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.getAttribute('data-cascade-id'));
  expect(labels.indexOf('layout')).toBeLessThan(labels.indexOf('cut'));
  expect(labels.indexOf('cut')).toBeLessThan(labels.indexOf('copy'));
  expect(labels.indexOf('copy')).toBeLessThan(labels.indexOf('remove'));
  expect(labels.indexOf('remove')).toBeLessThan(labels.indexOf('below'));
});
it('updates table header switches and equalizes column widths without losing cells', async () => {
  const user = userEvent.setup();
  const rows = [
    ['A', 'B'],
    ['C', 'D'],
  ];
  render(<Host initial={{ blocks: [{ id: 'table', type: 'table', data: { rows, widths: [100, 200] } }] }} />);
  await user.click(screen.getByRole('button', { name: 'Действия с блоком 1' }));
  await user.click(screen.getByRole('menuitemcheckbox', { name: 'Строка заголовков' }));
  await user.click(screen.getByRole('menuitemcheckbox', { name: 'Столбец заголовков' }));
  await user.click(screen.getByRole('menuitem', { name: 'Выровнять ширину столбцов' }));
  expect(read().blocks[0].data).toMatchObject({ rows, header: false, headerColumn: true, widths: [150, 150] });
});
it('changes callout child type without removing its container or content', async () => {
  const user = userEvent.setup();
  render(
    <Host
      initial={{
        blocks: [
          {
            id: 'callout',
            type: 'callout',
            data: { tone: 'blue', children: [{ id: 'inner', type: 'paragraph', content: [{ text: 'Keep' }] }] },
          },
        ],
      }}
    />
  );
  await user.click(screen.getAllByRole('button', { name: 'Действия с блоком 1' })[0]);
  await user.click(screen.getByRole('menuitemradio', { name: 'Заголовок 2' }));
  expect(read().blocks[0]).toMatchObject({
    id: 'callout',
    type: 'callout',
    data: { tone: 'blue', children: [{ id: 'inner', type: 'heading2', content: [{ text: 'Keep' }] }] },
  });
});
it('unwraps a callout to the original children when its active type is chosen', async () => {
  const user = userEvent.setup();
  const children = [
    { id: 'nested', type: 'heading2', content: [{ text: 'Keep heading' }] },
    { id: 'next', type: 'paragraph', content: [{ text: 'Keep body' }] },
  ];
  render(<Host initial={{ blocks: [{ id: 'wrapper', type: 'callout', data: { children } }] }} />);
  await user.click(screen.getAllByRole('button', { name: 'Действия с блоком 1' })[0]);
  await user.click(screen.getByRole('menuitemradio', { name: 'Выноска' }));
  expect(read().blocks).toEqual(children);
});
