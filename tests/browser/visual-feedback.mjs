import assert from 'node:assert/strict';
import { createServer as httpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { createServer as viteServer } from 'vite';
import react from '@vitejs/plugin-react';
import { createCatalogHandler } from '../../server/catalog-api.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://127.0.0.1:4742';

function contrast(element) {
  const style = getComputedStyle(element);
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function luminance(color) {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const rgb = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    const [r, g, b] = rgb.map(value => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const a = luminance(style.color), b = luminance(style.backgroundColor);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
const attempts = [];
const records = new Map();
let loseReply = false;
const receiver = httpServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString());
  attempts.push(body);
  const created = !records.has(body.requestId);
  const id = body.requestId.replaceAll('-', '');
  if (created) records.set(body.requestId, body);
  if (loseReply) {
    await new Promise(resolve => setTimeout(resolve, 550));
    response.destroy();
    return;
  }
  response.writeHead(created ? 201 : 200, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ id, project: body.project, status: 'queued', created }));
});
await new Promise(resolve => receiver.listen(0, '127.0.0.1', resolve));
process.env.VISUAL_FEEDBACK_URL = `http://127.0.0.1:${receiver.address().port}/queue`;
process.env.VISUAL_FEEDBACK_TOKEN = 'synthetic-feedback-token';
const handler = createCatalogHandler({
  origin, store: {},
  identity: { session: headers => headers.cookie?.split('; ').includes('qa-role=owner') },
});

const staticDir = process.env.VISUAL_FEEDBACK_STATIC_DIR && resolve(process.env.VISUAL_FEEDBACK_STATIC_DIR);
const staticTypes = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const vite = await viteServer({
  server: { host: '127.0.0.1', port: 4742, strictPort: true },
  plugins: [{
    name: 'synthetic-feedback-qa',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const { pathname } = new URL(request.url, origin);
        const api = pathname.replace(/^\/develop(?=\/api\/)/, '');
        if (api === '/api/catalog/session' || api === '/api/catalog/visual-feedback') {
          request.url = api;
          await handler(request, response);
          return;
        }
        if (api !== pathname) {
          request.url = api;
          next();
          return;
        }
        if (staticDir && pathname.startsWith('/develop/')) {
          const file = resolve(staticDir, pathname.slice('/develop/'.length) || 'index.html');
          if (!file.startsWith(staticDir + sep)) {
            response.writeHead(404).end();
            return;
          }
          if (pathname === '/develop/') {
            const html = await readFile(file, 'utf8');
            const injected = html.replace('</body>', `
              <div id="feedback-test-host"></div>
              <script type="module">
                ${react.preambleCode.replace('__BASE__', '/')}
                const {mountVisualFeedback} = await import('/demo/visual-feedback-entry.tsx');
                mountVisualFeedback(document.querySelector('#feedback-test-host'));
              </script></body>`);
            response.writeHead(200, { 'Content-Type': 'text/html' }).end(injected);
          } else {
            const stream = createReadStream(file);
            stream.on('open', () => {
              response.setHeader('Content-Type', staticTypes[extname(file)] || 'application/octet-stream');
              stream.pipe(response);
            });
            stream.on('error', () => response.writeHead(404).end());
          }
          return;
        }
        next();
      });
    },
  }],
});

