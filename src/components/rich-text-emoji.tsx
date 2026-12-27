import { useState } from 'react';
import { Smile } from 'lucide-react';
import { Button } from './primitives.js';
import { Input, Select } from './forms.js';
import { Popover } from './overlays.js';
import { ScrollArea } from './workbench.js';
import { useTranslate } from './locale.js';

type EmojiEntry = { emoji: string; ru: string; en: string; category: 'faces' | 'nature' | 'objects' | 'symbols' };
const emojiEntries: EmojiEntry[] = /* @__PURE__ */ [
  ['😀', 'улыбка', 'smile', 'faces'],
  ['😊', 'доволен', 'happy', 'faces'],
  ['😍', 'влюблён', 'love', 'faces'],
  ['🤔', 'думаю', 'thinking', 'faces'],
  ['😎', 'круто', 'cool', 'faces'],
  ['🥳', 'праздник', 'party', 'faces'],
  ['😌', 'спокойствие', 'relief', 'faces'],
  ['😂', 'смех', 'laugh', 'faces'],
  ['👋', 'привет', 'wave', 'faces'],
  ['👍', 'хорошо', 'thumbs up', 'faces'],
  ['👏', 'аплодисменты', 'clap', 'faces'],
  ['🙌', 'ура', 'celebrate', 'faces'],
  ['🌱', 'росток', 'seedling', 'nature'],
  ['🌿', 'лист', 'herb', 'nature'],
  ['🌸', 'цветок', 'blossom', 'nature'],
  ['🌻', 'подсолнух', 'sunflower', 'nature'],
  ['🌞', 'солнце', 'sun', 'nature'],
  ['🌙', 'луна', 'moon', 'nature'],
  ['⭐', 'звезда', 'star', 'nature'],
  ['🌈', 'радуга', 'rainbow', 'nature'],
  ['🔥', 'огонь', 'fire', 'nature'],
  ['💧', 'капля', 'water', 'nature'],
  ['🐈', 'кошка', 'cat', 'nature'],
  ['🦋', 'бабочка', 'butterfly', 'nature'],
  ['💡', 'идея лампочка', 'idea bulb', 'objects'],
  ['📌', 'булавка', 'pin', 'objects'],
  ['📎', 'скрепка', 'paperclip', 'objects'],
  ['📝', 'заметка', 'memo', 'objects'],
  ['📚', 'книги', 'books', 'objects'],
  ['📅', 'календарь', 'calendar', 'objects'],
  ['⏰', 'будильник', 'clock', 'objects'],
  ['🔍', 'поиск', 'search', 'objects'],
  ['🔑', 'ключ', 'key', 'objects'],
  ['🎯', 'цель', 'target', 'objects'],
  ['🚀', 'ракета', 'rocket', 'objects'],
  ['☕', 'кофе', 'coffee', 'objects'],
  ['❤️', 'сердце', 'heart', 'symbols'],
  ['💜', 'фиолетовое сердце', 'purple heart', 'symbols'],
  ['✨', 'искры', 'sparkles', 'symbols'],
  ['✅', 'готово', 'check', 'symbols'],
  ['❗', 'важно', 'exclamation', 'symbols'],
  ['⚠️', 'предупреждение', 'warning', 'symbols'],
  ['❓', 'вопрос', 'question', 'symbols'],
  ['💬', 'сообщение', 'speech', 'symbols'],
  ['🔔', 'уведомление', 'bell', 'symbols'],
  ['➕', 'плюс', 'plus', 'symbols'],
  ['➡️', 'стрелка', 'arrow', 'symbols'],
  ['💯', 'сто', 'hundred', 'symbols'],
].map(([emoji, ru, en, category]) => ({ emoji, ru, en, category: category as EmojiEntry['category'] }));
const storageKey = 'sloyui:recent-emoji:v1';
const readRecent = () => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(value)
      ? value
          .filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 32)
          .slice(0, 24)
      : [];
  } catch {
    return [];
  }
};

/** Callout icon chooser with a free-form Unicode input. */
export function RichTextEmoji({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslate(),
    [open, setOpen] = useState(false),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState('all'),
    [recent, setRecent] = useState(readRecent);
  const remember = (emoji: string) => {
    if (!emoji || emoji.length > 32) return;
    setRecent((previous) => {
      const next = [emoji, ...previous.filter((item) => item !== emoji)].slice(0, 24);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* Storage is optional. */
      }
      return next;
    });
  };
  const options = [
    { value: 'all', label: t('Все', 'All') },
    { value: 'recent', label: t('Недавние', 'Recent') },
    { value: 'faces', label: t('Люди и эмоции', 'People & faces') },
    { value: 'nature', label: t('Природа', 'Nature') },
    { value: 'objects', label: t('Предметы', 'Objects') },
    { value: 'symbols', label: t('Символы', 'Symbols') },
  ];
  const term = query.trim().toLocaleLowerCase();
  const list = (
    category === 'recent'
      ? recent.map(
          (emoji) =>
            emojiEntries.find((item) => item.emoji === emoji) ?? {
              emoji,
              ru: emoji,
              en: emoji,
              category: 'symbols' as const,
            }
        )
      : emojiEntries.filter((item) => category === 'all' || item.category === category)
  ).filter((item) => !term || `${item.emoji} ${item.ru} ${item.en}`.toLocaleLowerCase().includes(term));
  return (
    <div style={{ display: 'flex', alignItems: 'end', gap: 'var(--cap-space-2)', minWidth: 0, flex: '1 1 150px' }}>
      <Input
        size="sm"
        label={t('Значок', 'Icon')}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => remember(value)}
      />
      <Popover
        size="sm"
        triggerIcon={Smile}
        label={t('Выбрать emoji', 'Choose emoji')}
        open={open}
        onOpenChange={setOpen}
      >
        <div style={{ display: 'grid', gap: 'var(--cap-space-2)', width: 'min(280px, calc(100vw - 48px))' }}>
          <Input
            size="sm"
            label={t('Найти emoji', 'Search emoji')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Select
            size="sm"
            label={t('Категория', 'Category')}
            value={category}
            options={options}
            onValueChange={setCategory}
          />
          <ScrollArea
            label={t('Emoji', 'Emoji')}
            style={{ height: 180 }}
            fade
            scrollbar="auto"
            viewportProps={{ tabIndex: -1 }}
          >
            {list.length ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(40px, 1fr))',
                  gap: 'var(--cap-space-1)',
                }}
              >
                {list.map((item) => (
                  <Button
                    key={item.emoji}
                    size="sm"
                    variant="ghost"
                    aria-label={`${t(item.ru, item.en)} ${item.emoji}`}
                    title={t(item.ru, item.en)}
                    onClick={() => {
                      onChange(item.emoji);
                      remember(item.emoji);
                      setOpen(false);
                    }}
                  >
                    {item.emoji}
                  </Button>
                ))}
              </div>
            ) : (
              <span style={{ color: 'var(--cap-content-muted)', fontSize: 'var(--cap-font-size-sm)' }}>
                {t('Ничего не найдено', 'No results')}
              </span>
            )}
          </ScrollArea>
        </div>
      </Popover>
    </div>
  );
}
