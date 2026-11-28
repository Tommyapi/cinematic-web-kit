// Module-level unit tests for the pure helpers (no DOM needed). Run: node --test tests/unit.pure.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const cwk = require('../src/index.js');

test('counter: valueAt hits the exact final value and never overshoots', () => {
  const { valueAt, format } = cwk.counter;
  assert.equal(valueAt(0, 1200, 0), 0);
  assert.equal(valueAt(0, 1200, 1), 1200);
  assert.equal(valueAt(0, 1200, 1.7), 1200);
  for (let t = 0; t <= 1; t += 0.05) { const v = valueAt(0, 1200, t); assert.ok(v >= 0 && v <= 1200); }
  assert.ok(valueAt(0, 100, 0.5) > 50, 'ease-out is front-loaded');
  assert.equal(format(1234.5, { decimals: 1, suffix: '+' }), '1,234.5+');
  assert.equal(format(7, { prefix: '#' }), '#7');
});

test('zoom-pullback: progress clamps to 0..1 across the pinned travel', () => {
  const { progress } = cwk.zoomPullback;
  assert.equal(progress(200, 2000, 800), 0);            // section still below the top
  assert.equal(progress(0, 2000, 800), 0);
  assert.equal(progress(-600, 2000, 800), 0.5);         // half of the 1200px travel
  assert.equal(progress(-1200, 2000, 800), 1);
  assert.equal(progress(-5000, 2000, 800), 1);
  assert.equal(progress(0, 700, 800), 0);               // section shorter than the viewport
});

test('arc-carousel: centre item is largest and opaque, neighbours recede symmetrically', () => {
  const { layout, settleTarget } = cwk.arcCarousel;
  const c = layout(0), l = layout(-1), r = layout(1);
  assert.equal(c.x, 0); assert.equal(c.z, 0); assert.equal(c.rotateY, 0);
  assert.ok(c.scale > l.scale && c.opacity > l.opacity);
  assert.ok(Math.abs(l.x + r.x) < 1e-9 && l.z === r.z && l.rotateY === -r.rotateY);
  assert.ok(l.z < 0, 'side items sit behind the centre');
  assert.equal(layout(5).opacity, 0, 'far items are hidden');
  assert.equal(settleTarget(2.4, 0, 9), 2);
  assert.equal(settleTarget(2.4, 0.01, 9), 5);          // a flick carries past the nearest index
  assert.equal(settleTarget(0.2, -0.02, 9), 0);         // clamped to the first item
  assert.equal(settleTarget(7.9, 0.02, 9), 8);          // clamped to the last item
});

test('glass-tilt: tilt is bounded by max and mirrors across the centre', () => {
  const { tiltFor } = cwk.glassTilt;
  const rect = { left: 100, top: 100, width: 200, height: 100 };
  const mid = tiltFor(200, 150, rect, 7);
  assert.equal(mid.rx, 0); assert.equal(mid.ry, 0);
  const tr = tiltFor(300, 100, rect, 7);
  assert.equal(tr.ry, 7); assert.equal(tr.rx, 7);
  const out = tiltFor(9999, -9999, rect, 7);
  assert.ok(Math.abs(out.rx) <= 7 && Math.abs(out.ry) <= 7);
  assert.ok(out.mx <= 100 && out.my >= 0);
});

test('fan-deck: closed stack is tight, open fan spreads symmetrically', () => {
  const { fanLayout } = cwk.fanDeck;
  const n = 5;
  const closed = [0, 1, 2, 3, 4].map((i) => fanLayout(i, n, false));
  const open = [0, 1, 2, 3, 4].map((i) => fanLayout(i, n, true));
  assert.equal(open[2].rotate, 0);
  assert.ok(Math.abs(open[0].rotate + open[4].rotate) < 1e-9);
  assert.ok(open[4].rotate - open[0].rotate > closed[4].rotate - closed[0].rotate);
  assert.equal(fanLayout(0, 1, true).rotate, 0, 'single card does not divide by zero');
});

test('cursor-swarm: pointer repels, spring brings the particle home, far particles are untouched', () => {
  const { stepParticle, homes, defaults } = cwk.cursorSwarm;
  const mk = () => ({ x: 100, y: 100, hx: 100, hy: 100, vx: 0, vy: 0, a: 0, av: 0 });
  const near = mk();
  for (let i = 0; i < 12; i++) stepParticle(near, { x: 80, y: 100, active: true }, 1 / 60, defaults);
  assert.ok(near.x > 100, 'pushed away from a pointer on its left');
  assert.notEqual(near.a, 0, 'rotated by the push');
  const far = mk();
  for (let i = 0; i < 12; i++) stepParticle(far, { x: 900, y: 900, active: true }, 1 / 60, defaults);
  assert.equal(far.x, 100); assert.equal(far.y, 100);
  for (let i = 0; i < 600; i++) stepParticle(near, null, 1 / 60, defaults);
  assert.ok(Math.abs(near.x - 100) < 0.5 && Math.abs(near.a) < 0.01, 'settles back home');
  const h1 = homes(40, 400, 300, 3), h2 = homes(40, 400, 300, 3);
  assert.deepEqual(h1, h2, 'home layout is deterministic per seed');
  assert.equal(h1.length, 40);
  assert.ok(h1.every((p) => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 300));
});

test('scroll-scrub: frame index, progress and text layer windows', () => {
  const { frameIndex, progress, layerOpacity } = cwk.scrollScrub;
  assert.equal(frameIndex(0, 144), 0);
  assert.equal(frameIndex(1, 144), 143);
  assert.equal(frameIndex(0.5, 101), 50);
  assert.equal(frameIndex(2, 10), 9);
  assert.equal(frameIndex(0.5, 1), 0);
  assert.equal(progress(-1100, 2000, 800), 1100 / 1200);
  assert.equal(layerOpacity(0, 0, 0.3), 1, 'opening text is visible at progress 0');
  assert.equal(layerOpacity(0.5, 0.4, 0.7), 1);
  assert.equal(layerOpacity(0.2, 0.4, 0.7), 0);
  assert.equal(layerOpacity(0.8, 0.4, 0.7), 0);
  const edge = layerOpacity(0.43, 0.4, 0.7);
  assert.ok(edge > 0 && edge < 1, 'fades in at the window edge');
});
