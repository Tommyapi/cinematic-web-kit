/*! cwk cursor-swarm: themed objects scatter around the cursor and spring home. MIT. Zero dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CWK = root.CWK || {};
  root.CWK.cursorSwarm = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var DEFAULTS = { radius: 120, repel: 2600, stiffness: 14, damping: 0.9, spin: 0.012, angStiffness: 10, angDamping: 0.92 };

  /**
   * Advance one particle by dt seconds. p = {x,y,hx,hy,vx,vy,a,av}; ptr = {x,y,active} or null.
   * Pure function, no DOM: unit-testable.
   */
  function stepParticle(p, ptr, dt, o) {
    o = o || DEFAULTS;
    var ax = (p.hx - p.x) * o.stiffness;
    var ay = (p.hy - p.y) * o.stiffness;
    var kick = 0;
    if (ptr && ptr.active) {
      var dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy, r = o.radius;
      if (d2 < r * r && d2 > 0.01) {
        var d = Math.sqrt(d2), f = (1 - d / r) * o.repel;
        ax += dx / d * f; ay += dy / d * f;
        kick = (dx >= 0 ? 1 : -1) * f * o.spin;
      }
    }
    p.vx = (p.vx + ax * dt) * Math.pow(o.damping, dt * 60);
    p.vy = (p.vy + ay * dt) * Math.pow(o.damping, dt * 60);
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.av = (p.av + (-p.a * o.angStiffness + kick) * dt) * Math.pow(o.angDamping, dt * 60);
    p.a += p.av * dt;
    return p;
  }

  function energy(p) {
    return Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy) + Math.abs(p.av) * 20 + Math.abs(p.a) * 20;
  }

  /** Jittered grid of home positions covering w x h. Deterministic for a given seed. */
  function homes(count, w, h, seed) {
    var cols = Math.max(1, Math.round(Math.sqrt(count * w / Math.max(1, h))));
    var rows = Math.max(1, Math.ceil(count / cols));
    var s = seed || 1;
    function rnd() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    var out = [];
    for (var i = 0; i < count; i++) {
      var c = i % cols, r = Math.floor(i / cols);
      out.push({
        x: (c + 0.5 + (rnd() - 0.5) * 0.7) * (w / cols),
        y: (r + 0.5 + (rnd() - 0.5) * 0.7) * (h / rows),
        a: (rnd() - 0.5) * 1.2
      });
    }
    return out;
  }

  function reducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function defaultSprite(ctx, size) {
    var g = ctx.createRadialGradient(size * 0.4, size * 0.35, size * 0.05, size / 2, size / 2, size * 0.5);
    g.addColorStop(0, '#f2d3a0'); g.addColorStop(1, '#7a4a22');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(size / 2, size / 2, size * 0.42, size * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Normalise opts.sprite (image, canvas, bitmap, or draw function) to a canvas. */
  function makeSprite(src, size, dpr) {
    var px = Math.round(size * dpr);
    var c = document.createElement('canvas');
    c.width = c.height = px;
    var ctx = c.getContext('2d');
    if (typeof src === 'function') { ctx.scale(dpr, dpr); src(ctx, size); }
    else if (src) { ctx.drawImage(src, 0, 0, px, px); }
    else { ctx.scale(dpr, dpr); defaultSprite(ctx, size); }
    return c;
  }

  /**
   * cursorSwarm(container, opts)
   * opts: count=140 (halved on coarse pointers), sprite (HTMLImageElement | canvas | ImageBitmap | function(ctx,size)),
   *       size=26 (px), radius=120, repel=2600, seed=7, label (accessible name)
   * Runs only while the container is in the viewport and the tab is visible; sleeps again once everything has settled.
   * Mouse/pen: hover scatters. Touch: dragging a finger scatters (vertical page scroll still works).
   * Keyboard: the canvas is focusable; arrow keys move a virtual cursor, Escape releases it.
   * Reduced motion: renders the resting layout once, no animation, pointer ignored.
   */
  function cursorSwarm(container, opts) {
    opts = opts || {};
    var coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    var count = opts.count != null ? opts.count : 140;
    if (coarse) count = Math.ceil(count / 2);
    var size = opts.size || 26;
    var physics = {
      radius: opts.radius || DEFAULTS.radius, repel: opts.repel || DEFAULTS.repel, stiffness: DEFAULTS.stiffness,
      damping: DEFAULTS.damping, spin: DEFAULTS.spin, angStiffness: DEFAULTS.angStiffness, angDamping: DEFAULTS.angDamping
    };
    var reduced = reducedMotion();
    var canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', opts.label || 'Decorative particle field. Arrow keys move a virtual cursor.');
    canvas.tabIndex = 0;
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, particles = [], sprite = null;
    var ptr = { x: 0, y: 0, active: false };
    var raf = 0, last = 0, visible = false, destroyed = false, awake = false;
    var virt = null;

    function build() {
      var r = container.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      sprite = makeSprite(opts.sprite, size, dpr);
      particles = homes(count, W, H, opts.seed || 7).map(function (h) {
        return { x: h.x, y: h.y, hx: h.x, hy: h.y, vx: 0, vy: 0, a: h.a, av: 0 };
      });
      draw();
    }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.a);
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }
    /** Advance the simulation by dt seconds. Returns true while anything is still moving. */
    function step(dt) {
      var moving = ptr.active;
      for (var i = 0; i < particles.length; i++) {
        stepParticle(particles[i], ptr, dt, physics);
        if (!moving && energy(particles[i]) > 0.05) moving = true;
      }
      draw();
      return moving;
    }
    function loop(now) {
      raf = 0;
      if (destroyed || !visible) { last = 0; return; }
      var dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
      last = now;
      if (step(dt)) raf = requestAnimationFrame(loop); else { awake = false; last = 0; }
    }
    function wake() {
      if (reduced || destroyed || !visible) return;
      awake = true;
      if (!raf) raf = requestAnimationFrame(loop);
    }
    function setPointer(x, y, active) { ptr.x = x; ptr.y = y; ptr.active = active; if (active) wake(); else if (!raf) wake(); }
    function local(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    function onMove(e) { if (reduced) return; var l = local(e); setPointer(l.x, l.y, true); }
    function onLeave() { setPointer(ptr.x, ptr.y, false); }
    function onKey(e) {
      if (reduced) return;
      var s = 40;
      if (!virt) virt = { x: W / 2, y: H / 2 };
      if (e.key === 'ArrowLeft') virt.x -= s; else if (e.key === 'ArrowRight') virt.x += s;
      else if (e.key === 'ArrowUp') virt.y -= s; else if (e.key === 'ArrowDown') virt.y += s;
      else if (e.key === 'Escape') { virt = null; setPointer(ptr.x, ptr.y, false); return; }
      else return;
      e.preventDefault();
      virt.x = Math.max(0, Math.min(W, virt.x)); virt.y = Math.max(0, Math.min(H, virt.y));
      setPointer(virt.x, virt.y, true);
    }
    function onBlur() { virt = null; setPointer(ptr.x, ptr.y, false); }
    function onVis() { if (document.hidden) { visible = false; } else if (io) { /* IO re-fires on its own */ } }

    var io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting && !document.hidden;
        if (visible) wake(); else { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }
      });
      io.observe(container);
    } else { visible = true; }
    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () { build(); }) : null;
    if (ro) ro.observe(container);

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('pointerup', onLeave);
    canvas.addEventListener('pointercancel', onLeave);
    canvas.addEventListener('keydown', onKey);
    canvas.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    build();
    container.setAttribute('data-cwk-state', reduced ? 'static' : 'ready');

    return {
      canvas: canvas,
      step: step,
      setPointer: setPointer,
      get particles() { return particles; },
      get running() { return !!raf; },
      get awake() { return awake; },
      destroy: function () {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    };
  }
  cursorSwarm.stepParticle = stepParticle;
  cursorSwarm.homes = homes;
  cursorSwarm.defaults = DEFAULTS;
  return cursorSwarm;
});
