import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RichTextEditor, type RichTextDocument } from '../../src/components/rich-text-editor';
import '../../src/styles/styles.css';
function App(){const [value,setValue]=useState<RichTextDocument>({blocks:[{id:'callout',type:'callout',data:{icon:'💡',tone:'neutral'},content:[{text:'Idea'}]}]});return <><RichTextEditor label="Note" value={value} onValueChange={setValue}/><output data-testid="model">{JSON.stringify(value)}</output></>}
createRoot(document.getElementById('root')!).render(<App/>);
