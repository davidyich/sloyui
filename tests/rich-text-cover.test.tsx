import { useState } from 'react';
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readRichTextCover, writeRichTextCover } from '../src/components/rich-text-cover-source';
import { MarkdownRichTextEditor } from '../src/components/markdown-rich-text-editor';
it.each(['', '\uFEFF# Heading\r\n\r\nText\r\n', '# Heading\n'])(
  'leaves coverless Markdown byte exact: %j',
  (source) => {
    const parsed = readRichTextCover(source);
    expect(parsed.cover).toBeUndefined();
    expect(writeRichTextCover(parsed.body, undefined, parsed)).toBe(source);
  }
);
it('adds, edits and removes an optional cover without losing BOM, CRLF or unknown header fields', () => {
  const body = '\uFEFF# Heading\r\n\r\nText\r\n';
  const value = writeRichTextCover(body, { src: '../assets/photo.png', alt: 'Photo', x: 40, y: 70 });
  expect(value).toMatch(/^\uFEFF<!-- sloy:cover /);
  expect(value).toContain(' -->\r\n# Heading');
  const parsed = readRichTextCover(value);
  expect(parsed.body).toBe(body);
  expect(writeRichTextCover(parsed.body, parsed.cover, parsed)).toBe(value);
  expect(writeRichTextCover(parsed.body, undefined, parsed)).toBe(body);
});
it.each(['javascript:evil()', 'data:image/svg+xml;base64,AAAA', '//evil.test/image.png'])(
  'keeps an unsafe cover header opaque: %s',
  (src) => {
    const source = `<!-- sloy:cover ${JSON.stringify({ src })} -->\n# Heading\n`;
    expect(readRichTextCover(source)).toMatchObject({ body: source });
  }
);
it('edits cover URL, positions it, removes it and keeps read-only free of editing controls', () => {
  let last = '\uFEFF# Heading\r\n';
  function Example() {
    const [value, setValue] = useState(last);
    return (
      <MarkdownRichTextEditor
        label="Document"
        value={value}
        onValueChange={(next) => {
          last = next;
          setValue(next);
        }}
      />
    );
  }
  const view = render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: 'Добавить обложку' }));
  fireEvent.change(screen.getByLabelText('Адрес изображения'), { target: { value: '/cover.png' } });
  fireEvent.click(screen.getByRole('button', { name: 'Применить' }));
  expect(readRichTextCover(last).cover?.src).toBe('/cover.png');
  expect(last).toContain('\r\n# Heading\r\n');
  fireEvent.click(screen.getByRole('button', { name: 'Изменить обложку' }));
  fireEvent.click(screen.getByRole('button', { name: 'Изменить положение' }));
  fireEvent.change(screen.getByRole('spinbutton', { name: 'По вертикали (%)' }), { target: { value: '80' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить положение' }));
  expect(readRichTextCover(last).cover?.y).toBe(80);
  const readonly = last;
  fireEvent.click(screen.getByRole('button', { name: 'Изменить обложку' }));
  fireEvent.click(screen.getByRole('button', { name: 'Убрать обложку' }));
  expect(last).toBe('\uFEFF# Heading\r\n');
  view.unmount();
  render(<MarkdownRichTextEditor label="Readonly" value={readonly} onValueChange={vi.fn()} readOnly />);
  expect(document.querySelector('.cap-rich-cover-frame img')).toHaveAttribute('src', '/cover.png');
  expect(screen.queryByRole('button', { name: 'Изменить обложку' })).toBeNull();
});
it('keeps document emoji independent of a cover and serializes palette presets without assets', () => {
  const body = '\uFEFF# Heading\r\n';
  const icon = writeRichTextCover(body, { src: '', emoji: '🌱' });
  expect(readRichTextCover(icon).cover).toMatchObject({ emoji: '🌱' });
  expect(readRichTextCover(icon).cover?.src).toBeUndefined();
  const color = writeRichTextCover(body, { preset: 'blue', emoji: '🌱' });
  expect(readRichTextCover(color).cover).toMatchObject({ preset: 'blue', emoji: '🌱' });
  expect(writeRichTextCover(body, { emoji: '' })).toBe(body);
});
it('applies an emoji and preset through the compact menu', () => {
  let last = '# Heading\n';
  function Example() {
    const [value, setValue] = useState(last);
    return (
      <MarkdownRichTextEditor
        label="Icon document"
        value={value}
        onValueChange={(next) => {
          last = next;
          setValue(next);
        }}
      />
    );
  }
  render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: 'Добавить обложку' }));
  fireEvent.change(screen.getByLabelText('Значок'), { target: { value: '🌱' } });
  fireEvent.click(screen.getByRole('button', { name: 'Применить' }));
  expect(readRichTextCover(last).cover?.emoji).toBe('🌱');
  expect(document.querySelector('.cap-rich-cover-frame')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Добавить обложку' }));
  fireEvent.click(screen.getByRole('button', { name: 'Обложка: Синяя' }));
  fireEvent.click(screen.getByRole('button', { name: 'Применить' }));
  expect(readRichTextCover(last).cover?.preset).toBe('blue');
  fireEvent.click(screen.getByRole('button', { name: 'Изменить обложку' }));
  fireEvent.click(screen.getByRole('button', { name: 'Убрать обложку' }));
  expect(readRichTextCover(last).cover?.emoji).toBe('🌱');
  expect(readRichTextCover(last).cover?.preset).toBeUndefined();
});
it('separates new body text from an imported cover-only unterminated header', () => {
  const source = '<!-- sloy:cover {"src":"/cover.png"} -->';
  const parsed = readRichTextCover(source);
  expect(writeRichTextCover('New text\n', parsed.cover, parsed)).toBe(source + '\nNew text\n');
});
