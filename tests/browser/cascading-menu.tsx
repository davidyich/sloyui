import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CascadingMenu, type CascadingMenuItem } from '../../src/components/cascading-menu.js';
import '../../src/styles/styles.css';
import '../../src/styles/cascading-menu.css';
const items: CascadingMenuItem[] = [
  { id:'first', label:'First', children: Array.from({length: 18}, (_, i) => ({ id:`child-${i}`, label:`Child ${i}`, onSelect: () => { document.body.dataset.selected = String(i); } })) },
  { id:'second', label:'Second', children:[{id:'other', label:'Other'},{id:'branch',label:'Branch',children:[{id:'leaf',label:'Leaf'}]}] },
  { id:'third', label:'Third' },
  { id:'format', label:'Format', children: ['Color','Background'].flatMap((group) => ['default','blue','green','yellow','orange','red','purple'].map((color,index) => ({ id:`${group}-${color}`, label:`${group} ${color}`, group, presentation:'swatch' as const, swatchRole:group === 'Color' ? 'text' as const : 'background' as const, color:color === 'default' ? undefined : color, checked:index===0, keepOpen:true, onSelect:() => {document.body.dataset.compact=`${group}-${color}`;} }))) },
  { id:'alignment', label:'Alignment', children: ['Alignment','Indent'].flatMap((group) => Array.from({length:group === 'Alignment' ? 3 : 2},(_,i)=>({id:`${group}-${i}`, label:`${group} ${i}`, group, presentation:'icon' as const, icon:'check' as const, checked:i === 0, checkRole: group === 'Indent' ? 'checkbox' as const : undefined, keepOpen:true,onSelect:()=>{document.body.dataset.compact=`${group}-${i}`;}}))) },
];
function Fixture() {
  const anchor = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false), [point, setPoint] = useState<{x:number; y:number} | undefined>();
  const [selected,setSelected] = useState<Record<string,string>>({Color:'default',Background:'default'});
  const liveItems = items.map(item => item.id !== 'format' ? item : {...item, children: item.children?.map(child => ({...child, disabled: child.id === 'Background-red' && selected.Background === 'red', checked:selected[child.group!] === child.id.split('-')[1], onSelect:() => {child.onSelect?.(); anchor.current?.focus(); setSelected(previous=>({...previous,[child.group!]:child.id.split('-')[1]}));}}))});
  const scrolling = new URLSearchParams(location.search).has('scroll');
  return <><div style={{height: scrolling ? 1600 : 0}}/><button ref={anchor} id="trigger" style={{position:scrolling ? 'absolute' : 'fixed', left:'var(--fixture-left, 80px)', top:'var(--fixture-top, 80px)'}} onClick={() => { setPoint(undefined); setOpen(value => !value); }} onContextMenu={event => { event.preventDefault(); setPoint({x:event.clientX,y:event.clientY}); setOpen(true); }} aria-haspopup="menu" aria-expanded={open}>Open</button><CascadingMenu placement={new URLSearchParams(location.search).has('side') ? 'right-start' : 'bottom-start'} open={open} onOpenChange={setOpen} anchorRef={anchor} point={point} label="Test menu" items={liveItems}/></>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
