# AGENTS.md

Guide for anyone, human or agent, continuing this site. Read this before adding a figure or a category.

## What this is

A single page of interactive isometric line drawings ("figures"), grouped into categories shown as tabs. Each figure is a plate you can operate. Everything is plain SVG and vanilla JavaScript with no dependencies, built into one self-contained `index.html`.

| Tab | File | Figures | Character |
|---|---|---|---|
| Musical devices | `music.js` | 10 | playable instruments, synthesised sound |
| Electronics | `boards.js` | 10 | dev boards that boot, blink and read pins |
| Interface | `ui.js` | 2 | app screens pulled apart into layers |
| Mechanisms | `mechanisms.js` | 9 | gears, cams, escapements on a timeline scrubber |
| Lab bench | `bench.js` | 10 | instruments joined by cables between plates |
| Teardowns | `teardowns.js` | 9 | products exploded along one axis |
| Desk machines | `desk.js` | 9 | typewriter, register, rotary phone, with sound |
| Networks & systems | `systems.js` | 9 | rack, request flows, RAID, queues |
| Home & kitchen | `home.js` | 10 | appliances running a physical model |
| Maps & wayfinding | `maps.js` | 10 | stacked floors and routes with moving markers |

The drawing method comes from the iso-figure skill (github.com/MrBongoC/ai-iso-skill, MIT). This project's extended copy of that skill is at `.claude/skills/iso-figure/SKILL.md`. **Load it before drawing anything**; it holds the drawing rules, the parts list and the verification checklist. This file covers the project around it.

## Layout

```
index.html                 generated. Never edit by hand.
build.py                   python3 -I build.py  →  writes index.html, syncs and packs the skill
tools/smoke.js             node tools/smoke.js src/<file>.js  →  browser-free check of a category file
src/shell.html             page chrome: palette, CSS, header, tabs, footer, page wiring
src/iso.js                 kernel, Scene builder with depth sorting, parts library, Sound, figure runtime
src/export.js              export menu: still SVG, interactive SVG, video
src/<category>.js          one file per category (tab); listed in ALL in build.py, in tab order
.claude/skills/iso-figure/ the skill, plus kit/ (a copy of the runtime for starting elsewhere)
```

There is no package manager, bundler or test runner. `build.py` inlines the files in `src/` into the shell in a fixed order: `iso.js`, then each category file, then `export.js`.

## Commands

```
python3 -I build.py                                   build
node --check src/<file>.js                            syntax check a source file
node tools/smoke.js src/<file>.js                     draw, press and save/load every figure in a file, no browser
python3 -m http.server 8032 --bind 127.0.0.1          preview at http://127.0.0.1:8032/
```

The page also works opened straight from disk.

## The skill, its global install and its download

- The skill lives in this repository at `.claude/skills/iso-figure/`. That folder is the single source.
- The global install, `~/.claude/skills/iso-figure`, is a symbolic link to it, so an edit here is live everywhere at once. If this repository moves, re-create the link.
- The "skill" link in the page header downloads `iso-figure.skill`, a zip of that folder that `build.py` packs and embeds in `index.html` on every build. **After changing the skill, rebuild**, or the download stays on the previous version.
- `build.py` also copies `src/iso.js`, `src/export.js`, `src/shell.html` and `tools/smoke.js` into the skill's `kit/`, so a project started from the skill gets the current runtime. Never edit the kit's copies; edit `src/` and build.
- When the runtime gains a feature a figure author can use, document it in `SKILL.md` in the same change.

## Adding a figure to an existing category

1. Open the category file and copy the nearest existing figure as a starting point.
2. Add one `BOARDS.push({...})` with a unique `slug`. Order in the file is order on the page.
3. Run the smoke test on the file, build, then verify in a browser (below).

## Adding a category

1. Create `src/<name>.js`. Start it with `category('<id>', '<Tab label>')` (add `{ sound: true }` if its figures make sound), then push figures with `cat: '<id>'`.
2. Wrap the file in `(() => { ... })();` so its names cannot clash with another file's.
3. Add the file name to `ALL` in `build.py`. That order is the tab order. A file that is missing or does not parse is skipped with a warning.
4. Build. The tab, the index links, lazy mounting and the address hash all follow automatically.

Shared helpers that more than one category needs belong in `src/iso.js`, not in a category file.

## House style (in addition to the skill)

