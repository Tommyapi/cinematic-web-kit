# Performance budget

Motion is not an excuse for a slow site. Measure every template (home, listing, detail, article, form), not just the home page, and measure the old version first. The new version must not be worse than that baseline on any template.

## Hard numbers (mobile profile)

| Metric | Budget |
|---|---|
| Lighthouse performance (mobile) | at least 85, and not below the old site's baseline |
| LCP | 2.5 s or less |
| CLS | below 0.1 |
| TBT | 200 ms or less |
| First-load transfer, home page, excluding lazy video/frames | 1.5 MB or less |
| First-screen JavaScript | 150 KB gzip or less (three.js and other heavy libraries are loaded on demand, not counted) |
| Scrub video, desktop | 8 MB or less per segment |
| Frame set, desktop / mobile | 12 MB / 5 MB or less |
| Console errors | 0 at 390 and 1440 widths |
| Horizontal scroll at 390 px | none |

## Loading rules

- LCP element is the hero poster (WebP or AVIF) with `fetchpriority="high"`. Frames or video load after it.
- Video: `preload="none"` until one screen before it is needed. Data-saver or slow network: poster only.
- Images: AVIF or WebP with `srcset`; fonts subset with `font-display: swap` and size-adjusted fallbacks.
- One shared, deferred, long-cached motion script for the whole site. Load heavy 3D code with dynamic `import()` when its section approaches.
- Pause anything continuous (grain, mesh gradients, particles) when out of view or when the tab is hidden.

## Use the platform first

CSS scroll-driven animations (`animation-timeline: view()` / `scroll()`) with an IntersectionObserver fallback for entrances; cross-document View Transitions (`@view-transition { navigation: auto; }`) with Speculation Rules prefetch for page changes; `content-visibility: auto` for long sections; `@starting-style` for enter animations; `interpolate-size` for accordions.

## Accessibility is part of performance

Reduced motion shows a still and the text. Keyboard and touch work for every effect. Text is real HTML. Focus rings are visible.

## Verification recipe

1. Lighthouse mobile on each template, old site and new, three runs each, median.
2. A throttled-CPU trace of one scroll through the home page; look for long tasks over 50 ms.
3. `tools/capture_steps.py` at 1440x900 and with `--mobile` at 390x844 to confirm nothing is stuck or overflowing.
4. Console and network error check on every template.
