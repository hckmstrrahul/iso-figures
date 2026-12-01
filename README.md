# Isometric Figures

**A Claude Code skill for drawing isometric line art that actually works — and the 88 figures made with it.**

Ask for "an isometric figure of a turntable" and you get a monochrome line drawing where the record spins, the arm swings over and a groove plays. Every figure is plain SVG and vanilla JavaScript, with synthesised sound, built into one self-contained HTML file.

**[Try all 88 figures → isofigures.vercel.app](https://isofigures.vercel.app)**

![A fly-through of the figure grid, then a synth, kalimba, drum kit, typewriter, blender and hard disk drive being operated](docs/media/reel.gif)

## Contents

- [What the skill makes](#what-the-skill-makes)
- [Install the skill](#install-the-skill)
- [Make your first figure](#make-your-first-figure)
- [Examples](#examples)
- [How the site was made](#how-the-site-was-made)
- [Run this repository yourself](#run-this-repository-yourself)
- [Credits](#credits)
- [Licence](#licence)

## What the skill makes

One figure is a rounded plate, captioned like a textbook figure ("Fig 12 · Turntable"), holding an isometric line drawing whose parts do something real:

- **Parts you can press.** A switch toggles, keys sound, a screen shows what you typed.
- **A live readout.** Each plate reports its own state: rpm, note and frequency, queue depth, temperature.
- **Sound with no samples.** Notes, clicks and motors are generated with the Web Audio API.
- **Plate controls for free.** Zoom and pan, a labels toggle, full screen, keyboard shortcuts.
- **Export.** Copy a link to the exact state, or download a still SVG, an interactive SVG or an MP4.
- **No dependencies.** No npm, no bundler, no images, no fonts, no network requests.

The skill's one firm rule: *the object must do something real.* If nothing on it can be pressed, the skill picks a different object.

## Install the skill

You need [Claude Code](https://claude.com/claude-code). To build and check figures you also need Python 3 and Node.js (any recent version; nothing is installed from npm).

**For yourself, in every project:**

```bash
git clone https://github.com/hckmstrrahul/iso-figures.git
mkdir -p ~/.claude/skills
cp -R iso-figures/.claude/skills/iso-figure ~/.claude/skills/
```

**For one project only** (so teammates get it with the repository):

```bash
mkdir -p .claude/skills
cp -R /path/to/iso-figures/.claude/skills/iso-figure .claude/skills/
```

Start a new Claude Code session and ask "which skills do you have?" — `iso-figure` should be in the list.

What gets installed:

| Path | What it is |
|---|---|
| `iso-figure/SKILL.md` | The drawing rules, the parts library, and the checklist Claude follows |
| `iso-figure/kit/` | A starter project: runtime (`src/iso.js`), page shell, export menu, build script, one example figure |
| `iso-figure/kit/tools/smoke.js` | A browser-free check that catches dead keys, missing ids and firmware errors |
| `iso-figure/LICENSE-upstream` | The MIT licence of the skill this one extends |

## Make your first figure

In an empty folder, start Claude Code and ask in plain words:

```text
Make an interactive isometric figure of a desk lamp with a rocker switch and a dimmer knob.
```

Claude loads the skill, copies the kit into the folder, writes the figure in `src/`, and builds it. You can also run the steps yourself:

```bash
python3 -I build.py            # writes index.html with everything inlined
node tools/smoke.js src/<your-file>.js
open index.html                # no server needed
```

A figure is one JavaScript object: a `scene()` that draws it in millimetres and a `run()` that is its firmware.

```js
category('bench', 'Bench');
BOARDS.push({
  cat: 'bench', slug: 'lamp', short: 'Lamp switch', name: 'Lamp switch',
  hint: 'Press the rocker · the lamp answers',
  keys: { l: 'sw' },                                    // keyboard key → pressable part
  scene() { const s = Scene();
    s.box(0, 0, 0, 80, 50, 12, { r: 3 });               // the base
    s.box(12, 14, 12, 22, 22, 5, { k: 'sw', cls: 'mt', r: 2 });   // k: you can press it
    s.cyl(58, 25, 12, 9, 14, { cls: 'led', id: 'lamp' });         // id: firmware can find it
    return s.html(); },
  run(ui) { const st = { on: false, n: 0 };
    return { press(k, down) { if (down) { st.on = !st.on; st.n++; } },
             tick() { ui.cls('lamp', 'on', st.on); return `${st.on ? 'on' : 'off'} · ${st.n} presses`; } }; },
});
```

Prompts that work well:

- "An isometric figure of a cassette deck. Play, stop and rewind should work and the reels should turn."
- "Explode this phone into layers with a slider, and name each layer when I press it."
- "Add a Geneva drive to the mechanisms tab, on a timeline I can scrub."

The full reference is in [`SKILL.md`](.claude/skills/iso-figure/SKILL.md).

## Examples

All of these are live at [isofigures.vercel.app](https://isofigures.vercel.app).

<table>
  <tr>
    <td><img src="docs/media/synth.jpg" alt="Desk synthesizer with a live oscilloscope"><br><sub>Desk synthesizer · the scope draws the real output</sub></td>
    <td><img src="docs/media/typewriter.jpg" alt="Portable typewriter with typed paper"><br><sub>Typewriter · type on your own keyboard</sub></td>
    <td><img src="docs/media/drum-machine.jpg" alt="Eight-step drum machine with lit pads"><br><sub>Drum machine · eight steps, four voices</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/turntable.jpg" alt="Turntable with the arm over a spinning record"><br><sub>Turntable · 33 and 45 rpm, pitch fader</sub></td>
    <td><img src="docs/media/blender.jpg" alt="Jug blender running at speed three"><br><sub>Blender · chunks disappear as it runs</sub></td>
    <td><img src="docs/media/cash-register.jpg" alt="Cash register with its drawer open"><br><sub>Cash register · rings up a total</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/esp32.jpg" alt="ESP32 dev board with an OLED showing pin states"><br><sub>ESP32 board · boots, blinks, reads pins</sub></td>
    <td><img src="docs/media/flip-clock.jpg" alt="Flip clock showing the time"><br><sub>Flip clock · keeps real time</sub></td>
    <td><img src="docs/media/music-box.jpg" alt="Music box movement with a pinned cylinder and comb"><br><sub>Music box · plays Brahms' Lullaby</sub></td>
  </tr>
</table>

The whole library, 88 figures in ten categories:

![A wide grid of all 88 isometric figures](docs/media/grid.jpg)

| Category | Figures | What they do |
|---|---|---|
| Electronics | 10 | Dev boards that boot, blink and read pins |
| Interface | 2 | App screens pulled apart into layers |
| Musical devices | 10 | Playable instruments with synthesised sound |
| Mechanisms | 9 | Gears, cams and escapements on a timeline you can scrub |
| Lab bench | 10 | Instruments joined by cables between plates |
| Teardowns | 9 | Products exploded along one axis |
| Desk machines | 9 | Typewriter, register, rotary phone, with sound |
| Networks & systems | 9 | Rack, request flows, RAID, queues |
| Home & kitchen | 10 | Appliances running a small physical model |
| Maps & wayfinding | 10 | Stacked floors and routes with moving markers |

## How the site was made

The whole site was built in conversation with Claude Code. No figure was drawn by hand in a design tool.

**The drawing method.** Everything starts from the [iso-figure skill by Tolga Cohce](https://github.com/MrBongoC/ai-iso-skill). Its kernel projects boxes and cylinders given in millimetres into isometric SVG, and is kept unchanged in `kit/src/iso.js`. This repository's copy of the skill adds to it:

- a scene builder that depth-sorts parts, so a figure is described as a list of solids;
- the plate runtime: zoom and pan, labels toggle, full screen, sliders, timelines, keyboard handling;
- a sound module (tones, filtered noise, plucked strings) with no audio files;
- cables between plates, so a signal generator can feed an oscilloscope;
- export of a link, a still SVG, an interactive SVG or an MP4;
- a smoke test that runs every figure's firmware without a browser;
- a verification checklist Claude must complete in a real browser before calling a figure done.

**The workflow for each figure.** Decide what pressing a part produces. Draw it from the parts library. Write its firmware as one state object. Build, run the smoke test, then operate it in a browser. [`AGENTS.md`](AGENTS.md) holds the house rules for anyone, human or agent, who continues the site.

**Skills and tools used along the way**

| Skill or tool | Used for |
|---|---|
| `iso-figure` (this repository) | Drawing and wiring every figure |
| [Superpowers](https://github.com/obra/superpowers) — brainstorming and plan-writing skills | Shaping the design and the build plan for larger pieces of work |
| [Vercel plugin](https://vercel.com/docs) for Claude Code — deploy skill | Publishing the site |
| Headless Chrome and ffmpeg | Rendering the animation at the top of this page, frame by frame, from the live figures |

## Run this repository yourself

```bash
git clone https://github.com/hckmstrrahul/iso-figures.git
cd iso-figures
python3 -I build.py                 # rebuilds index.html from src/
node tools/smoke.js src/music.js    # checks one category file
open index.html
```

| Path | What it holds |
|---|---|
| `index.html` | The generated site. Never edited by hand |
| `src/iso.js` | Kernel, scene builder, parts library, sound, figure runtime |
| `src/<category>.js` | One file per tab |
| `src/shell.html` | Page chrome and palette |
| `build.py` | Inlines `src/` into `index.html` and syncs the skill's kit |
| `.claude/skills/iso-figure/` | The skill |
| `AGENTS.md` | Rules for adding figures and categories |

## Credits

- **[Tolga Cohce](https://github.com/MrBongoC/ai-iso-skill)** wrote the original iso-figure skill and its isometric kernel (MIT). This project extends it; the kernel is kept verbatim.
- **[Superpowers](https://github.com/obra/superpowers)** by Jesse Vincent, for the brainstorming and planning skills.
- **[Claude Code](https://claude.com/claude-code)** by Anthropic wrote the code, working from the skills above.
- The music box plays Brahms' *Wiegenlied*, Op. 49 No. 4 (1868), which is in the public domain.

## Licence

The upstream skill and its kernel are MIT licensed; see [`LICENSE-upstream`](.claude/skills/iso-figure/LICENSE-upstream).
