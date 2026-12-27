import { expect, it } from 'vitest';
import { applyRichTextInlineShortcut } from '../src/components/rich-text-shortcuts';
import type { RichTextRun } from '../src/components/rich-text-editor';
const convert = (text: string) => applyRichTextInlineShortcut([{ text }], text.length);
const plain = (runs: RichTextRun[]) => runs.map(run => run.text).join('');
it.each([['**bold**', ['bold']], ['*italic*', ['italic']], ['~~strike~~', ['strike']], ['`code`', ['code']], ['***both***', ['bold', 'italic']], ['__bold__', ['bold']], ['_italic_', ['italic']], ['~under~', ['underline']]])('converts %s with Quiet mark priority', (source, marks) => {
 const result = convert(source as string)!; expect(result).not.toBeNull(); expect(result.content[0].marks).toEqual(marks); expect(result.caret).toBe(result.content[0].text.length);
});
it('preserves styled runs on each side and inside, with a following space outside new marks', () => {
 const runs: RichTextRun[] = [{ text: 'Before ', color: 'red' }, { text: '**one', highlight: 'yellow' }, { text: ' two** ' }, { text: 'After', marks: ['underline'] }];
 const result = applyRichTextInlineShortcut(runs, 'Before **one two** '.length)!;
 expect(result.content).toEqual([{ text: 'Before ', color: 'red' }, { text: 'one', highlight: 'yellow', marks: ['bold'] }, { text: ' two', marks: ['bold'] }, { text: ' ' }, { text: 'After', marks: ['underline'] }]);
 expect(result.caret).toBe('Before one two '.length); expect(runs[1].text).toBe('**one');
});
it.each(['\\**escaped**', '**incomplete*', '* no*', 'a_b_c', '****x****', '\\$x$', 'cost$x$', '$x$suffix', '[x](javascript:alert(1))'])('does not convert escaped or incomplete syntax %s', source => { expect(convert(source)).toBeNull(); });
it('converts inline equations into one object while keeping surrounding styled content', () => {
 const result = applyRichTextInlineShortcut([{ text: 'Before $x^2$ After', color: 'blue' }], 12, { inlineId: 'formula-unique' })!;
 expect(result.content[1]).toMatchObject({ text: '\uFFFC', color: 'blue', inline: { id: 'formula-unique', type: 'formula', data: { expression: 'x^2', display: false } } });
 expect(result.caret).toBe(8); expect(plain(result.content)).toBe('Before \uFFFC After');
});
it('converts Markdown links with styled labels and a balanced URL', () => {
 const source: RichTextRun[] = [{ text: 'See [' }, { text: 'docs', marks: ['bold'] }, { text: '](https://example.com/a(b)) ' }];
 const result = applyRichTextInlineShortcut(source, plain(source).length)!;
 expect(result.content).toEqual([{ text: 'See ' }, { text: 'docs', marks: ['bold'], link: 'https://example.com/a(b)' }, { text: ' ' }]);
 expect(result.caret).toBe(9);
});
it('autolinks typed URLs on space, retaining punctuation and cursor location', () => {
 const source = 'See www.example.com. ', result = convert(source)!;
 expect(result.content[1]).toEqual({ text: 'www.example.com', link: 'https://www.example.com' });
 expect(plain(result.content)).toBe(source); expect(result.caret).toBe(source.length);
});
it('skips composition, code/source blocks and existing code or inline objects', () => {
 for (const blockType of ['code', 'source', 'markdown-source']) expect(applyRichTextInlineShortcut([{ text: '**bold**' }], 8, { blockType })).toBeNull();
 expect(applyRichTextInlineShortcut([{ text: '**bold**' }], 8, { isComposing: true })).toBeNull();
 expect(applyRichTextInlineShortcut([{ text: '**bold**', marks: ['code'] }], 8)).toBeNull();
 expect(applyRichTextInlineShortcut([{ text: '**' }, { text: '\uFFFC', inline: { id: 'atom', type: 'button' } }, { text: '**' }], 5)).toBeNull();
});
