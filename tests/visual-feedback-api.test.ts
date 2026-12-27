import { createServer, type RequestListener } from 'node:http';
import { randomUUID } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
// @ts-expect-error The deployed Node service is validated at runtime.
import { createCatalogHandler } from '../server/catalog-api.mjs';

const origin = 'https://catalogue.example';
const rect = { x: 10, y: 20, width: 40, height: 20 };
const payload = {
  project: 'sloy',
  requestId: randomUUID(),
  comment: '  Tighten the button spacing  ',
  context: {
    page: 'Button', mode: 'point', viewport: { width: 600, height: 400 }, rect,
    targets: [{ tag: 'button', rect, role: 'button', component: 'cp-001', version: '1.0.0' }],
  },
};
const servers: ReturnType<typeof createServer>[] = [];

async function listen(handler: RequestListener) {
  const server = createServer(handler);
  servers.push(server);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
  return `http://127.0.0.1:${address.port}`;
}

async function fixture() {
  const handler = createCatalogHandler({
    origin, store: {}, identity: { session: (headers: Record<string, string>) => headers.cookie === 'role=owner' },
  });
  const url = await listen(handler);
  return (body: object = payload, headers: Record<string, string> = {}) => fetch(`${url}/api/catalog/visual-feedback`, {
    method: 'POST',
    headers: { Origin: origin, Cookie: 'role=owner', 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(servers.splice(0).map(server => {
    server.closeAllConnections();
    return new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }));
});

it('permits only same-origin admin JSON and rejects invalid selection fields and destinations', async () => {
  const request = await fixture();
  expect((await request(payload, { Cookie: '' })).status).toBe(401);
  expect((await request(payload, { Origin: 'https://elsewhere.example' })).status).toBe(403);
  expect((await request(payload, { Origin: '' })).status).toBe(403);
  expect((await request(payload, { 'Content-Type': 'text/plain' })).status).toBe(415);
  expect((await request(payload, { 'Content-Type': 'application/jsonp' })).status).toBe(415);

  for (const body of [
    { ...payload, project: 'https://elsewhere.example' },
    { ...payload, source: 'sloy' },
    { ...payload, requestId: 'test' },
    { ...payload, requestId: payload.requestId + '\n' },
    { ...payload, comment: '  ' },
    { ...payload, context: { ...payload.context, page: 'Button?secret=1' } },
    { ...payload, context: { ...payload.context, rect: { ...rect, x: 599 } } },
    { ...payload, context: { ...payload.context, targets: [] } },
    { ...payload, context: { ...payload.context, targets: [{ tag: 'input', rect, value: 'hidden' }] } },
    { ...payload, context: { ...payload.context, targets: [{ tag: 'input', rect, hint: 'privateToken' }] } },
    { ...payload, context: { ...payload.context, targets: Array(41).fill(payload.context.targets[0]) } },
  ]) {
    expect((await request(body)).status).toBe(400);
  }
});

it('forwards the exact server-owned contract and passes through a deduplicated receipt after a lost reply', async () => {
  const request = await fixture();
  const records = new Map<string, object>();
  const calls: { path?: string; authorization?: string }[] = [];
  const receiver = await listen(async (incoming, outgoing) => {
    const chunks: Buffer[] = [];
    for await (const chunk of incoming) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    calls.push({ path: incoming.url, authorization: incoming.headers.authorization });
    const existing = records.has(body.requestId);
    records.set(body.requestId, body);
    if (!existing) return outgoing.destroy();
    outgoing.writeHead(200, { 'Content-Type': 'application/json' });
    outgoing.end(JSON.stringify({ id: 'a'.repeat(32), project: 'sloy', status: 'queued', created: false }));
  });
  vi.stubEnv('VISUAL_FEEDBACK_URL', `${receiver}/queue/feedback`);
  vi.stubEnv('VISUAL_FEEDBACK_TOKEN', 'synthetic-token');

  expect((await request()).status).toBe(502);
  const response = await request();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ id: 'a'.repeat(32), project: 'sloy', status: 'queued', created: false });
  expect(calls).toEqual(Array(2).fill({ path: '/queue/feedback', authorization: 'Bearer synthetic-token' }));
  expect([...records.values()]).toEqual([{ ...payload, source: 'sloyui', comment: 'Tighten the button spacing' }]);
});

it('reports missing service, rejects redirects and mismatched receipts, and accepts an empty area', async () => {
  const request = await fixture();
  vi.stubEnv('VISUAL_FEEDBACK_URL', undefined);
  vi.stubEnv('VISUAL_FEEDBACK_TOKEN', 'synthetic-token');
  expect((await request()).status).toBe(503);
  let visited = 0;
  let reply = { id: 'a'.repeat(32), project: 'sloyui', status: 'queued', created: true };
  const receiver = await listen((incoming, outgoing) => {
    visited += 1;
    if (incoming.url === '/redirect') {
      outgoing.writeHead(307, { Location: '/other' }).end();
      return;
    }
    outgoing.writeHead(201, { 'Content-Type': 'application/json' }).end(JSON.stringify(reply));
  });
  vi.stubEnv('VISUAL_FEEDBACK_URL', `${receiver}/redirect`);
  expect((await request()).status).toBe(502);
  expect(visited).toBe(1);
  vi.stubEnv('VISUAL_FEEDBACK_URL', `${receiver}/queue`);
  expect((await request()).status).toBe(502);
  reply = { ...reply, project: 'sloy' };
  const response = await request({ ...payload, context: { ...payload.context, mode: 'area', targets: [] } });
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual(reply);
});

it('refreshes renamed destinations only for admins and sends no credentials to the identity endpoint', async () => {
  const handler = createCatalogHandler({
    origin, store: {}, identity: { session: (headers: Record<string,string>) => headers.cookie === 'role=owner' },
  });
  const url = (await listen(handler)) + '/api/catalog/visual-feedback';
  vi.stubEnv('VISUAL_FEEDBACK_WORKSPACE_ORIGIN', 'https://workspace.example');
  vi.stubEnv('VISUAL_FEEDBACK_TOKEN', 'secret');
  const original = globalThis.fetch;
  let name = 'Архив';
  const upstream = vi.fn(async () => Response.json({ name }));
  const read = () => original(url, { headers: { Cookie: 'role=owner' } });
  try {
    vi.stubGlobal('fetch', upstream);
    expect((await original(url)).status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
    for (name of ['Архив', 'Второе имя', 'Третье имя']) {
      expect(await (await read()).json()).toEqual({ name });
      expect(upstream).toHaveBeenLastCalledWith(new URL('https://workspace.example/api/v1/service-identity'),
        { redirect: 'error', signal: expect.anything() });
    }
    name = 'x'.repeat(65);
    expect(await (await read()).json()).toEqual({ name: null });
    upstream.mockRejectedValueOnce(new Error('offline'));
    expect(await (await read()).json()).toEqual({ name: null });
  } finally {
    vi.unstubAllGlobals();
  }
});
