import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { ScanLine } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Button, Dialog, IconButton, Select, Textarea, useTranslate } from '../src';
import { useOverlayScope } from '../src/components/overlay-foundations';
import { catalogAPI } from './catalog-channel';
import {
  areaSelection, clampFeedbackPoint, dragRect, feedbackPage, feedbackViewport, highlightRect, pointSelection,
  type FeedbackRect, type FeedbackSelection,
} from './visual-feedback-selection';
import './visual-feedback.css';

type Project = 'sloyui' | 'sloy';
type Point = { x: number; y: number };
type Receipt = { id: string; project: Project; status: string; created: boolean };
type Mark = { rect?: FeedbackRect; cursor?: Point; area?: boolean; label?: string };
type Gesture = { start: Point; pointerId: number; area: boolean };

const defaultVersions: Record<string, string> = {};
const statuses = new Set(['queued', 'processing', 'delivered', 'needs_review']);
const arrows: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
};

export default function VisualFeedback({ route, versions = defaultVersions, workspaceName = import.meta.env.VITE_VISUAL_FEEDBACK_WORKSPACE_NAME || 'Слой' }:
  { route: string; versions?: Record<string, string>; workspaceName?: string }) {
  const t = useTranslate();
  const [inspecting, setInspecting] = useState(false);
  const [liveName, setLiveName] = useState<string>();
  const [selection, setSelection] = useState<FeedbackSelection>();
  const [mark, setMark] = useState<Mark>();
  const [project, setProject] = useState<Project>('sloyui');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [receipt, setReceipt] = useState<Receipt>();
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const intents = useRef(new Map<string, string>());
  const launcher = useRef<HTMLButtonElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const gesture = useRef<Gesture | undefined>(undefined);
  const keyboardPoint = useRef<Point | undefined>(undefined);
  const keyboardStart = useRef<Point | undefined>(undefined);
  const selectionId = useId();
  const formId = useId();
  const scope = useOverlayScope(launcher);
  const page = feedbackPage(route);

  const selecting = Boolean(inspecting || selection);
  useEffect(() => {
    if (!selecting) return;
    const controller = new AbortController();
    void fetch(catalogAPI('/api/catalog/visual-feedback'), {
      cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      if (!response.ok) return;
      const { name } = await response.json();
      if (!controller.signal.aborted && typeof name === 'string' && name.trim()) setLiveName(name);
    }).catch(() => { /* The fallback label keeps selection available offline. */ });
    return () => controller.abort();
  }, [selecting]);

  function restoreLauncher() {
    launcher.current?.focus({ preventScroll: true });
  }

  function stopInspection() {
    gesture.current = undefined;
    keyboardStart.current = undefined;
    setMark(undefined);
    setInspecting(false);
    restoreLauncher();
  }

  function startInspection() {
    setReceipt(undefined);
    setProject('sloyui');
    setComment('');
    setError('');
    setAttempted(false);
    intents.current.clear();
    keyboardPoint.current = undefined;
    setInspecting(true);
  }

  function commit(start: Point, end?: Point) {
    const result = end ? areaSelection(start, end, page, versions) : pointSelection(start, page, versions);
    if (!result) return;
    stopInspection();
    setSelection(result);
  }

  useEffect(() => {
    if (!inspecting) return;
    document.documentElement.setAttribute('data-feedback-inspecting', '');
    toolbar.current?.focus({ preventScroll: true });
    const cancelEvent = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelEvent(event);
        if (gesture.current || keyboardStart.current) {
          gesture.current = undefined;
          keyboardStart.current = undefined;
          setMark(undefined);
        } else stopInspection();
        return;
      }
      if (event.key === 'Tab') {
        cancelEvent(event);
        const target = document.activeElement === cancel.current ? toolbar.current : cancel.current;
        target?.focus({ preventScroll: true });
        return;
      }

      const direction = arrows[event.key];
      const viewport = feedbackViewport();
      const current = keyboardPoint.current ?? { x: Math.floor(viewport.width / 2), y: Math.floor(viewport.height / 2) };
      if (direction) {
        cancelEvent(event);
        const next = clampFeedbackPoint({ x: current.x + direction.x * 16, y: current.y + direction.y * 16 }, viewport);
        if (event.shiftKey) keyboardStart.current ??= current;
        keyboardPoint.current = next;
        const from = keyboardStart.current;
        if (from) {
          const rect = dragRect(from, next, viewport);
          setMark({ rect, cursor: next, area: true, label: `${rect.width} × ${rect.height}` });
        } else {
          const target = pointSelection(next, page, versions)?.targets[0];
          setMark({ rect: target?.rect, cursor: next, label: target?.tag });
        }
      } else if ((event.key === 'Enter' || event.key === ' ') && document.activeElement !== cancel.current) {
        cancelEvent(event);
        const from = keyboardStart.current;
        if (from) commit(from, current);
        else commit(current);
      } else {
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', keyboard, true);
    // Keep inspection off if Back/Forward replaces the catalogue's current document.
    window.addEventListener('hashchange', stopInspection);
    return () => {
      document.documentElement.removeAttribute('data-feedback-inspecting');
      window.removeEventListener('keydown', keyboard, true);
      window.removeEventListener('hashchange', stopInspection);
    };
  }, [inspecting, page, versions]);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    keyboardStart.current = undefined;
    gesture.current = { start: { x: event.clientX, y: event.clientY }, pointerId: event.pointerId, area: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary) return;
    const point = { x: event.clientX, y: event.clientY };
    const drag = gesture.current;
    if (drag && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) >= 5) drag.area = true;
    setMark(drag?.area ? { rect: dragRect(drag.start, point), area: true } : { rect: highlightRect(point) });
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    gesture.current = undefined;
    const end = { x: event.clientX, y: event.clientY };
    const area = drag.area || Math.hypot(end.x - drag.start.x, end.y - drag.start.y) >= 5;
    if (area) commit(drag.start, end);
    else commit(end);
  }

  function clearGesture() {
    gesture.current = undefined;
    setMark(undefined);
  }

  function closeComposer() {
    if (sending.current) return;
    setSelection(undefined);
  }

  async function send() {
    if (sending.current || !selection || !comment.trim()) return;
    sending.current = true;
    setBusy(true);
    setError('');
    setAttempted(true);
    try {
      const intent = comment.trim();
      const requestId = intents.current.get(intent) ?? crypto.randomUUID();
      intents.current.set(intent, requestId);
      const response = await fetch(catalogAPI('/api/catalog/visual-feedback'), {
        method: 'POST', credentials: 'same-origin', redirect: 'error',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ project, requestId, comment: intent, context: selection }),
      });
      if (response.status === 401 || response.status === 403) {
        setError(t('Войдите в админский режим и повторите отправку.', 'Sign in as an administrator and try again.'));
        return;
      }
      if (response.status !== 200 && response.status !== 201) throw new Error('Queue unavailable');
      const result: Receipt = await response.json();
      if (result.project !== project || !/^[a-f0-9]{32}$/.test(result.id)
        || !statuses.has(result.status) || typeof result.created !== 'boolean') throw new Error('Invalid receipt');
      setReceipt(result);
      setSelection(undefined);
    } catch {
      setError(t('Подтверждение не получено. Повторите отправку с тем же текстом.',
        'Confirmation was unavailable. Retry with the same comment.'));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const projectLabels = { sloyui: t('Слой UI', 'Sloy UI'), sloy: liveName || workspaceName };
  const selectedRect = selection?.rect ?? mark?.rect;
  const displayedArea = selection ? selection.mode === 'area' : mark?.area;
  const target = selection?.targets[0];
  const count = `${selection?.targets.length ?? 0}${selection?.truncated ? '+' : ''}`;
  const description = selection?.mode === 'area' ? t(`Выбрано ${count}`, `Selected ${count}`)
    : target ? [target.tag, target.component].filter(Boolean).join(' · ') : undefined;

  return <>
    <div className="catalog-feedback-launch" data-surface="overlay" data-feedback-chrome="">
      <IconButton ref={launcher} icon={ScanLine} variant="secondary" size="md"
        label={t('Отметить замечание', 'Mark feedback')} aria-pressed={inspecting}
        onClick={inspecting ? stopInspection : startInspection} />
      <div className="catalog-feedback-receipt" role="status">
        {receipt && <div className="catalog-feedback-confirmation cap-surface cap-surface-boundary">
          <div>
            {t('Принято очередью', 'Accepted by queue')} · {projectLabels[receipt.project]}
            <code>{receipt.id}</code>
          </div>
          <IconButton icon="close" size="sm" variant="ghost" label={t('Скрыть квитанцию', 'Dismiss receipt')}
            onClick={() => { setReceipt(undefined); restoreLauncher(); }} />
        </div>}
      </div>
    </div>
    {(inspecting || selection) && createPortal(<div {...scope} className="catalog-feedback-layer" data-inspecting={inspecting || undefined} data-feedback-chrome="">
      {inspecting && <>
        <div className="catalog-feedback-shield" data-feedback-shield="" aria-hidden="true"
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
          onPointerCancel={clearGesture} onLostPointerCapture={clearGesture} onPointerLeave={clearGesture}
          onClick={event => event.stopPropagation()}
          onContextMenu={event => { event.preventDefault(); event.stopPropagation(); }} />
        <div className="catalog-feedback-toolbar cap-surface cap-surface-boundary" ref={toolbar}
          tabIndex={-1} role="group" aria-labelledby={selectionId}>
          <div id={selectionId}>
            {t('Нажмите на элемент или выделите область', 'Click an element or drag to select an area')}
            <span>{t('Стрелки · Shift + стрелки · Enter', 'Arrow keys · Shift + arrow keys · Enter')}</span>
          </div>
          <span className="cap-sr-only" role="status">{mark?.label}</span>
          <IconButton ref={cancel} icon="close" variant="ghost" label={t('Отменить выделение', 'Cancel selection')}
            onClick={stopInspection} />
        </div>
      </>}
      {selectedRect && <div aria-hidden="true" className="catalog-feedback-mark"
        data-area={displayedArea || undefined} data-selected={Boolean(selection)}
        style={{ left: selectedRect.x, top: selectedRect.y, width: selectedRect.width, height: selectedRect.height }} />}
      {inspecting && mark?.cursor && <div aria-hidden="true" className="catalog-feedback-cursor"
        style={{ left: mark.cursor.x, top: mark.cursor.y }} />}
    </div>, document.body)}
    <Dialog open={Boolean(selection)} onOpenChange={closeComposer}
      title={t('Замечание', 'Feedback')} description={description} size="sm" dismissOnOutside={false} className="catalog-feedback-dialog"
      footer={<Button form={formId} type="submit" size="md" disabled={busy || !comment.trim()} loading={busy}>
        {busy ? t('Отправляем…', 'Sending…') : error ? t('Повторить отправку', 'Retry') : t('Отправить', 'Send')}
      </Button>}>
      <form id={formId} className="catalog-feedback-form" onSubmit={event => { event.preventDefault(); void send(); }}>
        <Textarea label={t('Что нужно изменить?', 'What should change?')} rows={3} maxLength={4000}
          required readOnly={busy} value={comment} onChange={event => setComment(event.target.value)} />
        <Select label={t('Проект', 'Project')} value={project} disabled={attempted}
          options={[{ value: 'sloyui', label: projectLabels.sloyui }, { value: 'sloy', label: projectLabels.sloy }]}
          onValueChange={value => { if (!sending.current && (value === 'sloyui' || value === 'sloy')) setProject(value); }} />
        <div className="catalog-feedback-send-status" role="status">
          {busy ? t('Ждём подтверждение очереди…', 'Waiting for the queue…') : error}
        </div>
      </form>
    </Dialog>
  </>;
}
