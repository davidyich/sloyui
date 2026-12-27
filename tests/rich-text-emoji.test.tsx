import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichTextEmoji } from '../src/components/rich-text-emoji';
afterEach(() => {
  cleanup();
});
function Picker() {
  const [value, setValue] = useState('💡');
  return <RichTextEmoji value={value} onChange={setValue} />;
}
it('searches and selects emoji, remembers it, and accepts custom Unicode', async () => {
  const user = userEvent.setup();
  render(<Picker />);
  await user.click(screen.getByRole('button', { name: 'Выбрать emoji' }));
  await user.type(screen.getByRole('textbox', { name: 'Найти emoji' }), 'ракета');
  await user.click(screen.getByRole('button', { name: 'ракета 🚀' }));
  expect(screen.getByRole('textbox', { name: 'Значок' })).toHaveValue('🚀');
  await user.click(screen.getByRole('button', { name: 'Выбрать emoji' }));
  await user.clear(screen.getByRole('textbox', { name: 'Найти emoji' }));
  await user.click(screen.getByRole('combobox', { name: 'Категория' }));
  await user.click(screen.getByRole('option', { name: 'Недавние' }));
  expect(screen.getByRole('button', { name: 'ракета 🚀' })).toBeInTheDocument();
  await user.keyboard('{Escape}');
  const input = screen.getByRole('textbox', { name: 'Значок' });
  await user.clear(input);
  await user.type(input, '🪼');
  expect(input).toHaveValue('🪼');
});
