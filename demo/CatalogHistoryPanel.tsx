import {useLayoutEffect,useRef,type ReactNode,type RefObject} from 'react';
import {Drawer} from '../src';
import {useDisclosurePresence} from '../src/components/disclosure';
import './catalog-history-panel.css';

/** Keep the outgoing panel mounted without keeping its controls interactive. */
export function CatalogHistoryPanel({open,narrow,title,onClose,returnFocus,children}:{open:boolean;narrow:boolean;title:string;onClose:()=>void;returnFocus:RefObject<HTMLElement|null>;children:ReactNode}){
 const present=useDisclosurePresence(open?[{id:'history',title,children}]:[],item=>item.id),root=useRef<HTMLElement>(null);
 const phase=present[0]?.phase;
 useLayoutEffect(()=>{
  if(!open&&root.current?.contains(document.activeElement)){
   const target=returnFocus.current??root.current.closest('.catalog-main-shell')?.querySelector<HTMLElement>('.catalog-main');
   target?.focus({preventScroll:true});
  }
 },[open,phase,returnFocus]);
 return present.map(({key,item,phase})=>narrow?<Drawer key={key} open={open} onOpenChange={value=>{if(!value)onClose();}} title={item.title} side="bottom" variant="edge" className="catalog-history-sheet"><div id="catalog-component-history" className="catalog-history-mobile-content">{item.children}</div></Drawer>:<aside key={key} ref={root} id="catalog-component-history" className="catalog-history-slot" data-presence={phase} aria-hidden={!open||undefined} inert={!open} onKeyDown={event=>{if(open&&event.key==='Escape'){event.preventDefault();onClose();}}}><div className="catalog-history-motion">{item.children}</div></aside>);
}
