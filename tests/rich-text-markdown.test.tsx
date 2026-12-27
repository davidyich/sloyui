import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { markdownToRichText, richTextToMarkdown, preserveMarkdownSourceEdit } from '../src/components/rich-text-markdown';
import { MarkdownRichTextEditor } from '../src/components/markdown-rich-text-editor';
import { createRichTextBlock } from '../src/components/rich-text-editor';

describe('Markdown source bridge', () => {
  it.each([
    '', '\n\r\n', '# Title\r\n\r\nParagraph with **bold** and `code`.\r\n',
    '\n  ## Heading ##\n\n+ first\n2. second\n> quote\n\n',
    '```rust\nfn main() {}\n```\n\n', '~~~js\nconst value = 1;\n~~~',
    '```js\nunclosed\n', '[link](https://example.com)\n\n![image](asset.png)\n',
    'Column | Column\n--- | ---\ncell | cell\n', '<details>\n<summary>Raw HTML</summary>\n</details>\n',
    '- [x] done\n  - nested\n\n[ref]: https://example.com\n', 'Title\n=====\n\nText  \nnext\n',
    '---\ntitle: Draft\n---\n\nEscaped \\*text\\*\n',
  ])('round-trips every untouched byte in %j', source => {
    expect(richTextToMarkdown(markdownToRichText(source))).toBe(source);
  });

  it.each(['pink', 'purple', 'yellow', 'orange', 'teal', 'rose'])('keeps %s text and highlight marks editable through Markdown', color => {
    for (const attribute of ['color', 'highlight'] as const) {
      const source = `<span data-cap-${attribute}="${color}">Original</span>\n`;
      const document = markdownToRichText(source, { extensions: true });
      expect(document.blocks[0].content![0][attribute]).toBe(color);
      document.blocks[0].content![0].text = 'Updated';
      expect(richTextToMarkdown(document)).toBe(source.replace('Original', 'Updated'));
    }
  });

  it('edits a supported block without rewriting adjacent unsupported source or separators', () => {
    const source = '# Title\r\n\r\n| Left | Right |\r\n| --- | --- |\r\n| a | b |\r\n\r\n[ref]: https://example.com\r\n';
    const document = markdownToRichText(source);
    document.blocks[0].content = [{ text: 'Updated' }];
    expect(richTextToMarkdown(document)).toBe(source.replace('# Title', '# Updated'));
    expect(document.blocks.filter(block => block.type === 'markdown-source')).toHaveLength(2);
  });

  it('preserves unknown fence languages and grows a fence to safely contain edited delimiters', () => {
    const document = markdownToRichText('~~~rust\nfn main() {}\n~~~\n');
    document.blocks[0].content = [{ text: '~~~\nchanged' }];
    expect(richTextToMarkdown(document)).toBe('~~~~rust\n~~~\nchanged\n~~~~\n');
    document.blocks[0].data = { codeLanguage: 'ts' };
    expect(richTextToMarkdown(document)).toContain('~~~~ts\n');
  });

  it('serializes inserted rich marks and code without interpreting HTML', () => {
    const document = { blocks: [createRichTextBlock('paragraph', [{ text: '<safe>' }, { text: 'bold', marks: ['bold'] }]), createRichTextBlock('code', [{ text: '```\nconst x = 1;' }])] };
    expect(richTextToMarkdown(document)).toBe('\\<safe\\>**bold**\n\n````\n```\nconst x = 1;\n````\n');
  });
});

it('edits source-backed code through CodeBlock and retains exact untouched blocks', async () => {
  const user = userEvent.setup(), changed = vi.fn();
  function Editor() { const [value, setValue] = useState('# Note\n\n```js\nconst x = 1;\n```\n\n[ref]: /exact\n'); return <MarkdownRichTextEditor label="Markdown note" value={value} onValueChange={next => {setValue(next);changed(next);}}/>; }
  const { container } = render(<Editor/>);
  const textbox = screen.getByRole('textbox', { name: 'Markdown note, блок 2' });
  expect(textbox.closest('.cap-code')).toBeTruthy();
  textbox.textContent = 'const x = 2;'; fireEvent.input(textbox);
  expect(changed).toHaveBeenLastCalledWith('# Note\n\n```js\nconst x = 2;\n```\n\n[ref]: /exact\n');
  await user.click(container.querySelector('.cap-code-actions button[aria-label="Переносить строки"]')!);
  expect(textbox.closest('.cap-code')).toHaveAttribute('data-wrap');
});


it('preserves mixed original line endings around textarea source edits', () => {
  const previous = '# Old\r\n\r\nParagraph\n\nEnd\r';
  expect(preserveMarkdownSourceEdit(previous, '# New\n\nParagraph\n\nEnd\n')).toBe(previous.replace('Old', 'New'));
  expect(preserveMarkdownSourceEdit(previous, '# Old\n\nParagraph\n\nEnd\n')).toBe(previous);
});


it('keeps reordered unterminated source blocks separate', () => {
  const document = markdownToRichText('# First\n\n# Last');
  document.blocks.reverse();
  expect(richTextToMarkdown(document)).toBe('\n# Last\n\n# First\n');
});

it('escapes new paragraph block markers rather than creating unintended headings or lists', () => {
  expect(richTextToMarkdown({ blocks: [createRichTextBlock('paragraph', [{ text: '# literal\n2. literal' }])] })).toBe('\\# literal\n2\\. literal\n');
});

