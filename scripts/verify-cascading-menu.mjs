// Run against npm run dev; PLAYWRIGHT_MODULE and CHROME_PATH can select a local browser.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
const page = await browser.newPage({ viewport: { width: 900, height: 600 }, hasTouch: true });
const base = process.env.CASCADING_MENU_URL || 'http://127.0.0.1:4317/tests/browser/cascading-menu.html';
try {
  for (const left of [80, 760]) {
    await page.goto(base);
    await page.evaluate(left => document.documentElement.style.setProperty('--fixture-left', `${left}px`), left);
    await page.locator('#trigger').click();
    const first = page.getByRole('menuitem', { name: 'First', exact: true });
    await first.hover();
    const child = page.getByRole('menu').nth(1); await child.waitFor();
    await page.waitForTimeout(150);
    const itemRect = await first.boundingBox(), childRect = await child.boundingBox();
    assert(itemRect && childRect);
    assert.equal(childRect.x < itemRect.x, left > 500, 'submenu flips at the viewport edge');
    const rootRect = await page.getByRole('menu').first().boundingBox();
    const gap = left > 500 ? rootRect.x - (childRect.x + childRect.width) : childRect.x - (rootRect.x + rootRect.width);
    assert(gap >= 7.5 && gap <= 8.5, `panel gap is 8px, got ${gap}`);
    // A slow diagonal crosses another row and the inter-menu gap before reaching the child.
    const start = { x: childRect.x < itemRect.x ? itemRect.x + 3 : itemRect.x + itemRect.width - 3, y: itemRect.y + itemRect.height / 2 };
    const target = { x: childRect.x < itemRect.x ? childRect.x + childRect.width - 8 : childRect.x + 8, y: childRect.y + childRect.height - 35 };
    await page.mouse.move(start.x, start.y);
    for (let step = 1; step <= 30; step++) { await page.mouse.move(start.x + (target.x - start.x) * step / 30, start.y + (target.y - start.y) * step / 30); await page.waitForTimeout(35); }
    assert.equal(await page.getByRole('menuitem', { name: 'Other', exact: true }).count(), 0, 'crossing a sibling must retain the original submenu');
    assert.equal(await page.getByRole('menuitem', { name: 'Child 0', exact: true }).count(), 1);
    const metrics = await child.evaluate(node => { const view = node.querySelector('.cap-scroll-viewport'); const a = node.getBoundingClientRect(), b = view.getBoundingClientRect(); return { a: a.toJSON(), b: b.toJSON(), scroll: view.scrollHeight > view.clientHeight }; });
    assert(metrics.scroll && metrics.b.left >= metrics.a.left && metrics.b.right <= metrics.a.right && metrics.b.bottom <= metrics.a.bottom, 'long child is contained and scrollable');
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    assert.equal(await page.locator('#trigger').evaluate(el => document.activeElement === el), true, 'Escape restores focus');
  }
  for (const key of ['Escape', 'ArrowLeft']) {
    await page.goto(base); await page.locator('#trigger').click();
    await page.getByRole('menuitem',{name:'Second',exact:true}).hover();
    await page.getByRole('menuitem',{name:'Branch',exact:true}).hover();
    await page.getByRole('menu',{name:'Branch',exact:true}).waitFor();
    assert.equal(await page.getByRole('menu').count(),3,'pointer opens three levels');
    await page.keyboard.press(key); await page.waitForTimeout(80);
    assert.equal(await page.getByRole('menu').count(),2,`${key} closes only deepest pointer-open menu`);
    assert.equal(await page.getByRole('menuitem',{name:'Branch',exact:true}).evaluate(el=>document.activeElement===el),true,`${key} focuses the deepest parent`);
    await page.keyboard.press(key); await page.waitForTimeout(80);
    assert.equal(await page.getByRole('menu').count(),1,`${key} closes the next level`);
    assert.equal(await page.getByRole('menuitem',{name:'Second',exact:true}).evaluate(el=>document.activeElement===el),true,`${key} returns focus to root parent`);
  }
  await page.goto(base); await page.locator('#trigger').click();
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80);
  assert.equal(await page.getByRole('menu').count(),3,'keyboard opens three levels');
  await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  assert.equal(await page.getByRole('menu').count(),2,'keyboard Escape closes deepest level');
  assert.equal(await page.getByRole('menuitem',{name:'Branch',exact:true}).evaluate(el=>document.activeElement===el),true);
  await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  assert.equal(await page.getByRole('menu').count(),1,'keyboard Escape closes the next level');
  assert.equal(await page.getByRole('menuitem',{name:'Second',exact:true}).evaluate(el=>document.activeElement===el),true);
  await page.keyboard.press('Escape'); assert.equal(await page.getByRole('menu').count(),0,'last Escape closes the root');
  assert.equal(await page.locator('#trigger').evaluate(el=>document.activeElement===el),true,'last Escape restores trigger focus');
  await page.goto(base); await page.locator('#trigger').click();
  await page.getByRole('menuitem',{name:'First',exact:true}).hover();
  await page.getByRole('menuitem',{name:'Second',exact:true}).hover();
  await page.getByRole('menuitem',{name:'Other',exact:true}).waitFor({timeout:450});
  assert.equal(await page.getByRole('menuitem',{name:'Child 0',exact:true}).count(), 0, 'stationary sibling activates promptly');
  await page.getByRole('menuitem',{name:'Second',exact:true}).focus();
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80); await page.keyboard.press('ArrowDown');
  assert.equal(await page.getByRole('menuitem',{name:'Branch'}).evaluate(el=>document.activeElement===el),true);
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(100);
  assert.equal(await page.getByRole('menuitem',{name:'Branch'}).evaluate(el=>document.activeElement===el),true,'depth-three return focuses its parent');
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(100);
  assert.equal(await page.getByRole('menuitem',{name:'Second',exact:true}).evaluate(el=>document.activeElement===el),true,'return focuses the non-first parent');
  await page.goto(base); await page.evaluate(() => {document.documentElement.dataset.radius='rounded'; document.documentElement.dataset.density='compact';}); await page.locator('#trigger').click();
  const rootGeometry = await page.getByRole('menu').first().evaluate(panel => { const row=panel.querySelector('.cap-cascading-item'), content=panel.querySelector('.cap-scroll-content'); const a=panel.getBoundingClientRect(), b=row.getBoundingClientRect(), p=getComputedStyle(panel), r=getComputedStyle(row), c=getComputedStyle(content); return {outer:parseFloat(p.borderRadius), inner:parseFloat(r.borderRadius), inset:b.left-a.left, padding:parseFloat(c.paddingLeft)}; });
  assert(Math.abs(rootGeometry.outer - rootGeometry.inner - rootGeometry.inset)<1.1, `nested radii follow actual inset: ${JSON.stringify(rootGeometry)}`);
  const format=page.getByRole('menuitem',{name:'Format',exact:true}); await format.focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80);
  assert.equal(await page.getByRole('group',{name:'Color'}).count(),1); assert.equal(await page.getByRole('group',{name:'Background'}).count(),1);
  const color0=page.getByRole('menuitemradio',{name:'Color default'}), color1=page.getByRole('menuitemradio',{name:'Color blue'}), background1=page.getByRole('menuitemradio',{name:'Background blue'});
  assert.equal(await color0.evaluate(el=>document.activeElement===el),true); await page.keyboard.press('ArrowRight'); assert.equal(await color1.evaluate(el=>document.activeElement===el),true);
  await page.keyboard.press('ArrowDown'); assert.equal(await background1.evaluate(el=>document.activeElement===el),true); await page.keyboard.press('Enter');
  await page.waitForTimeout(60); assert.equal(await background1.evaluate(el=>document.activeElement===el),true,'keepOpen restores focus after host callback moves it'); assert.equal(await page.locator('body').getAttribute('data-compact'),'Background-blue'); assert.equal(await background1.getAttribute('aria-checked'),'true','controlled selection updates without closing'); assert.equal(await page.getByRole('menu').count(),2,'keepOpen preserves both levels');
  await page.keyboard.press('ArrowUp'); assert.equal(await color1.evaluate(el=>document.activeElement===el),true);
  const red=page.getByRole('menuitemradio',{name:'Background red'}); await red.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(80);
  assert.equal(await red.isDisabled(),true); assert.equal(await page.getByRole('menuitemradio',{name:'Background orange'}).evaluate(el=>document.activeElement===el),true,'focus falls back to nearest enabled action'); await page.keyboard.press('Escape');
  await page.getByRole('menuitem',{name:'Alignment',exact:true}).focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80);
  assert.equal(await page.getByRole('group',{name:'Alignment'}).count(),1); assert.equal(await page.getByRole('group',{name:'Indent'}).count(),1);
  await page.keyboard.press('ArrowDown'); assert.equal(await page.getByRole('menuitemcheckbox',{name:'Indent 0'}).evaluate(el=>document.activeElement===el),true);
  for (const radius of ['none','compact','rounded']) for (const shape of ['round','squircle']) {
    await page.goto(base); await page.evaluate(([radius,shape]) => { document.documentElement.dataset.radius=radius; document.documentElement.dataset.cornerShape=shape; document.documentElement.dataset.density='compact'; },[radius,shape]);
    await page.locator('#trigger').click(); await page.waitForTimeout(100);
    const actual = await page.getByRole('menu').first().evaluate(panel => {const row=panel.querySelector('.cap-cascading-item'); const p=panel.getBoundingClientRect(),r=row.getBoundingClientRect(),ps=getComputedStyle(panel),rs=getComputedStyle(row);return {outer:parseFloat(ps.borderTopLeftRadius),inner:parseFloat(rs.borderTopLeftRadius),inset:r.left-p.left,factor:parseFloat(ps.getPropertyValue('--cap-concentric-factor'))||1};});
    const expected=Math.max(0,actual.outer-actual.inset*actual.factor);
    assert(Math.abs(actual.inner-expected)<=1.1,`${radius}/${shape} concentric radii: ${JSON.stringify(actual)}`);
    if(radius==='none') assert(actual.outer===0 && actual.inner===0,`none has square corners: ${JSON.stringify(actual)}`);
  }
  await page.goto(base); await page.evaluate(()=>document.documentElement.style.setProperty('--fixture-top','290px')); await page.locator('#trigger').click();
  await page.getByRole('menuitem',{name:'First',exact:true}).hover(); await page.getByRole('menu',{name:'First',exact:true}).waitFor();
  const rootBounds = await page.getByRole('menu').first().boundingBox(), triggerBounds = await page.locator('#trigger').boundingBox();
  assert(rootBounds.y >= triggerBounds.y + triggerBounds.height || rootBounds.y + rootBounds.height <= triggerBounds.y, 'root must not overlap its trigger when viewport constrains height');
  await page.goto(`${base}?scroll`); await page.evaluate(() => { document.documentElement.style.setProperty('--fixture-top', '420px'); window.scrollTo(0, 250); });
  await page.locator('#trigger').click(); await page.waitForTimeout(100);
  const before = await page.getByRole('menu').first().boundingBox();
  await page.evaluate(() => window.scrollTo(0, 300)); await page.waitForTimeout(100);
  const after = await page.getByRole('menu').first().boundingBox();
  assert(before && after && Math.abs(after.y - before.y + 50) < 2, 'menu follows its anchor when the page scrolls');
  await page.keyboard.press('Escape');
  await page.locator('#trigger').click({button:'right'}); await page.waitForTimeout(100);
  assert.equal(await page.getByRole('menu').count(), 1, 'context-point invocation opens');
  await page.setViewportSize({width:320,height:300}); await page.goto(base); await page.locator('#trigger').click();
  await page.keyboard.press('s'); assert.equal(await page.getByRole('menuitem', {name:'Second',exact:true}).evaluate(el => document.activeElement === el), true, 'typeahead focuses a matching command');
  await page.keyboard.press('Home'); await page.keyboard.press('ArrowRight'); assert.equal(await page.getByRole('menu').count(), 2);
  await page.waitForTimeout(150); for (const menu of await page.getByRole('menu').all()) { const r = await menu.boundingBox(); assert(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= 320 && r.y + r.height <= 300, 'menu stays within narrow viewport'); }
  const narrowPanels = await Promise.all((await page.getByRole('menu').all()).map(menu => menu.boundingBox()));
  const narrowGap = Math.max(narrowPanels[1].x - (narrowPanels[0].x + narrowPanels[0].width), narrowPanels[0].x - (narrowPanels[1].x + narrowPanels[1].width));
  assert(narrowGap >= 7 && narrowGap <= 9, `narrow viewport keeps panel gap: ${narrowGap}`);
  await page.keyboard.press('ArrowLeft'); assert.equal(await page.getByRole('menu').count(), 1);
  await page.getByRole('menuitem', {name:'First',exact:true}).tap(); assert.equal(await page.getByRole('menu').count(),2);
  await page.getByRole('menuitem', {name:'Child 0',exact:true}).tap(); assert.equal(await page.locator('body').getAttribute('data-selected'),'0');
  for (const [width, left, direction] of [[900, 80, 'right'], [900, 760, 'left'], [320, 80, 'right']]) {
    await page.setViewportSize({width, height: 600});
    const address = new URL(base);
    address.searchParams.set('side', '1');
    await page.goto(address.href);
    await page.evaluate(left => document.documentElement.style.setProperty('--fixture-left', `${left}px`), left);
    await page.locator('#trigger').click();
    await page.mouse.move(1, 1);
    await page.waitForTimeout(150);
    const trigger = await page.locator('#trigger').boundingBox();
    const root = await page.getByRole('menu').first().boundingBox();
    assert(trigger && root);
    const actualGap = direction === 'right'
      ? root.x - trigger.x - trigger.width
      : trigger.x - root.x - root.width;
    assert(Math.abs(actualGap - 8) < 1, 'side placement retains its anchor gap');
    assert(root.x >= 7.5 && root.x + root.width <= width - 7.5, 'side menu stays within the viewport');
    await page.keyboard.press('Escape');
    assert(await page.locator('#trigger').evaluate(el => document.activeElement === el));
  }
  console.log('CascadingMenu browser checks passed');
} finally { await browser.close(); }
