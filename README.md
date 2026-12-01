<div align="center">

# Isometric Figures

A Claude Code skill that draws isometric line art you can operate, and the 88 figures made with it.

The drawing method comes from the [iso-figure skill by Tolga Cohce](https://github.com/MrBongoC/ai-iso-skill).

[![Live site](https://img.shields.io/website?url=https%3A%2F%2Fisofigures.vercel.app&label=live%20site&style=for-the-badge)](https://isofigures.vercel.app)
[![Watch the reel](https://img.shields.io/badge/YouTube-watch%20the%20reel-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://www.youtube.com/watch?v=OrmhkWGjLEg)
[![Stars](https://img.shields.io/github/stars/hckmstrrahul/iso-figures?style=for-the-badge)](https://github.com/hckmstrrahul/iso-figures/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/hckmstrrahul/iso-figures?style=for-the-badge)](https://github.com/hckmstrrahul/iso-figures/commits/main)

**[Try all 88 figures → isofigures.vercel.app](https://isofigures.vercel.app)** · **[Watch the 1-minute reel on YouTube](https://www.youtube.com/watch?v=OrmhkWGjLEg)**

![A fly-through of the figure grid, then a synth, kalimba, drum kit, typewriter, blender and hard disk drive being operated](docs/media/reel.gif)

</div>

## What is this?

`iso-figure` is a skill for [Claude Code](https://claude.com/claude-code). Ask for "an isometric figure of a turntable" and Claude writes a monochrome line drawing whose parts work: the record spins, the arm swings over, a groove plays.

Each figure is plain SVG and vanilla JavaScript with synthesised sound, built into one self-contained HTML file. There are no dependencies, images, fonts or network requests.

This repository holds the skill, a starter kit, and the source of a site with 88 figures made this way.

## Quick Start

You need Claude Code, Python 3 and Node.js. Nothing is installed from npm.

**1. Install the skill**

```bash
git clone https://github.com/hckmstrrahul/iso-figures.git
mkdir -p ~/.claude/skills
cp -R iso-figures/.claude/skills/iso-figure ~/.claude/skills/
```

To install it for one project instead, copy the folder into that project's `.claude/skills/`.

**2. Ask for a figure**

In an empty folder, start Claude Code and type:

```text
Make an interactive isometric figure of a desk lamp with a rocker switch and a dimmer knob.
```

Claude copies the kit into the folder, writes the figure in `src/`, builds it and checks it.

**3. Build and open it yourself**

```bash
python3 -I build.py                      # writes index.html with everything inlined
node tools/smoke.js src/<your-file>.js   # checks every figure without a browser
open index.html                          # no server needed
```

More prompts that work well:

- "An isometric figure of a cassette deck. Play, stop and rewind should work and the reels should turn."
- "Explode this phone into layers with a slider, and name each layer when I press it."
- "Add a Geneva drive to the mechanisms tab, on a timeline I can scrub."

## What a figure looks like in code

One JavaScript object: `scene()` draws it in millimetres, `run()` is its firmware.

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

Every plate then gets, with no extra code: zoom and pan, a labels toggle, full screen, keyboard shortcuts, a live readout, a shareable link to its exact state, and export as still SVG, interactive SVG or MP4.

## Examples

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

The whole library:

![A wide grid of all 88 isometric figures](docs/media/grid.jpg)

| Category | Figures | What they do |
|---|---|---|
| Musical devices | 10 | Playable instruments with synthesised sound |
| Electronics | 10 | Dev boards that boot, blink and read pins |
| Interface | 2 | App screens pulled apart into layers |
| Mechanisms | 9 | Gears, cams and escapements on a timeline you can scrub |
| Lab bench | 10 | Instruments joined by cables between plates |
| Teardowns | 9 | Products exploded along one axis |
| Desk machines | 9 | Typewriter, register, rotary phone, with sound |
| Networks & systems | 9 | Rack, request flows, RAID, queues |
| Home & kitchen | 10 | Appliances running a small physical model |
| Maps & wayfinding | 10 | Stacked floors and routes with moving markers |

## How it was made

The site was built in conversation with Claude Code. No figure was drawn by hand in a design tool.

```mermaid
graph LR
    Prompt[Your prompt] --> Skill[iso-figure skill]
    Skill --> Src[src/category.js]
    Src --> Build[build.py]
    Build --> Page[index.html]
    Src --> Smoke[tools/smoke.js]
    Page --> Browser[Checked in a browser]
    Page --> Site[isofigures.vercel.app]
```

The drawing method comes from the [iso-figure skill by Tolga Cohce](https://github.com/MrBongoC/ai-iso-skill). Its kernel projects boxes and cylinders into isometric SVG and is kept unchanged in `kit/src/iso.js`. This repository's version adds:

- a scene builder that depth-sorts parts, so a figure is a list of solids;
- the plate runtime: zoom, labels, full screen, sliders, timelines, keyboard handling;
- a sound module (tones, filtered noise, plucked strings) with no audio files;
- cables between plates, so a signal generator can feed an oscilloscope;
- export of a link, a still SVG, an interactive SVG or an MP4;
- a smoke test that runs every figure's firmware without a browser;
- a checklist Claude must complete in a real browser before calling a figure done.

Skills and tools used along the way:

| Skill or tool | Used for |
|---|---|
| `iso-figure` (this repository) | Drawing and wiring every figure |
| [Superpowers](https://github.com/obra/superpowers) brainstorming and planning skills | Shaping the design and build plan for larger pieces of work |
| Vercel plugin for Claude Code, deploy skill | Publishing the site |
| [readme-wizard](https://github.com/debs-obrien/learn-agent-skills) | Structuring this README |
| Headless Chrome and ffmpeg | Rendering the animation above, frame by frame, from the live figures |

## Project Structure

```
.claude/
  skills/
    iso-figure/          the skill
      kit/               starter project: runtime, shell, export, build script, example figure
      LICENSE-upstream   MIT licence of the skill this one extends
      SKILL.md           drawing rules, parts library, verification checklist
docs/
  media/                 images used in this README
src/
  <category>.js          one file per tab (bench, boards, desk, home, maps, mechanisms, music, systems, teardowns, ui)
  export.js              export menu: link, SVG, video
  iso.js                 kernel, scene builder, parts library, sound, figure runtime
  shell.html             page chrome and palette
tools/
  smoke.js               browser-free check of a category file
AGENTS.md                house rules for adding figures
build.py                 inlines src/ into index.html and syncs the kit
index.html               the generated site; never edited by hand
STYLE.md                 the UI style, for reuse in other projects
vercel.json              response headers for the deployed site
```

## Documentation

| Resource | Description |
|----------|-------------|
| [SKILL.md](.claude/skills/iso-figure/SKILL.md) | The full skill: figure format, parts, motion, sound, export, checklist |
| [AGENTS.md](AGENTS.md) | Rules for anyone, human or agent, adding figures or categories to this site |
| [STYLE.md](STYLE.md) | The UI style: palette tokens, type, components, and a paste-in starter page |
| [kit/src/example.js](.claude/skills/iso-figure/kit/src/example.js) | A complete example figure to copy from |
| [Live site](https://isofigures.vercel.app) | Every figure, with its own usage note under the plate |

## Contributing

New figures and fixes are welcome. Read [AGENTS.md](AGENTS.md) first, then:

1. Add or edit a figure in `src/<category>.js`. Do not edit `index.html`.
2. Run `python3 -I build.py` and `node tools/smoke.js src/<category>.js`.
3. Operate the figure in a browser, and say in the pull request what you checked.

<a href="https://github.com/hckmstrrahul/iso-figures/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=hckmstrrahul/iso-figures" alt="Contributors" />
</a>

## Credits

- **[Tolga Cohce](https://github.com/MrBongoC/ai-iso-skill)** wrote the original iso-figure skill and its isometric kernel (MIT). This project extends it; the kernel is kept verbatim.
- **UI style:** the look of the figures and the page — monochrome line drawings on captioned "Fig N" plates, in dark and light — also comes from [ai-iso-skill](https://github.com/MrBongoC/ai-iso-skill) by Tolga Cohce. [STYLE.md](STYLE.md) writes it down — palette, type, plates and pills — with a snippet for using it in any project.
- **[Superpowers](https://github.com/obra/superpowers)** by Jesse Vincent, for the brainstorming and planning skills.
- **[readme-wizard](https://github.com/debs-obrien/learn-agent-skills)** by Debbie O'Brien (MIT), for this README's structure.
- **[Claude Code](https://claude.com/claude-code)** by Anthropic wrote the code, working from the skills above.
- The music box plays Brahms' *Wiegenlied*, Op. 49 No. 4 (1868), which is in the public domain.

## License

The upstream skill and its kernel are MIT licensed; see [LICENSE-upstream](.claude/skills/iso-figure/LICENSE-upstream).
