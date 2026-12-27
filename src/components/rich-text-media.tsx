import { useRef, useState, type CSSProperties } from 'react';
import {
  Image as ImageIcon,
  Paperclip,
  MoveHorizontal,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize,
  RotateCw,
} from 'lucide-react';
import { Button, IconButton } from './primitives.js';
import { Input } from './forms.js';
import { NumberField } from './selection.js';
import { Dialog } from './overlays.js';
import { useTranslate } from './locale.js';
import { createRichTextBlock, type RichTextBlock, type RichTextJson, type RichTextPreset } from './rich-text-editor.js';

export interface RichTextMediaData {
  src: string;
  name: string;
  mime?: string;
  size?: number;
  caption?: string;
  width?: number;
  height?: number;
  preview?: boolean;
  crop?: { x: number; y: number; width: number; height: number };
  [key: string]: RichTextJson | undefined;
}
/** Reject executable URLs, protocol-relative hosts, control characters and active SVG/HTML data. */
export function safeRichTextMediaUrl(value: string, image = false): string | undefined {
  if (typeof value !== 'string' || !value || /[\u0000-\u0020\u007f\\]/.test(value) || value.startsWith('//'))
    return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^data:/i.test(value))
    return new RegExp(
      `^data:${image ? 'image/(?:png|jpeg|gif|webp|bmp|avif)' : '(?:image/(?:png|jpeg|gif|webp|bmp|avif)|application/(?:pdf|octet-stream)|text/plain|audio/[a-z0-9.+-]+|video/[a-z0-9.+-]+)'};base64,[a-z0-9+/=]*$`,
      'i'
    ).test(value)
      ? value
      : undefined;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || /^[?#]/.test(value)) return undefined;
  return value;
}
export type RichTextAssetResolver = (source: string) => string | undefined;
/** Only a trusted host resolver may introduce a temporary object URL; the document retains its authored path. */
export function resolveRichTextMediaUrl(
  source: string,
  image = false,
  resolveAssetUrl?: RichTextAssetResolver
): string | undefined {
  if (typeof source !== 'string') return undefined;
  if (resolveAssetUrl) {
    const resolved = resolveAssetUrl(source);
    if (resolved !== undefined) {
      if (/^blob:(?:https?:\/\/[^/]+|null)\/[a-z0-9-]+$/i.test(resolved) && !/[\u0000-\u0020\u007f\\]/.test(resolved))
        return resolved;
      return safeRichTextMediaUrl(resolved, image);
    }
  }
  return safeRichTextMediaUrl(source, image);
}
/** Durable embedded sources survive controlled updates and Markdown export. Hosts may replace src with an uploaded URL. */
export async function richTextFilesToBlocks(files: Iterable<File>): Promise<RichTextBlock[]> {
  return Promise.all(
    Array.from(files, async (file) => {
      const src = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error(`Cannot read ${file.name}`));
        reader.readAsDataURL(file);
      });
      const image = /^image\/(png|jpeg|gif|webp|bmp|avif)$/i.test(file.type);
      const block = createRichTextBlock(image ? 'image' : 'file');
      const durable = safeRichTextMediaUrl(src, image)
        ? src
        : src.replace(/^data:[^;]*;/, 'data:application/octet-stream;');
      block.data = {
        src: durable,
        name: file.name,
        mime: file.type || 'application/octet-stream',
        size: file.size,
        caption: '',
        preview: image || /^audio\/|^video\/|^application\/pdf$/.test(file.type),
      };
      return block;
    })
  );
}
function MediaEditor({
  block,
  disabled,
  readOnly,
  onDataChange,
  resolveAssetUrl,
  gallery,
}: Parameters<NonNullable<RichTextPreset['render']>>[0] & {
  resolveAssetUrl?: RichTextAssetResolver;
  gallery?: readonly RichTextBlock[];
}) {
  const t = useTranslate();
  const data = (block.data ?? {}) as unknown as RichTextMediaData;
  const image = block.type === 'image',
    locked = disabled || readOnly;
  const src = resolveRichTextMediaUrl(data.src ?? '', image, resolveAssetUrl);
  const picker = useRef<HTMLInputElement>(null);
  const [ratio, setRatio] = useState(1),
    [retry, setRetry] = useState(0);
  const cropDrag = useRef<{ x: number; y: number } | null>(null);
  const [natural, setNatural] = useState<{ src: string | undefined; width: number }>({ src: undefined, width: 0 });
  const [resizeDraft, setResizeDraft] = useState<number | null>(null);
  const resize = useRef<{ x: number; width: number; pending: number; max: number } | null>(null);
  const [preview, setPreview] = useState(false),
    [cropOpen, setCropOpen] = useState(false),
    [error, setError] = useState('');
  const [crop, setCrop] = useState(data.crop ?? { x: 0, y: 0, width: 100, height: 100 });
  const change = (patch: Partial<RichTextMediaData>) => onDataChange({ ...data, ...patch } as RichTextJson);
  const replace = async (files: FileList | null) => {
    if (!files?.length || locked) return;
    try {
      const blocks = await richTextFilesToBlocks([files[0]]);
      if (image && blocks[0].type !== 'image') {
        setError(t('Выберите изображение', 'Choose an image'));
        return;
      }
      onDataChange({
        ...(blocks[0].data as object),
        caption: data.caption ?? '',
        ...(data.width ? { width: data.width } : {}),
      } as RichTextJson);
      setError('');
    } catch {
      setError(t('Не удалось прочитать файл', 'Could not read file'));
    }
  };
  const activeCrop = data.crop;
  const intrinsicWidth =
    natural.src === src && natural.width ? (natural.width * (activeCrop?.width ?? 100)) / 100 : 320;
  const width = resizeDraft ?? Math.max(32, Math.min(2400, Number(data.width) || intrinsicWidth));
  const style = activeCrop
    ? {
        width: `${10000 / Math.max(1, activeCrop.width)}%`,
        maxWidth: 'none',
        transform: `translate(${-activeCrop.x}%, ${-activeCrop.y}%)`,
      }
    : undefined;
  const media = image ? (
    <div
      className="cap-rich-media-image"
      style={{
        width,
        maxWidth: '100%',
        ...(activeCrop
          ? { aspectRatio: `${ratio * activeCrop.width} / ${activeCrop.height}`, overflow: 'hidden' }
          : {}),
      }}
    >
      <img
        key={retry}
        src={src}
        alt={data.name || ''}
        style={style}
        onLoad={(event) => {
          const element = event.currentTarget;
          setNatural({ src, width: element.naturalWidth });
          if (element.naturalHeight) setRatio(element.naturalWidth / element.naturalHeight);
        }}
        onError={() => setError(t('Не удалось загрузить изображение', 'Could not load image'))}
      />
      <button
        type="button"
        className="cap-rich-media-preview-target"
        aria-label={t('Просмотреть изображение', 'Preview image')}
        disabled={disabled}
        onClick={() => setPreview(true)}
      />
      {!locked && (
        <button
          type="button"
          className="cap-rich-media-resize"
          aria-label={t('Изменить ширину изображения', 'Resize image')}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            const visible = event.currentTarget.parentElement?.getBoundingClientRect().width || width;
            const maximum = event.currentTarget.closest('figure')?.getBoundingClientRect().width || 2400;
            resize.current = {
              x: event.clientX,
              width: visible,
              pending: visible,
              max: Math.max(32, Math.min(2400, maximum)),
            };
            event.currentTarget.focus();
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const drag = resize.current;
            if (drag) {
              drag.pending = Math.round(Math.max(32, Math.min(drag.max, drag.width + event.clientX - drag.x)));
              setResizeDraft(drag.pending);
            }
          }}
          onPointerUp={() => {
            const drag = resize.current;
            resize.current = null;
            setResizeDraft(null);
            if (drag && drag.pending !== drag.width) change({ width: drag.pending });
          }}
          onPointerCancel={() => {
            resize.current = null;
            setResizeDraft(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              resize.current = null;
              setResizeDraft(null);
              return;
            }
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault();
              change({ width: Math.max(32, Math.min(2400, width + (event.key === 'ArrowRight' ? 8 : -8))) });
            }
          }}
        >
          <MoveHorizontal size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  ) : data.preview && /^audio\//.test(data.mime ?? '') ? (
    <audio controls src={src} />
  ) : data.preview && /^video\//.test(data.mime ?? '') ? (
    <video controls src={src} />
  ) : data.preview && data.mime === 'application/pdf' && src ? (
    <object data={src} type="application/pdf" aria-label={data.name}>
      <a href={src} target="_blank" rel="noopener noreferrer">
        {data.name}
      </a>
    </object>
  ) : (
    <span>
      {data.name || t('Файл', 'File')}
      {data.size ? ` · ${Math.ceil(data.size / 1024)} KB` : ''}
    </span>
  );
  return (
    <figure
      className="cap-rich-media"
      data-align={block.align ?? 'left'}
      onPaste={(event) => {
        if (event.clipboardData.files.length && !locked) {
          event.preventDefault();
          event.stopPropagation();
          void replace(event.clipboardData.files);
        }
      }}
      onDragOver={(event) => {
        if (!locked && event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length && !locked) {
          event.preventDefault();
          event.stopPropagation();
          void replace(event.dataTransfer.files);
        }
      }}
    >
      {src ? (
        media
      ) : (
        <span className="cap-rich-media-empty">
          {data.src
            ? t('Недопустимый адрес', 'Invalid URL')
            : t(image ? 'Добавьте изображение' : 'Добавьте файл', image ? 'Add an image' : 'Add a file')}
        </span>
      )}
      {error && (
        <div className="cap-rich-media-actions">
          <p role="status">{error}</p>
          <Button
            size="sm"
            onClick={() => {
              setError('');
              setRetry((value) => value + 1);
            }}
          >
            {t('Повторить', 'Retry')}
          </Button>
          {!locked && (
            <Button size="sm" onClick={() => picker.current?.click()}>
              {t('Заменить', 'Replace')}
            </Button>
          )}
        </div>
      )}
      {src && !image && (
        <Button size="sm" disabled={disabled} onClick={() => setPreview(true)}>
          {t('Просмотр', 'Preview')}
        </Button>
      )}
      {locked ? (
        data.caption && <figcaption>{data.caption}</figcaption>
      ) : (
        <>
          <details className="cap-rich-media-settings" open={!src || undefined}>
            <summary>{t('Настройки', 'Settings')}</summary>
            <div className="cap-rich-media-actions">
              <Button size="sm" onClick={() => picker.current?.click()}>
                {t(src ? 'Заменить' : 'Выбрать файл', src ? 'Replace' : 'Choose file')}
              </Button>
              {src && image && (
                <Button
                  size="sm"
                  onClick={() => {
                    setCrop(data.crop ?? { x: 0, y: 0, width: 100, height: 100 });
                    setCropOpen(true);
                  }}
                >
                  {t('Кадрировать', 'Crop')}
                </Button>
              )}
              {src && !image && (
                <Button size="sm" onClick={() => change({ preview: !data.preview })}>
                  {t(data.preview ? 'Карточка' : 'Предпросмотр', data.preview ? 'Card' : 'Inline preview')}
                </Button>
              )}
            </div>
            <input
              hidden
              ref={picker}
              type="file"
              accept={image ? 'image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif' : undefined}
              onChange={(event) => {
                void replace(event.target.files);
                event.target.value = '';
              }}
            />
            <Input
              label={t('Адрес файла', 'File URL')}
              size="sm"
              value={data.src?.startsWith('data:') ? '' : (data.src ?? '')}
              placeholder="https://"
              onChange={(event) => {
                change({ src: event.target.value });
                setError('');
              }}
            />
            {image && (
              <Input
                label={t('Описание изображения', 'Alternative text')}
                size="sm"
                value={data.name ?? ''}
                onChange={(event) => change({ name: event.target.value })}
              />
            )}
            <Input
              label={t('Подпись', 'Caption')}
              size="sm"
              value={data.caption ?? ''}
              onChange={(event) => change({ caption: event.target.value })}
            />
            {image && (
              <NumberField
                label={t('Ширина', 'Width')}
                size="sm"
                min={32}
                max={2400}
                value={width}
                onValueChange={(value) => change({ width: value })}
              />
            )}
          </details>
        </>
      )}
      <Dialog open={preview} onOpenChange={setPreview} title={data.name || t('Просмотр', 'Preview')} size="xl">
        {preview &&
          (image ? (
            <MediaGalleryPreview block={block} gallery={gallery} resolveAssetUrl={resolveAssetUrl} />
          ) : (
            src && (
              <a href={src} download={data.name} target="_blank" rel="noopener noreferrer">
                {t('Открыть файл', 'Open file')}
              </a>
            )
          ))}
      </Dialog>
      <Dialog
        open={cropOpen && !locked}
        onOpenChange={setCropOpen}
        title={t('Кадрирование', 'Crop')}
        footer={
          <>
            <Button onClick={() => setCropOpen(false)}>{t('Отмена', 'Cancel')}</Button>
            <Button
              onClick={() => {
                change({
                  crop: {
                    x: Math.max(0, Math.min(99, crop.x)),
                    y: Math.max(0, Math.min(99, crop.y)),
                    width: Math.max(1, Math.min(100 - crop.x, crop.width)),
                    height: Math.max(1, Math.min(100 - crop.y, crop.height)),
                  },
                });
                setCropOpen(false);
              }}
            >
              {t('Применить', 'Apply')}
            </Button>
          </>
        }
      >
        {src && (
          <div
            className="cap-rich-media-crop"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const rect = event.currentTarget.getBoundingClientRect();
              const point = {
                x: Math.max(0, Math.min(99, ((event.clientX - rect.left) / rect.width) * 100)),
                y: Math.max(0, Math.min(99, ((event.clientY - rect.top) / rect.height) * 100)),
              };
              cropDrag.current = point;
              setCrop({ ...point, width: 1, height: 1 });
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const start = cropDrag.current;
              if (!start) return;
              const rect = event.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)),
                y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
              setCrop({
                x: Math.min(x, start.x),
                y: Math.min(y, start.y),
                width: Math.max(1, Math.abs(x - start.x)),
                height: Math.max(1, Math.abs(y - start.y)),
              });
            }}
            onPointerUp={() => {
              cropDrag.current = null;
            }}
            onPointerCancel={() => {
              cropDrag.current = null;
            }}
          >
            <img src={src} alt={data.name} />
            <span
              style={
                {
                  left: `${crop.x}%`,
                  top: `${crop.y}%`,
                  width: `${crop.width}%`,
                  height: `${crop.height}%`,
                } as CSSProperties
              }
            />
          </div>
        )}
        {(['x', 'y', 'width', 'height'] as const).map((key) => (
          <NumberField
            key={key}
            label={
              { x: 'X (%)', y: 'Y (%)', width: t('Ширина (%)', 'Width (%)'), height: t('Высота (%)', 'Height (%)') }[
                key
              ]
            }
            min={key === 'x' || key === 'y' ? 0 : 1}
            max={100}
            value={crop[key]}
            onValueChange={(value) =>
              setCrop((previous) => {
                const next = { ...previous, [key]: value };
                next.x = Math.max(0, Math.min(99, next.x));
                next.y = Math.max(0, Math.min(99, next.y));
                next.width = Math.max(1, Math.min(100 - next.x, next.width));
                next.height = Math.max(1, Math.min(100 - next.y, next.height));
                return next;
              })
            }
          />
        ))}
        <Button onClick={() => setCrop({ x: 0, y: 0, width: 100, height: 100 })}>{t('Сбросить', 'Reset')}</Button>
      </Dialog>
    </figure>
  );
}

