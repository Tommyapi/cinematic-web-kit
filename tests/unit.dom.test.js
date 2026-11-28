// Module-level DOM tests in a real browser. Run: node --test tests/unit.dom.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const server = require('./server');

let srv, browser;
test.before(async () => { srv = await server.start(); browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined }); });
test.after(async () => { await browser.close(); await srv.close(); });

async function page(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference', hasTouch: !!opts.touch });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(`${srv.url}/tests/harness.html`);
  p.errors = errors; p.ctx = ctx;
  return p;
}

test('counter: final value is in place before, during and after; reduced motion is instant', async () => {
  const p = await page();
  const r = await p.evaluate(async () => {
    const el = document.createElement('span'); el.textContent = '1,200'; el.style.display = 'block'; el.style.height = '20px';
    document.body.appendChild(el);
    const c = CWK.counter(el, { duration: 300 });
    const initial = el.textContent;
    await new Promise((r) => setTimeout(r, 1300)); // duration + safety timer
    return { initial, final: el.textContent, done: c.done, state: el.getAttribute('data-cwk-state') };
  });
  assert.equal(r.initial, '1,200'); assert.equal(r.final, '1,200'); assert.equal(r.done, true); assert.equal(r.state, 'done');
  const r2 = await p.evaluate(() => { const el = document.createElement('span'); el.textContent = '50'; document.body.appendChild(el);
    const c = CWK.counter(el, { duration: 5000 }); c.finish(); return el.textContent; });
  assert.equal(r2, '50', 'finish() writes the terminal value immediately');
  assert.deepEqual(p.errors, []);
  const pr = await page({ reduced: true });
  const rr = await pr.evaluate(() => { const el = document.createElement('span'); el.textContent = '88'; document.body.appendChild(el);
    CWK.counter(el, { duration: 5000, decimals: 0 }); return el.textContent + '|' + el.getAttribute('data-cwk-state'); });
  assert.equal(rr, '88|done');
  await p.ctx.close(); await pr.ctx.close();
});

test('arc-carousel: arrow keys, Home/End, click, drag and inertia all move the index', async () => {
  const p = await page();
  await p.evaluate(() => {
    const h = document.getElementById('host'); h.style.height = '320px'; h.style.width = '800px';
    for (let i = 0; i < 7; i++) { const d = document.createElement('div'); d.style.cssText = 'width:140px;height:200px;background:#369'; d.textContent = i; h.appendChild(d); }
    window.arc = CWK.arcCarousel(h, { onChange: (i) => (window.lastIdx = i) });
  });
  const idx = () => p.evaluate(() => arc.index);
  assert.equal(await idx(), 0);
  await p.focus('#host');
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => arc.index === 2);
  await p.keyboard.press('ArrowLeft'); await p.waitForFunction(() => arc.index === 1);
  await p.keyboard.press('End'); await p.waitForFunction(() => arc.index === 6);
  await p.keyboard.press('Home'); await p.waitForFunction(() => arc.index === 0);
  assert.equal(await p.evaluate(() => document.querySelector('#host > [aria-current="true"]').textContent), '0');
  const box = await p.locator('#host').boundingBox();
  const y = box.y + box.height / 2;
  await p.mouse.move(box.x + 500, y); await p.mouse.down();
  for (let i = 1; i <= 8; i++) await p.mouse.move(box.x + 500 - i * 40, y);
  await p.mouse.up();
  await p.waitForFunction(() => arc.index >= 1 && Math.abs(arc.position - Math.round(arc.position)) < 0.01);
  const after = await idx();
  assert.ok(after >= 1, 'dragging left advances: index ' + after);
  await p.evaluate(() => arc.goTo(3)); await p.waitForFunction(() => arc.index === 3);
  assert.equal(await p.evaluate(() => window.lastIdx), 3, 'onChange fired');
  assert.deepEqual(p.errors, []);
  await p.ctx.close();
});

test('arc-carousel: reduced motion repositions instantly and keeps working', async () => {
  const p = await page({ reduced: true });
  const pos = await p.evaluate(() => {
    const h = document.getElementById('host');
    for (let i = 0; i < 5; i++) h.appendChild(document.createElement('div'));
    const a = CWK.arcCarousel(h); a.goTo(3); return a.position;
  });
  assert.equal(pos, 3);
  await p.ctx.close();
});

