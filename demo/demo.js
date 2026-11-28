/* Demo wiring. All artwork below is generated here (SVG strings and canvas drawing); there are no image files. */
(function () {
  'use strict';
  var CWK = window.CWK;
  var demo = window.CWK_DEMO = { instances: {}, errors: [] };

  function mount(name, fn) {
    try { demo.instances[name] = fn(); }
    catch (e) { demo.errors.push(name + ': ' + (e && e.message)); console.error(name, e); }
  }

  var PALETTE = [['#e8b25c', '#7a3b2a'], ['#6aa9ff', '#25346b'], ['#c58cff', '#3b2467'], ['#7fe0b4', '#1c5a4a'], ['#ff8f8f', '#6a2430'], ['#ffd37a', '#6a4a1c']];
  function art(i, w, h) {
    var c = PALETTE[i % PALETTE.length], r = 18 + (i * 37) % 40;
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Generated artwork ' + (i + 1) + '">' +
      '<defs><linearGradient id="g' + i + w + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[1] + '"/></linearGradient></defs>' +
      '<rect width="' + w + '" height="' + h + '" fill="url(#g' + i + w + ')"/>' +
      '<circle cx="' + (w * 0.7) + '" cy="' + (h * 0.3) + '" r="' + (w * 0.22) + '" fill="#ffffff" fill-opacity=".22"/>' +
      '<path d="M0 ' + (h * 0.78) + ' Q ' + (w * 0.3) + ' ' + (h * (0.55 + (i % 3) * 0.06)) + ' ' + (w * 0.6) + ' ' + (h * 0.75) + ' T ' + w + ' ' + (h * 0.7) + ' V ' + h + ' H0Z" fill="#000" fill-opacity=".35"/>' +
      '<text x="14" y="' + (h - 16) + '" font-family="Georgia,serif" font-size="' + r + '" fill="#fff" fill-opacity=".9">' + (i + 1) + '</text></svg>';
  }

  // 1. scroll-scrub with procedural frames
  mount('scrollScrub', function () {
    var section = document.getElementById('scrub');
    return CWK.scrollScrub(section, {
      length: 300, count: 144, reducedFrame: 60,
      draw: function (ctx, i, w, h, p) {
        var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
        g.addColorStop(0, '#2a1d4d'); g.addColorStop(1, '#05060a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        var rings = 26, cx = w / 2, cy = h / 2, base = Math.min(w, h);
        for (var k = rings; k >= 0; k--) {
          var z = (k + p * 6) % rings / rings;         // 0 far .. 1 near; wraps so it travels forever
          var r = base * 0.05 + Math.pow(z, 2.2) * base * 1.1;
          ctx.strokeStyle = 'hsla(' + (35 + z * 220) + ',80%,' + (45 + z * 25) + '%,' + (0.12 + z * 0.55) + ')';
          ctx.lineWidth = 1 + z * base * 0.012;
          ctx.beginPath(); ctx.ellipse(cx + Math.sin(p * 6 + z * 3) * base * 0.03 * z, cy, r * 1.25, r, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
    });
  });

  // 2. zoom-pullback (tiles are generated)
  mount('zoomPullback', function () {
    var grid = document.querySelector('.zp-grid');
    var html = '';
    for (var i = 0; i < 24; i++) { var c = PALETTE[i % PALETTE.length]; html += '<i style="--c1:' + c[0] + ';--c2:' + c[1] + '"></i>'; }
    grid.innerHTML = html;
    return CWK.zoomPullback(document.getElementById('zoom'), { scaleTo: 0.62, radius: 32, length: 120 });
  });

  // 3. arc-carousel
  mount('arcCarousel', function () {
    var root = document.getElementById('arc-root'), html = '';
    for (var i = 0; i < 9; i++) html += '<div class="arc-card">' + art(i, 200, 260) + '</div>';
    root.innerHTML = html;
    var status = document.getElementById('arc-status');
    var inst = CWK.arcCarousel(root, { start: 4, label: 'Generated artwork', onChange: function (i) { status.textContent = 'Card ' + (i + 1) + ' of 9'; } });
    document.getElementById('arc-prev').addEventListener('click', inst.prev);
    document.getElementById('arc-next').addEventListener('click', inst.next);
    return inst;
  });

  // 4. glass-tilt
  mount('glassTilt', function () { return CWK.glassTilt(document.getElementById('tilt-panel'), { max: 7 }); });

  // 5. fan-deck
  mount('fanDeck', function () {
    var root = document.getElementById('fan-root'), html = '';
    for (var i = 0; i < 5; i++) html += '<div class="fan-card">' + art(i + 2, 130, 180) + '</div>';
    root.innerHTML = html;
    return CWK.fanDeck(root, { spread: 56, label: 'Artwork deck' });
  });

  // 6. cursor-swarm with a custom sprite (a leaf drawn on a canvas)
  mount('cursorSwarm', function () {
    function leaf(ctx, s) {
      ctx.translate(s / 2, s / 2);
      var g = ctx.createLinearGradient(-s / 2, 0, s / 2, 0);
      g.addColorStop(0, '#2f7d4f'); g.addColorStop(1, '#9be08a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, 0);
      ctx.quadraticCurveTo(0, -s * 0.55, s * 0.45, 0);
      ctx.quadraticCurveTo(0, s * 0.55, -s * 0.45, 0);
      ctx.fill();
      ctx.strokeStyle = '#0d3b22'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-s * 0.42, 0); ctx.lineTo(s * 0.4, 0); ctx.stroke();
    }
    return CWK.cursorSwarm(document.getElementById('swarm-root'), { count: 150, size: 30, sprite: leaf, label: 'Field of leaves. Arrow keys move a virtual cursor.' });
  });

  // 7. counters
  mount('counter', function () { return CWK.counter.auto(document); });
})();
