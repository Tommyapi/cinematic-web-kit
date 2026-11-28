// Playwright smoke test for demo/index.html. Run: node --test tests/smoke.test.js
// Set DEMO_URL to test a deployed copy instead of the local server.
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const server = require('./server');

const MODULES = ['scrollScrub', 'zoomPullback', 'arcCarousel', 'glassTilt', 'fanDeck', 'cursorSwarm', 'counter'];
let srv, browser, base;
test.before(async () => {
  browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined });
  if (process.env.DEMO_URL) base = process.env.DEMO_URL; else { srv = await server.start(); base = `${srv.url}/demo/index.html`; }
});
test.after(async () => { await browser.close(); if (srv) await srv.close(); });

async function open(opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => window.CWK_DEMO);
  return { ctx, page, errors };
}

test('desktop: console is clean and all seven modules initialise', async () => {
  const { ctx, page, errors } = await open({ viewport: { width: 1440, height: 900 } });
  const r = await page.evaluate((names) => ({ inst: names.map((n) => [n, !!window.CWK_DEMO.instances[n]]), errs: window.CWK_DEMO.errors }), MODULES);
  assert.deepEqual(r.errs, []);
  for (const [n, ok] of r.inst) assert.ok(ok, `${n} did not initialise`);
  const states = await page.evaluate(() => [...document.querySelectorAll('[data-cwk-state]')].map((e) => e.getAttribute('data-cwk-state')));
  assert.ok(states.length >= 10, 'every module and counter marked its element: ' + states.length);
  assert.ok(states.every((s) => ['ready', 'running', 'done'].includes(s)), states.join());
  // scroll the whole page: nothing throws, scrub reaches the end
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= h; y += 600) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(40); }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('interaction: every module responds to input', async () => {
  const { ctx, page, errors } = await open({ viewport: { width: 1440, height: 900 } });
  // arc: keyboard
  await page.locator('#arc-root').scrollIntoViewIfNeeded();
  await page.focus('#arc-root');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => CWK_DEMO.instances.arcCarousel.index === 5);
  assert.equal(await page.textContent('#arc-status'), 'Card 6 of 9');
  // tilt: hover
  await page.locator('#tilt-panel').scrollIntoViewIfNeeded();
  const tb = await page.locator('#tilt-panel').boundingBox();
  await page.mouse.move(tb.x + tb.width - 6, tb.y + 6);
  await page.waitForFunction(() => Math.abs(CWK_DEMO.instances.glassTilt.tilt.ry) > 1);
  // fan: keyboard
  await page.locator('#fan-root').scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2); // keep the pointer off the deck so hover does not open it
  await page.focus('#fan-root'); await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => CWK_DEMO.instances.fanDeck.isOpen), true);
  // swarm: hover scatters
  await page.locator('#swarm-root').scrollIntoViewIfNeeded();
  const sb = await page.locator('#swarm-root').boundingBox();
  await page.mouse.move(sb.x + 100, sb.y + 100);
  for (let i = 1; i < 14; i++) await page.mouse.move(sb.x + 100 + i * 30, sb.y + 120 + i * 6);
  await page.waitForFunction(() => CWK_DEMO.instances.cursorSwarm.particles.some((p) => Math.hypot(p.x - p.hx, p.y - p.hy) > 4), null, { timeout: 4000 });
  // counters reach exact final values
  await page.locator('#counter').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('[data-cwk-counter]')].every((e) => e.getAttribute('data-cwk-state') === 'done'), null, { timeout: 6000 });
  assert.deepEqual(await page.$$eval('[data-cwk-counter]', (els) => els.map((e) => e.textContent)), ['7', '0', '13.2', '60+']);
  // scrub + zoom respond to scroll
  await page.evaluate(() => window.scrollTo(0, 0));
  const p0 = await page.evaluate(() => CWK_DEMO.instances.scrollScrub.progress());
  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForFunction((p) => CWK_DEMO.instances.scrollScrub.progress() > p + 0.1, p0);
  const zTop = await page.evaluate(() => document.getElementById('zoom').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y + 1000), zTop);
  await page.waitForFunction(() => CWK_DEMO.instances.zoomPullback.progress() > 0.5);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('mobile 390px: no horizontal overflow, modules initialise, touch tap opens the fan', async () => {
  const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  assert.deepEqual(await page.evaluate(() => window.CWK_DEMO.errors), []);
  const m = async () => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: window.innerWidth }));
  let r = await m();
  assert.ok(r.sw <= r.iw && r.bw <= r.iw, `top of page overflows: ${JSON.stringify(r)}`);
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  let worst = 0;
  for (let y = 0; y <= h; y += 500) { await page.evaluate((v) => window.scrollTo(0, v), y); r = await m(); worst = Math.max(worst, r.sw); }
  assert.ok(worst <= 390, `horizontal overflow while scrolling: ${worst}`);
  await page.locator('#fan-root').scrollIntoViewIfNeeded();
  await page.locator('#fan-root').tap({ position: { x: 150, y: 200 } });
  await page.waitForFunction(() => CWK_DEMO.instances.fanDeck.isOpen === true);
  r = await m();
  assert.ok(r.sw <= 390, 'fan open does not overflow: ' + r.sw);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('prefers-reduced-motion: content is complete, nothing is pinned or hidden', async () => {
  const { ctx, page, errors } = await open({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const r = await page.evaluate(() => {
    const vis = (el) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.99; };
    const layers = [...document.querySelectorAll('#scrub [data-in]')];
    const zr = [...document.querySelectorAll('#zoom [data-zp-reveal]')];
    return {
      layers: layers.map(vis), layerPos: layers.map((l) => getComputedStyle(l).position),
      scrubH: document.getElementById('scrub').style.height, zoomH: document.getElementById('zoom').style.height,
      zoom: zr.map(vis), counters: [...document.querySelectorAll('[data-cwk-counter]')].map((e) => e.textContent),
      cardsOpacity: [...document.querySelectorAll('.arc-card')].slice(3, 6).map((c) => getComputedStyle(c).opacity),
      fanCards: [...document.querySelectorAll('.fan-card')].map((c) => c.getBoundingClientRect().width > 0),
      swarmState: document.getElementById('swarm-root').getAttribute('data-cwk-state'),
      tilt: document.getElementById('tilt-panel').style.transform,
      h1: document.querySelector('#scrub h1').textContent
    };
  });
  assert.deepEqual(r.layers, [true, true, true]);
  assert.deepEqual(r.layerPos, ['static', 'static', 'static']);
  assert.equal(r.scrubH, 'auto'); assert.equal(r.zoomH, 'auto');
  assert.deepEqual(r.zoom, [true, true]);
  assert.deepEqual(r.counters, ['7', '0', '13.2', '60+']);
  assert.ok(r.cardsOpacity.every((o) => parseFloat(o) > 0.2));
  assert.ok(r.fanCards.every(Boolean));
  assert.equal(r.swarmState, 'static'); assert.equal(r.tilt, ''); assert.match(r.h1, /quieter/);
  // reduced-motion tilt still has a highlight and arc still responds to the keyboard
  await page.locator('#arc-root').scrollIntoViewIfNeeded(); await page.focus('#arc-root'); await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => CWK_DEMO.instances.arcCarousel.index === 5);
  assert.deepEqual(errors, []);
  await ctx.close();
});
