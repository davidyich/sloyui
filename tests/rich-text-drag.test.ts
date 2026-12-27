import { describe, expect, it } from 'vitest';
import { duplicateRichTextBlock, findBlockPath, transferRichTextBlock, unwrapRichTextQuote, wrapRichTextQuote } from '../src/components/rich-text-drag';
import type { RichTextDocument } from '../src/components/rich-text-editor';
const document: RichTextDocument = { blocks: [{ id:'grid', type:'columns', data:{ columns:[{ blocks:[{id:'a',type:'paragraph',content:[{text:'A'}]}] },{blocks:[]}] } },{id:'outside',type:'paragraph'}] };
describe('nested block transfer', () => {
  it('moves into an empty column without mutating the input or changing IDs', () => {
    const result = transferRichTextBlock(document, 'a', ['blocks',0,'data','columns',1,'blocks'], null)!;
    expect(findBlockPath(result,'a')).toEqual(['blocks',0,'data','columns',1,'blocks',0]);
    expect(findBlockPath(document,'a')).toEqual(['blocks',0,'data','columns',0,'blocks',0]);
    expect(result.blocks[0].id).toBe('grid');
  });
  it('rejects cycles and unknown targets', () => {
    expect(transferRichTextBlock(document,'grid',['blocks',0,'data','columns',1,'blocks'],null)).toBeNull();
    expect(transferRichTextBlock(document,'outside',['blocks',0,'data','columns',1,'blocks'],'missing')).toBeNull();
  });
});

it('wraps and unwraps selected quote children without changing their IDs', () => {
  const a = {id:'a',type:'paragraph',content:[{text:'One'}]}, b = {id:'b',type:'heading2',content:[{text:'Two'}]};
  const wrapped = wrapRichTextQuote([a,b], ['a','b'], 'quote')!;
  expect(wrapped).toEqual([{id:'quote',type:'quote',data:{children:[a,b]}}]);
  expect(unwrapRichTextQuote(wrapped,'quote')).toEqual([a,b]);
});
it('refreshes nested block and inline IDs without touching page references', () => {
  let counter = 0;
  const block = {id:'container',type:'quote',data:{children:[{id:'nested',type:'paragraph',content:[{text:'x',inline:{id:'inline',type:'link',data:{pageId:'page'}}}]}],pageId:'page'}} as unknown as import('../src/components/rich-text-editor').RichTextBlock;
  const copy = duplicateRichTextBlock(block, () => `new-${++counter}`);
  expect(copy.id).toBe('new-1');
  expect(copy.data).toMatchObject({pageId:'page',children:[{id:'new-2',content:[{inline:{id:'new-3',data:{pageId:'page'}}}]}]});
  expect(block.id).toBe('container');
});

it('protects only the leading root heading1 across root and nested transfers, with explicit opt-out', () => {
 const note: RichTextDocument = { blocks:[{id:'title',type:'heading1'}, {id:'quote',type:'quote',data:{children:[{id:'nested-title',type:'heading1'},{id:'nested-body',type:'paragraph'}]}}, {id:'body',type:'paragraph'}] };
 expect(transferRichTextBlock(note,'title',['blocks'],null)).toBeNull();
 expect(transferRichTextBlock(note,'body',['blocks'],'title')).toBeNull();
 expect(transferRichTextBlock(note,'nested-title',['blocks'],'title')).toBeNull();
 expect(transferRichTextBlock(note,'nested-title',['blocks'],'quote')!.blocks.map(block=>block.id)).toEqual(['title','nested-title','quote','body']);
 expect(transferRichTextBlock(note,'nested-title',['blocks',1,'data','children'],null)).not.toBeNull();
 expect(transferRichTextBlock(note,'title',['blocks'],null,{lockDocumentTitle:false})!.blocks.at(-1)?.id).toBe('title');
 const normal: RichTextDocument = {blocks:[{id:'first',type:'paragraph'},{id:'later-heading',type:'heading1'}]};
 expect(transferRichTextBlock(normal,'first',['blocks'],null)!.blocks[0].id).toBe('later-heading');
});
