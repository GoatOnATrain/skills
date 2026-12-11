// Render the animation to output/<project>.mp4 without opening the editor by hand.
// Copy into <project>/scripts/ and add "render": "node scripts/render.mjs".
// Needs devDependencies playwright-core and mediabunny, and system Google Chrome.
//
// The WebCodecs exporter encodes in the browser, so this script starts the
// Vite dev server, opens the editor page in headless Google Chrome, asks the
// editor's renderer to export, and waits for the exporter to write the file.
// It then checks the file's size, codec, duration and lack of audio, and exits non-zero on
// any problem.

import {existsSync, readFileSync, rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

import {ALL_FORMATS, BufferSource, Input} from 'mediabunny';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const exporterName = '@canvas-commons/webcodecs';
const expected = {width: 1920, height: 1080, codec: 'avc'};
/** Fail the render if the film reaches this length. Override with MAX_SECONDS. */
const maxSeconds = Number(process.env.MAX_SECONDS ?? 90);

const server = await createServer({root, logLevel: 'warn'});
await server.listen();
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error('Vite did not report a local URL.');

// Google Chrome ships the H.264 encoder that WebCodecs needs; the open-source
// Chromium build does not. Set CHROME_PATH to use a Chrome binary elsewhere.
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? {executablePath: process.env.CHROME_PATH}
    : {channel: 'chrome'},
);

let exitCode = 0;
try {
  const page = await browser.newPage();
  page.on('console', msg => {
    if (msg.type() === 'error') console.error(`[browser] ${msg.text()}`);
  });
  page.on('pageerror', err => console.error(`[browser] ${err.message}`));

  console.log(`Opening the editor at ${url}`);
  await page.goto(url);
  await page.waitForFunction(
    () => !!window.commons && window.commons.player.playback.duration > 0,
    null,
    {timeout: 120_000},
  );

  const name = await page.evaluate(() => window.commons.project.name);
  const file = resolve(root, 'output', `${name}.mp4`);
  rmSync(file, {force: true});

  console.log('Rendering with the WebCodecs exporter…');
  const started = Date.now();
  const result = await page.evaluate(async exporter => {
    await document.fonts.ready;
    const {meta, renderer, project} = window.commons;
    const settings = meta.getFullRenderingSettings();
    const finished = new Promise(done => renderer.onFinished.subscribe(done));
    await renderer.render({
      ...settings,
      name: project.name,
      exporter: {
        name: exporter,
        options: {...settings.exporter.options, includeAudio: false},
      },
    });
    return finished;
  }, exporterName);
  // RendererResult: 0 success, 1 error, 2 aborted.
  if (result !== 0) throw new Error(`The renderer finished with result ${result}.`);
  console.log(`Rendered in ${((Date.now() - started) / 1000).toFixed(1)} s.`);

  if (!existsSync(file)) throw new Error(`The exporter wrote no file at ${file}.`);

  const input = new Input({
    source: new BufferSource(readFileSync(file)),
    formats: ALL_FORMATS,
  });
  const video = await input.getPrimaryVideoTrack();
  const duration = await input.computeDuration();
  const audio = await input.getAudioTracks();
  const found = {
    width: video?.displayWidth,
    height: video?.displayHeight,
    codec: video?.codec,
  };
  console.log(
    `${file}: ${found.width}×${found.height} ${found.codec}, ` +
      `${duration.toFixed(2)} s, ${audio.length} audio track(s)`,
  );
  for (const key of Object.keys(expected)) {
    if (found[key] !== expected[key]) {
      throw new Error(`Expected ${key} ${expected[key]}, found ${found[key]}.`);
    }
  }
  if (audio.length > 0) throw new Error('Expected no audio track.');
  if (duration >= maxSeconds) {
    throw new Error(`Expected under ${maxSeconds} s, found ${duration.toFixed(2)} s.`);
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
process.exit(exitCode);
