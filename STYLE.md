# UI style

The look of [isofigures.vercel.app](https://isofigures.vercel.app), written down so it can be reused in any project: a monochrome, monospaced, hairline style with captioned plates. It comes from the [iso-figure skill by Tolga Cohce](https://github.com/MrBongoC/ai-iso-skill).

The source of truth is [`src/shell.html`](src/shell.html). If this file and the shell disagree, the shell is right.

## Rules

1. **One hue.** Everything is a grey. There is no accent colour; emphasis comes from brightness.
2. **One "on" colour.** `--live` (near-white in dark, near-black in light) is reserved for whatever is switched on, selected or sounding. Nothing idle uses it.
3. **Every colour is a custom property.** No literal colours in components. Light theme is the same properties with other values, switched by `data-theme="light"` on `<html>`.
4. **One type size.** Monospace, 13px, regular weight. Hierarchy comes from colour (`--ink` → `--ink-hi`), uppercase and letter-spacing, never from size or bold.
5. **Hairlines.** Borders and strokes are 1px. Drawing strokes use `vector-effect: non-scaling-stroke` so they stay 1px at any zoom.
6. **No decoration.** No shadows, gradients, images or web fonts. Depth is shown by slightly different fills.

## Palette

Page and text:

| Token | Dark | Light | Used for |
|---|---|---|---|
| `--bg` | `#0c0d0e` | `#e9eaea` | Page background |
| `--panel` | `#141516` | `#f6f6f5` | Plate (card) background |
| `--edge` | `#222426` | `#d6d8d8` | Borders, rules, pill outlines |
| `--ink` | `#868b8f` | `#6a6f73` | Body text, labels |
| `--ink-hi` | `#e6e8e9` | `#16181a` | Headings, values, hovered or selected text |
| `--live` | `#f4f5f5` | `#0c0d0e` | The one "on" colour |

Drawing:

| Token | Dark | Light | Used for |
|---|---|---|---|
| `--line` | `#3d4144` | `#8e9397` | Main strokes; border of the active plate |
| `--detail` | `#2b2e30` | `#c3c6c8` | Fainter inner lines: grain, rings, slots |
| `--body` | `#17181a` | `#ececeb` | Side faces of solids |
| `--deck` | `#1b1d1f` | `#f3f3f2` | Top faces; hover background of small buttons |
| `--glass` | `#0b0c0c` | `#dcdfdf` | Screens, holes, dark parts |
| `--kn` / `--kn-line` | `#24272a` / `#565b5f` | `#ffffff` / `#7b8084` | Keys, pads, knobs |
| `--ko` / `--ko-line` | `#4b4f53` / `#858a8e` | `#c4c7c9` / `#6a6f73` | Light-coloured parts |
| `--lv1` / `--lv2` | `#5b5f62` / `#a4a8ab` | `#b9bcbe` / `#6f7376` | Two mid greys for levels and fills |
| `--wk`, `--wk-line`, `--wk-ink`, `--wk-ink2`, `--wk-rule` | `#cfd3d5`, `#5a5f63`, `#16181a`, `#575c60`, `#a9adb0` | `#ffffff`, `#7b8084`, `#16181a`, `#6a6f73`, `#c3c6c8` | White keys and paper, with the ink and rules drawn on them |

## Type

```css
--mono: ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace;
--sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, "Helvetica Neue", sans-serif;
```

| Role | Style |
|---|---|
| Body | `--mono`, 13px, `--ink`, line-height 1.6, at most 72ch wide |
| Title, tabs, captions | Same size, uppercase, `letter-spacing: .14em`; title in `--ink-hi` |
| Values and readouts | `--ink-hi`, not uppercase, `letter-spacing: .05em` |
| Keyboard keys | `--ink-hi`, 1px `--edge` border, radius 4px, padding `0 4px` |

## Layout

- One column, `max-width: 900px`, centred. Page padding 28px top, 80px bottom, 16px sides.
- 44px between the main blocks, 84px between plates, 14px inside the header.
- Radii: 22px for plates, 999px for pills, 4px for keys.

## Components

**Plate** — the card every figure sits on.

```css
figure { background: var(--panel); border: 1px solid var(--edge); border-radius: 22px; padding: 22px 26px; transition: border-color 160ms; }
.active figure { border-color: var(--line); }   /* the plate that has keyboard focus */
```

**Caption** — a row above and below the drawing: label on the left, value on the right.

```css
.cap { display: flex; justify-content: space-between; gap: 4px 18px; text-transform: uppercase; letter-spacing: .14em; }
.cap .hi { color: var(--ink-hi); text-transform: none; letter-spacing: .05em; }
```

**Pill** — every button and index link. Icon-only pills use a 15px stroked icon in `currentColor`.

```css
.pill { font: inherit; color: var(--ink); background: none; border: 1px solid var(--edge); border-radius: 999px; padding: 3px 10px; cursor: pointer; }
.pill:hover, .pill:focus-visible { color: var(--ink-hi); border-color: var(--line); outline: none; }
.pill.icon { padding: 5px 7px; }
.pill.icon svg { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
```

**Tabs** — text only, with a 2px `--live` underline on the selected one.

```css
.tabs { display: flex; flex-wrap: wrap; border-bottom: 1px solid var(--edge); }
.tabs button { font: inherit; letter-spacing: .14em; text-transform: uppercase; color: var(--ink); background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 16px 10px 0; margin-right: 18px; }
.tabs button[aria-selected="true"] { color: var(--ink-hi); border-bottom-color: var(--live); }
```

**Links** — `--ink-hi` text, no underline, a 1px `--line` bottom border that turns `--live` on hover.

## Use it in any project

Paste this into a page. It is the whole base: tokens, both themes, type, a plate, a caption and a pill.

```html
<!doctype html>
<html lang="en" data-theme="dark">
<meta charset="utf-8">
<style>
  :root {
    color-scheme: dark;
    --bg:#0c0d0e; --panel:#141516; --edge:#222426; --line:#3d4144;
    --ink:#868b8f; --ink-hi:#e6e8e9; --live:#f4f5f5;
    --mono:ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace;
  }
  :root[data-theme="light"] {
    color-scheme: light;
    --bg:#e9eaea; --panel:#f6f6f5; --edge:#d6d8d8; --line:#8e9397;
    --ink:#6a6f73; --ink-hi:#16181a; --live:#0c0d0e;
  }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family:var(--mono); font-size:13px; padding:28px 16px 80px; }
  main { max-width:900px; margin-inline:auto; display:grid; gap:44px; }
  h1 { margin:0; font-size:13px; font-weight:400; color:var(--ink-hi); letter-spacing:.14em; text-transform:uppercase; }
  p { margin:0; max-width:72ch; line-height:1.6; }
  figure { margin:0; background:var(--panel); border:1px solid var(--edge); border-radius:22px; padding:22px 26px; display:grid; gap:6px; }
  .cap { display:flex; justify-content:space-between; gap:4px 18px; text-transform:uppercase; letter-spacing:.14em; }
  .cap .hi { color:var(--ink-hi); text-transform:none; letter-spacing:.05em; }
  .pill { font:inherit; color:var(--ink); background:none; border:1px solid var(--edge); border-radius:999px; padding:3px 10px; cursor:pointer; }
  .pill:hover, .pill:focus-visible { color:var(--ink-hi); border-color:var(--line); outline:none; }
</style>
<main>
  <h1>Project name</h1>
  <p>One or two quiet sentences about what this is.</p>
  <figure>
    <div class="cap"><span class="hi">Fig 1</span><span>Name of the thing</span></div>
    <div style="height:240px"></div>
    <div class="cap"><span>What to do</span><span class="hi">live value · 42</span></div>
  </figure>
  <button class="pill" onclick="document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'">theme</button>
</main>
</html>
```

For the full set, including every drawing class, copy the two `<style>` blocks from [`src/shell.html`](src/shell.html), or start from the skill's kit in [`.claude/skills/iso-figure/kit/`](.claude/skills/iso-figure/kit/).
