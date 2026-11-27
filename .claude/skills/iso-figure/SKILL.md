---
name: iso-figure
description: Use when asked for an interactive isometric line-art figure ("Fig N" plate) of an object, device, instrument or interface breakdown: iso figure, isometric diagram, exploded UI layers, playable desk object, hero illustration with parts you can press, or when adding a figure or category to a site built from this kit.
---

# Interactive isometric figure

One self-contained HTML file. Each figure is a rounded plate captioned like a textbook figure, holding a monochrome isometric line drawing whose parts work: a switch toggles, keys sound, a screen shows what was typed.

**The object must do something real.** Decide what pressing a part produces (text, a number, a sound, a changed display) before drawing anything. If nothing can be pressed, pick a different object.

Extends the MIT-licensed iso-figure skill by Tolga Cohce (github.com/MrBongoC/ai-iso-skill); its kernel is kept verbatim in `kit/src/iso.js`.

## Start from the kit, never from a blank file

Every plate ships with zoom and pan, a labels eye, an export menu, captions and a live readout. These come from the kit's runtime, not from you. Writing a page by hand loses them.

1. **New project:** copy the *contents* of `kit/` (next to this file) into the working directory, so `build.py` and `src/` sit at its top. **Existing project** with `src/iso.js` and `build.py`: use what is there.
2. Write figures in a new `src/<category>.js`, modelled on `kit/src/example.js`. In `build.py`, put your file in `FIGURES` and take `example.js` out.
3. Build with `python3 -I build.py` (`-I` keeps Python from importing stray files in the folder). It writes one `index.html` with everything inlined.
4. Run `node tools/smoke.js src/<category>.js` until every figure passes. It needs no browser and catches missing ids, dead keys, unbalanced markup and firmware errors.
5. Verify in a browser (checklist below) before saying it works.

Never edit `index.html`; it is generated. Change `src/`, rebuild.

## What every plate has by default

