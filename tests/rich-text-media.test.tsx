import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createRichTextBlock, type RichTextBlock } from '../src/components/rich-text-editor';
import {
  createRichTextMediaPresets,
  richTextFilesToBlocks,
  safeRichTextMediaUrl,
} from '../src/components/rich-text-media';
import { markdownToRichText, richTextToMarkdown } from '../src/components/rich-text-markdown';

describe('Rich text media', () => {
  it.each([
    'javascript:alert(1)',
    '//evil.test/x',
    'data:text/html;base64,PHNjcmlwdD4=',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'https://example.com/\nimage',
    'java\tscript:evil',
    '\\evil.test',
  ])('rejects active or ambiguous sources %s', (value) => {
    expect(safeRichTextMediaUrl(value, true)).toBeUndefined();
    expect(safeRichTextMediaUrl(value)).toBeUndefined();
  });
  it('imports files durably and retains image metadata through Markdown', async () => {
    const blocks = await richTextFilesToBlocks([
      new File(['pixels'], 'photo.png', { type: 'image/png' }),
      new File(['hello'], 'note.txt', { type: 'text/plain' }),
    ]);
    expect(blocks.map((block) => block.type)).toEqual(['image', 'file']);
    expect(blocks[0].data).toMatchObject({ name: 'photo.png', mime: 'image/png', size: 6 });
    expect((blocks[0].data as { src: string }).src).toMatch(/^data:image\/png;base64,/);
    expect(
      markdownToRichText(richTextToMarkdown({ blocks }), { extensions: true }).blocks.map((block) => block.data)
    ).toEqual(blocks.map((block) => block.data));
  });
  it('edits caption and size, applies crop explicitly and renders unsafe sources without an image', () => {
    function Example() {
      const [block, setBlock] = useState<RichTextBlock>({
        ...createRichTextBlock('image'),
        data: { src: 'https://example.com/image.png', name: 'Image' },
      });
      const preset = createRichTextMediaPresets()[0];
      return (
        <>
          {preset.render!({
            block,
            disabled: false,
            readOnly: false,
            editor: null,
            onContentChange: () => {},
            onDataChange: (data) => setBlock((previous) => ({ ...previous, data })),
          })}
          <output>{JSON.stringify(block.data)}</output>
        </>
      );
    }
    const { container } = render(<Example />);
    fireEvent.change(screen.getByLabelText('Подпись'), { target: { value: 'Caption' } });
    expect(container.querySelector('output')?.textContent).toContain('Caption');
    fireEvent.change(screen.getByLabelText('Адрес файла'), { target: { value: 'javascript:evil' } });
    expect(container.querySelector('figure img')).toBeNull();
  });
});

it('resolves companion asset paths through the trusted host without allowing blob URLs from source', async () => {
  const { resolveRichTextMediaUrl } = await import('../src/components/rich-text-media');
  const blob = 'blob:http://localhost:4317/86dd9bf0-6e12-4c40-a7b9-e6ad5217e179';
  expect(safeRichTextMediaUrl(blob, true)).toBeUndefined();
  expect(
    resolveRichTextMediaUrl('assets/photo.png', true, (path) => (path === 'assets/photo.png' ? blob : undefined))
  ).toBe(blob);
  expect(resolveRichTextMediaUrl('assets/photo.png', true, () => 'javascript:evil()')).toBeUndefined();
  expect(resolveRichTextMediaUrl('https://example.com/a.png', true)).toBe('https://example.com/a.png');
});

