/*! cwk scroll-scrub: video or frame-sequence playback driven by scroll position. MIT. Zero dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CWK = root.CWK || {};
  root.CWK.scrollScrub = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  /** Progress 0..1 of a tall section scrolling past a pinned viewport. */
  function progress(rectTop, rectHeight, viewportH) {
    var travel = rectHeight - viewportH;
    return travel <= 0 ? 0 : clamp(-rectTop / travel, 0, 1);
  }
  function frameIndex(p, count) { return clamp(Math.round(p * (count - 1)), 0, Math.max(0, count - 1)); }

  /** Opacity of a text layer visible between progress a and b, fading over `fade` at both ends. */
  function layerOpacity(p, a, b, fade) {
    fade = fade != null ? fade : 0.06;
    if (a <= 0 && p < fade) return 1; // opening text is there from the first paint
    if (p < a || p > b) return 0;
    return clamp(Math.min((p - a) / fade, (b - p) / fade), 0, 1);
  }

  function reducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function pad(n, w) { return String(n).padStart(w, '0'); }

  /**
   * scrollScrub(section, opts)
   * Markup:
   *   <section>                       (tall: the module sets its height from opts.length)
   *     <div data-ss-stage>           (pinned with position: sticky)
   *       <canvas data-ss-media></canvas>      or  <video data-ss-media muted playsinline src="..."></video>
   *       <div data-in="0" data-out="0.3">text</div> ...    (any number of timed text layers)
   *     </div>
   *   </section>
   * Frame sources (pick one in opts):
   *   draw: function(ctx, frameIndex, width, height, progress)  + count   procedural frames, no assets
   *   frames: { src: '/f_{i}.webp', count: 120, pad: 3, start: 1 }          image sequence on a canvas
   *   (or a <video> as the media element: currentTime follows scroll; use short-GOP encodes)
   * Other opts: length=300 (extra scroll distance in svh), poster frame index for reduced motion (reducedFrame=0),
   *   scrollTrigger=false (true: use GSAP ScrollTrigger when loaded), lenis (optional instance), onProgress(p, frame)
   * Reduced motion: shows one still frame, text layers become normal flowing content, no pinning, nothing preloaded.
   * Touch and keyboard users scroll natively.
   */
  function scrollScrub(section, opts) {
    opts = opts || {};
    var stage = section.querySelector('[data-ss-stage]') || section.firstElementChild;
    var media = section.querySelector('[data-ss-media]');
    var isVideo = media && media.tagName === 'VIDEO';
    var layers = Array.prototype.slice.call(section.querySelectorAll('[data-in]'));
    var length = opts.length != null ? opts.length : 300;
    var count = opts.frames ? opts.frames.count : (opts.count || 1);
    var reduced = reducedMotion();
    var p = 0, frame = -1, want = 0, ticking = false, destroyed = false, ctx = null;
    var images = [], seekPending = false, cleanups = [];

    function setLayers(pr) {
      layers.forEach(function (el) {
        var o = layerOpacity(pr, parseFloat(el.getAttribute('data-in')), parseFloat(el.getAttribute('data-out')));
        el.style.opacity = o.toFixed(3);
        el.style.transform = 'translate3d(0,' + ((1 - o) * 24).toFixed(1) + 'px,0)';
        el.style.visibility = o === 0 ? 'hidden' : 'visible';
      });
    }

    function sizeCanvas() {
      if (!media || isVideo) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      media.width = Math.max(1, Math.round(stage.clientWidth * dpr));
      media.height = Math.max(1, Math.round(stage.clientHeight * dpr));
      frame = -1; paint(want);
    }
    function nearestLoaded(i) {
      for (var d = 0; d < count; d++) {
        var a = images[i - d], b = images[i + d];
        if (a && a.complete && a.naturalWidth) return a;
        if (b && b.complete && b.naturalWidth) return b;
      }
      return null;
    }
    function paint(i) {
      want = i;
      if (!media || isVideo || i === frame) return;
      if (opts.draw) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, media.width, media.height);
        opts.draw(ctx, i, media.width, media.height, count > 1 ? i / (count - 1) : 0);
        frame = i; return;
      }
      var img = nearestLoaded(i);
      if (!img) return;
      var cw = media.width, ch = media.height, s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      frame = img === images[i] ? i : -1;
    }
    function loadFrames() {
      var f = opts.frames, w = f.pad != null ? f.pad : 3, start = f.start != null ? f.start : 1;
      function load(i) {
        if (images[i]) return;
        var img = new Image();
        img.decoding = 'async';
        img.onload = function () { if (Math.abs(i - want) < 3) { frame = -1; paint(want); } };
        img.src = f.src.replace('{i}', pad(i + start, w));
        images[i] = img;
      }
      for (var i = 0; i < count; i += 4) load(i);
      var rest = function () { for (var j = 0; j < count; j++) load(j); };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(rest); else setTimeout(rest, 300);
    }
    function seekVideo(pr) {
      if (!isVideo || !isFinite(media.duration)) return;
      if (media.seeking) { seekPending = true; return; }
      var t = pr * media.duration;
      if (Math.abs(media.currentTime - t) > 0.02) media.currentTime = t;
    }

    function apply(pr) {
      p = pr;
      var fi = frameIndex(pr, count);
      if (isVideo) seekVideo(pr); else paint(fi);
      setLayers(pr);
      if (opts.onProgress) opts.onProgress(pr, fi);
    }
    function update() {
      ticking = false;
      if (destroyed) return;
      var r = section.getBoundingClientRect();
      apply(progress(r.top, r.height, window.innerHeight));
    }
    function schedule() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    if (media && !isVideo) ctx = media.getContext('2d');

    if (reduced) {
      section.style.height = 'auto';
      if (stage) { stage.style.position = 'relative'; stage.style.height = 'auto'; stage.style.overflow = 'visible'; }
      layers.forEach(function (el) {
        el.style.position = 'static'; el.style.opacity = '1'; el.style.transform = 'none'; el.style.visibility = 'visible';
      });
      if (media) { media.style.position = 'relative'; media.style.width = '100%'; media.style.height = '60svh'; media.style.display = 'block'; }
      if (isVideo) { media.pause && media.pause(); media.controls = false; }
      else if (media) {
        media.width = Math.max(1, media.clientWidth || 1280); media.height = Math.max(1, media.clientHeight || 720);
        var still = clamp(opts.reducedFrame || 0, 0, Math.max(0, count - 1));
        if (opts.draw) paint(still);
        else if (opts.frames) {
          var im = new Image(); im.onload = function () { images[still] = im; frame = -1; paint(still); };
          im.src = opts.frames.src.replace('{i}', pad(still + (opts.frames.start != null ? opts.frames.start : 1), opts.frames.pad != null ? opts.frames.pad : 3));
        }
      }
      section.setAttribute('data-cwk-state', 'static');
      return { progress: function () { return 0; }, destroy: function () {}, update: function () {} };
    }

    section.style.height = (100 + length) + 'svh';
    section.style.position = section.style.position || 'relative';
    if (stage) {
      stage.style.position = 'sticky'; stage.style.top = '0';
      stage.style.height = '100svh'; stage.style.overflow = 'hidden';
    }
    if (media) { media.style.position = 'absolute'; media.style.inset = '0'; media.style.width = '100%'; media.style.height = '100%'; media.style.objectFit = 'cover'; }

    if (isVideo) {
      media.muted = true; media.playsInline = true; media.preload = 'auto'; media.pause();
      var onMeta = function () { update(); };
      var onSeeked = function () { if (seekPending) { seekPending = false; seekVideo(p); } };
      media.addEventListener('loadedmetadata', onMeta);
      media.addEventListener('seeked', onSeeked);
      cleanups.push(function () { media.removeEventListener('loadedmetadata', onMeta); media.removeEventListener('seeked', onSeeked); });
    } else if (media && opts.frames) {
      if (typeof IntersectionObserver !== 'undefined') {
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); loadFrames(); } }, { rootMargin: '100% 0px' });
        io.observe(section);
        cleanups.push(function () { io.disconnect(); });
      } else loadFrames();
    }

    var useST = opts.scrollTrigger && window.gsap && window.ScrollTrigger;
    if (useST) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      var st = window.ScrollTrigger.create({
        trigger: section, start: 'top top', end: 'bottom bottom',
        onUpdate: function (s) { apply(s.progress); }
      });
      cleanups.push(function () { st.kill(); });
    } else {
      window.addEventListener('scroll', schedule, { passive: true });
      cleanups.push(function () { window.removeEventListener('scroll', schedule); });
    }
    window.addEventListener('resize', sizeCanvas, { passive: true });
    cleanups.push(function () { window.removeEventListener('resize', sizeCanvas); });
    if (opts.lenis && typeof opts.lenis.on === 'function') {
      opts.lenis.on('scroll', schedule);
      cleanups.push(function () { if (opts.lenis.off) opts.lenis.off('scroll', schedule); });
    }
    sizeCanvas();
    update();
    section.setAttribute('data-cwk-state', 'ready');

    return {
      progress: function () { return p; },
      get frame() { return frame; },
      update: update,
      destroy: function () { destroyed = true; cleanups.forEach(function (f) { f(); }); }
    };
  }
  scrollScrub.progress = progress;
  scrollScrub.frameIndex = frameIndex;
  scrollScrub.layerOpacity = layerOpacity;
  return scrollScrub;
});
