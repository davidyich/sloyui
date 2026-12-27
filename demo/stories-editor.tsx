import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from 'react';
import { Button, Tabs, Textarea } from '../src';
import { preserveMarkdownSourceEdit } from '../src/components/rich-text-markdown';
import { useTranslate } from '../src/components/locale';
import { findEditorAsset, indexEditorAssets } from './editor-assets';
import { richTextSafeLink } from '../src/components/rich-text-blocks';
import { MarkdownRichTextEditor } from '../src/components/markdown-rich-text-editor';
import { useCatalogText } from './catalog-locale';
import './rich-text-catalog.css';
import { StorySection, type StoryProps } from './stories-controls';

const sample = `# Сад идей

Место для наблюдений, которые стоит развить. Начнём с **маленьких шагов** и оставим пространство для новых связей.

## На этой неделе

- Собрать заметки после разговора
- Выбрать одну идею для прототипа
- Поделиться находками с командой

> Мысль получает форму во время записи.

## Черновик

Вернуться к вопросу: что сделает этот процесс проще?
`;

/** The catalogue owns source sizing; the shared Textarea remains an ordinary form control. */
function MarkdownSource({value,onChange,label}:{value:string;onChange:(value:string)=>void;label:string}) {
  const input=useRef<HTMLTextAreaElement>(null);
  const measure=useCallback(()=>{
    const element=input.current;if(!element||!element.parentElement)return;
    const width=element.getBoundingClientRect().width;if(!width)return;
    const mirror=element.cloneNode(false) as HTMLTextAreaElement;
    mirror.removeAttribute('id');mirror.removeAttribute('name');mirror.setAttribute('aria-hidden','true');mirror.tabIndex=-1;mirror.value=element.value;
    Object.assign(mirror.style,{position:'fixed',left:'0',top:'0',width:`${width}px`,height:'0px',minHeight:'0',maxHeight:'none',visibility:'hidden',pointerEvents:'none'});
    element.parentElement.append(mirror);
    const style=getComputedStyle(mirror),height=Math.ceil(mirror.scrollHeight+parseFloat(style.borderTopWidth||'0')+parseFloat(style.borderBottomWidth||'0'));
    mirror.remove();element.style.height=`${height}px`;
  },[]);
  useLayoutEffect(()=>{measure();},[measure,value]);
  useLayoutEffect(()=>{
    const element=input.current;if(!element)return;let width=element.getBoundingClientRect().width;
    const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>{const next=element.getBoundingClientRect().width;if(Math.abs(next-width)>.5){width=next;measure();}});
    observer?.observe(element);window.addEventListener('resize',measure);return()=>{observer?.disconnect();window.removeEventListener('resize',measure);};
  },[measure]);
  return <div className="catalog-rich-source"><Textarea ref={input} label={label} value={value} wrap="soft" rows={1} onChange={event=>onChange(event.target.value)}/></div>;
}

