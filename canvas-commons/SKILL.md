---
name: canvas-commons
description: Build, render and review explainer animations with Canvas Commons (the community fork of Motion Canvas, @canvas-commons/* 0.4.x) as code — scaffold a project without npx, write TSX scenes, render an MP4 headlessly with the WebCodecs exporter, check frames without ffmpeg, export sharp looping GIFs, and embed them in a Confluence page. Use when asked to animate a diagram, pipeline, flowchart or process, make an explainer video, MP4 or GIF from code, put an animation on a Confluence or wiki page, work on a Canvas Commons or Motion Canvas project, or when a Canvas Commons typecheck, render or layout fails.
---

# Canvas Commons

Canvas Commons 0.4 is a fork of Motion Canvas. Most Motion Canvas knowledge
transfers, but a few names differ and the render path changed. This skill holds
the working scaffold, the differences that cost time, and scripts that render
and review a film without a person at the editor.

Bundled files:

| Path | Open when you need to... |
|------|--------------------------|
| `templates/` | start a project: copy it whole, it typechecks and renders as is |
| `templates/src/theme.tsx` | reuse `Box`, `Arrow`, `Title`, `Caption`, `say`, `reveal`, `Tick`, `Cross`, `Person` |
| `scripts/render.mjs` | render `output/<project>.mp4` headlessly and verify it |
| `scripts/frames.mjs` | draw contact sheets of chosen moments to review layout |
| `scripts/gif.mjs` | turn an MP4 into a looping GIF (calls `makegif.py`) |
| `scripts/makegif.py` | encode PNG frames with an exact palette; read it if a GIF shows colour artefacts |

## 1. Scaffold

`npx`/`npm init @canvas-commons` may be refused. Copy the template instead:

```bash
export PATH=~/.nvm/versions/node/v24.14.1/bin:$PATH   # Node >= 20.19
SKILL=~/.claude/skills/canvas-commons
mkdir -p <dir>/scripts
command cp -r $SKILL/templates/. <dir>/
command cp $SKILL/scripts/render.mjs <dir>/scripts/
cd <dir> && npm install && npm run typecheck && npm run render
```

- Use `command cp`: the shell aliases `cp` to `cp -i`, which hangs on overwrite.
- Run a real `npm install`. A symlinked `node_modules` from another project
  trips Vite's `server.fs.allow` and the editor logs 403s.
- The project name comes from the project file's base name:
  `src/project.ts` renders to `output/project.mp4`. Rename the file, then
  update `vite.config.ts` and rename `src/project.meta` to match.
- `npm start` serves the editor at http://localhost:9000/. The editor rewrites
  `*.meta` files on save, so expect diffs there.

## 2. Write scenes

Follow the template's shape: build the whole frame up front with every node at
`opacity={0}`, then reveal it beat by beat with `all`, `sequence`, `chain`,
`delay` and `waitFor`.

| Do | Not | Why |
|----|-----|-----|
| `anchor` | `offset` | `offset` gives TS2322 in 0.4 |
| `import x from './scenes/x?scene'` | a plain import | `makeProject` needs the `?scene` suffix |
| `"skipLibCheck": true` in `tsconfig.json` | dropping it | duplicate DOM/WebCodecs typings give TS1203, TS2374, TS2300, TS2717 |
| `arr[arr.length - 1]` | `arr.at(-1)` | TS2339 under the project lib |
| `createRef`, `createRefArray`, `createRefMap`, `makeRef(obj, key)` | hand-built arrays of refs | one ref prop fills an array |
| `yield* fadeTransition(0.5)` first in every scene after the first | a hard cut | also `slideTransition`, `zoomInTransition`, `zoomOutTransition`, `waitTransition` |

Layout rules that kept boxes and arrows aligned:

- Give a layout box a fixed `height`, and derive connector points from it
  (`y ± height / 2`), so arrows meet box edges. Without it the box shrinks to
  its text and leaves gaps.
- Mark free-drawn children inside a layout node `layout={false}`.
- Give `Txt` a `width` and `textWrap`. A long hyphenated name breaks at its
  hyphens, so put it on its own line as a monospace `detail`.
- Start an `Arrow` at `end={0}` and animate `end` to 1.
- Lead human, ok and fail boxes with an icon, so viewers do not rely on colour.
- Keep every on-screen string in `src/labels.ts`. Keep version numbers out of
  labels, so a release does not force a re-render.
- Keep step numbers out of scene titles. Each clip usually ends up beside its
  own doc section, where "3 ·" means nothing and goes stale on reorder.

## 3. Render

```bash
npm run render                    # or MAX_SECONDS=120 npm run render
```

`scripts/render.mjs` starts Vite, opens the editor in headless Google Chrome,
calls `renderer.render()` with the WebCodecs exporter, and checks the MP4 with
mediabunny: 1920×1080, `avc`, no audio, shorter than `MAX_SECONDS` (default 90).
It exits non-zero on any failure. Expect about 5 s of render time per 15 s of film.

- Use Google Chrome, not Chromium: Chromium lacks the H.264 encoder. Set
  `CHROME_PATH` if Chrome is not at Playwright's default location.
- Ignore "ResizeObserver loop completed with undelivered notifications".
- The FFmpeg exporter is deprecated, and ffmpeg/ffprobe may be absent: verify
  with mediabunny, as the script does.
- Renderer results: 0 success, 1 error, 2 aborted.
- One video per scene (for example one per doc section): wrap each scene in its
  own `makeProject` file, give each a copy of the `.meta` (without one the
  plugin writes `{version:0}`, which has no exporter settings), and pass
  `canvasCommons({project: ['./src/project.ts', './src/sections/*.ts']})`; the
  plugin expands globs. The editor then serves each project at `/<dir>/<name>`
  (for example `/src/sections/intro`), not at `/`. Loop over those routes in
  the render script, one page per project, closing each page after. A
  standalone scene's `fadeTransition` fades in from the background, so scenes
  need no change. Worked example: `eks-upgrade-action/docs/animation`.

## 4. Review frames

```bash
node $SKILL/scripts/frames.mjs output/project.mp4 <outdir> 1,3.5,5,7
```

It writes `<outdir>/sheet-NN.png`, four time-stamped tiles per sheet, using the
project's `playwright-core`. Read the PNGs and check, at each beat:

- [ ] Connectors touch box edges; no gaps or overlaps.
- [ ] No text clips, overflows its box, or wraps mid-word.
- [ ] Captions match the step on screen.
- [ ] Nothing important sits under the caption bar.
- [ ] The final frame holds long enough to read.

Pick times just after each `reveal` finishes and just before each scene ends.

## 5. Export a looping GIF

Confluence, Jira and GitHub READMEs do not autoplay or loop an MP4: viewers
must click play. A GIF autoplays and loops everywhere.

```bash
node $SKILL/scripts/gif.mjs output/<name>.mp4 <out.gif>          # 1520 px, 12 fps, 2 s hold
node $SKILL/scripts/gif.mjs output/<name>.mp4 <out.gif> 760 12 2  # width fps hold_s
```

- Render at 2× the display width (1520 for a 760 px page column) and let the
  page scale it down. A 1× GIF looks soft on hi-DPI screens. Cost: about
  3.4× the bytes (six section clips went from 1.35 MB to 4.6 MB).
- Needs `uv` on PATH. System `python3` may lack numpy, so do not call
  `makegif.py` with it.
- Do not swap in Pillow's own `quantize(palette=...)`: it collapses near greys
  and draws pale boxes behind text. `makegif.py` explains why.
- Check a GIF with Pillow's `n_frames`, not the frame count you dumped. Pillow
  merges identical frames, so `seek(n)` past the end raises `EOFError`.

## 6. Embed in Confluence

Publish through [confluence-api](../confluence-api/SKILL.md); it needs sign-off.

1. Upload each GIF as an attachment: `POST /rest/api/content/{id}/child/attachment`.
   To replace one, post a new version to `.../child/attachment/{attId}/data`,
   so existing embeds keep working. Both need `X-Atlassian-Token: nocheck`.
2. Embed it at the page-column width, centred:

   ```xml
   <ac:image ac:align="center" ac:layout="center" ac:original-height="855" ac:original-width="1520"
             ac:custom-width="true" ac:width="760"><ri:attachment ri:filename="intro.gif" /></ac:image>
   ```

   Without `ac:custom-width` and `ac:width` a 1520 px image overflows the page.
3. Re-read the body before editing it. Confluence adds `ri:version-at-save` to
   saved embeds; drop it when rewriting a tag, or the embed pins the old
   attachment version.
4. Back up the storage body to a file before the `PUT`, and verify after:
   `/api/v2/pages/{id}?body-format=atlas_doc_format` shows each `mediaSingle`
   with `width: 760, widthType: pixel`.

## Before handing over

- [ ] `npm run typecheck` passes.
- [ ] `npm run render` exits 0 and prints the expected duration.
- [ ] Contact sheets reviewed for every scene.
- [ ] Words changed only in `src/labels.ts`.
- [ ] For a page: GIFs at 2× width, embedded at 1× with `ac:width`, and the
      published page re-read to confirm it.
