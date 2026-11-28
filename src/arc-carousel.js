/*! cwk arc-carousel: 3D arc carousel with drag, inertia, snap and arrow keys. MIT. Zero dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CWK = root.CWK || {};
  root.CWK.arcCarousel = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /**
   * Transform of one item. d = itemIndex - position (fractional).
   * Items sit on a circle of `radius` px; step is the angle between neighbours in radians.
   */
  function layout(d, o) {
    o = o || {};
    var step = o.step != null ? o.step : 0.42;
    var radius = o.radius != null ? o.radius : 520;
    var activeScale = o.activeScale != null ? o.activeScale : 1.18;
    var minOpacity = o.minOpacity != null ? o.minOpacity : 0.25;
    var maxVisible = o.maxVisible != null ? o.maxVisible : 3.5;
    var a = d * step;
    var ad = Math.abs(d);
    return {
      x: Math.sin(a) * radius,
      z: Math.cos(a) * radius - radius,
      rotateY: -a * 180 / Math.PI + 0, // + 0 turns -0 into 0
      scale: 1 + (activeScale - 1) * Math.max(0, 1 - ad),
      opacity: ad > maxVisible ? 0 : Math.max(minOpacity, 1 - ad * 0.3),
      zIndex: 100 - Math.round(ad * 10)
    };
  }

  /** Where a release at `pos` with velocity v (items per ms) should settle. */
  function settleTarget(pos, v, n) {
    var projected = pos + clamp(v, -0.02, 0.02) * 260;
    return clamp(Math.round(projected), 0, n - 1);
  }

  function reducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * arcCarousel(container, opts)
   * Every child element of `container` is an item.
   * opts: start=0, radius=520, step=0.42, activeScale=1.18, onChange(index), label="Carousel"
   * Input: pointer drag (mouse, touch, pen) with inertia + snap, ArrowLeft/Right, Home/End, click on a side item.
   * Vertical page scroll still works on touch (touch-action: pan-y).
   * Reduced motion: no inertia or easing, positions change instantly; every input still works.
   */
  function arcCarousel(container, opts) {
    opts = opts || {};
    var items = Array.prototype.slice.call(container.children);
    var n = items.length;
    var lo = {
      radius: opts.radius, step: opts.step, activeScale: opts.activeScale,
      minOpacity: opts.minOpacity, maxVisible: opts.maxVisible
    };
    var radius = opts.radius != null ? opts.radius : 520;
    var step = opts.step != null ? opts.step : 0.42;
    var spacing = radius * step; // px of drag per item
    var reduced = reducedMotion();
    var pos = clamp(opts.start || 0, 0, Math.max(0, n - 1));
    var target = pos, raf = 0, last = 0;
    var drag = null, moved = false, active = -1, destroyed = false;

    container.style.position = container.style.position || 'relative';
    container.style.perspective = container.style.perspective || '1200px';
    container.style.touchAction = 'pan-y';
    container.style.userSelect = 'none';
    container.style.webkitUserSelect = 'none';
    container.style.cursor = 'grab';
    if (!container.hasAttribute('tabindex')) container.tabIndex = 0;
    container.setAttribute('role', 'group');
    container.setAttribute('aria-roledescription', 'carousel');
    if (!container.hasAttribute('aria-label')) container.setAttribute('aria-label', opts.label || 'Carousel');

    items.forEach(function (el, i) {
      el.style.position = 'absolute';
      el.style.left = '50%';
      el.style.top = '50%';
      el.style.willChange = 'transform, opacity';
      el.setAttribute('role', 'group');
      el.setAttribute('aria-roledescription', 'slide');
      el.setAttribute('aria-label', (i + 1) + ' of ' + n);
      el.addEventListener('click', onItemClick, true);
    });

    function render() {
      items.forEach(function (el, i) {
        var l = layout(i - pos, lo);
        el.style.transform = 'translate(-50%,-50%) translate3d(' + l.x.toFixed(1) + 'px,0,' + l.z.toFixed(1) +
          'px) rotateY(' + l.rotateY.toFixed(2) + 'deg) scale(' + l.scale.toFixed(3) + ')';
        el.style.opacity = l.opacity.toFixed(3);
        el.style.zIndex = l.zIndex;
        el.style.pointerEvents = l.opacity === 0 ? 'none' : '';
      });
      var idx = clamp(Math.round(pos), 0, n - 1);
      if (idx !== active) {
        active = idx;
        items.forEach(function (el, i) {
          if (i === idx) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
        });
        if (opts.onChange) opts.onChange(idx);
      }
    }

    function loop(now) {
      raf = 0;
      if (destroyed) return;
      var dt = last ? Math.min(48, now - last) : 16;
      last = now;
      if (drag) return; // the drag handler drives pos directly
      var diff = target - pos;
      if (Math.abs(diff) < 0.001) { pos = target; render(); last = 0; return; }
      pos += diff * (1 - Math.exp(-dt / 110));
      render();
      raf = requestAnimationFrame(loop);
    }
    function animate() {
      if (reduced) { pos = target; render(); return; }
      if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
    }
    function goTo(i) { target = clamp(Math.round(i), 0, n - 1); animate(); }

    function onDown(e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { x: e.clientX, pos: pos, t: performance.now(), v: 0, lastX: e.clientX, id: e.pointerId };
      moved = false;
      try { container.setPointerCapture(e.pointerId); } catch (_) { /* synthetic events */ }
      container.style.cursor = 'grabbing';
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) moved = true;
      var now = performance.now();
      var dtm = Math.max(1, now - drag.t);
      var inst = -(e.clientX - drag.lastX) / spacing / dtm;
      drag.v = drag.v * 0.7 + inst * 0.3;
      drag.t = now; drag.lastX = e.clientX;
      pos = clamp(drag.pos - dx / spacing, -0.3, n - 0.7);
      target = pos;
      render();
    }
    function onUp(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      var v = drag.v;
      drag = null;
      container.style.cursor = 'grab';
      target = settleTarget(pos, v, n);
      animate();
    }
    function onItemClick(e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
      var i = items.indexOf(e.currentTarget);
      if (i !== active) { e.preventDefault(); goTo(i); }
    }
    function onKey(e) {
      var k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); goTo(Math.round(target) + 1); }
      else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); goTo(Math.round(target) - 1); }
      else if (k === 'Home') { e.preventDefault(); goTo(0); }
      else if (k === 'End') { e.preventDefault(); goTo(n - 1); }
    }

    container.addEventListener('pointerdown', onDown);
    container.addEventListener('pointermove', onMove);
    container.addEventListener('pointerup', onUp);
    container.addEventListener('pointercancel', onUp);
    container.addEventListener('keydown', onKey);
    render();
    container.setAttribute('data-cwk-state', 'ready');

    return {
      goTo: goTo,
      next: function () { goTo(Math.round(target) + 1); },
      prev: function () { goTo(Math.round(target) - 1); },
      get index() { return active; },
      get position() { return pos; },
      destroy: function () {
        destroyed = true;
        if (raf) cancelAnimationFrame(raf);
        container.removeEventListener('pointerdown', onDown);
        container.removeEventListener('pointermove', onMove);
        container.removeEventListener('pointerup', onUp);
        container.removeEventListener('pointercancel', onUp);
        container.removeEventListener('keydown', onKey);
        items.forEach(function (el) { el.removeEventListener('click', onItemClick, true); });
      }
    };
  }
  arcCarousel.layout = layout;
  arcCarousel.settleTarget = settleTarget;
  return arcCarousel;
});