function MediaGalleryPreview({
  block,
  gallery,
  resolveAssetUrl,
}: {
  block: RichTextBlock;
  gallery?: readonly RichTextBlock[];
  resolveAssetUrl?: RichTextAssetResolver;
}) {
  const t = useTranslate();
  const available = gallery?.filter((item) => item.type === 'image') ?? [];
  const images = available.some((item) => item.id === block.id) ? available : [block, ...available];
  const [id, setId] = useState(block.id),
    [zoom, setZoom] = useState(1),
    [rotation, setRotation] = useState(0),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [ratio, setRatio] = useState(1),
    [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const index = Math.max(
      0,
      images.findIndex((item) => item.id === id)
    ),
    current = images[index] ?? block;
  const data = (current.data ?? {}) as unknown as RichTextMediaData,
    src = resolveRichTextMediaUrl(data.src, true, resolveAssetUrl),
    crop = data.crop;
  const fit = () => {
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  };
  const move = (direction: number) => {
    setId(images[(index + direction + images.length) % images.length].id);
    fit();
    setFailed(false);
  };
  return (
    <div
      className="cap-rich-media-viewer"
      tabIndex={0}
      onKeyDown={(event) => {
        if (
          ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '0', '1', 'r', 'R', ' '].includes(
            event.key
          )
        )
          event.preventDefault();
        if (event.key === 'ArrowLeft' && images.length > 1) move(-1);
        else if (event.key === 'ArrowRight' && images.length > 1) move(1);
        else if (['ArrowUp', '+', '='].includes(event.key)) setZoom((value) => Math.min(8, value * 1.25));
        else if (['ArrowDown', '-'].includes(event.key)) setZoom((value) => Math.max(0.25, value / 1.25));
        else if (['0', '1', ' '].includes(event.key)) fit();
        else if (event.key.toLowerCase() === 'r') setRotation((value) => (value + 90) % 360);
      }}
    >
      <div className="cap-rich-media-actions">
        <IconButton
          size="sm"
          label={t('Предыдущее изображение', 'Previous image')}
          icon={ChevronLeft}
          disabled={images.length < 2}
          onClick={() => move(-1)}
        />
        <IconButton
          size="sm"
          label={t('Следующее изображение', 'Next image')}
          icon={ChevronRight}
          disabled={images.length < 2}
          onClick={() => move(1)}
        />
        <IconButton
          size="sm"
          label={t('Увеличить', 'Zoom in')}
          icon={ZoomIn}
          disabled={zoom >= 8}
          onClick={() => setZoom((value) => Math.min(8, value * 1.25))}
        />
        <IconButton
          size="sm"
          label={t('Уменьшить', 'Zoom out')}
          icon={ZoomOut}
          disabled={zoom <= 0.25}
          onClick={() => setZoom((value) => Math.max(0.25, value / 1.25))}
        />
        <IconButton size="sm" label={t('Вписать', 'Fit image')} icon={Maximize} onClick={fit} />
        <IconButton
          size="sm"
          label={t('Повернуть', 'Rotate image')}
          icon={RotateCw}
          onClick={() => setRotation((value) => (value + 90) % 360)}
        />
        <span className="cap-rich-media-viewer-count" role="status">
          {index + 1} / {images.length} · {Math.round(zoom * 100)}%
        </span>
      </div>
      <div
        className="cap-rich-media-viewer-viewport"
        onPointerDown={(event) => {
          event.preventDefault();
          drag.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current)
            setPan({
              x: drag.current.panX + event.clientX - drag.current.x,
              y: drag.current.panY + event.clientY - drag.current.y,
            });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {src && !failed ? (
          <div
            className="cap-rich-media-viewer-transform"
            style={{
              width: `min(100%, 720px, ${(60 * ratio * (crop?.width ?? 100)) / Math.max(1, crop?.height ?? 100)}vh)`,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
            }}
          >
            <div
              className="cap-rich-media-viewer-image"
              style={crop ? { aspectRatio: `${ratio * crop.width} / ${crop.height}` } : undefined}
            >
              <img
                src={src}
                alt={data.name || ''}
                onError={() => setFailed(true)}
                onLoad={(event) => {
                  if (event.currentTarget.naturalHeight)
                    setRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight);
                }}
                style={
                  crop
                    ? {
                        width: `${10000 / Math.max(1, crop.width)}%`,
                        maxWidth: 'none',
                        transform: `translate(${-crop.x}%, ${-crop.y}%)`,
                      }
                    : undefined
                }
              />
            </div>
          </div>
        ) : (
          <p role="status">{t('Изображение недоступно', 'Image unavailable')}</p>
        )}
      </div>
      {data.caption && <p>{data.caption}</p>}
    </div>
  );
}

export function createRichTextMediaPresets(
  t: (ru: string, en: string) => string = (_ru, en) => en,
  resolveAssetUrl?: RichTextAssetResolver,
  gallery?: readonly RichTextBlock[]
): RichTextPreset[] {
  return [
    {
      type: 'image',
      label: t('Изображение', 'Image'),
      keywords: ['image', 'photo', 'picture'],
      icon: ImageIcon,
      create: () => ({ data: { src: '', name: '', caption: '' } }),
      render: (context) => <MediaEditor {...context} resolveAssetUrl={resolveAssetUrl} gallery={gallery} />,
    },
    {
      type: 'file',
      label: t('Файл', 'File'),
      keywords: ['file', 'attachment', 'audio', 'video', 'pdf'],
      icon: Paperclip,
      create: () => ({ data: { src: '', name: '', caption: '' } }),
      render: (context) => <MediaEditor {...context} resolveAssetUrl={resolveAssetUrl} gallery={gallery} />,
    },
  ];
}
