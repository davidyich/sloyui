import { AlignCenter, AlignLeft, AlignRight, IndentDecrease, IndentIncrease, RotateCcw } from 'lucide-react';
import type { CascadingMenuItem } from './cascading-menu.js';

type Translate = (ru: string, en: string) => string;
type ColorField = 'color' | 'background';
type Alignment = 'left' | 'center' | 'right';

export function richTextColorItems(
  t: Translate,
  values: Record<ColorField, string | null | undefined>,
  change: (field: ColorField, hue?: string) => void,
  reset: () => void
): CascadingMenuItem[] {
  const hues = [
    ['neutral', t('По умолчанию', 'Default')],
    ['blue', t('Синий', 'Blue')],
    ['green', t('Зелёный', 'Green')],
    ['orange', t('Оранжевый', 'Orange')],
    ['red', t('Красный', 'Red')],
    ['pink', t('Розовый', 'Pink')],
    ['purple', t('Фиолетовый', 'Purple')],
  ] as const;
  const items = (['color', 'background'] as const).flatMap((field) => {
    const group = field === 'color' ? t('Цвет текста', 'Text color') : t('Цвет фона', 'Background color');
    return hues.map(([hue, label]): CascadingMenuItem => {
      const color = hue === 'neutral' ? undefined : hue;
      const checked = (values[field] === 'neutral' ? undefined : values[field]) === color;
      return {
        id: field + '-' + hue,
        label,
        group,
        accessibleLabel: group + ' · ' + label,
        presentation: 'swatch',
        swatchRole: field === 'color' ? 'text' : 'background',
        color,
        checked,
        keepOpen: true,
        onSelect: () => change(field, checked ? undefined : color),
      };
    });
  });
  return [
    ...items,
    {
      id: 'reset-colors',
      label: t('Сбросить цвета', 'Reset colors'),
      icon: RotateCcw,
      keepOpen: true,
      onSelect: reset,
    },
  ];
}

export function richTextLayoutItems(
  t: Translate,
  alignment: Alignment | undefined,
  canIndent: boolean,
  canOutdent: boolean,
  onAlign: (align: Alignment) => void,
  onIndent: (delta: 1 | -1) => void
): CascadingMenuItem[] {
  const alignGroup = t('Выравнивание', 'Alignment'),
    indentGroup = t('Отступ', 'Indent');
  const options = [
    ['left', t('По левому краю', 'Align left'), AlignLeft],
    ['center', t('По центру', 'Center'), AlignCenter],
    ['right', t('По правому краю', 'Align right'), AlignRight],
  ] as const;
  return [
    ...options.map(([align, label, icon]): CascadingMenuItem => ({
      id: align,
      group: alignGroup,
      presentation: 'icon',
      label,
      icon,
      checked: alignment === align,
      keepOpen: true,
      onSelect: () => onAlign(align),
    })),
    {
      id: 'decrease',
      group: indentGroup,
      presentation: 'icon',
      label: t('Уменьшить отступ', 'Decrease indent'),
      icon: IndentDecrease,
      disabled: !canOutdent,
      keepOpen: true,
      onSelect: () => onIndent(-1),
    },
    {
      id: 'increase',
      group: indentGroup,
      presentation: 'icon',
      label: t('Увеличить отступ', 'Increase indent'),
      icon: IndentIncrease,
      disabled: !canIndent,
      keepOpen: true,
      onSelect: () => onIndent(1),
    },
  ];
}
