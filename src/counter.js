/*! cwk counter: number count-up with a guaranteed final value. MIT. Zero dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CWK = root.CWK || {};
  root.CWK.counter = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function ease(t) { return 1 - Math.pow(1 - t, 3); }

  /** Value shown at normalised time t (0..1). t >= 1 returns exactly `to`. */
  function valueAt(from, to, t) {
    if (!(t < 1)) return to;
    if (t <= 0) return from;
    return from + (to - from) * ease(t);
  }

  function format(v, o) {
    o = o || {};
    var d = o.decimals || 0;
    var n = Number(Number(v).toFixed(d));
    var s;
    try {
      s = n.toLocaleString(o.locale || 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    } catch (e) { s = n.toFixed(d); }
    return (o.prefix || '') + s + (o.suffix || '');
  }

  function reducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function parseTarget(el, opts) {
    if (opts.to != null) return Number(opts.to);
    var d = el.getAttribute('data-cwk-counter');
    if (d != null && d !== '' && !isNaN(parseFloat(d))) return parseFloat(d);
    var m = (el.textContent || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : 0;
  }

  /**
   * counter(el, opts)
   *  opts: to, from=0, duration=1400, decimals, prefix, suffix, locale
   * The element's own text should already contain the final number (works with no JS).
   * The final value is written immediately on reduced motion, without IntersectionObserver,
   * on a safety timer, and whenever finish() is called.
   */
  function counter(el, opts) {
    opts = opts || {};
    var ds = el.dataset || {};
    var o = {
      from: opts.from != null ? +opts.from : (ds.cwkFrom != null ? +ds.cwkFrom : 0),
      duration: opts.duration != null ? +opts.duration : (ds.cwkDuration != null ? +ds.cwkDuration : 1400),
      decimals: opts.decimals != null ? +opts.decimals : (ds.cwkDecimals != null ? +ds.cwkDecimals : 0),
      prefix: opts.prefix != null ? opts.prefix : (ds.cwkPrefix || ''),
      suffix: opts.suffix != null ? opts.suffix : (ds.cwkSuffix || ''),
      locale: opts.locale || ds.cwkLocale || 'en-US'
    };
    var to = parseTarget(el, opts);
    var done = false, raf = 0, timer = 0, io = null, started = false;

    function write(v) { el.textContent = format(v, o); }
    function finish() {
      if (done) return;
      done = true;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(timer);
      if (io) io.disconnect();
      write(to);
      el.setAttribute('data-cwk-state', 'done');
    }
    function run() {
      if (started || done) return;
      started = true;
      el.setAttribute('data-cwk-state', 'running');
      var t0 = 0;
      write(o.from);
      timer = setTimeout(finish, o.duration + 800); // rAF is throttled in background tabs
      raf = requestAnimationFrame(function tick(now) {
        if (!t0) t0 = now;
        var t = (now - t0) / o.duration;
        if (t >= 1) return finish();
        write(valueAt(o.from, to, t));
        raf = requestAnimationFrame(tick);
      });
    }

    write(to); // the final value is the default state
    el.setAttribute('data-cwk-state', 'ready');
    if (reducedMotion() || typeof IntersectionObserver === 'undefined' || o.duration <= 0) {
      finish();
    } else {
      io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); run(); }
      }, { threshold: 0.3 });
      io.observe(el);
    }
    return { finish: finish, destroy: finish, get done() { return done; }, target: to };
  }

  /** Initialise every [data-cwk-counter] inside root. Returns the instances. */
  counter.auto = function (rootEl) {
    var list = (rootEl || document).querySelectorAll('[data-cwk-counter]');
    return Array.prototype.map.call(list, function (el) { return counter(el); });
  };
  counter.valueAt = valueAt;
  counter.format = format;
  counter.ease = ease;
  return counter;
});
