import {act,fireEvent,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {LocaleProvider} from '../src';
import {CatalogDocumentNavigation} from '../demo/CatalogDocumentNavigation';

const rect=(top:number)=>({x:0,y:top,left:0,top,right:200,bottom:top+36,width:200,height:36,toJSON(){}}) as DOMRect;
afterEach(()=>vi.restoreAllMocks());

describe('Catalogue documentation navigation',()=>{
 it('translates all four document destinations and preserves the selected hash',()=>{
  const onNavigate=vi.fn();
  const view=render(<LocaleProvider locale="ru"><CatalogDocumentNavigation route="changelog" onNavigate={onNavigate}/></LocaleProvider>);
  expect(screen.getByRole('tree',{name:'Документация'})).toBeInTheDocument();
  expect(screen.getAllByRole('treeitem').map(item=>item.textContent)).toEqual(['Обзор компонентов','Установка','История изменений','Инструкции']);
  expect(screen.getByRole('treeitem',{name:'История изменений'})).toHaveAttribute('href','#changelog');
  expect(screen.getByRole('treeitem',{name:'История изменений'})).toHaveAttribute('aria-current','page');
  view.rerender(<LocaleProvider locale="en"><CatalogDocumentNavigation route="changelog" onNavigate={onNavigate}/></LocaleProvider>);
  expect(screen.getByRole('tree',{name:'Documentation'})).toBeInTheDocument();
  expect(screen.getAllByRole('treeitem').map(item=>item.textContent)).toEqual(['Component overview','Installation','Changelog','Instructions']);
  expect(screen.getByRole('treeitem',{name:'Changelog'})).toHaveAttribute('aria-current','page');
  expect(onNavigate).not.toHaveBeenCalled();
 });

 it('moves keyboard focus without navigating and commits the focused destination',async()=>{
  const user=userEvent.setup(),onNavigate=vi.fn();
  render(<CatalogDocumentNavigation route="overview" onNavigate={onNavigate}/>);
  await user.tab();
  expect(screen.getByRole('treeitem',{name:'Обзор компонентов'})).toHaveFocus();
  await user.keyboard('{ArrowDown}');
  expect(screen.getByRole('treeitem',{name:'Установка'})).toHaveFocus();
  expect(onNavigate).not.toHaveBeenCalled();
  await user.keyboard('{Enter}');
  expect(onNavigate).toHaveBeenLastCalledWith('installation');
  await user.keyboard('{End} ');
  expect(screen.getByRole('treeitem',{name:'Инструкции'})).toHaveFocus();
  expect(onNavigate).toHaveBeenLastCalledWith('agents');
 });

 it('shares one moving hover across document rows while preserving selection and modified links',async()=>{
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
   if(this.getAttribute('href')==='#installation')return rect(36);
   if(this.getAttribute('href')==='#changelog')return rect(72);
   return rect(0);
  });
  const onNavigate=vi.fn(),{container}=render(<CatalogDocumentNavigation route="overview" onNavigate={onNavigate}/>);
  await act(async()=>{});
  const layer=container.querySelector<HTMLElement>('.cap-moving-highlight[data-kind="hover"]')!;
  fireEvent.pointerOver(screen.getByRole('treeitem',{name:'Установка'}));
  expect(layer).toHaveAttribute('data-visible','true');
  expect(layer.style.transform).toBe('translate3d(0px,36px,0)');
  fireEvent.pointerOver(screen.getByRole('treeitem',{name:'История изменений'}));
  expect(container.querySelectorAll('.cap-moving-highlight[data-kind="hover"]')).toHaveLength(1);
  expect(layer.style.transform).toBe('translate3d(0px,72px,0)');
  expect(screen.getByRole('treeitem',{name:'Обзор компонентов'})).toHaveAttribute('aria-selected','true');
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('treeitem',{name:'История изменений'}),{ctrlKey:true});
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('treeitem',{name:'История изменений'}));
  expect(onNavigate).toHaveBeenLastCalledWith('changelog');
 });
});
