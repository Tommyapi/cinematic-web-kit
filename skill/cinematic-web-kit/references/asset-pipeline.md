# Asset pipeline: keyframe, image-to-video, scrub encode

A zero-marginal-cost path from an idea to a scroll-scrubbed hero. Any image model and any image-to-video model that you already have access to will do; the steps below do not depend on a specific vendor.

```
keyframe image  ->  image-to-video clip (one shot)  ->  upscale/clean  ->  scrub encode  ->  page
   (1 per shot)        (3 to 8 s)                       (optional)         (frames or video)
```

## 1. Keyframe

- 16:9, at least 1920 px wide, subject in the middle third (the mobile crop is a centre crop).
- Leave clear space where the headline will sit.
- No text, logos or watermarks in the picture.
- If the product is real, use a real photo as the reference input and do not let the model redraw it. When you cannot guarantee that, show the real photo in a UI layer and let AI generate only environment and atmosphere.
- Do not upload images you do not have the right to process with a third-party service.

## 2. Image-to-video

The first frame is your keyframe. Rules that make a clip scrubbable:

- One continuous shot, one direction of camera movement, constant slow speed.
- Subject does not enter or leave the frame.
- No cuts, no text, no logo, no close-up faces unless the site needs them.
- Prompt ending that works with most models: `single continuous shot, no cuts, constant slow speed, smooth stabilized motion, no text, no logo, no watermark`.
- Most models only accept a first frame. For longer journeys chain clips: the last real frame of clip N is the first frame of clip N+1.
  `ffmpeg -sseof -1 -i seg1.mp4 -vf reverse -frames:v 1 seg1-last.png`
- Plan one to three clips per site (about six seconds each). Retry a failed clip at most twice with a changed prompt, not the same one.

## 3. Clean and upscale (optional)

Baseline: `ffmpeg -i clip.mp4 -an -vf "scale=1920:-2:flags=lanczos,unsharp=5:5:0.6" -c:v libx264 -crf 18 clip_hd.mp4`. Use a super-resolution model only if the baseline is visibly soft.

## 4. Encode for scrubbing

Two options. Pick by how much you care about the first screen and about iOS.

**Frame sequence on canvas** (most predictable, works everywhere):

```bash
bash tools/make_frames.sh clip_hd.mp4 public/hero 120 1920 828 72
```

Produces `f_001.webp...` (desktop), `m_001.webp...` (mobile, 9:16 centre crop), `poster.webp`, `poster-m.webp`, `manifest.json`. Targets: desktop frame 60 to 120 KB, set at most 12 MB; mobile set at most 5 MB. Wire with `CWK.scrollScrub(section, { frames: { src: '/hero/f_{i}.webp', count: 120 } })`.

**Video element** (smaller files, needs short keyframe interval so seeking is instant):

```bash
ffmpeg -i clip_hd.mp4 -an -c:v libx264 -g 8 -crf 20 -pix_fmt yuv420p -movflags +faststart scrub.mp4
```

Wire with `<video data-ss-media muted playsinline preload="auto" src="scrub.mp4">`. Desktop file at most 8 MB. Prefer WebCodecs pre-decoding where available and fall back to `currentTime`.

## 5. Loading order

1. Poster (first frame as WebP) in the HTML with `fetchpriority="high"`: this is the LCP element.
2. Frames or video load after the poster, starting one screen before the section enters the viewport.
3. Hide the poster only after the first seek has completed.
4. Slow connection or data-saver: poster only.
5. Reduced motion: one still frame and the text, no sequence loaded.

## 6. Capturing the result

Record how it looks with `tools/capture_steps.py`. It steps the page to exact scroll positions and photographs each one, so the recording is identical on a busy or idle machine, which matters when others judge it.

```bash
python tools/capture_steps.py https://your.site/ out.mp4 --seconds 30 --fps 12
python tools/capture_steps.py https://your.site/ out-m.mp4 --mobile --width 390 --height 844
```
