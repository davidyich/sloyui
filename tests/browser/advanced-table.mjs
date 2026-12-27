import assert from 'node:assert/strict';
import { createServer } from 'vite';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const port = Number(process.env.TABLE_QA_PORT ?? 48496);
const vite = await createServer({ configFile: false, esbuild: { jsx: 'automatic' }, optimizeDeps: { entries: ['tests/browser/advanced-table.html'] }, server: { host: '127.0.0.1', port, strictPort: true } });
await vite.listen();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE || undefined });
  const withTable = async (options, check) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
    try {
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${port}/tests/browser/advanced-table.html`);
      const table = page.locator('.cap-data-table-scroll');
      await table.waitFor();
      await check(page, table);
    } finally {
      await context.close();
    }
  };
  const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const position = table => table.evaluate(element => [element.scrollLeft, element.scrollTop]);
  const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 2, `${message}: ${actual} vs ${expected}`);

  await withTable({}, async (page, table) => {
    const project = table.locator('th').filter({ has: page.getByRole('separator', { name: 'Ширина столбца: Проект' }) });
    const header = project.getByRole('separator');
    const width = async () => Number(await header.getAttribute('aria-valuenow'));
    const projectCell = table.locator('tr[data-row-id="project-8"] td').nth(1);
    const tasksHeader = table.getByRole('columnheader', { name: /Задачи/ });

    await table.evaluate(element => element.scrollTo(110, 150));
    await frame(page);
    assert.deepEqual(await position(table), [110, 150]);
    const original = await project.boundingBox();
    const handle = await header.boundingBox();
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    const move = delta => page.mouse.move(x + delta, y);
    await move(0);
    await page.mouse.down();
    await move(50);
    await frame(page);
    assert.equal(await width(), 298);
    close((await project.boundingBox()).width, 298, 'live header geometry');
    close((await projectCell.boundingBox()).width, 298, 'live body geometry');
    close((await project.boundingBox()).x, original.x, 'pinned leading edge');
    close((await project.boundingBox()).y, original.y, 'sticky header');
    close((await header.boundingBox()).x - handle.x, 50, 'divider follows pointer');
    await move(-30);
    await frame(page);
    assert.equal(await width(), 218);
    assert.deepEqual(await position(table), [110, 150]);
    assert.equal(await page.evaluate(() => localStorage.getItem('sloyui-demo:project-column-widths')), null);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await width(), 248);
    assert.equal(await header.evaluate(element => element === document.activeElement), true);

    await move(0);
    await page.mouse.down();
    await move(34);
    await page.mouse.up();
    assert.equal(await width(), 282);
    await header.press('ArrowRight');
    await header.press('Shift+ArrowLeft');
    assert.equal(await width(), 289);
    await header.press('Home');
    assert.equal(await width(), 144);
    await header.press('End');
    assert.equal(await width(), 424);
    assert.equal(await project.getAttribute('aria-sort'), 'none');
    await header.press('Enter');
    assert.equal(await width(), 248);
    await header.press('ArrowLeft');
    await header.dblclick();
    assert.equal(await width(), 248);
    await header.press('ArrowRight');
    await page.reload();
    assert.equal(await width(), 256);

    await table.evaluate(element => element.scrollTo(0, 0));
    await frame(page);
    const firstRow = table.locator('tr[data-row-id="project-0"]');
    const checkbox = firstRow.getByRole('checkbox');
    const link = firstRow.getByRole('link');
    const action = firstRow.getByRole('button');
    await checkbox.check();
    await link.focus();
    assert.equal(await link.evaluate(element => element === document.activeElement), true);
    assert.ok(await link.getAttribute('href'));
    assert.equal(await checkbox.isChecked(), true);
    await action.focus();
    const scrollBeforeAction = await position(table);
    await action.press('Enter');
    assert.equal(await action.getAttribute('aria-pressed'), 'true');
    assert.equal(await action.evaluate(element => element === document.activeElement), true);
    assert.deepEqual(await position(table), scrollBeforeAction);
    await table.evaluate(element => element.scrollTo(0, 0));
    await tasksHeader.getByRole('button').click();
    assert.equal(await tasksHeader.getAttribute('aria-sort'), 'ascending');
    assert.ok(await checkbox.isChecked());
    assert.equal(await action.getAttribute('aria-pressed'), 'true');

    const owner = table.getByRole('separator', { name: 'Ширина столбца: Ответственный' });
    const ownerGrip = await owner.boundingBox();
    await page.mouse.move(ownerGrip.x + 6, ownerGrip.y + ownerGrip.height / 2);
    await page.mouse.down();
    await page.mouse.move(ownerGrip.x - 14, ownerGrip.y + ownerGrip.height / 2);
    await frame(page);
    assert.equal(Number(await owner.getAttribute('aria-valuenow')), 172);
    close((await owner.boundingBox()).x, ownerGrip.x - 20, 'right-pinned divider follows pointer');
    await page.mouse.up();

    await page.getByRole('button', { name: 'Закрепить первую и последнюю строки' }).click();
    await page.getByRole('button', { name: 'Run geometry checks' }).click();
    const report = page.getByTestId('geometry-report');
    await report.filter({ hasText: 'rowPinsTested' }).waitFor();
    const geometry = JSON.parse(await report.innerText());
    for (const [key, value] of Object.entries(geometry)) {
      if (key === 'rowPinsTested') assert.equal(value, 4);
      else if (key === 'scrollingLaneWidth') assert.ok(value >= 239);
      else assert.equal(value, true, key);
    }
    const rect = await table.boundingBox();
    await table.evaluate(element => element.scrollTo(element.scrollWidth, element.scrollHeight));
    await frame(page);
    const finalAction = table.locator('tr[data-row-id="project-39"]').getByRole('button');
    assert.equal(await finalAction.evaluate(element => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    }), true);
    const pageTop = await page.evaluate(() => scrollY);
    await page.mouse.move(rect.x + rect.width / 2, Math.min(rect.y + rect.height / 2, 700));
    await page.mouse.wheel(0, 280);
    await page.waitForFunction(before => scrollY > before, pageTop);
    console.log('1280×720 dark: both axes, sticky header/columns/summary, four row pins, pointer preview and cancel, commit, keyboard limits/reset, restore, sort, selection, final row action and scroll chaining');
  });

  await withTable({ reducedMotion: 'reduce' }, async (page, table) => {
    await page.locator('html').evaluate(element => { element.dataset.theme = 'light'; });
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    const project = table.getByRole('separator', { name: 'Ширина столбца: Проект' });
    await project.press('ArrowLeft');
    const grip = await project.boundingBox();
    await page.mouse.move(grip.x + 6, grip.y + 12);
    await page.mouse.down();
    await page.mouse.move(grip.x + 30, grip.y + 12);
    assert.equal(Number(await project.getAttribute('aria-valuenow')), 264);
    await project.dispatchEvent('pointercancel', { pointerId: 1, pointerType: 'mouse', isPrimary: true });
    await page.mouse.up();
    assert.equal(Number(await project.getAttribute('aria-valuenow')), 240);
    await page.setViewportSize({ width: 620, height: 460 });
    await page.locator('main').evaluate(element => { element.style.zoom = '2'; });
    await frame(page);
    const metrics = await table.evaluate(element => {
      element.scrollTo(element.scrollWidth, element.scrollHeight);
      const widths = [...element.querySelectorAll('th[data-pin-active]')].map(cell => cell.offsetWidth);
      return { room: element.clientWidth - widths.reduce((sum, width) => sum + width, 0), left: element.scrollLeft, top: element.scrollTop, documentFits: document.documentElement.scrollWidth <= innerWidth };
    });
    assert.ok(metrics.room >= 159);
    assert.ok(metrics.left > 0 && metrics.top > 0 && metrics.documentFits);
    const released = table.locator('thead th[data-pin="left"][data-resizable]');
    assert.equal(await released.getAttribute('data-pin-active'), null);
    const releasedBody = table.locator('tbody td[data-pin="left"]').nth(1);
    close((await released.boundingBox()).x, (await releasedBody.boundingBox()).x, 'released heading tracks its body column');
    await table.evaluate(element => element.scrollTo(0, 0));
    await frame(page);
    assert.deepEqual(await position(table), [0, 0]);
    await project.focus();
    await project.press('Enter');
    assert.equal(Number(await project.getAttribute('aria-valuenow')), 248);
    console.log('Light, reduced motion, 620×460 and CSS 200% zoom: pointercancel, bounded pins, both scroll limits, keyboard reset and no document overflow');
  });
  await withTable({}, async page => {
    await page.goto(`http://127.0.0.1:${port}/tests/browser/advanced-table.html?short`);
    const shortTable = page.getByRole('region', { name: 'Short table' });
    const fits = () => shortTable.evaluate(element =>
      element.scrollWidth === element.clientWidth && element.scrollHeight === element.clientHeight);
    await shortTable.getByText('One project').waitFor();
    assert.equal(await fits(), true);
    await page.getByRole('button', { name: 'Toggle empty table' }).click();
    await shortTable.getByText('Нет данных').waitFor();
    assert.equal(await fits(), true);
    assert.equal(await shortTable.locator('tbody [data-pin-active]').count(), 0);
    console.log('Short and empty synthetic rows: no nested overflow and no pinned empty placeholder');
  });
} finally {
  await browser?.close();
  await vite.close();
}
