# Interaction modules

All modules live in `src/`, are plain scripts exposing `CWK.<name>`, depend on nothing, and can be used alone. Each also works as CommonJS (`require('cinematic-web-kit/src/fan-deck.js')`) for the pure helpers used in tests.

Shared guarantees:

- `prefers-reduced-motion: reduce`: content stays complete; motion becomes static or instant.
- Touch and keyboard equivalents exist for every pointer effect.
- Each returns an object with `destroy()` and marks its element with `data-cwk-state` (`ready`, `running`, `done`, `static`).
- GSAP and Lenis are never required. Where they help, pass `scrollTrigger: true` (GSAP ScrollTrigger must be loaded) or `lenis: instance` (used as an extra scroll signal).

## scroll-scrub

Video or frame sequence driven by scroll, with timed text layers.

```html
<section id="hero">
  <div data-ss-stage>
    <canvas data-ss-media></canvas>
    <div data-in="0" data-out="0.3"><h1>Closer to the ocean.</h1></div>
    <div data-in="0.4" data-out="0.7"><h2>Second beat</h2></div>
  </div>
</section>
<script src="src/scroll-scrub.js"></script>
<script>
  CWK.scrollScrub(document.getElementById('hero'), {
    frames: { src: '/hero/f_{i}.webp', count: 120, pad: 3, start: 1 }, length: 300
  });
</script>
```

Options: `frames`, or `draw(ctx, frame, w, h, progress)` with `count` for procedural frames, or a `<video data-ss-media>`; `length` (extra scroll in svh, default 300); `reducedFrame`; `scrollTrigger`; `lenis`; `onProgress(p, frame)`.
Reduced motion: one still frame, text layers flow as normal content, no pinning. Touch/keyboard: native scrolling.

## zoom-pullback

The hero shrinks into a rounded panel as you scroll and the surrounding content fades in.

```html
<section id="zoom"><div data-zp-stage>
  <div data-zp-reveal>…surrounding content…</div>
  <div data-zp-target>…hero…</div>
</div></section>
<script>CWK.zoomPullback(document.getElementById('zoom'), { scaleTo: 0.6, radius: 32, length: 120 });</script>
```

Writes `--zp-progress` (0 to 1) for your own CSS. Reduced motion: shows the pulled-back end state with no pinning.

## arc-carousel

Cards on a 3D arc. Drag or flick (mouse, touch, pen) with inertia and snap, ArrowLeft/Right, Home/End, click a side card. Vertical page scroll still works on touch.

```js
const c = CWK.arcCarousel(document.getElementById('cards'), { radius: 520, step: 0.42, onChange: (i) => {} });
c.next(); c.prev(); c.goTo(3);
```

Give the container an explicit height. Children are the items. Reduced motion: instant repositioning, all inputs work.

## glass-tilt

Cursor tilt (max 7 degrees by default) with a specular highlight. Touch tilts while the finger is down. Keyboard: focus the panel, arrow keys nudge, Escape resets. Writes `--cwk-rx`, `--cwk-ry`, `--cwk-mx`, `--cwk-my`.

```js
CWK.glassTilt(document.querySelector('.glass'), { max: 7, perspective: 900 });
```

Reduced motion: no rotation, highlight only.

## fan-deck

Stack of cards that fans out. Mouse: hover opens, hovered card lifts. Touch: tap toggles. Keyboard: focus, Enter/Space toggles, Left/Right move between cards, Escape closes.

```js
CWK.fanDeck(document.getElementById('deck'), { spread: 56, lift: 28 });
```

Give the container an explicit width and height; children are the cards. Reduced motion: same states, no transition.

## cursor-swarm

Themed objects scatter around the cursor and spring back. Pass your own sprite: an `Image`, canvas, `ImageBitmap`, or a function `(ctx, size) => void` that draws it. Use your site's real subject, not generic dots.

```js
CWK.cursorSwarm(document.getElementById('field'), { count: 150, size: 30, sprite: (ctx, s) => { /* draw */ } });
```

Runs only while in the viewport and the tab is visible, and sleeps once everything has settled. Touch: dragging a finger scatters (halved count on coarse pointers). Keyboard: arrows move a virtual cursor. Reduced motion: renders the resting layout once.

## counter

Number count-up whose final value is already in the markup.

```html
<span data-cwk-counter="1200">1,200</span>
<script>CWK.counter.auto(document);</script>
```

Data attributes: `data-cwk-decimals`, `-prefix`, `-suffix`, `-duration`, `-from`. Final value is written on reduced motion, without IntersectionObserver, on a safety timer, and on `finish()`. Use only real numbers.

## Picking

| Site sells | Good first picks |
|---|---|
| Physical product, hardware | scroll-scrub hero, zoom-pullback, cursor-swarm with a real part as sprite |
| Software, API | zoom-pullback of the UI, glass-tilt cards, counter |
| Catalogue, many items | arc-carousel, fan-deck for grouped documents |
| Creative studio, showcase | arc-carousel, fan-deck, scroll-scrub |
