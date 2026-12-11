// Turn a rendered MP4 into a looping GIF, for pages that will not autoplay
// video (Confluence, GitHub READMEs, Jira).
//
// Usage, from the project directory (it loads the project's playwright-core):
//   node <skill>/scripts/gif.mjs output/<name>.mp4 <out.gif> [width] [fps] [hold_s]
//
// Defaults: width 1520 (2× a 760 px page column, so text stays sharp on
// hi-DPI screens), 12 fps, and a 2 s hold on the last frame before the loop.
// Needs `uv` on PATH: the encoder (makegif.py) runs with numpy and Pillow.
//
// Chrome seeks the video and draws each frame to a canvas, so no ffmpeg is
// needed. Frames go to a temporary directory that the script removes.

import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const [videoArg, outArg, wArg = '1520', fpsArg = '12', holdArg = '2'] = process.argv.slice(2);
if (!videoArg || !outArg) {
  console.error('Usage: node gif.mjs <video.mp4> <out.gif> [width] [fps] [hold_s]');
  process.exit(2);
}
const video = resolve(videoArg);
const out = resolve(outArg);
const W = Number(wArg);
const H = Math.round((W * 9) / 16);
const fps = Number(fpsArg);

const {chromium} = createRequire(resolve(process.cwd(), 'package.json'))('playwright-core');
const frames = mkdtempSync(join(tmpdir(), 'cc-gif-'));

// Chrome refuses file:// media from an http page, so the page is a file too.
const html = join(frames, 'dump.html');
writeFileSync(
  html,
  `<body style="margin:0"><video id=v style="display:none" src="file://${video}" muted preload=auto></video>` +
    `<canvas id=c width=${W} height=${H}></canvas></body>`,
);

const browser = await chromium.launch(
  process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'},
);
try {
  const page = await browser.newPage({viewport: {width: W, height: H}});
  await page.goto(`file://${html}`);
  await page.waitForFunction(() => document.getElementById('v').readyState >= 1);
  const dur = await page.evaluate(() => document.getElementById('v').duration);
  const n = Math.floor(dur * fps);
  for (let i = 0; i < n; i++) {
    await page.evaluate(
      async ([t, W, H]) => {
        const v = document.getElementById('v');
        const g = document.getElementById('c').getContext('2d');
        await new Promise(done => {
          v.onseeked = done;
          v.currentTime = t;
        });
        g.imageSmoothingQuality = 'high';
        g.drawImage(v, 0, 0, W, H);
      },
      [Math.min(i / fps, dur - 0.01), W, H],
    );
    await page.locator('#c').screenshot({path: join(frames, `${String(i).padStart(4, '0')}.png`)});
  }
  await browser.close();

  const encoder = join(dirname(fileURLToPath(import.meta.url)), 'makegif.py');
  execFileSync(
    'uv',
    ['run', '-q', '--no-project', '--with', 'numpy', '--with', 'pillow', 'python', encoder, frames, out, fpsArg, holdArg],
    {stdio: 'inherit'},
  );
} finally {
  await browser.close().catch(() => {});
  rmSync(frames, {recursive: true, force: true});
}
