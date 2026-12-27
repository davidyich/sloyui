import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { MarkdownRichTextEditor, LocaleProvider } from '../src';

function FileEditor({ initial = '', showBlockStyle = false }) {
  const [source, setSource] = useState(initial);
  return <LocaleProvider locale="en"><MarkdownRichTextEditor label="Document" value={source} onValueChange={setSource} showBlockStyle={showBlockStyle}/><output data-testid="source">{source}</output></LocaleProvider>;
}

it('shows compact accessible type icons only when requested without adding visible labels', () => {
  const view = render(<FileEditor initial="## Title"/>);
  expect(view.container.querySelector('.cap-rich-editor-style')).toBeNull();
  expect(screen.getByRole('button', { name: 'Block actions 1' })).toBeInTheDocument();
  view.rerender(<FileEditor initial="## Title" showBlockStyle/>);
  expect(view.container.querySelector('.cap-rich-editor-style')).toBeNull();
  const indicator = screen.getByRole('img', { name: 'Heading 2' });
  expect(indicator).toHaveAttribute('title', 'Heading 2');
  expect(indicator.querySelector('svg')).toHaveClass('lucide-heading-2');
  expect(indicator).toHaveAttribute('data-accent', 'blue');
  expect(indicator.textContent).toBe('');
  expect(screen.getByRole('button', { name: 'Block actions 1' }).querySelector('.lucide-grip-vertical')).not.toBeNull();
});

it('inserts an inline formula from a slash in the middle of prose, edits it, then restores it from Markdown', async () => {
  const user = userEvent.setup();
  const view = render(<FileEditor initial="Work "/>);
  const textbox = screen.getByRole('textbox',{name:'Document, block 1'});
  await user.click(textbox); await user.keyboard('{End}/formula{Enter}');
  const dialog = await screen.findByRole('dialog',{name:'Formula'});
  const settings = dialog.querySelector('summary');
  if (settings) await user.click(settings);
  const sourceInput = await screen.findByRole('textbox',{name:/LaTeX/});
  await user.type(sourceInput, 'x^2');
  await user.keyboard('{Escape}');
  const saved = screen.getByTestId('source').textContent!;
  expect(saved).toContain('x^2'); expect(saved).toContain('Work ');
  view.unmount(); const reopened = render(<FileEditor initial={saved}/>);
  await waitFor(() => expect(reopened.container.querySelector('[data-inline-id] math msup')).not.toBeNull());
  expect(screen.getByRole('textbox',{name:'Document, block 1'})).toHaveTextContent('Work ');
});

it('embeds a pasted local image and reopens it as an image block with a durable source', async () => {
  const view = render(<FileEditor/>);
  const image = new File([Uint8Array.of(1,2,3)],'note.png',{type:'image/png'});
  fireEvent.paste(screen.getByRole('textbox',{name:'Document, block 1'}),{clipboardData:{ files:[image],getData:()=>'' }});
  await waitFor(() => expect(screen.getByTestId('source')).toHaveTextContent('data:image/png;base64,AQID'));
  const saved = screen.getByTestId('source').textContent!;
  view.unmount(); const reopened = render(<FileEditor initial={saved}/>);
  expect(reopened.container.querySelector('img')).toHaveAttribute('src','data:image/png;base64,AQID');
});

it('selects the whole document across editable hosts and replaces it in one undo step', async () => {
  const user = userEvent.setup();
  render(<FileEditor initial={'First\n\n---\n\nLast'}/>);
  const first = screen.getByRole('textbox',{name:'Document, block 1'});
  await user.click(first); await user.keyboard('{Control>}a{/Control}{Backspace}');
  expect(screen.getAllByRole('textbox')).toHaveLength(1);
  await user.keyboard('{Control>}z{/Control}');
  expect(screen.getByTestId('source')).toHaveTextContent('First --- Last');
});
