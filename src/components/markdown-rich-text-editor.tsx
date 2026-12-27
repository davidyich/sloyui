import { useEffect, useRef, useState } from 'react';
import { RichTextEditor, type RichTextEditorProps, type RichTextDocument } from './rich-text-editor.js';
import { RichTextCover } from './rich-text-cover.js';
import { readRichTextCover, writeRichTextCover, type RichTextDocumentCover } from './rich-text-cover-source.js';
import { markdownToRichText, richTextToMarkdown } from './rich-text-markdown.js';

export interface MarkdownRichTextEditorProps extends Omit<RichTextEditorProps, 'value' | 'onValueChange' | 'presets'> {
  /** Disable interactive Markdown extensions for the conservative source-only bridge. */
  extensions?: boolean;
  /** Show the compact cover action on hover/focus. Existing covers remain visible when false. */
  showCoverControls?: boolean;
  value: string;
  onValueChange: (value: string) => void;
}
/** Source-preserving Markdown adapter around the canonical block editor. */
export function MarkdownRichTextEditor({
  value,
  onValueChange,
  extensions = true,
  showCoverControls = true,
  uiVariant = 'context',
  ...props
}: MarkdownRichTextEditorProps) {
  const coverSource = useRef(readRichTextCover(value));
  const [cover, setCover] = useState<RichTextDocumentCover | undefined>(() => coverSource.current.cover);
  const [document, setDocument] = useState(() => markdownToRichText(coverSource.current.body, { extensions }));
  const [generation, setGeneration] = useState(0);
  const knownValue = useRef(value);
  const knownExtensions = useRef(extensions);
  useEffect(() => {
    if (value === knownValue.current && extensions === knownExtensions.current) return;
    knownExtensions.current = extensions;
    coverSource.current = readRichTextCover(value);
    setCover(coverSource.current.cover);
    knownValue.current = value;
    setDocument(markdownToRichText(coverSource.current.body, { extensions }));
    setGeneration((item) => item + 1);
  }, [value, extensions]);
  const change = (next: RichTextDocument) => {
    const markdown = writeRichTextCover(richTextToMarkdown(next), cover, coverSource.current);
    coverSource.current = readRichTextCover(markdown);
    knownValue.current = markdown;
    setDocument(next);
    onValueChange(markdown);
  };
  const changeCover = (next: RichTextDocumentCover | undefined) => {
    const markdown = writeRichTextCover(richTextToMarkdown(document), next, coverSource.current);
    coverSource.current = readRichTextCover(markdown);
    knownValue.current = markdown;
    setCover(next);
    onValueChange(markdown);
  };
  return (
    <div className="cap-markdown-rich-editor">
      <RichTextCover
        cover={cover}
        onChange={changeCover}
        resolveAssetUrl={props.resolveAssetUrl}
        readOnly={props.readOnly || !showCoverControls}
        disabled={props.disabled}
      />
      <RichTextEditor uiVariant={uiVariant} key={generation} {...props} value={document} onValueChange={change} />
    </div>
  );
}