it('previews readonly scoped galleries with keyboard zoom, rotation, fit and cropped images', () => {
  const a = {
      ...createRichTextBlock('image'),
      data: { src: '/a.png', name: 'First image', crop: { x: 10, y: 10, width: 50, height: 50 } },
    },
    b = { ...createRichTextBlock('image'), data: { src: '/b.png', name: 'Second image' } };
  const preset = createRichTextMediaPresets(undefined, undefined, [a, b])[0];
  const { container } = render(
    <>
      {preset.render!({
        block: a,
        disabled: false,
        readOnly: true,
        editor: null,
        onContentChange: () => {},
        onDataChange: () => {},
      })}
    </>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Просмотреть изображение' }));
  expect(screen.getByRole('button', { name: 'Следующее изображение' })).toBeEnabled();
  const viewer = document.querySelector('.cap-rich-media-viewer')!;
  expect(document.querySelector('.cap-rich-media-viewer-image img')).toHaveAttribute('alt', 'First image');
  fireEvent.keyDown(viewer, { key: '+' });
  expect(screen.getByText('1 / 2 · 125%')).toBeInTheDocument();
  fireEvent.keyDown(viewer, { key: 'r' });
  expect(document.querySelector('.cap-rich-media-viewer-transform')).toHaveStyle({
    transform: 'translate(0px, 0px) scale(1.25) rotate(90deg)',
  });
  fireEvent.keyDown(viewer, { key: 'ArrowRight' });
  expect(document.querySelector('.cap-rich-media-viewer-image img')).toHaveAttribute('alt', 'Second image');
  expect(screen.getByText('2 / 2 · 100%')).toBeInTheDocument();
  fireEvent.keyDown(viewer, { key: '0' });
  expect(screen.getByText('2 / 2 · 100%')).toBeInTheDocument();
  expect(container.querySelector('details')).toBeNull();
});

it.each([
  { natural: 1, crop: undefined, explicit: undefined, expected: 32 },
  { natural: 320, crop: undefined, explicit: undefined, expected: 320 },
  { natural: 320, crop: { x: 0, y: 0, width: 50, height: 50 }, explicit: undefined, expected: 160 },
  { natural: 320, crop: undefined, explicit: 96, expected: 96 },
])('uses intrinsic cropped size and preserves explicit width: %j', ({ natural, crop, explicit, expected }) => {
  const block = {
    ...createRichTextBlock('image'),
    data: { src: '/sized.png', name: 'Sized', ...(crop ? { crop } : {}), ...(explicit ? { width: explicit } : {}) },
  };
  const preset = createRichTextMediaPresets()[0];
  const changed = vi.fn();
  const { container } = render(
    <>
      {preset.render!({
        block,
        disabled: false,
        readOnly: false,
        editor: null,
        onContentChange: () => {},
        onDataChange: changed,
      })}
    </>
  );
  const image = container.querySelector('img')!;
  Object.defineProperty(image, 'naturalWidth', { value: natural });
  Object.defineProperty(image, 'naturalHeight', { value: natural });
  fireEvent.load(image);
  expect(container.querySelector('.cap-rich-media-image')).toHaveStyle({ width: `${expected}px` });
  expect(changed).not.toHaveBeenCalled();
});
it('previews pointer resize locally, commits once on release and restores on cancel', () => {
  const block = { ...createRichTextBlock('image'), data: { src: '/sized.png', name: 'Sized', width: 320 } },
    changed = vi.fn(),
    preset = createRichTextMediaPresets()[0];
  const { container } = render(
    <>
      {preset.render!({
        block,
        disabled: false,
        readOnly: false,
        editor: null,
        onContentChange: () => {},
        onDataChange: changed,
      })}
    </>
  );
  const frame = container.querySelector('.cap-rich-media-image')!,
    figure = container.querySelector('figure')!,
    handle = screen.getByRole('button', { name: 'Изменить ширину изображения' });
  handle.setPointerCapture = vi.fn();
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue({ width: 320 } as DOMRect);
  vi.spyOn(figure, 'getBoundingClientRect').mockReturnValue({ width: 800 } as DOMRect);
  const pointer = (type: string, x: number) => fireEvent(handle, new MouseEvent(type, { bubbles: true, clientX: x }));
  pointer('pointerdown', 100);
  pointer('pointermove', 180);
  expect(frame).toHaveStyle({ width: '400px' });
  expect(changed).not.toHaveBeenCalled();
  pointer('pointercancel', 180);
  expect(frame).toHaveStyle({ width: '320px' });
  expect(changed).not.toHaveBeenCalled();
  pointer('pointerdown', 100);
  pointer('pointermove', 140);
  pointer('pointermove', 180);
  pointer('pointerup', 180);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ width: 400 }));
});
