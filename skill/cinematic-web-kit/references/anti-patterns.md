# Anti-patterns

If any of these shows up, the page is not done.

**Structure**
- First screen is only text on a gradient plus a grid of cards. No picture that moves.
- Every block uses the same fade-up entrance.
- Motion on the home page only, with inner pages left as plain templates.

**Imagery**
- Stock icons, clip art or emoji as the main visual.
- Generated images with garbled text, malformed hands, plastic skin, or a product the company does not make.
- Words baked into video or images instead of HTML.
- A generated picture presented as the real product, team or customer.

**Typography and colour**
- Grey gradient headlines, all-grey pages, several accent colours.
- Hairline weights on CJK text; italic CJK.

**Scroll and performance**
- Scrub video that jumps once a second (no short keyframe interval) or a white first screen while it loads.
- A mobile page that locks up because the desktop sequence was shipped to it.
- Always-on animations (grain, particles, shaders) that keep running off screen.
- Smooth-scroll library added without the CSS it requires, so the wheel feels sticky.
- A heavy library in the first-load bundle.

**Honesty**
- Counters, logos, awards, reviews or customer names invented to fill a section.

**Accessibility**
- Effects with no reduced-motion form, or with content hidden until an animation finishes.
- Pointer-only interactions with no touch or keyboard path.
- Removed or invisible focus outlines.

**Process**
- The same person who built the page also approves it.
- Choosing the reference that makes the result look best.
- Dropping the worst review and keeping the best one.
