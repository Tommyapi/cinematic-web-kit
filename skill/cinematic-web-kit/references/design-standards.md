# Design standards

## What "cinematic" means here

A cinematic page behaves like a shot, not like a document. Scrolling is the camera: the picture advances while the user scrolls, holds when they stop, and rewinds when they scroll up. Text is part of the frame, not a layer of cards on top of it.

Reference behaviours worth studying before you design (search for recordings of premium product and studio sites, then capture them at the same duration and size you will use for your own):

- A product that rotates apart as you scroll and reassembles.
- A camera that dives through a surface and the headline re-forms in the new scene.
- A hero that pulls back to reveal the page it lives in.
- Text set in large serif type that dissolves and returns with the scroll.
- A 3D object on the page that follows the pointer with a little physics.

## Layout

- Navigation: wordmark, three to five links, one primary button. Hide on scroll down, show on scroll up.
- First screen: image or footage edge to edge, headline at 8 to 14vw on desktop, a single subline under it, one call to action. Leave clear space in the first frame of the footage for the headline.
- Beats: each timed text beat is one sentence of real value. Three beats is a good default; each stays on screen about a quarter of the scroll length.
- Sections after the hero alternate density: one big visual, one dense information block. No wall of identical cards.

## Typography

- Headlines: a serif or display face with character. Tracking about -0.02em, line-height 1.05 to 1.15. Weight 400 to 500 is enough for large sizes.
- Body: 1.6 to 1.75 line-height, 16 to 18px, a neutral sans.
- CJK: use a serif face for headlines (Noto Serif CJK or similar), a sans for body, never below weight 400, no italics.
- Text is always real HTML. Never bake words into video, so search engines, translators and screen readers still see them.
- Subset and `font-display: swap`; use `size-adjust` fallbacks to avoid layout shift.

## Colour

- Pull one accent colour from the hero image. Everything else is neutral. Contrast of body text at least 4.5:1, large text 3:1.
- No grey gradient headlines. No full-page grey-black without a point of light in it.
- Do not use more than one accent per page.

## Motion principles

- Easing for state changes: 0.3s `cubic-bezier(.2,.8,.2,1)`. Entrances 0.6 to 1.2s. Stagger 0.04 to 0.08s.
- Animate `transform`, `opacity`, `clip-path`, and `filter` only on small elements for a short time.
- Same screen: at most two things moving on their own. Heavy effects (canvas, WebGL, frame sequences) start when in view and stop when out of view.
- Every effect has a reduced-motion form that keeps all content.
- Touch and keyboard have equivalents for every pointer effect (see `interactions.md`).

## Content honesty

Use real numbers, real customers, real products. Never invent statistics to feed a counter, and never invent logos, awards or testimonials to fill a section. An empty section is better than a fake one.
