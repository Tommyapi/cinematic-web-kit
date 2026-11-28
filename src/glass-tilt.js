/*! cwk glass-tilt: cursor-driven 3D tilt with a following specular highlight. MIT. Zero dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CWK = root.CWK || {};
  root.CWK.glassTilt = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /** Pointer position inside rect -> tilt in degrees and highlight position in percent. */
  function tiltFor(px, py, rect, max) {
    var nx = clamp((px - rect.left) / rect.width, 0, 1);
    var ny = clamp((py - rect.top) / rect.height, 0, 1);
    return {
      rx: (0.5 - ny) * 2 * max,
      ry: (nx - 0.5) * 2 * max,
      mx: nx * 100,
      my: ny * 100
    };
  }

  function reducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * glassTilt(el, opts)
   * opts: max=7 (degrees), perspective=900, lerp=0.14, glint=0.28 (highlight alpha), scale=1.015
   * Pointer (mouse, pen) tilts on hover. Touch tilts while the finger is down.
   * Keyboard: the element becomes focusable; focus shows the highlight, arrow keys nudge the tilt, Escape resets.
   * Reduced motion: no rotation or easing, only a static highlight that follows pointer or arrow keys.
   * Writes --cwk-rx, --cwk-ry, --cwk-mx, --cwk-my on the element so you can style against them.
   */
  function glassTilt(el, opts) {
    opts = opts || {};
    var max = opts.max != null ? opts.max : 7;
    var persp = opts.perspective != null ? opts.perspective : 900;
    var k = opts.lerp != null ? opts.lerp : 0.14;
    var glintA = opts.glint != null ? opts.glint : 0.28;
    var scaleUp = opts.scale != null ? opts.scale : 1.015;
    var reduced = reducedMotion();
    var cur = { rx: 0, ry: 0, mx: 50, my: 30 };
    var goal = { rx: 0, ry: 0, mx: 50, my: 30 };
    var raf = 0, hot = false, kb = { x: 0, y: 0 };

    var glint = document.createElement('span');
    glint.setAttribute('aria-hidden', 'true');
    glint.style.cssText = 'position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;' +
      'transition:opacity .3s cubic-bezier(.2,.8,.2,1);mix-blend-mode:soft-light;';
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(glint);
    el.style.transformStyle = 'preserve-3d';
    el.style.willChange = reduced ? '' : 'transform';
    if (!el.hasAttribute('tabindex')) el.tabIndex = 0;

    function paint() {
      el.style.setProperty('--cwk-rx', cur.rx.toFixed(2) + 'deg');
      el.style.setProperty('--cwk-ry', cur.ry.toFixed(2) + 'deg');
      el.style.setProperty('--cwk-mx', cur.mx.toFixed(1) + '%');
      el.style.setProperty('--cwk-my', cur.my.toFixed(1) + '%');
      if (!reduced) {
        el.style.transform = 'perspective(' + persp + 'px) rotateX(' + cur.rx.toFixed(2) + 'deg) rotateY(' +
          cur.ry.toFixed(2) + 'deg) scale(' + (hot ? scaleUp : 1) + ')';
      }
      glint.style.background = 'radial-gradient(circle at ' + cur.mx.toFixed(1) + '% ' + cur.my.toFixed(1) +
        '%, rgba(255,255,255,' + glintA + '), rgba(255,255,255,0) 55%)';
      glint.style.opacity = hot ? '1' : '0';
    }
    function loop() {
      raf = 0;
      var dx = goal.rx - cur.rx, dy = goal.ry - cur.ry, dm = goal.mx - cur.mx, dn = goal.my - cur.my;
      cur.rx += dx * k; cur.ry += dy * k; cur.mx += dm * k; cur.my += dn * k;
      paint();
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dm) + Math.abs(dn) > 0.02) raf = requestAnimationFrame(loop);
    }
    function go() {
      if (reduced) { cur.rx = goal.rx; cur.ry = goal.ry; cur.mx = goal.mx; cur.my = goal.my; paint(); return; }
      if (!raf) raf = requestAnimationFrame(loop);
    }
    function aim(px, py) {
      var t = tiltFor(px, py, el.getBoundingClientRect(), max);
      goal.rx = reduced ? 0 : t.rx; goal.ry = reduced ? 0 : t.ry; goal.mx = t.mx; goal.my = t.my;
      hot = true; go();
    }
    function rest() {
      goal.rx = 0; goal.ry = 0; goal.mx = 50; goal.my = 30; hot = false; kb.x = 0; kb.y = 0; go();
    }

    function onMove(e) {
      if (e.pointerType === 'touch' && e.buttons === 0 && !e.isPrimary) return;
      aim(e.clientX, e.clientY);
    }
    function onDown(e) { if (e.pointerType === 'touch') aim(e.clientX, e.clientY); }
    function onLeave() { rest(); }
    function onFocus() {
      if (!hot) { goal.mx = 50; goal.my = 30; hot = true; go(); }
    }
    function onBlur() { rest(); }
    function onKey(e) {
      var s = 0.25;
      if (e.key === 'ArrowLeft') kb.x = clamp(kb.x - s, -1, 1);
      else if (e.key === 'ArrowRight') kb.x = clamp(kb.x + s, -1, 1);
      else if (e.key === 'ArrowUp') kb.y = clamp(kb.y - s, -1, 1);
      else if (e.key === 'ArrowDown') kb.y = clamp(kb.y + s, -1, 1);
      else if (e.key === 'Escape') { rest(); return; }
      else return;
      e.preventDefault();
      goal.ry = reduced ? 0 : kb.x * max; goal.rx = reduced ? 0 : -kb.y * max;
      goal.mx = 50 + kb.x * 40; goal.my = 50 + kb.y * 40;
      hot = true; go();
    }

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') rest(); });
    el.addEventListener('pointercancel', onLeave);
    el.addEventListener('focus', onFocus);
    el.addEventListener('blur', onBlur);
    el.addEventListener('keydown', onKey);
    paint();
    el.setAttribute('data-cwk-state', 'ready');

    return {
      get tilt() { return { rx: cur.rx, ry: cur.ry }; },
      reset: rest,
      destroy: function () {
        if (raf) cancelAnimationFrame(raf);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerdown', onDown);
        el.removeEventListener('pointerleave', onLeave);
        el.removeEventListener('pointercancel', onLeave);
        el.removeEventListener('focus', onFocus);
        el.removeEventListener('blur', onBlur);
        el.removeEventListener('keydown', onKey);
        if (glint.parentNode) glint.parentNode.removeChild(glint);
        el.style.transform = '';
      }
    };
  }
  glassTilt.tiltFor = tiltFor;
  return glassTilt;
});
