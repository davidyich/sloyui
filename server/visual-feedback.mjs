import vocabulary from './visual-feedback-context.json' with { type: 'json' };

const PROJECTS = new Set(['sloy', 'sloyui']);
const STATUSES = new Set(['queued', 'processing', 'delivered', 'needs_review']);
const PAGE = /^[a-zA-Z0-9_-]{1,64}$/;
const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TAG = /^[a-z][a-z0-9-]{0,31}$/;
const ROLES = new Set(vocabulary.roles);
const COMPONENT = /^cp-[0-9]{3,6}$/;
const VERSION = /^[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}$/;
const HINTS = new Set(vocabulary.hints);
const MAX_SIZE = 32768;

function hasFields(value, required, optional = []) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && required.every(key => Object.hasOwn(value, key))
    && Object.keys(value).every(key => required.includes(key) || optional.includes(key));
}

function matches(value, pattern) {
  return typeof value === 'string' && pattern.exec(value)?.[0] === value;
}

function integer(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function validRect(rect, viewport) {
  return hasFields(rect, ['x', 'y', 'width', 'height'])
    && integer(rect.x, 0, viewport.width - 1) && integer(rect.y, 0, viewport.height - 1)
    && integer(rect.width, 1, viewport.width - rect.x)
    && integer(rect.height, 1, viewport.height - rect.y);
}

function validTarget(target, viewport) {
  return hasFields(target, ['tag', 'rect'], ['role', 'component', 'version', 'hint'])
    && matches(target.tag, TAG) && validRect(target.rect, viewport)
    && (!Object.hasOwn(target, 'role') || ROLES.has(target.role))
    && (!Object.hasOwn(target, 'component') || matches(target.component, COMPONENT))
    && (!Object.hasOwn(target, 'version') || matches(target.version, VERSION))
    && (!Object.hasOwn(target, 'hint') || HINTS.has(target.hint));
}

function validContext(context) {
  if (!hasFields(context, ['page', 'mode', 'viewport', 'rect', 'targets'], ['truncated'])) return false;
  const { page, mode, viewport, rect, targets, truncated } = context;
  return matches(page, PAGE) && (mode === 'point' || mode === 'area')
    && hasFields(viewport, ['width', 'height'])
    && integer(viewport.width, 1, MAX_SIZE) && integer(viewport.height, 1, MAX_SIZE)
    && validRect(rect, viewport)
    && Array.isArray(targets) && targets.length <= 40 && (mode === 'area' || targets.length >= 1)
    && targets.every(target => validTarget(target, viewport))
    && (!Object.hasOwn(context, 'truncated') || typeof truncated === 'boolean');
}

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

// Only the configured workspace can supply its label. Never forward session headers or the queue key.
export async function feedbackWorkspaceName() {
  const origin = process.env.VISUAL_FEEDBACK_WORKSPACE_ORIGIN;
  if (!origin) return null;
  try {
    const url = new URL('/api/v1/service-identity', origin);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(2500) });
    if (!response.ok) {
      await response.body?.cancel();
      return null;
    }
    const { name } = await response.json();
    return typeof name === 'string' && name.trim() && name.length <= 64 &&
      !/[\p{Cc}\p{Cs}\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/u.test(name) ? name.trim() : null;
  } catch {
    return null;
  }
}

export async function submitVisualFeedback(body) {
  if (!hasFields(body, ['project', 'requestId', 'comment', 'context'])
    || !PROJECTS.has(body.project) || !matches(body.requestId, REQUEST_ID)
    || typeof body.comment !== 'string' || !integer(body.comment.trim().length, 1, 4000)
    || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\p{Cs}]/u.test(body.comment)
    || !validContext(body.context)) {
    throw fail(400, 'Некорректное выделение или комментарий');
  }

  const { VISUAL_FEEDBACK_URL: endpoint, VISUAL_FEEDBACK_TOKEN: token } = process.env;
  if (!endpoint || !token) throw fail(503, 'Очередь замечаний недоступна. Повторите отправку позже.');

  const { project, requestId, comment, context } = body;
  const unavailable = 'Подтверждение очереди не получено. Повторите отправку с теми же данными.';
  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ source: 'sloyui', project, requestId: requestId.toLowerCase(), comment: comment.trim(), context }),
    });
    if (upstream.status !== 200 && upstream.status !== 201) {
      await upstream.body?.cancel();
      throw new Error('Unexpected queue response');
    }
    const receipt = await upstream.json();
    if (!hasFields(receipt, ['id', 'project', 'status', 'created'])
      || !matches(receipt.id, /^[0-9a-f]{32}$/) || receipt.project !== project
      || !STATUSES.has(receipt.status) || typeof receipt.created !== 'boolean') {
      throw new Error('Invalid queue receipt');
    }
    return { status: upstream.status, receipt };
  } catch {
    throw fail(502, unavailable);
  }
}
