import registry from '../source/component-registry.json';
import history from '../source/component-history.json';
import vocabulary from '../server/visual-feedback-context.json';

type Point = { x: number; y: number };
type Viewport = { width: number; height: number };
export type FeedbackRect = Point & Viewport;
type Component = { component: string; version?: string };
type Target = { tag: string; rect: FeedbackRect; role?: string; hint?: string } & Partial<Component>;
export type FeedbackSelection = {
  page: string;
  mode: 'point' | 'area';
  viewport: Viewport;
  rect: FeedbackRect;
  targets: Target[];
  truncated?: boolean;
};

const components = new Map(Object.entries(registry.components));
const releases = new Map(Object.entries(history.components));
const pages = new Set(['overview', 'installation', 'changelog', 'agents', 'admin', 'colors', 'layers', 'geometry', 'typography', 'behavior']);
const implicitRoles: Record<string, string> = {
  a: 'link', button: 'button', textarea: 'textbox', select: 'combobox',
  nav: 'navigation', main: 'main', img: 'img', table: 'table',
  ol: 'list', ul: 'list', li: 'listitem',
};


export function feedbackViewport(): Viewport {
  return {
    width: Math.min(32768, document.documentElement.clientWidth || window.innerWidth),
    height: Math.min(32768, document.documentElement.clientHeight || window.innerHeight),
  };
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, Math.round(value)));
}

export function clampFeedbackPoint(point: Point, viewport = feedbackViewport()): Point {
  return { x: clamp(point.x, viewport.width - 1), y: clamp(point.y, viewport.height - 1) };
}

export function dragRect(start: Point, end: Point, viewport = feedbackViewport()): FeedbackRect {
  const a = clampFeedbackPoint(start, viewport), b = clampFeedbackPoint(end, viewport);
  return {
    x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
    width: Math.min(viewport.width - Math.min(a.x, b.x), Math.abs(a.x - b.x) || 1),
    height: Math.min(viewport.height - Math.min(a.y, b.y), Math.abs(a.y - b.y) || 1),
  };
}

function elementRect(bounds: DOMRect, viewport: Viewport): FeedbackRect | undefined {
  const x = clamp(bounds.left, viewport.width), y = clamp(bounds.top, viewport.height);
  const width = clamp(bounds.right, viewport.width) - x;
  const height = clamp(bounds.bottom, viewport.height) - y;
  if (width > 0 && height > 0) return { x, y, width, height };
}

function intersect(a: FeedbackRect, b: FeedbackRect): FeedbackRect | undefined {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const width = Math.min(a.x + a.width, b.x + b.width) - x;
  const height = Math.min(a.y + a.height, b.y + b.height) - y;
  if (width > 0 && height > 0) return { x, y, width, height };
}

function visible(element: Element) {
  return !element.closest('[hidden], [inert]')
    && element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
}

function hit(point: Point) {
  const element = document.elementsFromPoint(point.x, point.y)
    .find(candidate => !candidate.closest('[data-feedback-shield]') && visible(candidate));
  return element?.closest('[data-feedback-chrome]') ? undefined : element;
}

function isTarget(element: Element) {
  // Keep an SVG icon as one structural target, including when a nested path takes the hit.
  return !['html', 'body'].includes(element.localName)
    && !element.closest('[data-feedback-chrome]')
    && (element.namespaceURI !== 'http://www.w3.org/2000/svg' || element.localName === 'svg')
    && /^[a-z][a-z0-9-]{0,31}$/.test(element.localName);
}

export function pointElement(point: Point) {
  let node = hit(point);
  while (node && !isTarget(node)) node = node.parentElement ?? undefined;
  return node;
}

export function highlightRect(point: Point) {
  const element = pointElement(point);
  return element && elementRect(element.getBoundingClientRect(), feedbackViewport());
}

export function feedbackPage(route: string) {
  const key = route.replace(/^#/, '').split('?')[0];
  return components.has(key) || pages.has(key) ? key : 'overview';
}

function componentContext(element: Element, page: string, versions: Record<string, string>): Component | undefined {
  const name = element.closest('[data-component]')?.getAttribute('data-component');
  const record = (name && components.get(name))
    || (element.closest('.catalog-page, .catalog-playground') && components.get(page));
  if (!record) return;
  const version = versions[record.id] ?? releases.get(record.id)?.version;
  return { component: record.id, ...(/^[0-9]+\.[0-9]+\.[0-9]+$/.test(version ?? '') ? { version } : {}) };
}

function describe(element: Element, rect: FeedbackRect, page: string, versions: Record<string, string>): Target {
  const tag = element.localName;
  const explicit = element.getAttribute('role')?.split(/\s+/).find(role => vocabulary.roles.includes(role));
  const role = explicit
    ?? (tag === 'a' && !element.hasAttribute('href') ? undefined : implicitRoles[tag]);
  const structure = element.closest('.catalog-playground, .catalog-preview');
  const hint = structure?.classList.contains('catalog-playground') ? 'cataloguePlayground'
    : structure ? 'cataloguePreview' : undefined;
  return { tag, rect, ...(role ? { role } : {}), ...(hint ? { hint } : {}), ...componentContext(element, page, versions) };
}

export function pointSelection(point: Point, page: string, versions: Record<string, string>): FeedbackSelection | undefined {
  const viewport = feedbackViewport();
  const element = pointElement(clampFeedbackPoint(point, viewport));
  if (!element) return;
  const rect = elementRect(element.getBoundingClientRect(), viewport);
  if (rect) return { page, mode: 'point', viewport, rect, targets: [describe(element, rect, page, versions)] };
}

export function areaSelection(start: Point, end: Point, page: string, versions: Record<string, string>): FeedbackSelection {
  const viewport = feedbackViewport();
  const rect = dragRect(start, end, viewport);
  const targets: Target[] = [];
  const samples = new Map<string, Element | undefined>();
  // Test within the intersection, so offscreen portions and elements behind overlays don't count.
  const fractions = [0.5, 0.08, 0.92];
  function uncovered(element: Element, overlap: FeedbackRect) {
    return fractions.some(y => fractions.some(x => {
      const point = { x: overlap.x + overlap.width * x, y: overlap.y + overlap.height * y };
      const key = `${point.x},${point.y}`;
      if (!samples.has(key)) samples.set(key, hit(point));
      const top = samples.get(key);
      return top && element.contains(top);
    }));
  }

  // Take descendants before their wrappers and keep each element's own geometry.
  for (const element of Array.from(document.body.querySelectorAll('*')).reverse()) {
    if (!isTarget(element)) continue;
    const bounds = elementRect(element.getBoundingClientRect(), viewport);
    const overlap = bounds && intersect(rect, bounds);
    if (!bounds || !overlap || !visible(element) || !uncovered(element, overlap)) continue;
    if (targets.length === 40) return { page, mode: 'area', viewport, rect, targets, truncated: true };
    targets.push(describe(element, bounds, page, versions));
  }
  return { page, mode: 'area', viewport, rect, targets };
}