it('retains every extension payload, inline object, block style and nested data after Markdown edits', () => {
  const block = { ...createRichTextBlock('reminder', [{ text: 'Meet' }]), align: 'center' as const, color: 'red', background: 'yellow', indent: 2, data: { date: '2026-11-06', enabled: true, unknown: { closing: '--> <script>', list: [1, false, null] } } };
  const source = richTextToMarkdown({ blocks: [block] });
  expect(source).toContain('<!-- sloy:block ');
  const next = markdownToRichText(source, { extensions: true });
  const { id: _id, markdown: _markdown, ...actual } = next.blocks[0];
  const { id: _old, ...expected } = block;
  expect(actual).toEqual(expected);
  expect(richTextToMarkdown(next)).toBe(source);
});

it('parses standalone escaped image labels while retaining their original Markdown bytes', () => {
  const source = '![A \\[label\\]](https://example.com/image.png)\r\n';
  const document = markdownToRichText(source, { extensions: true });
  expect(document.blocks[0].type).toBe('image');
  expect(document.blocks[0].data).toMatchObject({ name: 'A [label]', src: 'https://example.com/image.png' });
  expect(richTextToMarkdown(document)).toBe(source);
});

it.each(['javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', '//evil.test/image.png'])('keeps unsafe image syntax opaque: %s', url => {
  const source = `![unsafe](${url})\n`;
  const document = markdownToRichText(source, { extensions: true });
  expect(document.blocks[0].type).toBe('markdown-source');
  expect(richTextToMarkdown(document)).toBe(source);
});

it('imports and edits standard headings, todos, formulas and tables without extension envelopes', () => {
  const source = '###### Small\r\n\r\n- [ ] Task\r\n\r\n$$\r\nx^2\r\n$$\r\n\r\n| A | B |\r\n| --- | --- |\r\n| 1 | 2 |\r\n';
  const document = markdownToRichText(source, { extensions: true });
  expect(document.blocks.map(block => block.type)).toEqual(['heading6', 'todo', 'formula', 'table']);
  expect(richTextToMarkdown(document)).toBe(source);
  document.blocks[0].content = [{ text: 'Updated' }];
  document.blocks[1].data = { checked: true };
  document.blocks[2].data = { expression: 'y^2' };
  document.blocks[3].data = { rows: [['New', 'B'], ['1', '2']] };
  const result = richTextToMarkdown(document);
  expect(result).toContain('###### Updated'); expect(result).toContain('- [x] Task'); expect(result).toContain('y^2'); expect(result).toContain('| New | B |'); expect(result).not.toContain('sloy:block');
});

it.each(['image.png', '../image.png', 'data:image/png;base64,YQ==', 'https://example.com/a.png'])('imports a safe standard image %s', src => {
  const document = markdownToRichText(`![Image](${src})\n`, { extensions: true });
  expect(document.blocks[0].type).toBe('image');
  document.blocks[0].data = { src, name: 'Changed' };
  expect(richTextToMarkdown(document)).toBe(`![Changed](${src})\n`);
});

it.each([{ type: 'paragraph', content: [null] }, { type: 'paragraph', content: [{text: 3}] }, { type: 'paragraph', content: [{text: 'bad', marks: 'bold'}] }, {type: 'paragraph', content: [{text: 'x', inline: {type: null}}]}])('preserves malformed extension payload as opaque source', payload => {
  const source = `<!-- sloy:block ${JSON.stringify(payload)} -->\nFallback\n<!-- /sloy:block -->\n`;
  const document = markdownToRichText(source, { extensions: true });
  expect(document.blocks[0].type).toBe('markdown-source');
  expect(richTextToMarkdown(document)).toBe(source);
});

it('retains merged table cells in readable Markdown with lossless extension data', () => {
  const block = createRichTextBlock('table'); block.data = { rows: [[{text: 'Merged', colSpan: 2}], ['A', 'B']], header: true };
  const source = richTextToMarkdown({blocks: [block]});
  expect(source).toContain('| Merged');
  expect(markdownToRichText(source, {extensions:true}).blocks[0].data).toEqual(block.data);
});

it('keeps mixed paragraph images editable inline and preserves their surrounding source until edited', () => {
  const source = 'Before ![A \\[label\\]](../image.png "Caption") after **bold**.\r\n';
  const document = markdownToRichText(source, {extensions:true});
  expect(document.blocks[0].type).toBe('paragraph');
  expect(document.blocks[0].content?.find(run => run.inline)?.inline).toMatchObject({type:'image',data:{src:'../image.png',name:'A [label]',caption:'Caption'}});
  expect(richTextToMarkdown(document)).toBe(source);
  document.blocks[0].content![0].text = 'Changed ';
  const edited = richTextToMarkdown(document);
  expect(edited).toContain('Changed ![A \\[label\\]](../image.png "Caption")');
  expect(markdownToRichText(edited, {extensions:true}).blocks[0].content).toEqual(document.blocks[0].content);
});

it('keeps escaped image destinations and nested invalid extension blocks safe', () => {
  const source = '![Name](image\\(1\\).png)\n';
  const document = markdownToRichText(source, {extensions:true});
  expect(document.blocks[0].data).toMatchObject({src:'image(1).png'});
  expect(richTextToMarkdown(document)).toBe(source);
  const invalid = '<!-- sloy:block '+ JSON.stringify({type:'grid',data:{columns:[{blocks:[{type:'paragraph',content:[null]}]}]}}) +' -->\nGrid\n<!-- /sloy:block -->\n';
  expect(markdownToRichText(invalid, {extensions:true}).blocks[0].type).toBe('markdown-source');
});
it('recognizes a BOM-prefixed heading while preserving original bytes and CRLF after edits',()=>{
 const source='\uFEFF# Heading\r\n\r\nParagraph\r\n';const document=markdownToRichText(source,{extensions:true});expect(document.blocks[0].type).toBe('heading1');expect(richTextToMarkdown(document)).toBe(source);document.blocks[0].content=[{text:'Edited'}];expect(richTextToMarkdown(document)).toBe(source.replace('Heading','Edited'));
});
