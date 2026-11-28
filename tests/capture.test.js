// Runs the real tools against the demo: capture_steps.py records a short scroll, make_frames.sh slices it into frames.
// Run: node --test tests/capture.test.js   (needs python with playwright, ffmpeg and bash on PATH)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, spawnSync } = require('node:child_process');
const { promisify } = require('node:util');
const run = promisify(execFile); // async: the static server lives in this process and must keep answering
const server = require('./server');

const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const tools = path.resolve(__dirname, '..', 'tools');

test('capture_steps.py records the demo and make_frames.sh turns it into a frame set', async () => {
  const srv = await server.start();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cwk-cap-'));
  try {
    const mp4 = path.join(dir, 'scroll.mp4');
    const r = await run(py, [path.join(tools, 'capture_steps.py'), `${srv.url}/demo/index.html`, mp4,
      '--seconds', '6', '--fps', '5', '--intro', '1', '--width', '960', '--height', '600', '--settle', '200', '--max-scroll', '3000'],
      { encoding: 'utf8', timeout: 240000 });
    assert.match(r.stdout, /\[capture_steps\] OK/);
    assert.ok(fs.statSync(mp4).size > 5000, 'mp4 is non-trivial');
    const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,pix_fmt', '-of', 'csv=p=0', mp4], { encoding: 'utf8' });
    assert.match(probe.stdout.trim(), /^960,600,yuv420p,?$/);
    const out = path.join(dir, 'frames');
    const f = spawnSync('bash', [path.join(tools, 'make_frames.sh'), mp4, out, '12', '640', '360', '70'], { encoding: 'utf8', timeout: 120000 });
    assert.equal(f.status, 0, f.stdout + f.stderr);
    const m = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8'));
    assert.equal(m.count, 12);
    assert.ok(fs.existsSync(path.join(out, 'poster.webp')) && fs.existsSync(path.join(out, 'm_012.webp')));
  } finally { await srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});
