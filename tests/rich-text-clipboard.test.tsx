import {describe,it,expect} from 'vitest';
import {htmlToRichText,richTextFromClipboard,createRichTextClipboard,RICH_TEXT_CLIPBOARD_MIME} from '../src/components/rich-text-clipboard';
import {createRichTextBlock} from '../src/components/rich-text-editor';
import {markdownToRichText} from '../src/components/rich-text-markdown';
describe('Rich clipboard bridge',()=>{
 it('imports headings, nested lists, inline formatting, safe links, tables, code and images',()=>{
 const document=htmlToRichText('<h4>Heading</h4><p><b>Bold</b> <em>italic</em> <a href="https://example.com">link</a><span style="color:red;background-color:yellow">color</span> <img src="/image.png" alt="Inline"></p><ul><li>Parent<ul><li>Child</li></ul></li></ul><table><tr><th colspan="2">Title</th></tr><tr><td>A</td><td>B</td></tr></table><blockquote>Quote</blockquote><pre><code class="language-js">const x = 1;\n</code></pre>');
 expect(document.blocks.map(block=>block.type)).toEqual(['heading4','paragraph','bullet','bullet','table','quote','code']); expect(document.blocks[3].indent).toBe(1); expect(document.blocks[1].content).toContainEqual({text:'Bold',marks:['bold']});expect(document.blocks[1].content).toContainEqual({text:'link',link:'https://example.com'});expect(document.blocks[1].content).toContainEqual({text:'color',color:'red',highlight:'yellow'});expect(document.blocks[4].data).toMatchObject({rows:[[{text:'Title',colSpan:2,rowSpan:1}],['A','B']],header:true});expect(document.blocks[6].data).toEqual({codeLanguage:'js'});
 });
 it('strips active content and executable links/images without dropping readable text',()=>{
 const document=htmlToRichText('<script>alert(1)</script><iframe srcdoc="evil"></iframe><p onclick="evil()">Safe <a href="javascript:alert(1)">link</a><img src="data:image/svg+xml;base64,AAAA"><svg><script>evil()</script></svg></p>');expect(document.blocks).toHaveLength(1);expect(document.blocks[0].content).toEqual([{text:'Safe '},{text:'link'}]);
 });
 it('preserves arbitrary interactive payloads, Markdown bytes and block styling across internal formats',()=>{
 const document=markdownToRichText('# Exact\r\n\r\n');const block={...createRichTextBlock('reminder'),data:{date:'2026-11-10',enabled:true},align:'center' as const};document.blocks.push(block);const formats=createRichTextClipboard(document);for(const mime of [RICH_TEXT_CLIPBOARD_MIME,'text/html']){const restored=richTextFromClipboard({getData:type=>type===mime?formats[mime]:''})!;expect(restored.blocks[0].markdown).toEqual(document.blocks[0].markdown);expect(restored.blocks[0].id).not.toBe(document.blocks[0].id);expect(restored.blocks[1].data).toEqual(block.data);expect(restored.blocks[1].align).toBe('center');}
 });
 it('copies only selected substrings and preserves their run formatting',()=>{
 const a=createRichTextBlock('paragraph',[{text:'First ',marks:['bold']},{text:'second',link:'/safe'}]),b=createRichTextBlock('paragraph',[{text:'Last'}]);const formats=createRichTextClipboard({blocks:[a,b]},{start:{id:a.id,offset:3},end:{id:b.id,offset:2}});expect(formats['text/plain']).toBe('st second\nLa');const doc=richTextFromClipboard({getData:type=>formats[type]??''})!;expect(doc.blocks[0].content?.[0]).toEqual({text:'st ',marks:['bold']});
 });
 it('falls back safely on malformed custom data and unsupported HTML',()=>{expect(richTextFromClipboard({getData:type=>type===RICH_TEXT_CLIPBOARD_MIME?'{"blocks":[null]}':type==='text/html'?'<custom-note>Readable text</custom-note>':''})?.blocks[0].content).toEqual([{text:'Readable text'}]);});
});
it('uses plain inline insertion for ordinary clipboard text and rejects event media from HTML mocks',()=>{
 expect(richTextFromClipboard({getData:type=>type==='text/plain'?'inline':''})).toBeNull();
 expect(richTextFromClipboard({getData:type=>type==='text/plain'?'safe text':'<img src=x onerror=evil()>'})).toBeNull();
});
it('exports a portable visible HTML fallback with tables, images, checkboxes and formatting',()=>{
 const image={...createRichTextBlock('image'),data:{src:'/image.png',name:'Photo',caption:'Caption'}};
 const table={...createRichTextBlock('table'),data:{rows:[['A','B'],['1','2']],header:true}};
 const todo={...createRichTextBlock('todo',[{text:'Task',marks:['bold' as const]}]),data:{checked:true}};
 const formats=createRichTextClipboard({blocks:[image,table,todo]});
 const fallback=formats['text/html'].replace(/ data-sloy-rich-text="[^"]*"/,'');
 const document=htmlToRichText(fallback);
 expect(document.blocks.map(block=>block.type)).toEqual(['image','paragraph','table','todo']);
 expect(document.blocks.at(-1)?.data).toMatchObject({checked:true});
});
it('maps copied RGB colors onto semantic kit hues',()=>{
 const document=htmlToRichText('<p><span style="color:rgb(10, 80, 240);background-color:#ffda22">Semantic</span></p>');
 expect(document.blocks[0].content).toEqual([{text:'Semantic',color:'blue',highlight:'yellow'}]);
});