let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const url = `${origin}${staticDir ? '/develop/' : '/'}#Button?ignored=private-query`;
  const launcherName = /Отметить замечание|Mark feedback/;
  const guest = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  const guestPage = await guest.newPage();
  await guestPage.goto(url);
  await guestPage.locator('[data-component="Button"]').waitFor();
  const guestSession = await guestPage.evaluate(async () => (await fetch(location.pathname.startsWith('/develop/')
    ? '/develop/api/catalog/session' : '/api/catalog/session')).json());
  assert.equal(guestSession.admin, false);
  assert.equal(await guestPage.getByRole('button', { name: launcherName }).count(), 0);
  const unauthorized = await guestPage.evaluate(async () => (await fetch(location.pathname.startsWith('/develop/')
    ? '/develop/api/catalog/visual-feedback' : '/api/catalog/visual-feedback',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status);
  assert.equal(unauthorized, 401);
  await guest.close();
  console.log('guest: launcher absent and submission returned 401');

  const admin = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  await admin.addCookies([{ name: 'qa-role', value: 'owner', url: origin, sameSite: 'Strict' }]);
  const page = await admin.newPage();
  page.on('pageerror', error => console.error(error.message));
  await page.goto(url);
  const playground = page.locator('[data-component="Button"]').first();
  await playground.waitFor();
  const launcher = page.getByRole('button', { name: launcherName });
  const dialog = page.getByRole('dialog', { name: /Замечание|Feedback/ });
  const comment = dialog.getByRole('textbox', { name: /Что нужно изменить|What should change/ });
  const project = dialog.getByRole('combobox', { name: /Проект|Project/ });
  const close = dialog.getByRole('button', { name: /Закрыть|Close/, exact: true });
  const send = dialog.getByRole('button', { name: /^Отправить$|^Send$/ });

  // Test rendering inside the actual playground with controlled nested, disabled and covered targets.
  await playground.evaluate(element => {
    const fixture = document.createElement('div');
    fixture.id = 'feedback-qa-fixture';
    fixture.style.cssText = 'position:relative;height:86px;display:flex;align-items:center;gap:12px';
    fixture.innerHTML = `
      <button class="cap-button" style="width:110px;height:36px"><span>private-page-text</span></button>
      <button class="cap-button" style="width:100px;height:36px" disabled>Disabled</button>
      <input style="width:90px;height:36px" value="synthetic-private-value">
      <div id="feedback-qa-covered" style="position:absolute;left:345px;width:48px;height:32px"><address>covered</address></div>
      <div style="position:absolute;left:345px;width:48px;height:32px;background:Canvas"></div>
      <address hidden>hidden</address>`;
    element.prepend(fixture);
    fixture.querySelector('button').addEventListener('click', () => { fixture.dataset.clicks = String(Number(fixture.dataset.clicks || 0) + 1); });
  });
  const fixture = page.locator('#feedback-qa-fixture');
  const nested = fixture.locator('button span');
  await fixture.scrollIntoViewIfNeeded();
  const scrollBefore = await page.locator('.catalog-main').evaluate(el => el.scrollTop);
  const nestedBox = await nested.boundingBox();
  assert(nestedBox);
  await launcher.click();
  const mark = page.locator('.catalog-feedback-mark');
  await page.mouse.move(nestedBox.x + nestedBox.width / 2, nestedBox.y + nestedBox.height / 2);
  await mark.waitFor();
  assert.equal(await mark.getAttribute('data-selected'), 'false');
  await page.mouse.click(nestedBox.x + nestedBox.width / 2, nestedBox.y + nestedBox.height / 2);
  await dialog.waitFor();
  assert.equal(await mark.getAttribute('data-selected'), 'true');
  assert.equal(await fixture.getAttribute('data-clicks'), null);
  assert.match(await project.innerText(), /Слой UI|Sloy UI/);
  await comment.fill('Tighten spacing');
  await project.click();
  await page.getByRole('option', { name: 'Слой', exact: true }).click();
  assert.equal(await project.innerText(), 'Слой');

  loseReply = true;
  await send.click();
  await dialog.getByRole('button', { name: /Отправляем|Sending/ }).waitFor();
  await dialog.evaluate(el => el.querySelector('form').dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true })));
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: /Повторить отправку|Retry/ }).waitFor();
  assert.equal(attempts.length, 1);
  assert.equal(await comment.inputValue(), 'Tighten spacing');
  assert.equal(await project.innerText(), 'Слой');
  assert.equal(attempts[0].project, 'sloy');
  assert.equal(attempts[0].source, 'sloyui');
  assert.equal(attempts[0].context.page, 'Button');
  assert.equal(attempts[0].context.mode, 'point');
  assert.equal(attempts[0].context.targets[0].tag, 'span');
  assert.equal(attempts[0].context.targets[0].component, 'cp-001');
  assert.match(attempts[0].context.targets[0].version, /^\d+\.\d+\.\d+$/);

  loseReply = false;
  await dialog.getByRole('button', { name: /Повторить отправку|Retry/ }).click();
  await dialog.waitFor({ state: 'hidden' });
  const receipt = page.locator('.catalog-feedback-confirmation');
  await receipt.waitFor();
  assert.match(await receipt.innerText(), /Слой/);
  assert.match(await receipt.locator('code').innerText(), /^[a-f0-9]{32}$/);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.equal(records.size, 1);
  assert.equal(await launcher.evaluate(el => el === document.activeElement), true);
  assert.equal(await page.locator('.catalog-main').evaluate(el => el.scrollTop), scrollBefore);
  console.log('point and queue: nested span, registry ID/version, switched queue, suppressed click, duplicate submit blocked, unchanged retry returned original receipt, focus and scroll restored');

  const row = await fixture.boundingBox();
  assert(row);
  await launcher.click();
  await page.mouse.move(row.x + 398, row.y + 62);
  await page.mouse.down();
  await page.mouse.move(row.x + 2, row.y + 24, { steps: 8 });
  await page.mouse.up();
  await dialog.waitFor();
  await comment.fill('Review both buttons and the input');
  await send.click();
  await dialog.waitFor({ state: 'hidden' });
  const area = attempts.at(-1);
  assert.equal(area.project, 'sloyui');
  assert.equal(area.context.mode, 'area');
  const buttons = area.context.targets.filter(target => target.tag === 'button');
  assert(buttons.length >= 2 && new Set(buttons.map(target => target.rect.x)).size >= 2);
  assert(area.context.targets.some(target => target.tag === 'input'));
  assert(area.context.targets.every(target => target.tag !== 'address'));
  assert(!/private-page-text|synthetic-private-value|private-query|feedback-qa/.test(JSON.stringify(attempts)));
  await launcher.click();
  await page.mouse.move(row.x + 2, row.y + 24);
  await page.mouse.down();
  await page.mouse.move(row.x + 398, row.y + 62, { steps: 6 });
  await page.mouse.up();
  await dialog.waitFor();
  const forward = await mark.evaluate(el => ({
    x: parseInt(el.style.left), y: parseInt(el.style.top),
    width: parseInt(el.style.width), height: parseInt(el.style.height),
  }));
  assert.deepEqual(forward, area.context.rect);
  await close.click();
  await dialog.waitFor({ state: 'hidden' });
  console.log('area: both directions agree, separate buttons including disabled, input, hidden/covered targets and private data excluded');

  await page.evaluate(() => {
    const target = document.createElement('span');
    target.id = 'qa-unregistered';
    target.style.cssText = 'position:fixed;top:140px;left:20px;padding:10px;z-index:120;background:Canvas';
    target.textContent = 'qa-unregistered';
    document.body.append(target);
  });
  await launcher.click();
  await page.mouse.click(50, 154);
  await dialog.waitFor();
  await comment.fill('Unregistered element');
  await send.click();
  await dialog.waitFor({ state: 'hidden' });
  const unregistered = attempts.at(-1).context.targets[0];
  assert.equal(unregistered.tag, 'span');
  assert.equal(unregistered.component, undefined);
  assert.equal(unregistered.version, undefined);
  await page.locator('#qa-unregistered').evaluate(el => el.remove());
  console.log('unregistered point: semantic target sent without invented ID or version');

  await launcher.click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await page.locator('.catalog-feedback-toolbar').waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  await close.click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(attempts.length, 4);
  await nested.click();
  assert.equal(await fixture.getAttribute('data-clicks'), '1');
  await playground.locator('.playground-preview').getByRole('button').click();
  await page.locator('.catalog-notifications').getByText(/Действие выполнено|Action completed/).waitFor();
  console.log('keyboard and regression: cancel, restart, select area via keyboard, cancel draft, ordinary playground click shows its notification');

  await page.setViewportSize({ width: 620, height: 340 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  await launcher.click();
  const hud = page.locator('.catalog-feedback-toolbar');
  await hud.waitFor();
  const dark = await hud.evaluate(el => ({ color: getComputedStyle(el).color, background: getComputedStyle(el).backgroundColor,
    duration: getComputedStyle(el).transitionDuration }));
  assert(parseFloat(dark.duration) < 0.001);
  assert(await hud.evaluate(contrast) >= 4.5);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  await page.keyboard.press('Enter');
  await hud.waitFor();
  const light = await hud.evaluate(el => ({ color: getComputedStyle(el).color, background: getComputedStyle(el).backgroundColor }));
  assert.notEqual(light.background, dark.background);
  assert.notEqual(light.color, dark.color);
  assert(await hud.evaluate(contrast) >= 4.5);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await dialog.waitFor();
  await comment.fill('Short screen');
  const before = await dialog.boundingBox();
  for (let repeat = 0; repeat < 2; repeat++) {
    await project.click();
    const list = page.getByRole('listbox', { name: /Проект|Project/ });
    await list.waitFor();
    const bounds = await list.boundingBox();
    assert(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 341);
    if (repeat === 0) await page.getByRole('option', { name: 'Слой', exact: true }).click();
    else await page.keyboard.press('Escape');
    await list.waitFor({ state: 'hidden' });
    assert.equal(await project.evaluate(el => el === document.activeElement), true);
    assert.deepEqual(await dialog.boundingBox(), before);
    assert.equal(await project.innerText(), 'Слой');
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await launcher.evaluate(el => el === document.activeElement), true);
  assert.equal(attempts.length, 4);
  console.log('short screen, both themes, reduced motion: readable palette changes, stable composer, anchored project selection, nested Escape and focus restoration');
  await admin.close();
} finally {
  try { await browser?.close(); } finally {
    try { await vite.close(); } finally {
      receiver.closeAllConnections();
      await new Promise(resolve => receiver.close(resolve));
    }
  }
}
