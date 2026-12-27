import { useRef, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { Button } from './primitives.js';
import { Input } from './forms.js';
import { NumberField } from './selection.js';
import { Popover } from './overlays.js';
import { useTranslate } from './locale.js';
import {
  resolveRichTextMediaUrl,
  richTextFilesToBlocks,
  safeRichTextMediaUrl,
  type RichTextAssetResolver,
} from './rich-text-media.js';
import { RichTextEmoji } from './rich-text-emoji.js';
import type { RichTextDocumentCover } from './rich-text-cover-source.js';

export function RichTextCover({
  cover,
  onChange,
  resolveAssetUrl,
  readOnly = false,
  disabled = false,
}: {
  cover?: RichTextDocumentCover;
  onChange: (cover: RichTextDocumentCover | undefined) => void;
  resolveAssetUrl?: RichTextAssetResolver;
  readOnly?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslate(),
    input = useRef<HTMLInputElement>(null),
    request = useRef(0),
    drag = useRef<{
      x: number;
      y: number;
      startX: number;
      startY: number;
      overflowX: number;
      overflowY: number;
    } | null>(null);
  const [open, setOpen] = useState(false),
    [draft, setDraft] = useState<RichTextDocumentCover>(cover ?? { src: '', alt: '', x: 50, y: 50 }),
    [positioning, setPositioning] = useState(false),
    [error, setError] = useState('');
  const active = positioning ? draft : cover,
    src = active && resolveRichTextMediaUrl(active.src ?? '', true, resolveAssetUrl),
    locked = readOnly || disabled;
  const choose = async (files: FileList | null) => {
    if (!files?.[0] || locked) return;
    const current = ++request.current;
    try {
      const [block] = await richTextFilesToBlocks([files[0]]);
      if (current !== request.current) return;
      if (block.type !== 'image') {
        setError(t('Выберите изображение', 'Choose an image'));
        return;
      }
      const data = block.data as { src: string; name: string };
      setDraft((previous) => ({ src: data.src, alt: data.name, x: 50, y: 50, emoji: previous.emoji }));
      setError('');
      setOpen(true);
    } catch {
      setError(t('Не удалось прочитать изображение', 'Could not read image'));
    }
  };
  return (
    <div className="cap-rich-cover" data-has-cover={!!(cover?.src || cover?.preset) || undefined}>
      {(active?.src || active?.preset) && (
        <div
          className="cap-rich-cover-frame"
          data-accent={active.preset}
          data-positioning={positioning || undefined}
          onPointerDown={(event) => {
            if (!positioning || locked) return;
            event.preventDefault();
            const rect = event.currentTarget.getBoundingClientRect();
            const image = event.currentTarget.querySelector('img'),
              scale = image ? Math.max(rect.width / image.naturalWidth, rect.height / image.naturalHeight) : 1;
            drag.current = {
              x: event.clientX,
              y: event.clientY,
              startX: draft.x ?? 50,
              startY: draft.y ?? 50,
              overflowX: image ? Math.max(0, image.naturalWidth * scale - rect.width) : 0,
              overflowY: image ? Math.max(0, image.naturalHeight * scale - rect.height) : 0,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const rect = event.currentTarget.getBoundingClientRect(),
              start = drag.current;
            setDraft((previous) => ({
              ...previous,
              x: Math.max(
                0,
                Math.min(
                  100,
                  start.startX - (start.overflowX ? ((event.clientX - start.x) / start.overflowX) * 100 : 0)
                )
              ),
              y: Math.max(
                0,
                Math.min(
                  100,
                  start.startY - (start.overflowY ? ((event.clientY - start.y) / start.overflowY) * 100 : 0)
                )
              ),
            }));
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          {active.preset ? (
            <div className="cap-rich-cover-preset" role="img" aria-label={t('Цветная обложка', 'Color cover')} />
          ) : src ? (
            <img
              src={src}
              alt={active.alt ?? ''}
              style={{ objectPosition: `${active.x ?? 50}% ${active.y ?? 50}%` }}
              onError={() => setError(t('Обложка недоступна', 'Cover unavailable'))}
            />
          ) : (
            <p role="status">{t('Обложка недоступна', 'Cover unavailable')}</p>
          )}
        </div>
      )}
      {cover?.emoji && (
        <span
          className="cap-rich-document-emoji"
          role="img"
          aria-label={`${t('Значок документа', 'Document icon')}: ${cover.emoji}`}
        >
          {cover.emoji}
        </span>
      )}
      {error && (
        <p className="cap-rich-cover-error" role="status">
          {error}
        </p>
      )}
      {!locked && (
        <div className="cap-rich-cover-action">
          <Popover
            label={t(
              cover?.src || cover?.preset ? 'Изменить обложку' : 'Добавить обложку',
              cover?.src || cover?.preset ? 'Edit cover' : 'Add cover'
            )}
            triggerIcon={ImageIcon}
            size="sm"
            align="end"
            open={open}
            onOpenChange={(next) => {
              setOpen(next);
              if (next) {
                setDraft(cover ?? { src: '', alt: '', x: 50, y: 50 });
                setError('');
              }
            }}
          >
            <div className="cap-rich-cover-settings">
              <Button size="sm" onClick={() => input.current?.click()}>
                {t('Выбрать изображение', 'Choose image')}
              </Button>
              <RichTextEmoji
                value={draft.emoji ?? ''}
                onChange={(emoji) => setDraft((previous) => ({ ...previous, emoji: emoji.slice(0, 32) }))}
              />
              <div className="cap-rich-cover-swatches" role="group" aria-label={t('Цвет обложки', 'Cover color')}>
                {(['neutral', 'blue', 'green', 'orange', 'red', 'pink', 'purple'] as const).map((preset) => (
                  <Button
                    key={preset}
                    size="sm"
                    variant="accent"
                    data-accent={preset}
                    aria-label={`${t('Обложка', 'Cover')}: ${{ neutral: t('Нейтральная', 'Neutral'), blue: t('Синяя', 'Blue'), green: t('Зелёная', 'Green'), yellow: t('Жёлтая', 'Yellow'), orange: t('Оранжевая', 'Orange'), red: t('Красная', 'Red'), pink: t('Розовая', 'Pink'), purple: t('Фиолетовая', 'Purple') }[preset]}`}
                    onClick={() => setDraft((previous) => ({ ...previous, preset, src: undefined }))}
                  >
                    <span aria-hidden="true">●</span>
                  </Button>
                ))}
              </div>
              <Input
                label={t('Адрес изображения', 'Image URL')}
                size="sm"
                value={draft.src?.startsWith('data:') ? '' : (draft.src ?? '')}
                placeholder="https://"
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, src: event.target.value, preset: undefined }))
                }
              />
              <Input
                label={t('Описание изображения', 'Alternative text')}
                size="sm"
                value={draft.alt ?? ''}
                onChange={(event) => setDraft((previous) => ({ ...previous, alt: event.target.value }))}
              />
              <div className="cap-rich-cover-actions">
                <Button
                  size="sm"
                  disabled={!!draft.src && !safeRichTextMediaUrl(draft.src, true)}
                  onClick={() => {
                    onChange(draft);
                    setOpen(false);
                    setError('');
                  }}
                >
                  {t('Применить', 'Apply')}
                </Button>
                {(cover?.src || cover?.preset) && (
                  <>
                    {cover.src && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setDraft(cover);
                          setPositioning(true);
                          setOpen(false);
                        }}
                      >
                        {t('Изменить положение', 'Reposition')}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => {
                        request.current++;
                        onChange(cover.emoji ? { emoji: cover.emoji } : undefined);
                        setOpen(false);
                        setError('');
                      }}
                    >
                      {t('Убрать обложку', 'Remove cover')}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Popover>
          <input
            hidden
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif"
            aria-label={t('Изображение обложки', 'Cover image file')}
            onChange={(event) => {
              void choose(event.target.files);
              event.target.value = '';
            }}
          />
        </div>
      )}
      {positioning && !locked && (
        <div className="cap-rich-cover-position">
          <NumberField
            label={t('По горизонтали (%)', 'Horizontal position (%)')}
            min={0}
            max={100}
            value={draft.x ?? 50}
            onValueChange={(x) => setDraft((previous) => ({ ...previous, x: Math.max(0, Math.min(100, x)) }))}
          />
          <NumberField
            label={t('По вертикали (%)', 'Vertical position (%)')}
            min={0}
            max={100}
            value={draft.y ?? 50}
            onValueChange={(y) => setDraft((previous) => ({ ...previous, y: Math.max(0, Math.min(100, y)) }))}
          />
          <Button
            size="sm"
            onClick={() => {
              onChange(draft);
              setPositioning(false);
            }}
          >
            {t('Сохранить положение', 'Save position')}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setPositioning(false);
              drag.current = null;
            }}
          >
            {t('Отмена', 'Cancel')}
          </Button>
        </div>
      )}
    </div>
  );
}