| Feature | Where | Supplied by |
|---|---|---|
| `Fig N` and name | top corners | runtime, from `name` |
| Labels eye | beside the name | runtime; hides `.silk` and `.lab` |
| Full screen | beside the eye | runtime; the plate fills the browser window (never the browser's full-screen mode), the page behind stops scrolling, and the view takes the window's shape; `←` `→` step through the tab, `Esc` leaves |
| Zoom − 100% + | top right | runtime; also `+` `-` `0`, pinch, drag to pan; never double-click (it collides with pressing parts) |
| Settings sliders | top left | runtime, only if the figure sets `controls` |
| Instruction | bottom left | your `hint` |
| Live readout | bottom right | the string your `tick()` returns |
| Export menu | bottom-right corner | runtime: copy a link to this state, SVG still, SVG interactive, MP4 recording |

**Plate height is capped.** A stage is never taller than 0.68 of its width (`MAX_ASPECT` in `iso.js`), so a plate with its captions fits one screen. A tall object is drawn smaller inside a wider frame and the reader zooms in for detail; do not fight this by padding. Where you can, lay an object out wide rather than tall: put a long axis along x or y, and explode or stack along the direction that keeps the drawing low.

**Views re-fit themselves.** A figure with a slider that moves its own geometry (an explode, spreading floors) is measured once fully spread to fix the plate size; after that, each slider change re-fits the view to what is drawn, so the drawing fills the plate at every setting. This happens for any non-timeline slider; it is skipped for turnable figures (`poses`) and while the reader is zoomed in. Set `pad` for the full travel so the plate is sized for the spread state.

Exports contain the drawing only, on a plain ground. No captions, readout, sliders or buttons go into a download. To keep it that way, put settings in `controls` (HTML sliders), never as parts drawn in the scene.

## A figure definition

```js
category('bench', 'Bench');                       // once per file; add { sound: true } if it makes sound
BOARDS.push({
  cat: 'bench', slug: 'lamp', short: 'Lamp switch', name: 'Lamp switch',
  hint: 'Press the rocker · the lamp answers',    // the instruction
  aria: 'What it is and how to operate it.',
  note: '<kbd>L</kbd> or the rocker switches the lamp.',   // static HTML shown under the plate
  keys: { l: 'sw' },                              // keyboard key -> data-k of a pressable part
  scene() { const s = Scene();                    // millimetres; parts are depth-sorted for you
    s.box(0, 0, 0, 80, 50, 12, { r: 3 });
    s.box(12, 14, 12, 22, 22, 5, { k: 'sw', cls: 'mt', r: 2 });   // k: pressable
    s.cyl(58, 25, 12, 9, 14, { cls: 'led', id: 'lamp' });         // id: firmware can find it
    return s.html(); },
  run(ui) { const st = { on: false, n: 0 };       // one state object
    return { press(k, down) { if (down) { st.on = !st.on; st.n++; } },
             tick() { ui.cls('lamp', 'on', st.on); return `${st.on ? 'on' : 'off'} · ${st.n} presses`; } }; },
});
```

Optional fields: `pad: [l,t,r,b]` (room for parts that travel), `glide: true` (dragging across parts plays each), `typing: true` with `key(k)` in the firmware (figure takes text), `controls` + `get/set` (sliders), `poses` + `square: true` (figure can be turned; one framed pose per direction).

**Wrap each category file in `(() => { ... })();`.** All files share one global scope when built, so a top-level `const` in one file collides with the same name in another.

Firmware hooks: `press(k, down, now)`, `tick(now)` → readout, `move(k, [u, v])` (pointer position on a held part, 0..1), `frame()` (every animation frame), `stop()` (silence when the tab is left), `key(k)`. `now` is `performance.now()` in milliseconds. `tick` runs every 50 ms **only while the figure is on screen**, so time anything that must stay correct (a countdown, a clock) from a stored deadline, never by counting ticks.

`keys` cannot use `+`, `=`, `-` or `0`: the plate keeps those for zoom.

**Text that changes** (a display): give the text an id and the live class, then write to it. `T(4, 9, '', { cls: 'ot', id: 'disp', size: 6 })` in the scene, `ui.txt('disp', '04:59')` in `tick()`.

`ui`: `cls(id, class, on)`, `kcls(k, class, on)`, `txt(id, str)`, `attr(id, name, v)`, `id(id)`, `spin(id)` → `setRate(turnsPerSecond)`, `move(id, dx, dy, dz)`, `turn(id, deg, cx, cy)`, `frame(i, state)`, `focused()`, `svg`.

`frame(i, state)` switches to pose `i`'s frame. Pass `state` (for example the layer spacing) when a slider moves parts inside a turnable figure: whenever `state` changes, the frame keeps its size but re-centres on what is drawn now, so a collapsed stack sits in the middle instead of where the spread stack was centred.

## Motion, links and cables

**Moving parts.** `ui.move(id, dx, dy, dz)` shifts every part carrying that `id` by a 3D offset in millimetres from where it was drawn (not cumulative). `ui.turn(id, deg, cx, cy)` rotates an element inside a face's SVG about a point in that face's coordinates: wrap what turns in `<g data-id="gear">…</g>` within a `top`/`front`/`side` string. Compute positions from state in `tick()`; never accumulate.

**Timeline.** A figure whose point is motion sets `controls: [timeline({ period: 4, label: 'Cycle' })]` and keeps a phase `t` in 0..1 through `get('t')` / `set('t', v)`. The plate adds a scrubber with a play button; it plays by itself until dragged. Draw everything as a function of `t`.

**State in the link.** Every firmware provides `save()` → a small plain object (under 900 characters as JSON) and `load(o)`. `load` receives untrusted input from the address: check every field's type, clamp numbers, match strings against a whitelist, ignore the rest, and never throw. Slider values and the labels eye are saved by the plate already; do not repeat them.

```js
save: () => ({ on: st.on, n: st.n }),
load(o) { if (typeof o.on === 'boolean') st.on = o.on; if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 9999); },
```

**Cables between plates.** A part drawn with `port: 'name'` (or the `jack(s, 'name', cx, cy, z, { label })` helper) is a socket. The reader taps one port, then another on any plate in the same tab, and a lead joins them. The firmware declares `ports: { out1: { dir: 'out', label: 'OUT', read: now => volts }, ch1: { dir: 'in', label: 'CH1' } }` and, if it has inputs, `plug(name, source)`: `source` is `{ read(now), label, from }` when connected and `null` when pulled. Sample `source.read(now)` in `tick()`. An output joins only to an input.

## Drawing

Axes: +x runs down-right, +y down-left, +z up. The viewer sees the top, the `y = max` face (left) and the `x = max` face (right). Put the face that matters on one of those.

**Everything is a flat 2D shape placed on a plane.** Never type skewed coordinates. Use the parts.

Face-local coordinates, for the `top` / `front` / `side` SVG of a box at `(x,y,z)` size `(w,d,h)`: the origin is that face's top-left corner as you see it. `top`: +x along `w`, +y along `d`. `front`: +x along `w`, +y down the height. `side`: +x runs from the near edge to the far edge along `d`, +y down the height. Text `y` is the baseline.


| Call | Makes |
|---|---|
| `s.box(x,y,z,w,d,h,{cls,r,k,id,top,front,side})` | a box; `top/front/side` are SVG drawn flat on that face, in its local mm |
| `s.cyl(cx,cy,z,r,h,{top,wall})`, `s.cylX`, `s.cylY` | upright and lying cylinders |
| `s.flat(x,y,z,w,d,svg)`, `s.text(x,y,z,str,{size,anchor})` | flat detail and silk labels on the ground plane at height z |
| `s.chip`, `s.diamond` | ICs, square or turned 45° |
| `s.extrude(x,y,z,w,d,h,path)` | a flat outline given thickness |
| `slabSvg(O,U,V,N,x,y,w,h,r,d,{at,face,cls})` | a rounded-corner panel `d` thick on any plane, going back along `N` (a phone, tablet, base plate); corners stay round and edges straight from every direction |
| `s.band(cx,cy,z,R)` | a hoop round a cylinder |
| `s.raw(bounds, svg, opts)` | anything else; give it a 3D bounding box so it sorts |
| `plane(O,U,V)`, `TOP`, `FRONT`, `SIDE` | the kernel, for custom planes |
| `T(x,y,str,{size,anchor,cls,id})` | text inside a face's SVG |

Also in `iso.js`: `maleHeader`, `socket`, `padPin`, `legRow`, `tact`, `led`, `smds`, `fpc`, `plugX/W/Y`, `wire`, `fanSvg`, connector faces (`usbCFace`, `hdmiFace`, `rj45Face` …), `hole(x,y,r)`, `slot(x,y,w,h,r)`, and small helpers `clamp(v,a,b)`, `two(n)` (zero-pad), `bits(v,n)`, `n3(v)`, `rng(seed)`.

Classes on a part set its tone: default (body), `dk` (dark plastic), `mt` (metal), `lt` (pale part), `chip`, `led` (+`on`), `wood`, `deco` (ornament that must not take taps). A part with `k` gets `.press`, sinks when held, and reports to `press()`; toggle `sel` on it with `ui.kcls(k, 'sel', on)` to outline it as selected.

Classes for shapes inside a face: `detail` (faint line), `lead` and `trace` (stronger lines), `slot` and `glass` (dark recess or screen), `padf` (metal fill), `hit` (invisible rect that enlarges a tap target), `dot`. Classes for text, via `T(..., { cls })`: `silk` (default; a label, hidden by the labels eye), `mark` (a legend that must stay, such as the caption on a button), `ot` (lit display text).

## Look

- Two greys for linework, one near-white `--live` reserved for whatever is on: lit lamp, pressed key, selected button, display text. No hue, gradients or shadows.
- Hairlines via `vector-effect:non-scaling-stroke` (already in the CSS). Faces are opaque; that is what hides what is behind.
- Texture from repetition (vents, grids, ribs, grain lines), not shading.
- Real dimensions in millimetres where the object has them; say so when positions are approximate.
- Readout: terse, lowercase, dot-separated, changing on every interaction. The caption under a drawing has a fixed height (the instruction on one line, the readout on at most two), so the drawing never moves when the readout changes; anything longer is cut, with the full text on hover. Aim for under about 110 characters.
- No real company logos or trademarked marks. Plain text names, neutral tiles or invented glyphs.
- Dark and light palettes both exist as custom properties; do not hard-code colours.

## Interface breakdowns

A screen is a stack of flat layers on a plane, pushed apart along its normal. The helpers for this (`layerStack`, `stackBody`, `stackState`, `stackPoses`, `STACK_CONTROLS`) are not in the kit; they live in `src/ui.js` of the reference site, so work in that project or copy that file's helper section. Layers that sit on a pale surface carry their own strip of it so they stay legible when pulled away. Controls on the layers must still work.

- **The last layer is the device.** The layers lift off a real body, not an empty box. For a phone screen pass `body: 'phone'` to `layerStack`: a phone slab with a display inset, a camera pill, and side buttons that stand proud of the edge. For a sheet, panel or web view, leave it out to get a plain base. Set the body's thickness `d`, its margin `m` around the screen and the radius `r` to the screen's own corners.
- **Rounded panels are slabs, never rounded boxes.** `boxSvg` rounds each face's rectangle on its own, so a thin box with a corner radius grows bulges on its top and rolled ends on its sides. A rounded panel is `slabSvg`: the rounded outline drawn in its own plane, its thickness drawn as the outline of that shape swept backwards.
- **A conversation is drawn as one.** Sending moves the draft into the thread as a bubble on the right, rounded except for the corner by the sender. The assistant shows a working state ("thinking about your request · 3s"), Send becomes a stop button until it answers, the empty state (greeting, prompts) gives way once there is a message, and older messages scroll off the top. Lay messages out from the bottom with fixed slots in the scene, and write every string with `textContent`. Canned replies are fine; say so in the note.
- **A slider that collapses the stack keeps it centred.** Call `ui.frame(view, gap)` so the fixed-size frame re-centres as the layers close up.

## Sound

`iso.js` has a `Sound` module; it creates the `AudioContext` inside the first press. Declare the category with `{ sound: true }` (that shows the mute button and puts sound into video exports), then call `Sound.tone({ f, d, g, type, to })` for a decaying note, `Sound.noise({ f, d, g, type })` for a burst, `Sound.pluck(f)` for a string; `hz(midi)` and `noteName(midi)` convert notes. For held notes build oscillators on `Sound.get()` into `Sound.out()`. Synthesise; no samples. Schedule loops on the audio clock from `tick()`, a little ahead, and provide `stop()`.

## Verify before claiming it works

Load the built page in a browser and check, with real output:

0. `node tools/smoke.js` passes for the file.
1. No console errors; every category tab mounts its figures.
2. **Hit-test audit:** for every `.press` part, the element at the centre of its top face resolves back to that part's `data-k`. Fix any that are covered (reorder, move, or mark the cover `deco`).
3. Drive the firmware with pointer events through `elementFromPoint`, and with keys; read the readout back.
4. Nothing is clipped; nearer parts cover farther ones; each plate fits one window (about 1280×800) and the drawing fills most of its stage.
5. Open the export menu: the still SVG parses and renders, the interactive SVG runs when opened on its own, the video opens.
6. Screenshot one interacted state and look at it.

## Common mistakes

| Mistake | Instead |
|---|---|
| Hand-writing a page, or copying only the kernel | Copy the kit; the plate features live in its runtime |
| Drawing a slider or button for a setting into the scene | `controls`, so it stays out of exports and does not move with the view |
| Ornament drawn over a pressable part steals its taps | give it `cls: 'deco'` |
| Typing point lists for a slanted face | `plane()` / `TOP` / `FRONT` / `SIDE` |
| A figure that only animates | make a part produce output |
| Button captions vanish when labels are hidden | caption text gets `cls: 'mark'`, not the default `silk` |
| A countdown that drifts or stalls off screen | compute from a stored deadline |
| Using `--live` white for decoration | reserve it for what is on |
| Editing `index.html` | edit `src/`, run `build.py` |
| A thin rounded body (phone, base under layers) drawn with `boxSvg` and a radius | `slabSvg`; a radius on a box rounds each face separately and bulges |
| A tall stack or explode leaves the drawing tiny | lay it out wider, or explode a shorter distance; the plate height is capped |
| A tall part drawn in front of a pressable one hides it | the viewer looks along (1,1,1): a point at `(x,y)` and height `z` is covered by any part whose footprint contains `(x+t, y+t)` and whose top is at least `z+t`. Keep tall parts to the far side (small x and y) or away from the diagonal |
| Top-level names clash between category files | wrap the file in an IIFE |
| `load()` trusts the address | validate every field; clamp and whitelist |
