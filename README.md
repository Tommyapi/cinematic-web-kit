# cinematic-web-kit

An agent skill plus seven zero-dependency JavaScript modules for building cinematic, scroll-driven websites: the picture moves with the scroll, headlines are large serif type, and the cursor and 3D give the page a physical feel.

[Live demo](https://tommyapi.github.io/cinematic-web-kit/demo/) | [中文说明](README.zh-CN.md) | MIT

The demo draws everything itself (SVG and canvas). There are no third-party images, fonts or scripts.

## What is in the box

| Part | What it is |
|---|---|
| `skill/cinematic-web-kit/` | A `SKILL.md` for Claude Code, Codex CLI and other agents that read the same format. Design standards, the asset pipeline, performance budget, motion checklist, anti-patterns, and a blind-review gate. |
| `src/` | Seven vanilla JS modules. Each file stands alone, has no dependencies, and works with `prefers-reduced-motion`, touch and keyboard. |
| `demo/index.html` | One page showing every module. |
| `tools/capture_steps.py` | Scroll recording that does not depend on machine load. |
| `tools/make_frames.sh` | Video to desktop and mobile WebP frame sequences with posters. |
| `tests/` | Unit tests and Playwright smoke tests. |

### Modules

| Module | Does | Touch | Keyboard |
|---|---|---|---|
| `scroll-scrub` | Video or frame sequence follows scroll, timed text layers, procedural frames supported | native scroll | native scroll |
| `zoom-pullback` | Hero pulls back into a rounded panel and reveals the page around it | native scroll | native scroll |
| `arc-carousel` | 3D arc carousel with drag, inertia, snap | drag, flick | arrows, Home, End |
| `glass-tilt` | Cursor tilt and specular highlight | tilt while touching | focus, arrows, Escape |
| `fan-deck` | Hover to fan out cards, lift the hovered one | tap toggles | Enter, arrows, Escape |
| `cursor-swarm` | Themed sprites scatter around the cursor and spring back; accepts your own sprite; runs only in view | drag a finger | arrows move a virtual cursor |
| `counter` | Count-up with a guaranteed final value | n/a | n/a |

GSAP ScrollTrigger and Lenis are optional: pass `scrollTrigger: true` or `lenis: instance` where supported. Nothing needs them.

## Quick start

```html
<script src="src/counter.js"></script>
<script src="src/fan-deck.js"></script>

<span data-cwk-counter="1200">1,200</span>
<div id="deck" style="width:420px;height:300px"> <div class="card">A</div> <div class="card">B</div> <div class="card">C</div> </div>

<script>
  CWK.counter.auto(document);
  CWK.fanDeck(document.getElementById('deck'), { spread: 56 });
</script>
```

Every module returns an instance with `destroy()` and sets `data-cwk-state` on its element. Option tables and markup for each module: [`skill/cinematic-web-kit/references/interactions.md`](skill/cinematic-web-kit/references/interactions.md).

### Install the skill

```bash
# Claude Code
cp -r skill/cinematic-web-kit ~/.claude/skills/
# Codex CLI
cp -r skill/cinematic-web-kit ~/.codex/skills/
```

Then ask your agent to make a site cinematic, or to add a scroll-scrub hero.

## Asset pipeline

```
AI keyframe  ->  image-to-video model  ->  ffmpeg encode  ->  scroll-scrub
```

Generate one keyframe image, animate it with any image-to-video model, then slice it into frames with `tools/make_frames.sh` (or encode a short-keyframe-interval video) and wire it into `scroll-scrub`. The pipeline needs no paid asset library, and it is vendor-neutral: use whichever image and image-to-video models you already have. Rules for clips that scrub well (one continuous shot, constant slow speed, subject stays in frame) are in `references/asset-pipeline.md`.

## Load-independent scroll recording

```bash
python tools/capture_steps.py https://example.com out.mp4 --seconds 30 --fps 12
```

Real-time screen recordings of scroll-driven pages drop frames when the machine is busy, so the same site looks janky or stuck on one machine and smooth on another. `capture_steps.py` moves the page to an exact scroll position for every frame, waits for scrub and animations to settle, and then takes the screenshot. The output is the same under any load.

## Blind-review gate

The skill includes a method for honest quality checks: compare the new version with the old one and with a real reference, use two blind fresh reviewers (a third on disagreement), never cherry-pick votes, and tally what blocks so you can tell whether a rule or the site itself is the problem. See `references/blind-review-gate.md`.

## Tests

```bash
npm install
npx playwright install chromium
npm test                # unit + smoke
npm run test:capture    # records the demo with capture_steps.py (needs python playwright and ffmpeg)
```

`PW_CHROMIUM_PATH` can point the tests at an existing Chromium binary.

## How it differs from similar projects

Checked on 2026-11-29.

| Project | Stars | What it is | Where this one differs |
|---|---|---|---|
| [MustBeSimo/web-design-studio](https://github.com/MustBeSimo/web-design-studio) | 59 | Three agent skills (build, audit, launch-page strategy), 28 live examples, an optional React toolkit | This kit ships framework-free modules you can include one file at a time, plus a pipeline for the footage itself and a review method. Their audit and strategy skills are a good complement. |
| [omarkhandji-commits/scroll-3d-cinematic-stack](https://github.com/omarkhandji-commits/scroll-3d-cinematic-stack) | 2 | Evidence-first agent skill built around Three.js, WebGL, WebGPU, GSAP and WebCodecs | Those are the stack. Here GSAP and Lenis are optional, and there is no 3D library requirement: the interaction modules are plain JS you can read in one sitting. |
| [icryptan/cinematic-site-skill](https://github.com/icryptan/cinematic-site-skill) | 2 | Agent skill covering brand briefs, visual references, Three.js, scroll motion and desktop/mobile validation | Same idea of a process skill; this repo adds ready modules, a runnable demo with tests, and the capture and gate tooling. |

What this repo adds:

1. Drop-in, zero-dependency interaction modules with reduced-motion, touch and keyboard paths, each tested.
2. A zero-marginal-cost asset pipeline: AI keyframe, image-to-video, scroll-scrub.
3. Load-independent frame-by-frame scroll recording, so reviews are not skewed by a busy machine.
4. A double-blind review gate with a method for telling whether the rules or the site is blocking.

## Support / 打赏

If this project saved you time, you can buy the author a coffee in crypto. Thank you!
如果这个项目帮到了你，欢迎用加密货币打赏支持，谢谢！

| Network | Asset | Address |
|---|---|---|
| TRON (TRC20) | USDT | `TNGdTwE6opH6rmUyoG1JUR7FSyEb4k273R` |
| Ethereum / BNB Chain / Polygon | USDT | `0x59c43144a862b351fa1086ae842d1327c9d91613` |
| Ethereum / Arbitrum / Base | ETH | `0x59c43144a862b351fa1086ae842d1327c9d91613` |
| Bitcoin | BTC | `1RS6tWXHregLfEsiPzVUCUBuhgDg5uTSV` |
| Solana | USDT | `HZguEXfTtLChNdJTxAYCbcGscaqikz8JYrEpUhEyeVd9` |

Please send only the listed asset on the listed network. Other tokens or networks may be lost.
请按表中对应的网络转对应的币种，转错币种或网络可能无法找回。

## License

[MIT](LICENSE)
