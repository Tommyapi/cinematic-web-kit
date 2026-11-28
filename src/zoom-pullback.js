/*! cwk zoom-pullback: scrolling pulls the hero back to reveal the surrounding page. MIT. Zero dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CWK = root.CWK || {};
  root.CWK.zoomPullback = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /** Progress 0..1 of a tall section scrolling past a pinned viewport. */
  function progress(rectTop, rectHeight, viewportH) {
    var travel = rectHeight - viewportH;
    if (travel <= 0) return 0;
    return clamp(-rectTop / travel, 0, 1);
  }

  function reducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * zoomPullback(section, opts)
   * Markup:
   *   <section>
   *     <div data-zp-stage>
   *       <div data-zp-target>hero</div>
   *       <div data-zp-reveal>surrounding content</div>
   *     </div>
   *   </section>
   * opts: scaleTo=0.6, radius=32 (px at the end), length=120 (extra scroll distance in svh),
   *       lenis (optional Lenis instance, only used as an extra scroll signal)
   * Writes --zp-progress on the section. Reduced motion: shows the pulled-back end state, no pinning.
   * Touch and keyboard users scroll natively, so the effect needs no extra input handling.
   */
  function zoomPullback(section, opts) {
    opts = opts || {};
    var scaleTo = opts.scaleTo != null ? opts.scaleTo : 0.6;
    var radius = opts.radius != null ? opts.radius : 32;
    var length = opts.length != null ? opts.length : 120;
    var stage = section.querySelector('[data-zp-stage]') || section.firstElementChild;
    var target = section.querySelector('[data-zp-target]');
    var reveals = Array.prototype.slice.call(section.querySelectorAll('[data-zp-reveal]'));
    var ticking = false, p = 0, destroyed = false;

    function apply(t) {
      p = t;
      var e = easeInOut(t);
      section.style.setProperty('--zp-progress', t.toFixed(4));
      if (target) {
        target.style.transform = 'scale(' + lerp(1, scaleTo, e).toFixed(4) + ')';
        target.style.borderRadius = lerp(0, radius, e).toFixed(1) + 'px';
      }
      reveals.forEach(function (el) {
        var o = clamp((e - 0.35) / 0.65, 0, 1);
        el.style.opacity = o.toFixed(3);
        el.style.transform = 'translate3d(0,' + ((1 - o) * 24).toFixed(1) + 'px,0)';
      });
    }
    function update() {
      ticking = false;
      if (destroyed) return;
      var r = section.getBoundingClientRect();
      apply(progress(r.top, r.height, window.innerHeight));
    }
    function schedule() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    if (target) { target.style.overflow = 'hidden'; target.style.transformOrigin = '50% 50%'; }

    if (reducedMotion()) {
      section.style.height = 'auto';
      if (stage) { stage.style.position = 'relative'; stage.style.height = 'auto'; }
      apply(1);
      section.setAttribute('data-cwk-state', 'static');
      return { progress: function () { return 1; }, destroy: function () {}, update: function () {} };
    }

    if (target) target.style.willChange = 'transform';
    section.style.position = section.style.position || 'relative';
    section.style.height = (100 + length) + 'svh';
    if (stage) {
      stage.style.position = 'sticky'; stage.style.top = '0';
      stage.style.height = '100svh'; stage.style.overflow = 'hidden';
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    var offLenis = null;
    if (opts.lenis && typeof opts.lenis.on === 'function') {
      opts.lenis.on('scroll', schedule);
      offLenis = function () { if (opts.lenis.off) opts.lenis.off('scroll', schedule); };
    }
    update();
    section.setAttribute('data-cwk-state', 'ready');
    return {
      progress: function () { return p; },
      update: update,
      destroy: function () {
        destroyed = true;
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
        if (offLenis) offLenis();
      }
    };
  }
  zoomPullback.progress = progress;
  zoomPullback.easeInOut = easeInOut;
  return zoomPullback;
});
