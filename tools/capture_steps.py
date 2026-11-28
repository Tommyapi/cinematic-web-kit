#!/usr/bin/env python3
"""Load-independent scroll recording: step through the page frame by frame, wait for scroll-driven
animation to settle, take a screenshot, then stitch the frames with ffmpeg.

Why: a real-time screen recording of a scroll-driven page drops frames whenever the machine is busy
(builds, Lighthouse, several browsers). The same page then looks janky or stuck on the first screen, and
reviewers mark down "motion smoothness" for a reason that has nothing to do with the site. This tool puts
the page at an exact scroll position for every frame, waits for scrub/animation to catch up, and only
then captures, so the output is identical under any load.

Usage:
  python capture_steps.py <url> <out.mp4> [--seconds 30] [--fps 12] [--width 1440 --height 900]
                          [--settle 650] [--intro 2.5] [--mobile] [--max-scroll 40000]

  * The first --intro seconds are real time (one frame every 1/fps s) so the hero entrance animation is recorded.
  * After that the page scrolls from top to bottom at constant speed, one step per frame.
  * Smooth-scroll libraries: if window.lenis or window.__lenis exists, lenis.scrollTo(y, {immediate:true}) is used.
  * Inner scroll containers are detected automatically and scrolled instead of the window.
  * Each step waits two animation frames plus --settle ms (use >= 600 when a scrub is smoothed at 0.5s).
  * Output is H.264 yuv420p, playback 30 fps made by repeating frames (no interpolation, so nothing is faked).

Requires: Python 3.9+, `pip install playwright && playwright install chromium`, ffmpeg on PATH.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
import time

from playwright.sync_api import sync_playwright

FIND_SCROLLER = """() => {
  const d = document.documentElement;
  let best = null, bd = d.scrollHeight - innerHeight;
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    if (!/(auto|scroll)/.test(cs.overflowY)) continue;
    const r = e.getBoundingClientRect();
    if (r.height < innerHeight * 0.8) continue;
    const dd = e.scrollHeight - e.clientHeight;
    if (dd > bd + 50) { bd = dd; best = e; }
  }
  if (best) best.setAttribute('data-cap-scroller', '1');
  return Math.max(0, bd);
}"""

SCROLL_TO = """(y) => new Promise((res) => {
  const L = window.lenis || window.__lenis || null;
  const s = document.querySelector('[data-cap-scroller]');
  if (L && L.scrollTo) L.scrollTo(y, { immediate: true, force: true });
  else if (s) { s.scrollTop = y; s.dispatchEvent(new Event('scroll')); }
  else window.scrollTo(0, y);
  requestAnimationFrame(() => requestAnimationFrame(() => res(true)));
})"""


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("url")
    ap.add_argument("out")
    ap.add_argument("--seconds", type=float, default=30)
    ap.add_argument("--fps", type=int, default=12)
    ap.add_argument("--width", type=int, default=1440)
    ap.add_argument("--height", type=int, default=900)
    ap.add_argument("--settle", type=int, default=650, help="ms to wait after each scroll step")
    ap.add_argument("--intro", type=float, default=2.5, help="seconds of real-time capture before scrolling")
    ap.add_argument("--mobile", action="store_true")
    ap.add_argument("--max-scroll", type=int, default=40000, help="cap on scroll distance in px")
    ap.add_argument("--timeout-total", type=int, default=1500, help="hard time budget in seconds")
    a = ap.parse_args(argv)

    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not found on PATH")
    t0 = time.time()
    tmp = tempfile.mkdtemp(prefix="capsteps-")
    n = 0
    total = 0
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(args=["--disable-background-timer-throttling", "--disable-renderer-backgrounding"])
            ctx = b.new_context(viewport={"width": a.width, "height": a.height}, device_scale_factor=1,
                                is_mobile=a.mobile, has_touch=a.mobile)
            pg = ctx.new_page()
            # Start recording as soon as the DOM is ready so the entrance animation is captured in real time.
            pg.goto(a.url, wait_until="domcontentloaded", timeout=120000)
            n_intro = max(1, int(a.intro * a.fps))
            n_scroll = max(1, int((a.seconds - a.intro) * a.fps))
            for _ in range(n_intro):
                pg.screenshot(path=os.path.join(tmp, f"f{n:05d}.jpg"), type="jpeg", quality=88)
                pg.wait_for_timeout(int(1000 / a.fps))
                n += 1
            try:
                pg.wait_for_load_state("networkidle", timeout=30000)
            except Exception:
                pass
            total = min(int(pg.evaluate(FIND_SCROLLER)), a.max_scroll)
            for k in range(1, n_scroll + 1):
                if time.time() - t0 > a.timeout_total:
                    print("[capture_steps] time budget exceeded, stopping early", file=sys.stderr)
                    break
                pg.evaluate(SCROLL_TO, round(total * k / n_scroll))
                pg.wait_for_timeout(a.settle)
                pg.screenshot(path=os.path.join(tmp, f"f{n:05d}.jpg"), type="jpeg", quality=88)
                n += 1
            b.close()
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-framerate", str(a.fps), "-i", os.path.join(tmp, "f%05d.jpg"),
             "-vf", "fps=30,scale=in_range=pc:out_range=tv,format=yuv420p", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", a.out],
            check=True, timeout=600)
        print(f"[capture_steps] OK {a.out} frames={n} scroll={total}px {round(time.time() - t0)}s")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
