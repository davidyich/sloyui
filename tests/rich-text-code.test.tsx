import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichTextCode, highlightRichTextCode } from '../src/components/rich-text-code';
import { RichTextEditor, type RichTextDocument } from '../src/components/rich-text-editor';
afterEach(cleanup);
function Editor({ language = 'js', readOnly = false }: { language?: string; readOnly?: boolean }) {
  const [value, setValue] = useState<RichTextDocument>({
    blocks: [
      {
        id: 'code',
        type: 'code',
        content: [{ text: 'const answer = 42;\n// Note' }],
        data: { codeLanguage: language },
      },
    ],
  });
  return (
    <>
      <RichTextEditor label="Code note" value={value} onValueChange={setValue} readOnly={readOnly} />
      <div data-testid="model">{JSON.stringify(value)}</div>
    </>
  );
}
const model = () => JSON.parse(screen.getByTestId('model').textContent!);
it('highlights editable code without adding syntax spans to the editing host', async () => {
  const user = userEvent.setup(),
    view = render(<Editor />);
  const textbox = screen.getByRole('textbox', { name: 'Code note, блок 1' });
  expect(view.container.querySelector('.cap-rich-code-overlay [data-token="keyword"]')).toHaveTextContent('const');
  expect(textbox.querySelector('[data-token]')).toBeNull();
  expect(textbox).toHaveAttribute('spellcheck', 'false');
  await user.click(textbox);
  await user.keyboard('{End}');
  await user.type(textbox, '!');
  expect(model().blocks[0].content[0].text).toContain('!');
  expect(textbox.querySelector('[data-token]')).toBeNull();
  fireEvent.keyDown(textbox, { key: 'z', ctrlKey: true });
  expect(model().blocks[0].content[0].text).toBe('const answer = 42;\n// Note');
});
it('keeps the existing editing host and native IME text during composition', () => {
  const view = render(<Editor />),
    textbox = screen.getByRole('textbox');
  fireEvent.compositionStart(textbox);
  expect(view.container.querySelector('.cap-rich-code-surface')).toHaveAttribute('data-composing', 'true');
  expect(screen.getByRole('textbox')).toBe(textbox);
  fireEvent.compositionEnd(textbox);
  expect(view.container.querySelector('.cap-rich-code-surface')).not.toHaveAttribute('data-composing');
});
it('persists language, line numbers, wrapping and collapse without changing source', async () => {
  const user = userEvent.setup();
  render(<Editor />);
  await user.click(screen.getByRole('combobox', { name: 'Язык кода' }));
  await user.click(screen.getByRole('option', { name: 'Python' }));
  expect(model().blocks[0].data.codeLanguage).toBe('python');
  await user.click(screen.getByRole('button', { name: 'Номера строк' }));
  expect(model().blocks[0].data.lineNumbers).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Переносить строки' }));
  expect(model().blocks[0].data.wrap).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Свернуть код' }));
  expect(model().blocks[0].data.collapsed).toBe(true);
  expect(screen.queryByRole('textbox')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Развернуть код' }));
  expect(model().blocks[0].data.collapsed).toBe(false);
  expect(screen.getByRole('textbox')).toHaveTextContent('const answer = 42;');
  expect(model().blocks[0].content[0].text).toBe('const answer = 42;\n// Note');
});
it('preserves unsupported languages and renders their exact safe source uncolored', () => {
  const view = render(<Editor language="custom-dsl" readOnly />);
  expect(screen.getByText('custom-dsl')).toBeVisible();
  expect(view.container.querySelector('.cap-rich-code-static')).toHaveTextContent('const answer = 42;');
  expect(view.container.querySelector('[data-token]')).toBeNull();
  expect(model().blocks[0].data.codeLanguage).toBe('custom-dsl');
});
it.each(['python', 'rust', 'go', 'sql', 'html'])('colors %s without interpreting source markup', (language) => {
  const source =
    language === 'html'
      ? '<script>alert("x")</script>'
      : language === 'sql'
        ? 'SELECT answer FROM notes WHERE id = 1'
        : 'return "example"';
  const view = render(<pre>{highlightRichTextCode(source, language)}</pre>);
  expect(view.container.querySelector('[data-token]')).not.toBeNull();
  expect(view.container.querySelector('script')).toBeNull();
  expect(view.container.textContent).toBe(source);
});
it('allows read-only display preferences locally while keeping disabled controls inert', async () => {
  const user = userEvent.setup(),
    view = render(<RichTextCode source="one\ntwo" language="text" readOnly />);
  await user.click(screen.getByRole('button', { name: 'Номера строк' }));
  expect(view.container.querySelector('.cap-rich-code-gutter')).not.toBeNull();
  view.rerender(<RichTextCode source="one\ntwo" language="text" disabled />);
  expect(screen.getByRole('button', { name: 'Номера строк' })).toBeDisabled();
});

it('opens the existing caption dialog directly from the code header and saves the caption', async () => {
  const user = userEvent.setup();
  render(<Editor />);
  await user.click(screen.getByRole('button', { name: 'Подпись к коду' }));
  expect(screen.getByRole('dialog', { name: 'Подпись к коду' })).toBeVisible();
  const field = screen.getByRole('textbox', { name: /^Подпись$/ });
  await user.type(field, 'example.js');
  expect(model().blocks[0].data.caption).toBe('example.js');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText('example.js')).toBeVisible();
});
