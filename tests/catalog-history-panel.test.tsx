import {act,fireEvent,render,screen} from '@testing-library/react';
import {useRef,useState} from 'react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {CatalogHistoryPanel} from '../demo/CatalogHistoryPanel';

beforeEach(()=>{
 vi.useFakeTimers();
 vi.stubGlobal('matchMedia',()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()}));
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

function Fixture({narrow=false}:{narrow?:boolean}){
 const [open,setOpen]=useState(false),trigger=useRef<HTMLButtonElement>(null);
 return <><button ref={trigger} onClick={()=>setOpen(current=>!current)}>Toggle history</button><CatalogHistoryPanel open={open} narrow={narrow} title="ParameterSlider" onClose={()=>setOpen(false)} returnFocus={trigger}><label>Draft<input defaultValue="Original"/></label><button onClick={()=>setOpen(false)}>Close history</button></CatalogHistoryPanel></>;
}

describe('Catalogue history panel presence',()=>{
 it('enters, makes the outgoing panel inert immediately, restores focus and removes it after its finite exit',()=>{
  const {container}=render(<Fixture/>);
  expect(container.querySelector('.catalog-history-slot')).not.toBeInTheDocument();
  fireEvent.click(screen.getByText('Toggle history'));
  const panel=container.querySelector('.catalog-history-slot')!;
  expect(panel).toHaveAttribute('data-presence','enter');
  act(()=>vi.advanceTimersByTime(40));
  expect(panel).toHaveAttribute('data-presence','open');
  screen.getByLabelText('Draft').focus();
  fireEvent.click(screen.getByText('Close history'));
  expect(panel).toHaveAttribute('data-presence','exit');
  expect(panel).toHaveAttribute('inert');
  expect(panel).toHaveAttribute('aria-hidden','true');
  expect(screen.getByText('Toggle history')).toHaveFocus();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  act(()=>vi.advanceTimersByTime(179));
  expect(panel).toBeInTheDocument();
  act(()=>vi.advanceTimersByTime(1));
  expect(panel).not.toBeInTheDocument();
 });

 it('reverses a closing panel without losing its draft or allowing an old exit timer to remove it',()=>{
  const {container}=render(<Fixture/>),toggle=screen.getByText('Toggle history');
  fireEvent.click(toggle);
  act(()=>vi.advanceTimersByTime(40));
  const panel=container.querySelector('.catalog-history-slot')!,field=screen.getByLabelText('Draft');
  fireEvent.change(field,{target:{value:'Kept draft'}});
  fireEvent.click(toggle);
  act(()=>vi.advanceTimersByTime(100));
  fireEvent.click(toggle);
  expect(container.querySelector('.catalog-history-slot')).toBe(panel);
  expect(screen.getByLabelText('Draft')).toBe(field);
  expect(field).toHaveValue('Kept draft');
  expect(panel).not.toHaveAttribute('inert');
  expect(panel).not.toHaveAttribute('aria-hidden');
  act(()=>vi.advanceTimersByTime(100));
  expect(panel).toBeInTheDocument();
  field.focus();
  fireEvent.keyDown(field,{key:'Escape'});
  expect(toggle).toHaveFocus();
  act(()=>vi.advanceTimersByTime(179));
  expect(panel).toBeInTheDocument();
  act(()=>vi.advanceTimersByTime(1));
  expect(panel).not.toBeInTheDocument();
 });

 it('completes desktop entry and exit immediately with reduced motion',()=>{
  vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()}));
  const {container}=render(<Fixture/>);
  fireEvent.click(screen.getByText('Toggle history'));
  expect(container.querySelector('.catalog-history-slot')).toHaveAttribute('data-presence','open');
  screen.getByLabelText('Draft').focus();
  fireEvent.click(screen.getByText('Close history'));
  expect(container.querySelector('.catalog-history-slot')).not.toBeInTheDocument();
  expect(screen.getByText('Toggle history')).toHaveFocus();
 });

 it('lets the narrow Drawer complete its exit and restores its opener before removing the dialog',()=>{
  render(<Fixture narrow/>);
  const toggle=screen.getByText('Toggle history');
  toggle.focus();
  fireEvent.click(toggle);
  const dialog=screen.getByRole('dialog',{name:'ParameterSlider'});
  fireEvent.change(screen.getByLabelText('Draft'),{target:{value:'Mobile draft'}});
  fireEvent.click(screen.getByText('Close history'));
  expect(dialog).toHaveAttribute('inert');
  expect(dialog.closest('.cap-modal-layer')).toHaveAttribute('data-state','closed');
  expect(toggle).toHaveFocus();
  act(()=>vi.advanceTimersByTime(90));
  fireEvent.click(toggle);
  expect(screen.getByRole('dialog',{name:'ParameterSlider'})).toBe(dialog);
  expect(screen.getByLabelText('Draft')).toHaveValue('Mobile draft');
  expect(dialog).not.toHaveAttribute('inert');
  act(()=>vi.advanceTimersByTime(100));
  expect(dialog).toBeInTheDocument();
  fireEvent.click(screen.getByText('Close history'));
  act(()=>vi.advanceTimersByTime(180));
  expect(dialog).not.toBeInTheDocument();
  expect(document.body.style.overflow).not.toBe('hidden');
 });
});
