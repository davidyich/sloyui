import { MarkdownRichTextEditor, type MarkdownRichTextEditorProps } from './markdown-rich-text-editor.js';

export interface MarkdownEditorV2Props extends Omit<MarkdownRichTextEditorProps, 'showToolbar' | 'uiVariant'> {}

/** Compatibility entry point for contextual Markdown editing. */
export function MarkdownEditorV2({ toolbarSize = 'xs', ...props }: MarkdownEditorV2Props) {
  return <MarkdownRichTextEditor {...props} uiVariant="context" toolbarSize={toolbarSize}/>;
}
