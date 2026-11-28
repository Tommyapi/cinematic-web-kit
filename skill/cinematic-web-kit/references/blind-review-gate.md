# Blind review gate

An agent that builds a page cannot see it the way a visitor does, and cannot be trusted to grade its own work. This gate gives you a repeatable, honest result. It is a method; plug in whichever reviewer models you have.

## Principles

1. **Compare, do not rate in isolation.** Every outcome is the new version against a reference (the old live version, and a real top-tier site in the same genre).
2. **Fresh reviewers.** Each reviewer is a new session that took no part in building the page and has not seen the other reviewer's output.
3. **Two blind reviewers, a third on disagreement.** Two independent reviews first. If they disagree on the outcome, run a third. Majority decides.
4. **No cherry-picking.** Every review is recorded, pass or fail. You may not choose the reviewer, re-roll until it passes, or keep only the favourable vote. Report the count (for example "2 of 3 pass").
5. **No review, no pass.** A reviewer that returns nothing or malformed output is not a pass.
6. **Same evidence for both sides.** Same viewport sizes, same scroll depth, same recording method and duration for the reference and the candidate.

## Evidence to give the reviewers

- Static: independent screenshots, not stitched: first viewport plus 25, 50, 75 and 100 percent scroll, at 1440 and 390 widths. Turn smooth-scroll libraries off before capturing.
- Motion: a step-captured scroll recording (`tools/capture_steps.py`), 25 to 35 seconds, desktop and mobile. Step capture removes machine-load jitter so reviewers do not mark down smoothness that the site does not actually lack.
- Goal text: who the audience is, what the page sells, and an explicit list of things that must not be invented.

## Rubric (0 to 10 each)

Visual hierarchy and composition; typography; colour and contrast; imagery realism and fit; motion quality and smoothness (motion review only); content clarity; polish and consistency; trust (does anything look fake). Mark two to three items as key items for the genre (for example imagery realism and motion quality for a cinematic hero).
Hard failures (any one blocks): garbled text in imagery, broken layout, content hidden or unreadable, invented facts, missing mobile layout.

## Outcomes

- **PASS**: no item more than 1 point below the reference, key items not below the reference, no hard failure.
- **NEAR**: no item more than 2 below the reference, key items at 7 or more, no hard failure. Shippable only if it also beats the old version in the old-vs-new comparison, and it is labelled "same tier, not yet at reference" with the gap recorded.
- **FAIL**: anything else. Fix the reviewers' top issues and run again.

Cap at four rounds. If still failing, keep the current production version and report what blocks it.

## Old versus new

Run the same procedure with the old live version as the reference. Ship only if the new version passes against it. This protects against a redesign that is more elaborate but worse.

## Reading the result: rules or site?

After several rounds, count what blocks: tally the failing items and hard failures across all reviews by category.

- If the same item blocks the same way in every review, round after round, even as the page changes, the rule (or the reference choice) is probably the problem: for example a photographic reference that a generated hero can never match on "realism". Change the reference or the key items, and write down why.
- If blocking items change from round to round and track what you edited, the site itself is weak in those areas. Keep fixing.
- If reviewers disagree with each other more than with the rubric, add the third vote and tighten the goal text before blaming the page.
- Compare the diff between consecutive rounds' scores: a flat line across substantial edits points to the rule or to an item your edits are not touching.

Record per round: version, reviewers' outcomes, per-item scores, blocking items, what changed. The count of blocking items per category over time is the evidence for either conclusion.
