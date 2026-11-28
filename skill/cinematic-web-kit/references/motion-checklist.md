# Motion checklist for whole-site coverage

Use as a coverage list, not a shopping list. A page that does everything feels busy. Each item lists a recommended technique; use the platform feature where it exists and a small script where it does not.

Shared parameters: state transitions 0.3s `cubic-bezier(.2,.8,.2,1)`, stagger 0.04 to 0.08s, entrances 0.6 to 1.2s, springs via `linear()` easing or GSAP `elastic.out(1,.5)`. Only transform, opacity, clip-path and (small, short) filter. Reduced motion: 0.2s fade or direct display.

## A. Feel and entrance
- [ ] Hover and state transitions share one easing. Lists and cards stagger.
- [ ] Press feedback: buttons scale to 0.96 and spring back.
- [ ] First-screen entrance: line-by-line headline reveal, staggered fade, blur-in on the headline only, clip-path reveal on the hero image, a single light sweep on the headline or call to action.

## B. Text
- [ ] Character reveal for short headings, scramble-decode for numbers and small labels, variable-font weight transitions, a typewriter paired with an on-screen key press where it fits the product.

## C. Scroll
- [ ] Smooth scroll (Lenis is optional; native is fine and cheaper).
- [ ] Scroll-triggered entrances: `animation-timeline: view()` with an IntersectionObserver fallback.
- [ ] Scrubbed progress bars and parallax layers (three or more depths).
- [ ] Pinned storytelling with step-by-step content.
- [ ] Zoom-through into the next section.
- [ ] Image or video sequence scrub (`scroll-scrub`).
- [ ] Horizontal gallery, `scroll-snap` carousels, a marquee whose speed and direction follow the scroll.

## D. Site-wide
- [ ] Cross-document View Transitions with a shared element from list card to detail hero; direction-aware.
- [ ] Navigation: hide on scroll down, reveal on scroll up, active-section indicator, staggered mobile menu.
- [ ] Custom cursor on pointer devices only: dot, grows on links, label on images.
- [ ] Magnetic primary button; cards with subtle tilt (`glass-tilt`) and a cursor spotlight.
- [ ] Link underline draws in from the left and out to the right.
- [ ] Top reading-progress bar (`animation-timeline: scroll()`).
- [ ] Real-number counters (`counter`).
- [ ] Section colour transitions; footer curtain reveal.
- [ ] Accordions with `interpolate-size: allow-keywords`; tabs with a sliding indicator.
- [ ] Form micro-interactions: floating labels, focus outline animation, shake on invalid, loading to check mark.
- [ ] Image loading: low-quality placeholder to sharp cross-fade; lazy loading.
- [ ] Visible, animated focus ring (accessibility).
- [ ] Back to top after two screens; a 404 page with a small memorable interaction.
- [ ] Preloader only if needed: at most 1.2s, skippable, never on repeat visits.

## E. Pick at least six per site
Skew from scroll velocity; stacking cards; sticky image swap beside scrolling text; SVG path drawing; clip-path section transitions; hover image follow in lists; small shader distortion on hover; cursor glow; particle field (`cursor-swarm`); draggable object; draggable inertial carousel (`arc-carousel`); video hover preview; before/after slider; faint grain; slow mesh gradient; theme switch with a circular View Transition; gyroscope parallax (only if no permission is needed); animated icons; copy-button check mark; sound feedback (muted by default).

## Performance rails
Same screen: at most two things moving on their own. Heavy effects start in view and stop out of view. On mobile swap shaders, physics and particles for lighter versions or static ones. If a budget cannot be met, downgrade the technique, not the checklist item.
