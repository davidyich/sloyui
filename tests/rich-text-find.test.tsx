import { describe, expect, it } from 'vitest';
import type { RichTextDocument } from '../src/components/rich-text-editor';
import { richTextLines, richTextMatches, replaceRichTextMatches } from '../src/components/rich-text-find';
import { markdownToRichText, richTextToMarkdown } from '../src/components/rich-text-markdown';

describe('document find and replace', () => {
  it('finds literal text across marks and skips inline objects', () => {
    const document: RichTextDocument = {
      blocks: [
        {
          id: 'p',
          type: 'paragraph',
          content: [
            { text: 'Ä.', marks: ['bold'] },
            { text: 'bc' },
            { text: '\uFFFC', inline: { id: 'f', type: 'formula', data: { expression: 'bc' } } },
            { text: 'ä.bc' },
          ],
        },
      ],
    };
    const lines = richTextLines(document);
    expect(richTextMatches(lines, '.')).toHaveLength(2);
    expect(richTextMatches(lines, 'bcä')).toHaveLength(0);
    const matches = richTextMatches(lines, 'ä.BC');
    expect(matches.map(({ start, end }) => [start, end])).toEqual([
      [0, 4],
      [5, 9],
    ]);
    const next = replaceRichTextMatches(document, matches, 'xy');
    expect(next.blocks[0].content).toEqual([
      { text: 'xy', marks: ['bold'] },
      document.blocks[0].content![2],
      { text: 'xy' },
    ]);
    expect(document.blocks[0].content![0].text).toBe('Ä.');
  });
  it('replaces in ordinary cells, rich cells and columns without losing untouched Markdown', () => {
    const original = markdownToRichText(
      '# Heading\r\n\r\n| first | second |\r\n| --- | --- |\r\n| target | later |\r\n',
      { extensions: true }
    );
    const table = original.blocks.find((block) => block.type === 'table')!;
    original.blocks.push({
      id: 'columns',
      type: 'grid',
      data: { columns: [{ blocks: [{ id: 'nested', type: 'paragraph', content: [{ text: 'target' }] }] }] },
    });
    const hits = richTextMatches(richTextLines(original), 'TARGET');
    expect(hits).toHaveLength(2);
    const next = replaceRichTextMatches(original, hits, 'updated');
    expect(richTextMatches(richTextLines(next), 'updated')).toHaveLength(2);
    expect(richTextToMarkdown(next)).toContain('# Heading\r\n');
    expect(richTextLines(next).find((line) => line.id === table.id && line.text === 'updated')?.cell).toEqual([1, 0]);
    const nested: RichTextDocument = {
      blocks: [
        {
          id: 't',
          type: 'table',
          data: {
            rows: [[{ text: 'Target', blocks: [{ id: 'c', type: 'paragraph', content: [{ text: 'Target' }] }] }]],
          },
        },
      ],
    };
    expect(richTextMatches(richTextLines(nested), 'target')).toHaveLength(1);
    expect(
      richTextMatches(
        richTextLines(replaceRichTextMatches(nested, richTextMatches(richTextLines(nested), 'target'), 'done')),
        'done'
      )
    ).toHaveLength(1);
  });
});