- **Units are millimetres.** Use real outline dimensions and pitches where the object has them. State plainly when positions are from memory rather than a drawing.
- **Detail is welcome.** The skill's "3–8 boxes" is a starting sketch, not a cap; figures here run to hundreds of parts. Detail must be linework and repetition, never colour or shading.
- **One near-white means "on".** Lit lamps, pressed parts, selected controls, display text. Pale plastic uses the muted `lt` tone so it cannot be mistaken for lit.
- **No logos or trademarked marks.** Product names as plain text; third-party logos become neutral tiles.
- **Every figure does something real** and its readout (bottom right) changes on every interaction: terse, lowercase, dot-separated.
- **Every figure can be reopened from a link.** Firmware provides `save()` and `load(o)`; `load` treats its input as hostile (it comes from the address).
- **Motion is a function of state.** Mechanisms take a `timeline()` and place parts with `ui.move` / `ui.turn` from the phase; nothing accumulates.
- **Instruments connect through ports**, not through code that reaches into another figure.
- **Settings are not parts.** Anything that adjusts the drawing rather than the object (layer spacing, view direction) goes in `controls` as sliders in the plate's corner. Parts drawn in the scene must not move when the view changes.
- **Frames do not resize, and fit one screen.** A figure that can be turned sets `poses` and `square: true` so the plate keeps one size. Every stage is capped at 0.68 of its width (`MAX_ASPECT`), and figures with explode or floor sliders re-fit their view as the slider moves. Zoom, not height, is how a reader gets close.
- **Ornament never takes taps.** Decoration drawn over or near pressable parts gets `cls: 'deco'`.
- **Exports hold the drawing only.** No captions, readout or controls. Do not add plate furniture to `export.js`.
- **Sound is synthesised** in the browser from the `Sound` module, started inside a user gesture, and every looping figure provides `stop()`.
- **Dark is the default theme;** light exists and must keep working. Colours only through the custom properties in `src/shell.html`.
- **Comments** say what a block is for or why, in plain words. No history, no notes to self.
- **Security:** all markup is static text from these files. Anything typed by a reader is written with `textContent`, never parsed as markup. No external scripts, fonts or requests.

## Verify before saying it works

Use a real browser, not reasoning. For every figure touched:

0. `node tools/smoke.js` passes for the file.
1. No console errors (a 404 for `favicon.ico` is expected and harmless).
2. Hit-test audit: for each `.press` part, `document.elementFromPoint` at the centre of its top face resolves to that part's `data-k`. White piano-style keys are tested near their front edge.
3. Drive it with pointer events (mouse and touch types) and its keys; read the readout back.
4. Every plate fits a 1280×800 window. For turnable figures: every pose stays inside the frame and the frame size does not change. For explode or floor sliders: the drawing fills the stage at both ends of the slider.
5. Sound figures: after one genuine click (audio is blocked until then), the analyser shows a non-zero signal. Leaving the tab silences it.
6. Exports: the still SVG parses and renders; the interactive SVG runs when loaded on its own and responds; the video opens and its frames differ.
7. Full screen: the plate fills the browser window (not the browser's own full-screen mode) with the drawing large, `←` `→` step through the tab, zoom still works, `Esc` returns to the same figure on the page.
8. Links: change the figure, copy the address, reload it, and the figure comes back as left. A malformed link changes nothing.
9. Cables: an output joins an input on another plate, the reading follows, and tapping a joined port pulls the lead.
10. Look at a screenshot. Labels hidden behind tall parts are the commonest flaw.

Report what was checked and what was not. If audio was only measured, not listened to, say so.

## Known limits

- Pin-level targets follow the real 2.54 mm pitch, so on a phone they are too small to tap without zooming.
- The first note after loading can be clipped while the browser starts audio.
- Video export redraws the SVG onto a canvas each frame; frame rate depends on the machine. MP4 needs a browser that records H.264, otherwise the menu offers WebM.
- An interactive SVG works when opened in a browser tab. Embedded as an image it is static, because browsers do not run scripts in images.

## Ideas not yet built

- Cables are not saved in a link, and do not appear in exports (they hang between plates, outside any one drawing).
- A lead can only join two plates in the same tab.
- The seven newer categories were built in bulk by separate agents, then hit-tested, exported and spot-checked by eye in a browser; not every figure has had a close visual review. Look for labels hidden behind tall parts when touching one.
- Possible further categories: vehicles and engines, optics and cameras, textile and print machinery, weather and field instruments, games and puzzles.
