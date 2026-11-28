/*! cwk fan-deck: hover-to-fan card stack with tap and keyboard support. MIT. Zero dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CWK = root.CWK || {};
  root.CWK.fanDeck = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /**
   * Transform of card i of n. open=false gives the tidy stack, open=true the fan.
   * spread = total fan angle in degrees, lift = extra px raised when the card is the hovered/focused one.
   */
  function fanLayout(i, n, open, o) {
    o = o || {};
    var spread = o.spread != null ? o.spread : 56;
    var mid = (n - 1) / 2;
    var norm = n > 1 ? (i - mid) / (n - 1) : 0; // -0.5 .. 0.5
    if (!open) return { rotate: norm * 6, x: norm * 8, y: -Math.abs(norm) * 2, scale: 1 };
    var angle = norm * spread;
    return { rotate: angle, x: norm * (o.spreadX != null ? o.spreadX : 40), y: -Math.abs(norm) * 6 + Math.abs(norm) * Math.abs(norm) * 24, scale: 1 };
  }

  function reducedMotion() {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * fanDeck(container, opts)
   * Every child element of `container` is a card. Cards are stacked at the bottom centre, pivoting around a point below them.
   * opts: spread=56 (deg), lift=28 (px), openOnHover=true, label="Card deck", onToggle(open)
   * Mouse: hover opens, leaving closes, hovering a card lifts it.
   * Touch / click: tap toggles. Keyboard: focus the deck, Enter or Space toggles, Left/Right move between cards, Escape closes.
   * Reduced motion: same states, no transition.
   */
  function fanDeck(container, opts) {
    opts = opts || {};
    var cards = Array.prototype.slice.call(container.children);
    var n = cards.length;
    var lift = opts.lift != null ? opts.lift : 28;
    var openOnHover = opts.openOnHover !== false;
    var reduced = reducedMotion();
    var open = false, hover = -1, focusIdx = -1;

    container.style.position = container.style.position || 'relative';
    if (!container.hasAttribute('tabindex')) container.tabIndex = 0;
    container.setAttribute('role', 'group');
    container.setAttribute('aria-roledescription', 'card deck');
    container.setAttribute('aria-expanded', 'false');
    container.setAttribute('aria-label', (opts.label || 'Card deck') + ', collapsed. Press Enter to expand.');
    container.style.touchAction = 'manipulation';
    container.style.cursor = 'pointer';

    cards.forEach(function (el, i) {
      el.style.position = 'absolute';
      el.style.left = '50%';
      el.style.bottom = '0';
      el.style.transformOrigin = '50% 140%';
      el.style.transition = reduced ? 'none' : 'transform .45s cubic-bezier(.2,.8,.2,1)';
      el.style.transitionDelay = reduced ? '0s' : (i * 0.03) + 's';
      el.style.willChange = reduced ? '' : 'transform';
      if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
      el.addEventListener('pointerenter', function (e) { if (open && e.pointerType !== 'touch') { hover = i; render(); } });
      el.addEventListener('focus', function () { focusIdx = i; hover = i; render(); });
    });

    function render() {
      cards.forEach(function (el, i) {
        var l = fanLayout(i, n, open, opts);
        var raised = open && (hover === i) ? lift : 0;
        el.style.transform = 'translateX(-50%) translate(' + l.x.toFixed(1) + 'px,' + (l.y - raised).toFixed(1) +
          'px) rotate(' + l.rotate.toFixed(2) + 'deg) scale(' + (raised ? 1.05 : 1) + ')';
        el.style.zIndex = raised ? 50 : 10 + i;
      });
      container.setAttribute('data-open', open ? 'true' : 'false');
      container.setAttribute('aria-expanded', open ? 'true' : 'false');
      container.setAttribute('aria-label', (opts.label || 'Card deck') + (open ?
        ', expanded. Use left and right arrows to move between cards, Escape to close.' : ', collapsed. Press Enter to expand.'));
    }
    function set(v) {
      v = !!v;
      if (v === open) return;
      open = v;
      if (!open) { hover = -1; focusIdx = -1; }
      render();
      if (opts.onToggle) opts.onToggle(open);
    }
    function focusCard(i) {
      i = Math.max(0, Math.min(n - 1, i));
      cards[i].focus();
    }

    function onEnter(e) { if (openOnHover && e.pointerType !== 'touch') set(true); }
    function onLeave(e) { if (openOnHover && e.pointerType !== 'touch') set(false); }
    var down = null;
    function onDown(e) { down = { type: e.pointerType, wasOpen: open }; }
    function onClick(e) {
      if (e.target !== container && e.target.closest && e.target.closest('a,button,input,select,textarea')) return;
      var d = down; down = null;
      if (d && d.type === 'mouse' && openOnHover) return; // hover already handled it
      set(d ? !d.wasOpen : !open);
    }
    function onKey(e) {
      if (e.target === container && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); set(!open); }
      else if (e.key === 'Escape') { set(false); container.focus(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!open) set(true);
        var d = e.key === 'ArrowRight' ? 1 : -1;
        focusCard(focusIdx < 0 ? (d > 0 ? 0 : n - 1) : focusIdx + d);
      }
    }
    function onFocusOut(e) {
      if (!container.contains(e.relatedTarget)) { focusIdx = -1; if (open) set(false); }
    }
    function onFocusIn(e) { if (e.target !== container && !open) set(true); }

    container.addEventListener('pointerenter', onEnter);
    container.addEventListener('pointerleave', onLeave);
    container.addEventListener('pointerdown', onDown, true);
    container.addEventListener('click', onClick);
    container.addEventListener('keydown', onKey);
    container.addEventListener('focusout', onFocusOut);
    container.addEventListener('focusin', onFocusIn);
    render();
    container.setAttribute('data-cwk-state', 'ready');

    return {
      open: function () { set(true); },
      close: function () { set(false); },
      toggle: function () { set(!open); },
      get isOpen() { return open; },
      destroy: function () {
        container.removeEventListener('pointerenter', onEnter);
        container.removeEventListener('pointerleave', onLeave);
        container.removeEventListener('pointerdown', onDown, true);
        container.removeEventListener('click', onClick);
        container.removeEventListener('keydown', onKey);
        container.removeEventListener('focusout', onFocusOut);
        container.removeEventListener('focusin', onFocusIn);
      }
    };
  }
  fanDeck.fanLayout = fanLayout;
  return fanDeck;
});