test('glass-tilt: pointer tilts and highlights, leave resets, keyboard works, reduced motion does not rotate', async () => {
  const p = await page();
  await p.evaluate(() => { const h = document.getElementById('host'); h.style.cssText += ';width:300px;height:200px;margin:80px'; window.t = CWK.glassTilt(h, { max: 7, lerp: 1 }); });
  const box = await p.locator('#host').boundingBox();
  await p.mouse.move(box.x + box.width - 4, box.y + 4);
  await p.waitForFunction(() => Math.abs(t.tilt.ry) > 5);
  const { rx, ry } = await p.evaluate(() => t.tilt);
  assert.ok(ry > 5 && ry <= 7.01 && rx > 5 && rx <= 7.01, `tilt ${rx},${ry}`);
  assert.match(await p.evaluate(() => document.getElementById('host').style.transform), /rotateY\(/);
  await p.mouse.move(5, 5);
  await p.waitForFunction(() => t.tilt.rx === 0 && t.tilt.ry === 0);
  await p.focus('#host'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => t.tilt.ry > 3);
  await p.keyboard.press('Escape'); await p.waitForFunction(() => t.tilt.ry === 0);
  assert.deepEqual(p.errors, []);
  const pr = await page({ reduced: true });
  await pr.evaluate(() => { const h = document.getElementById('host'); window.t = CWK.glassTilt(h, { max: 7 }); });
  const rb = await pr.locator('#host').boundingBox();
  await pr.mouse.move(rb.x + rb.width - 4, rb.y + 4);
  await pr.waitForTimeout(200);
  assert.equal(await pr.evaluate(() => document.getElementById('host').style.transform), '', 'no rotation under reduced motion');
  assert.match(await pr.evaluate(() => document.getElementById('host').firstElementChild.style.background), /radial-gradient/);
  await p.ctx.close(); await pr.ctx.close();
});

test('fan-deck: hover opens, keyboard toggles and roves, Escape closes, tap toggles on touch', async () => {
  const p = await page();
  await p.evaluate(() => {
    const h = document.getElementById('host'); h.style.cssText += ';margin:40px auto;width:400px;height:300px';
    for (let i = 0; i < 5; i++) { const c = document.createElement('div'); c.style.cssText = 'width:100px;height:140px;background:#a55'; c.textContent = i; h.appendChild(c); }
    window.f = CWK.fanDeck(h, {});
  });
  assert.equal(await p.evaluate(() => f.isOpen), false);
  const box = await p.locator('#host').boundingBox();
  await p.mouse.move(box.x + 200, box.y + 150);
  await p.waitForFunction(() => f.isOpen === true);
  await p.mouse.move(5, 5);
  await p.waitForFunction(() => f.isOpen === false);
  await p.focus('#host');
  assert.equal(await p.evaluate(() => f.isOpen), false, 'focusing the container itself does not auto-open');
  await p.keyboard.press('Enter'); assert.equal(await p.evaluate(() => f.isOpen), true);
  assert.equal(await p.evaluate(() => document.getElementById('host').getAttribute('aria-expanded')), 'true');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.evaluate(() => document.activeElement.textContent), '0');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.evaluate(() => document.activeElement.textContent), '1');
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(() => f.isOpen), false);
  assert.deepEqual(p.errors, []);
  const pt = await page({ touch: true });
  await pt.evaluate(() => {
    const h = document.getElementById('host'); h.style.cssText += ';width:300px;height:240px';
    for (let i = 0; i < 4; i++) { const c = document.createElement('div'); c.style.cssText = 'width:80px;height:100px'; h.appendChild(c); }
    window.f = CWK.fanDeck(h, {});
  });
  await pt.locator('#host').tap({ position: { x: 150, y: 120 } });
  await pt.waitForFunction(() => f.isOpen === true);
  await pt.locator('#host').tap({ position: { x: 150, y: 120 } });
  await pt.waitForFunction(() => f.isOpen === false);
  await p.ctx.close(); await pt.ctx.close();
});

test('cursor-swarm: draws, scatters under the pointer, sleeps when settled, honours custom sprite and reduced motion', async () => {
  const p = await page();
  const out = await p.evaluate(async () => {
    const h = document.getElementById('host');
    let spriteCalls = 0;
    window.s = CWK.cursorSwarm(h, { count: 60, size: 20, sprite: (ctx, size) => { spriteCalls++; ctx.fillStyle = '#0f0'; ctx.fillRect(0, 0, size, size); } });
    await new Promise((r) => setTimeout(r, 100));
    const home = s.particles.map((q) => q.x + ',' + q.y).join('|');
    return { spriteCalls, n: s.particles.length, home };
  });
  assert.equal(out.n, 60); assert.ok(out.spriteCalls >= 1, 'custom sprite function used');
  const box = await p.locator('#host').boundingBox();
  await p.mouse.move(box.x + 100, box.y + 100);
  for (let i = 1; i <= 15; i++) await p.mouse.move(box.x + 100 + i * 20, box.y + 100 + i * 8);
  await p.waitForFunction(() => s.particles.some((q) => Math.hypot(q.x - q.hx, q.y - q.hy) > 5), null, { timeout: 4000 });
  await p.mouse.move(900, 650); // outside the 600x400 host
  await p.waitForFunction(() => !s.awake, null, { timeout: 8000 });
  assert.equal(await p.evaluate(() => s.running), false, 'loop sleeps once settled');
  assert.equal(await p.evaluate(() => s.particles.every((q) => Math.hypot(q.x - q.hx, q.y - q.hy) < 1)), true);
  // keyboard path
  await p.focus('#host canvas'); await p.keyboard.press('ArrowRight');
  assert.equal(await p.evaluate(() => s.awake), true);
  // out of viewport => does not run
  await p.evaluate(() => { document.body.style.height = '5000px'; document.getElementById('host').style.marginTop = '3000px'; window.scrollTo(0, 0); });
  await p.waitForTimeout(150);
  await p.evaluate(() => s.setPointer(10, 10, true));
  assert.equal(await p.evaluate(() => s.running), false, 'no rAF while off screen');
  assert.deepEqual(p.errors, []);
  const pr = await page({ reduced: true });
  const rr = await pr.evaluate(async () => {
    const s2 = CWK.cursorSwarm(document.getElementById('host'), { count: 30 });
    s2.setPointer(50, 50, true); await new Promise((r) => setTimeout(r, 120));
    return { running: s2.running, n: s2.particles.length, state: document.getElementById('host').getAttribute('data-cwk-state') };
  });
  assert.deepEqual(rr, { running: false, n: 30, state: 'static' });
  await p.ctx.close(); await pr.ctx.close();
});

