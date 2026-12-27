import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RichTextEditor, type RichTextDocument } from '../../src/components/rich-text-editor';
import '../../src/styles/styles.css';
const seed: RichTextDocument = {blocks:[{id:'columns',type:'columns',data:{columns:[{blocks:[{id:'left',type:'paragraph',content:[{text:'Left item'}]}]},{blocks:[{id:'right',type:'paragraph',content:[{text:'Right item'}]}]}]}},{id:'outer',type:'paragraph',content:[{text:'Outer item'}]}]};
function App(){const [value,setValue]=useState(seed);return <><RichTextEditor label="Root" uiVariant="context" value={value} onValueChange={setValue}/><RichTextEditor label="Other" value={{blocks:[{id:'other',type:'paragraph',content:[{text:'Other editor'}]}]}} onValueChange={()=>{}}/><pre data-testid="state">{JSON.stringify(value)}</pre></>}
createRoot(document.getElementById('root')!).render(<App/>);
