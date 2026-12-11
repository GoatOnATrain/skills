// Draw frames of a rendered MP4 into 2×2 contact sheets, so a reviewer can
// check layout at chosen moments without ffmpeg.
//
// Usage, from the project directory (it loads the project's playwright-core):
//   node <skill>/scripts/frames.mjs output/<name>.mp4 <outdir> 6,12.5,44,73
//
// Writes <outdir>/sheet-00.png, sheet-01.png, … with four 960×540 tiles each,
// every tile stamped with its time in seconds. Read the PNGs to review them.

import {mkdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const [videoArg, outArg, list] = process.argv.slice(2);
if (!videoArg || !outArg || !list) {
  console.error('Usage: node frames.mjs <video.mp4> <outdir> <t1,t2,...>');
  process.exit(2);
}
const video = resolve(videoArg);
const outdir = resolve(outArg);
const times = list.split(',').map(Number);
mkdirSync(outdir, {recursive: true});

const require = createRequire(resolve(process.cwd(), 'package.json'));
const {chromium} = require('playwright-core');

// Chrome refuses file:// media from an http page, so the page is a file too.
const html = resolve(outdir, 'sheet.html');
writeFileSync(
  html,
  `<body style="margin:0"><video id=v src="file://${video}" muted preload=auto></video>` +
    `<canvas id=c width=1920 height=1080></canvas></body>`,
);

const browser = await chromium.launch(
  process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {channel: 'chrome'},
);
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  await page.goto(`file://${html}`);
  await page.waitForFunction(() => document.getElementById('v').readyState >= 1);
  for (let s = 0; s < times.length; s += 4) {
    const chunk = times.slice(s, s + 4);
    await page.evaluate(async chunk => {
      const v = document.getElementById('v');
      const g = document.getElementById('c').getContext('2d');
      g.fillStyle = '#000';
      g.fillRect(0, 0, 1920, 1080);
      v.style.display = 'none';
      for (let i = 0; i < chunk.length; i++) {
        await new Promise(done => {
          v.onseeked = done;
          v.currentTime = chunk[i];
        });
        const x = (i % 2) * 960;
        const y = Math.floor(i / 2) * 540;
        g.drawImage(v, x, y, 960, 540);
        g.fillStyle = 'magenta';
        g.font = 'bold 28px sans-serif';
        g.fillText(`${chunk[i].toFixed(1)} s`, x + 10, y + 34);
      }
    }, chunk);
    const name = `sheet-${String(s / 4).padStart(2, '0')}.png`;
    await page.locator('#c').screenshot({path: resolve(outdir, name)});
    console.log(resolve(outdir, name));
  }
} finally {
  await browser.close();
}