test('scroll-scrub: frame follows scroll in both directions; reduced motion shows all text and a still', async () => {
  const p = await page();
  await p.evaluate(() => {
    document.body.innerHTML = '<section id="s"><div data-ss-stage><canvas data-ss-media></canvas><div data-in="0" data-out="0.4">A</div><div data-in="0.5" data-out="1">B</div></div></section><div style="height:200px"></div>';
    window.log = [];
    window.ss = CWK.scrollScrub(document.getElementById('s'), { length: 300, count: 101, draw: (c, i) => { window.log.push(i); }, onProgress: (pr, f) => (window.lastF = f) });
  });
  assert.equal(await p.evaluate(() => ss.progress()), 0);
  const travel = await p.evaluate(() => document.getElementById('s').offsetHeight - innerHeight);
  await p.evaluate((y) => window.scrollTo(0, y), travel * 0.7);
  await p.waitForFunction(() => Math.abs(ss.progress() - 0.7) < 0.02);
  assert.ok(Math.abs((await p.evaluate(() => window.lastF)) - 70) <= 2);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('[data-in="0.5"]')).opacity), '1');
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('[data-in="0"]')).visibility), 'hidden');
  await p.evaluate((y) => window.scrollTo(0, y), 0);
  await p.waitForFunction(() => ss.progress() === 0);
  assert.equal(await p.evaluate(() => window.lastF), 0, 'scrolling back rewinds');
  assert.deepEqual(p.errors, []);
  const pr = await page({ reduced: true });
  const rr = await pr.evaluate(() => {
    document.body.innerHTML = '<section id="s"><div data-ss-stage><canvas data-ss-media></canvas><div data-in="0" data-out="0.4">A</div><div data-in="0.5" data-out="1">B</div></div></section>';
    CWK.scrollScrub(document.getElementById('s'), { count: 10, draw: () => {} });
    const els = [...document.querySelectorAll('[data-in]')];
    return { ops: els.map((e) => getComputedStyle(e).opacity), vis: els.map((e) => getComputedStyle(e).visibility), pos: els.map((e) => getComputedStyle(e).position), h: document.getElementById('s').style.height };
  });
  assert.deepEqual(rr.ops, ['1', '1']); assert.deepEqual(rr.vis, ['visible', 'visible']); assert.deepEqual(rr.pos, ['static', 'static']);
  assert.equal(rr.h, 'auto');
  await p.ctx.close(); await pr.ctx.close();
});

test('zoom-pullback: scale shrinks and reveal fades in with scroll; reduced motion shows the end state', async () => {
  const p = await page();
  await p.evaluate(() => {
    document.body.innerHTML = '<section id="z"><div data-zp-stage><div data-zp-target style="width:100%;height:100%">hero</div><p data-zp-reveal>more</p></div></section><div style="height:300px"></div>';
    window.z = CWK.zoomPullback(document.getElementById('z'), { scaleTo: 0.6, length: 100 });
  });
  const sc = () => p.evaluate(() => parseFloat(document.querySelector('[data-zp-target]').style.transform.match(/scale\(([\d.]+)/)[1]));
  assert.equal(await sc(), 1);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('[data-zp-reveal]')).opacity), '0');
  const travel = await p.evaluate(() => document.getElementById('z').offsetHeight - innerHeight);
  await p.evaluate((y) => window.scrollTo(0, y), travel);
  await p.waitForFunction(() => z.progress() > 0.99);
  assert.ok(Math.abs((await sc()) - 0.6) < 0.01);
  assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('[data-zp-reveal]')).opacity), '1');
  const pr = await page({ reduced: true });
  const rr = await pr.evaluate(() => {
    document.body.innerHTML = '<section id="z"><div data-zp-stage><div data-zp-target>hero</div><p data-zp-reveal>more</p></div></section>';
    const z2 = CWK.zoomPullback(document.getElementById('z'));
    return { p: z2.progress(), o: getComputedStyle(document.querySelector('[data-zp-reveal]')).opacity, h: document.getElementById('z').style.height };
  });
  assert.deepEqual(rr, { p: 1, o: '1', h: 'auto' });
  assert.deepEqual(p.errors, []);
  await p.ctx.close(); await pr.ctx.close();
});
