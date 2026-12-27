import type { CascadingMenuItem } from './cascading-menu.js';
import { richTextBlockIcon, richTextBlockIconAccent } from './rich-text-block-icon.js';
import type { RichTextBlock, RichTextPreset } from './rich-text-editor.js';

export function isEmptyRichTextParagraph(block: RichTextBlock) {
  return block.type === 'paragraph' && !block.content?.some((run) => run.text.length || run.inline);
}

export function richTextInsertionItems(
  presets: RichTextPreset[],
  t: (ru: string, en: string) => string,
  onSelect: (type: string) => void
): CascadingMenuItem[] {
  const basic = [
    'paragraph',
    'heading1',
    'heading2',
    'heading3',
    'heading4',
    'heading5',
    'heading6',
    'numbered',
    'bullet',
    'todo',
    'code',
    'quote',
    'callout',
    'divider',
    'link',
  ];
  const byType = new Map(presets.map((preset) => [preset.type, preset]));
  const command = (preset: RichTextPreset): CascadingMenuItem => ({
    id: preset.type,
    label: preset.label,
    icon: richTextBlockIcon(preset.type, preset.icon),
    color: richTextBlockIconAccent(preset.type),
    onSelect: () => onSelect(preset.type),
  });
  const items: CascadingMenuItem[] = [];
  for (const type of basic) {
    const preset = byType.get(type);
    if (preset) {
      items.push({ ...command(preset), group: t('Основные блоки', 'Basic blocks'), presentation: 'icon' });
      byType.delete(type);
    }
  }
  for (const preset of byType.values()) {
    items.push({ ...command(preset), group: t('Другие блоки', 'More blocks') });
  }
  return items;
}