export function RichTextEditorStory({ notify }: StoryProps) {
  const t = useTranslate();
  const directoryInput = useRef<HTMLInputElement>(null);
  const [assets, setAssets] = useState(() => ({ files: new Map<string, File>(), urls: new Map<File, string>() }));
  const ct = useCatalogText(),
    fileInput = useRef<HTMLInputElement>(null),
    fileRequest = useRef(0);
  const [markdown, setMarkdown] = useState(() => ct(sample));
  const pages = useRef<Record<string, string>>({ ideas: '', notes: '' }),
    currentPage = useRef('main');
  const [following, setFollowing] = useState(false);
  const [filename, setFilename] = useState('garden.md'),
    [mode, setMode] = useState('rich'),
    [error, setError] = useState('');
  useEffect(
    () => () => {
      assets.urls.forEach((url) => URL.revokeObjectURL(url));
    },
    [assets]
  );
  const resolveAssetUrl = useCallback(
    (source: string) => {
      const file = findEditorAsset(assets.files, filename, source);
      if (!file) return undefined;
      let url = assets.urls.get(file);
      if (!url) {
        url = URL.createObjectURL(file);
        assets.urls.set(file, url);
      }
      return url;
    },
    [assets, filename]
  );
  const openFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const request = ++fileRequest.current;
    try {
      const bytes = await file.arrayBuffer();
      if (request !== fileRequest.current) return;
      const content = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
      currentPage.current = 'main';
      setMarkdown(content);
      setFilename(
        file.webkitRelativePath ? file.webkitRelativePath.slice(file.webkitRelativePath.indexOf('/') + 1) : file.name
      );
      setError('');
    } catch {
      if (request === fileRequest.current) setError(ct('Не удалось открыть файл как UTF-8 Markdown.'));
    }
  };
  const save = () => {
    try {
      const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError('');
      notify(ct('Файл подготовлен к скачиванию'));
    } catch {
      setError(ct('Не удалось сохранить файл.'));
    }
  };
  return (
    <StorySection className="catalog-rich-story" title={ct('Заметка проекта')}>
      <div className="catalog-row catalog-rich-file-actions">
        <Button variant="secondary" onClick={() => fileInput.current?.click()}>
          {ct('Открыть .md')}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".md,.markdown,text/markdown,text/plain"
          aria-label={ct('Открыть Markdown-файл')}
          hidden
          onChange={openFile}
        />
        <Button variant="secondary" onClick={() => directoryInput.current?.click()}>
          {t('Папка с файлами', 'Asset folder')}
        </Button>
        <input
          ref={directoryInput}
          type="file"
          hidden
          multiple
          {...{ webkitdirectory: '', directory: '' }}
          aria-label={t('Папка с файлами Markdown', 'Markdown asset folder')}
          onChange={(event) => {
            setAssets({ files: indexEditorAssets(Array.from(event.target.files ?? [])), urls: new Map() });
            event.target.value = '';
          }}
        />
        {assets.files.size > 0 && (
          <span className="catalog-muted">
            {t('Файлы', 'Files')}: {assets.files.size}
          </span>
        )}
        <Button variant="secondary" onClick={save}>
          {ct('Скачать .md')}
        </Button>
        <span className="catalog-muted">{filename}</span>
      </div>
      {error && <p role="alert">{error}</p>}
      <Tabs
        label={ct('Режим заметки')}
        variant="segment"
        value={mode}
        onValueChange={setMode}
        items={[
          { value: 'rich', label: ct('Редактор'), content: null },
          { value: 'markdown', label: ct('Исходник'), content: null },
          { value: 'reading', label: t('Чтение', 'Reading'), content: null },
        ]}
      />
      {mode !== 'markdown' ? (
        <MarkdownRichTextEditor
          readOnly={mode === 'reading'}
          label={ct('Заметка проекта')}
          value={markdown}
          onValueChange={setMarkdown}
          resolveAssetUrl={resolveAssetUrl}
          uiVariant="context"
          showBlockStyle={false}
          blockOptions={{
            resolveSubpages: () => [
              { id: 'ideas', title: ct('Идеи') },
              { id: 'notes', title: ct('Заметки') },
            ],
            onNavigateSubpage: (page) => {
              pages.current[currentPage.current] = markdown;
              currentPage.current = page.id;
              setMarkdown(pages.current[page.id] || `# ${page.title}\n`);
              notify(`${ct('Открыта страница')}: ${page.title}`);
            },
            onButtonAction: (action, block) => {
              if (action === 'DuplicatePage') {
                pages.current[currentPage.current] = markdown;
                const id = `copy-${Date.now()}`;
                pages.current[id] = markdown;
                currentPage.current = id;
                setFilename(filename.replace(/(\.md|\.markdown)?$/i, '-copy.md'));
                notify(ct('Копия страницы создана'));
              } else if (action === 'FollowPage') {
                setFollowing((value) => !value);
                notify(following ? ct('Подписка отменена') : ct('Вы следите за страницей'));
              } else {
                const data =
                  block.data && typeof block.data === 'object' && !Array.isArray(block.data) ? block.data : {};
                const url = typeof data.url === 'string' ? richTextSafeLink(data.url) : null;
                if (url) window.open(url, '_blank', 'noopener,noreferrer');
              }
            },
            onReminder: () => notify(ct('Напоминание')),
            onCountdownComplete: () => notify(ct('Обратный отсчёт завершён')),
          }}
        />
      ) : (
        <MarkdownSource label={ct('Исходник Markdown')} value={markdown} onChange={next=>setMarkdown(previous=>preserveMarkdownSourceEdit(previous,next))}/>
      )}
    </StorySection>
  );
}
