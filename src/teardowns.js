'use strict';
/* Product teardowns. Each figure is a generic product taken apart along its vertical axis: every layer is
   drawn where it sits when assembled, in its own group, and the Explode slider lifts layer i by i steps.
   Layers are painted bottom to top, so an upper shell covers what it encloses until it is lifted clear.
   Lengths are millimetres at typical sizes; internal positions are from memory, not from a drawing. */
(() => {
category('teardown', 'Teardowns');

// ---- flat detail, in a face's own millimetres ----
const rr = (x, y, w, h, r = 0, cls = 'detail') => `<rect class="${cls}" x="${n3(x)}" y="${n3(y)}" width="${n3(w)}" height="${n3(h)}" rx="${r}"/>`;
const ci = (x, y, r, cls = 'detail') => `<circle class="${cls}" cx="${n3(x)}" cy="${n3(y)}" r="${n3(r)}"/>`;
const pa = (d, cls = 'detail') => `<path class="${cls}" d="${d}"/>`;
const screw = (x, y, r = 0.9) => ci(x, y, r, 'padf') + pa(`M${n3(x - r * 0.6)} ${n3(y)}h${n3(r * 1.2)}M${n3(x)} ${n3(y - r * 0.6)}v${n3(r * 1.2)}`, 'lead');
const rings = (x, y, r0, r1, n) => { let o = ''; for (let i = 0; i < n; i++) o += ci(x, y, r0 + (r1 - r0) * i / (n - 1)); return o; };
const hl = (x, y, w, n, p, cls = 'detail') => { let d = ''; for (let i = 0; i < n; i++) d += `M${n3(x)} ${n3(y + i * p)}h${n3(w)}`; return pa(d, cls); };
const vl = (x, y, h, n, p, cls = 'detail') => { let d = ''; for (let i = 0; i < n; i++) d += `M${n3(x + i * p)} ${n3(y)}v${n3(h)}`; return pa(d, cls); };
const around = (n, f) => { let o = ''; for (let i = 0; i < n; i++) o += `<g transform="rotate(${n3(i * 360 / n)})">${f(i)}</g>`; return o; };
const annulus = (R, r) => `M${R} 0A${R} ${R} 0 1 0 ${-R} 0A${R} ${R} 0 1 0 ${R} 0ZM${r} 0A${r} ${r} 0 1 0 ${-r} 0A${r} ${r} 0 1 0 ${r} 0Z`;

// ---- parts the kernel does not have ----
// one layer: its own scene, so its parts sort among themselves. The outer group is what travels; the inner one takes the tap.
const layer = (key, build) => { const s = Scene(); build(s); return `<g data-id="${key}"><g class="press" data-k="${key}">${s.html()}</g></g>`; };
const nest = (k, cls, svg) => `<g class="press ${cls}" data-k="${k}">${svg}</g>`;
const HIT = (x, y, w, h) => `<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
// a clear sheet or disc: two outlines and a faint top, so the layer beneath shows through
const sheet = (s, x, y, z, w, d, h, r, top = '') => s.raw([x, y, z, x + w, y + d, z + h],
  topSvg(x, y, z, rr(0, 0, w, d, r, 'edge')) + topSvg(x, y, z + h, `<rect class="face top" style="fill-opacity:.12" width="${w}" height="${d}" rx="${r}"/>` + top));
const lens = (s, cx, cy, z, r, h, top = '') => s.raw([cx - r, cy - r, z, cx + r, cy + r, z + h],
  topSvg(cx, cy, z, ci(0, 0, r, 'edge')) + topSvg(cx, cy, z + h, `<circle class="face top" style="fill-opacity:.12" r="${r}"/>` + top));
// a ring with a real opening: outer wall, the far inner wall down to `depth`, and an annular top. Everything is drawn
// in the top plane, where a point `h` lower appears shifted by (h, h).
function ringSvg(cx, cy, z, R, r, h, depth, top = '') {
  const q = n3(R / Math.SQRT2), m = depth / 2, e = Math.sqrt(r * r - depth * depth / 2) / Math.SQRT2;
  const A = `${n3(m + e)} ${n3(m - e)}`, B = `${n3(m - e)} ${n3(m + e)}`;
  return topSvg(cx, cy, z + h,
    `<path class="face" d="M${q} ${-q}L${n3(q + h)} ${n3(h - q)}A${R} ${R} 0 0 1 ${n3(h - q)} ${n3(q + h)}L${-q} ${q}A${R} ${R} 0 0 0 ${q} ${-q}Z"/>` +
    `<path class="face" d="M${A}A${r} ${r} 0 1 0 ${B}A${r} ${r} 0 0 1 ${A}Z"/>` +
    `<path class="face top" fill-rule="evenodd" d="${annulus(R, r)}"/>${top}`);
}
// a plate with a rectangular window through it
function frameBox(s, x, y, z, w, d, h, r, win, top = '') {
  const [a, b, c, e] = win, o = `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${d - r}A${r} ${r} 0 0 1 ${w - r} ${d}H${r}A${r} ${r} 0 0 1 0 ${d - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
  s.raw([x, y, z, x + w, y + d, z + h],
    `<g transform="${SIDE(x + w, y + d, z + h)}"><rect class="face" width="${d}" height="${h}" rx="${h / 4}"/></g>` +
    `<g transform="${FRONT(x, y + d, z + h)}"><rect class="face" width="${w}" height="${h}" rx="${h / 4}"/></g>` +
    topSvg(x, y, z + h, `<path class="face top" fill-rule="evenodd" d="${o}M${a} ${b}h${c}v${e}h${-c}Z"/>${top}`));
}

const EXPLODE = [{ k: 'gap', label: 'Explode', min: 0, max: 1, step: 0.01, format: v => v < 0.01 ? 'assembled' : Math.round(v * 100) + '%' }];

/* One teardown. o.layers lists the components bottom to top; o.draw() returns one builder per layer.
   o.sw names a part that toggles st.on (or holds it, with o.hold); o.press replaces that for figures with
   several controls; o.offset adds a per-layer shift; o.paint writes the working part and returns its state. */
function product(o) {
  const n = o.layers.length, keys = {};
  o.layers.forEach((l, i) => { keys[i + 1] = 'l' + i; });
  BOARDS.push({
    cat: 'teardown', slug: o.slug, short: o.short, name: o.name, hint: o.hint, aria: o.aria, note: o.note,
    keys: { ...keys, ...(o.keys || {}) }, pad: o.pad || [0, o.step * (n - 1) + 4, 0, 0], controls: EXPLODE,
    scene: () => o.draw().map((build, i) => layer('l' + i, build)).join(''),
    run(ui) {
      const st = { gap: 0.6, sel: -1, on: false, n: 0 }, mem = o.init ? o.init(ui) : null;
      return {
        press(k, down) {
          const m = /^l(\d)$/.exec(k);
          if (m) { if (down) st.sel = st.sel === +m[1] ? -1 : +m[1]; return; }
          if (o.press) { if (down) o.press(k, st); return; }
          if (k !== o.sw) return;
          if (o.hold) st.on = !!down; else if (down) st.on = !st.on;
          if (down) st.n = Math.min(9999, st.n + 1);
        },
        get: () => st.gap,
        set(k, v) { if (k === 'gap' && Number.isFinite(v)) st.gap = clamp(v, 0, 1); },
        save: () => ({ s: st.sel, on: o.hold ? false : st.on, n: st.n }),
        load(d) {                                                    // the address is untrusted: check every field
          if (!d || typeof d !== 'object') return;
          if (Number.isInteger(d.s)) st.sel = clamp(d.s, -1, n - 1);
          if (typeof d.on === 'boolean' && !o.hold) st.on = d.on;
          if (Number.isInteger(d.n)) st.n = clamp(d.n, 0, 9999);
        },
        tick(now) {
          o.layers.forEach((l, i) => {
            const off = (o.offset && o.offset(i, st)) || [0, 0, 0];
            ui.move('l' + i, off[0], off[1], st.gap * o.step * i + off[2]);
            ui.kcls('l' + i, 'sel', st.sel === i);
          });
          const state = o.paint ? o.paint(ui, st, now || 0, mem) : '';
          const L = o.layers[st.sel];
          const head = L ? `${two(st.sel + 1)} ${L.name} · ${L.fact}`
            : `${o.short.toLowerCase()} · ${n} layers · ${st.gap < 0.01 ? 'assembled' : Math.round(st.gap * 100) + '% apart'}`;
          return state ? `${head} · ${state}` : head;
        },
      };
    },
  });
}
const pick = n => `<kbd>1</kbd>–<kbd>${n}</kbd> pick a layer, bottom to top.`;

// ─────────────────────────────────────── 1 · Smartphone ───────────────────────────────────────
product({
  slug: 'phone', short: 'Smartphone', name: 'Smartphone, six layers', step: 40, sw: 'pwr', keys: { p: 'pwr' },
  hint: 'Drag Explode · press a layer · the side key wakes the display',
  aria: 'Isometric smartphone taken apart into back cover, logic board, battery, mid frame, display and cover glass. A slider spreads the layers; pressing a layer names it; the side key lights the display.',
  note: `${pick(6)} <kbd>P</kbd> or the key on the frame's edge wakes the display. A generic 71 × 147 mm phone; the board and battery are drawn stacked rather than side by side, so the stack is a little thicker than a real one.`,
  layers: [
    { name: 'back cover', fact: 'glass or plastic so radio passes · the charging coil inside works at 110 to 205 khz' },
    { name: 'logic board', fact: 'processor, memory, radios and camera modules · the port and speaker hang off a flex' },
    { name: 'battery', fact: 'lithium-ion pouch · about 4000 mah at 3.85 v, some 15 wh' },
    { name: 'mid frame', fact: 'aluminium plate · stiffens the phone and spreads heat' },
    { name: 'display', fact: 'oled panel under 1 mm thick · every pixel makes its own light' },
    { name: 'cover glass', fact: 'chemically strengthened glass · about 0.6 mm thick' },
  ],
  draw() {
    const W = 71, D = 147;
    return [
      s => s.box(0, 0, 0, W, D, 0.8, { r: 8, top: rr(3, 3, W - 6, D - 6, 6) + rings(35.5, 86, 11, 21, 6) + pa('M35.5 107V118h9', 'lead') + rr(44.5, 116.5, 5, 3, 0.5, 'padf') +
        rr(41, 5, 27, 28, 6) + ci(49, 13, 4) + ci(61, 13, 4) + ci(55, 25, 4) + T(35.5, 60, 'CHARGING COIL', { size: 2, anchor: 'middle' }) + T(7, 141, 'BACK COVER', { size: 2.6 }) }),
      s => { const z = 0.8;
        s.box(4, 5, z, 63, 40, 0.8, { r: 2, top: rr(1.5, 1.5, 60, 37, 1.5) + T(3, 38, 'LOGIC BOARD', { size: 1.8 }) });
        s.chip(8, 9, z + 0.8, 14, 14, 1, 'SOC', { size: 2.2 }); s.chip(8, 26, z + 0.8, 12, 8, 1, 'FLASH', { size: 1.5 });
        s.chip(25, 9, z + 0.8, 8, 8, 0.8, 'PMIC', { size: 1.3 }); s.chip(25, 20, z + 0.8, 9, 7, 0.8, 'RF', { size: 1.5 }); s.chip(23, 30, z + 0.8, 10, 6, 0.8, 'MODEM', { size: 1.2 });
        [[44, 8], [56, 8], [50, 20]].forEach(([x, y]) => s.box(x, y, z + 0.8, 10, 10, 1.8, { cls: 'mt', r: 1.5, top: ci(5, 5, 3.6, 'slot') + ci(5, 5, 1.8) }));   // camera modules
        s.box(38, 33, z + 0.8, 11, 10, 1, { cls: 'mt', r: 0.4, top: T(5.5, 6, 'SIM', { anchor: 'middle', size: 1.8 }) });
        smds(s, z + 0.8, [[36, 9, 1.6, 0.8], [36, 12, 1.6, 0.8], [36, 15, 1.6, 0.8], [39, 22, 0.8, 1.6], [42, 22, 0.8, 1.6], [53, 34, 2, 1.2], [57, 34, 2, 1.2], [61, 34, 2, 1.2], [55, 39, 2, 1.2]]);
        s.flat(5, 45, z, 6, 81, rr(0, 0, 6, 81, 1, 'padf') + vl(2, 1, 79, 2, 2));                                 // flex to the lower board
        s.box(8, 126, z, 55, 13, 0.8, { r: 1.5, top: rr(1, 1, 53, 11, 1) });
        s.box(10, 128, z + 0.8, 14, 9, 1.8, { cls: 'mt', r: 1, top: T(7, 5.4, 'HAPTIC', { anchor: 'middle', size: 1.5 }) });
        s.box(45, 128, z + 0.8, 16, 10, 1.8, { cls: 'dk', r: 1, top: hl(2, 2, 12, 4, 2) + T(8, 5.6, 'SPKR', { anchor: 'middle', size: 1.5 }) });
        s.box(30.8, 139, z, 9.4, 8, 2.6, { cls: 'mt', r: 0.6, front: usbCFace(9.4, 2.6), top: rr(1, 1, 7.4, 6, 0.5) }); },
      s => { s.box(46, 41.5, 3.4, 12, 5.5, 0.5, { cls: 'mt', top: rr(2, 1, 8, 3, 0.4, 'padf') });
        s.box(8, 47, 3.4, 55, 78, 3.6, { cls: 'lt', r: 2, top: rr(3, 3, 49, 72, 1.5) + T(27.5, 30, 'Li-ion 3.85 V', { anchor: 'middle', size: 3 }) + T(27.5, 37, '4000 mAh · 15.4 Wh', { anchor: 'middle', size: 2.4 }) +
          rr(18, 46, 19, 12, 1) + pa('M21 49l13 6M34 49l-13 6') + hl(8, 64, 39, 3, 2) + T(5, 74, 'BATTERY', { size: 2.2 }) }); },
      s => { s.box(0, 0, 7, W, D, 1.2, { cls: 'mt', r: 8, front: pa('M12 0V1.2M59 0V1.2', 'lead'), side: pa('M22 0V1.2M127 0V1.2', 'lead'),
          top: rr(4, 5, 63, 40, 2) + rr(8, 47, 55, 78, 2) + rr(8, 126, 55, 13, 1.5) + hl(12, 52, 47, 12, 6) +
            [[12, 3], [59, 3], [3.5, 46], [67.5, 46], [3.5, 100], [67.5, 100], [50, 143.5], [64, 137]].map(([x, y]) => screw(x, y)).join('') + T(8, 143.5, 'MID FRAME', { size: 2.4 }) });
        s.box(W, 40, 7.1, 0.7, 12, 1, { k: 'pwr', cls: 'mt', side: HIT(-3, -4, 18, 9) }); },
      s => s.box(1.5, 1.5, 8.2, 68, 144, 0.9, { cls: 'dk', r: 7, top: rr(2, 2, 64, 140, 5.5) + ci(34, 7, 1.6, 'slot') +
        T(34, 62, '', { cls: 'ot', id: 'clock', size: 12, anchor: 'middle' }) + T(34, 71, '', { cls: 'ot', id: 'date', size: 3.4, anchor: 'middle' }) +
        rr(24, 133, 20, 6, 1) + vl(27, 134, 4, 8, 2) + T(5, 139, 'OLED', { size: 2.4 }) }),
      s => sheet(s, 0, 0, 9.1, W, D, 0.7, 8, slot(29, 2.4, 13, 1.1, 0.55) + rr(2.5, 2.5, W - 5, D - 5, 6) + T(45, 142, 'COVER GLASS', { size: 2.2 })),
    ];
  },
  paint(ui, st) {
    const d = new Date();
    ui.txt('clock', st.on ? two(d.getHours()) + ':' + two(d.getMinutes()) : '');
    ui.txt('date', st.on ? ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getDay()] + ' ' + d.getDate() : '');
    return st.on ? 'display on' : 'display off';
  },
});

// ─────────────────────────────────────── 2 · Earbuds and case ───────────────────────────────────────
product({
  slug: 'earbuds', short: 'Earbuds', name: 'Wireless earbuds and charging case', step: 26, sw: 'latch', keys: { o: 'latch' }, pad: [0, 124, 14, 0],
  hint: 'Drag Explode · press a layer · the front latch opens the lid',
  aria: 'Isometric charging case for wireless earbuds taken apart into base, cell and charge board, tray, the two earbuds and the lid. A slider spreads the layers; pressing one names it; the latch opens the lid and wakes the status lamp.',
  note: `${pick(5)} <kbd>O</kbd> or the latch on the lid's front edge opens and shuts the lid; the lamp on the charge board lights while it is open. A generic 62 × 48 mm case; the hinge is drawn as a lift, not a swing.`,
  layers: [
    { name: 'base', fact: 'polycarbonate floor · four screws hold the stack together' },
    { name: 'cell and charge board', fact: 'case cell about 500 mah · three or four refills for the buds over usb-c at 5 v' },
    { name: 'tray', fact: 'seats each bud on two sprung pins and a magnet · a hall sensor feels the lid' },
    { name: 'earbuds', fact: 'each holds a driver of 6 to 11 mm, two microphones and a cell near 50 mah' },
    { name: 'lid', fact: 'magnets snap it shut · opening it wakes the buds to pair' },
  ],
  draw() {
    return [
      s => s.box(0, 0, 0, 62, 48, 2, { r: 10, top: rr(3, 3, 56, 42, 8) + screw(10, 10) + screw(52, 10) + screw(10, 38) + screw(52, 38) + T(31, 26, 'BASE', { anchor: 'middle', size: 2.6 }) }),
      s => { const z = 2;
        s.box(8, 5, z, 34, 20, 5.5, { cls: 'lt', r: 1.5, top: rr(2, 2, 30, 16, 1) + T(17, 9.5, 'Li-ion 3.7 V', { anchor: 'middle', size: 2.2 }) + T(17, 14, '500 mAh', { anchor: 'middle', size: 2.2 }) });
        s.box(6, 28, z, 50, 16, 0.8, { r: 1, top: rr(1, 1, 48, 14, 0.6) + T(2.5, 13.6, 'CHARGE BOARD', { size: 1.5 }) });
        s.chip(11, 30.5, z + 0.8, 6, 6, 0.9, 'CHG', { size: 1.3 }); s.chip(21, 30.5, z + 0.8, 5, 5, 0.9, 'MCU', { size: 1.1 });
        [29.5, 33, 47, 50.5].forEach(x => s.cyl(x, 33, z + 0.8, 0.7, 5, { cls: 'mt' }));                          // sprung charging pins
        led(s, 'cled', 44, 39.5, z + 0.8, '');
        s.box(26.3, 39, z + 0.8, 9.4, 9, 3.2, { cls: 'mt', r: 0.6, front: usbCFace(9.4, 3.2) });
        wire(s, [44, 22, z + 3], [46, 29.5, z + 0.8], 3); },
      s => s.box(0, 0, 2, 62, 48, 12, { r: 10, front: slot(26.85, 7.8, 8.3, 2.5, 1.25) + ci(46, 6, 0.7, 'padf'),
        top: rr(8, 6, 18, 34, 9, 'slot') + rr(36, 6, 18, 34, 9, 'slot') + [15.5, 18.5, 43.5, 46.5].map(x => ci(x, 35, 0.7, 'padf')).join('') +
          rr(28, 10, 6, 4, 0.5) + rr(28, 28, 6, 4, 0.5) + rr(14, 0.8, 34, 2.4, 1.2) + T(31, 45.6, 'TRAY', { anchor: 'middle', size: 2 }) }),
      s => [[17, 'L'], [45, 'R']].forEach(([cx, name]) => {
        s.cyl(cx, 16, 14, 8, 6.5, { cls: 'lt', top: ci(0, 0, 6) });
        s.cyl(cx, 16, 20.5, 4, 1.8, { cls: 'dk', top: ci(0, 0, 2.6) + ci(0, 0, 1.2) });                          // nozzle and mesh
        s.box(cx - 2.5, 24, 14, 5, 13, 4.5, { cls: 'lt', r: 2, top: T(2.5, 5.5, name, { anchor: 'middle', size: 2.8, cls: 'mark' }) + ci(2.5, 8.5, 0.4, 'dot') + ci(2.5, 11, 0.7, 'padf') }); }),
      s => { s.box(0, 0, 14, 62, 48, 11.5, { r: 10, top: rr(4, 4, 54, 40, 7) + rr(14, 1, 34, 2.4, 1.2) + T(31, 27, 'LID', { anchor: 'middle', size: 3 }) });
        s.box(24, 48, 14.6, 14, 0.8, 2.4, { k: 'latch', cls: 'mt', r: 0.4, front: HIT(-4, -5, 22, 11) }); },
    ];
  },
  offset: (i, st) => i === 4 && st.on ? [0, -14, 12] : null,
  paint(ui, st) { ui.cls('cled', 'on', st.on); return st.on ? 'lid open · buds awake' : 'lid shut'; },
});

// ─────────────────────────────────────── 3 · Keyboard switch ───────────────────────────────────────
product({
  slug: 'keyswitch', short: 'Key switch', name: 'Mechanical keyboard switch', step: 13, sw: 'key', hold: true, keys: { k: 'key' },
  hint: 'Drag Explode · press a part · hold the keycap to close the contact',
  aria: 'Isometric mechanical keyboard switch taken apart into bottom housing with contact leaves, spring, stem, top housing and keycap. A slider spreads the parts; pressing one names it; holding the keycap pushes the stem down and closes the contact.',
  note: `${pick(5)} Hold <kbd>K</kbd> or the top of the keycap: cap and stem sink 4 mm and the contact leaf lights. A generic cross-stem switch, 15.6 mm square; the spring is drawn at one length.`,
  layers: [
    { name: 'bottom housing', fact: 'clips into a 14 mm square plate hole · two pins solder to the board, two leaves make the contact' },
    { name: 'spring', fact: 'coil spring · sets the force, commonly 45 to 60 grams at the actuation point' },
    { name: 'stem', fact: 'slides 4 mm · its leg lets the leaves touch about 2 mm down' },
    { name: 'top housing', fact: 'guides the stem · often clear so a lamp on the board shines through' },
    { name: 'keycap', fact: 'press-fits on the cross mount · keys sit on a 19.05 mm pitch' },
  ],
  draw() {
    const coil = (q, h, n) => { let d = ''; for (let i = 0; i < n; i++) d += `M${n3(-q)} ${n3(h * i / n + 0.2)}L${n3(q)} ${n3(h * (i + 0.6) / n)}`; return pa(d, 'lead'); };
    return [
      s => { s.cyl(7.8, 7.8, -3, 2, 3, { cls: 'dk' }); s.cyl(12.9, 7.8, -3, 0.9, 3, { cls: 'dk' });
        s.box(4.2, 5.2, -3.3, 0.9, 0.4, 3.3, { cls: 'mt' }); s.box(10.6, 2.7, -3.3, 0.9, 0.4, 3.3, { cls: 'mt' });
        s.box(0, 0, 0, 15.6, 15.6, 4.5, { cls: 'dk', r: 1, top: ci(7.8, 7.8, 2.7, 'slot') + ci(7.8, 7.8, 1.2) + rr(2, 10.4, 11.6, 2.6, 0.3, 'slot') + rr(5.3, 1.2, 5, 2.4, 0.3, 'slot') + T(7.8, 15, 'BASE', { anchor: 'middle', size: 1.2 }) });
        s.box(2.6, 10.9, 4.5, 4.6, 0.5, 2, { cls: 'led mt', id: 'leaf' }); s.box(8.4, 11.7, 4.5, 4.6, 0.5, 2, { cls: 'mt' }); },
      s => s.cyl(7.8, 7.8, 4.5, 2.3, 5, { cls: 'mt', top: ci(0, 0, 1.4), wall: coil(2.3 / Math.SQRT2, 5, 7) }),
      s => { s.box(4.3, 5, 7.5, 7, 5.4, 3.5, { cls: 'lt', r: 0.4 }); s.box(5, 10.4, 7.5, 5.6, 1, 1.6, { cls: 'lt' });
        s.box(5.75, 5.7, 11, 4.1, 4, 4, { cls: 'lt', top: pa('M2.05 .4V3.6M.4 2H3.7', 'lead') }); },
      s => s.box(0, 0, 4.5, 15.6, 15.6, 7, { r: 1, front: rr(5.8, 1, 4, 1.6, 0.2), side: rr(5.8, 1, 4, 1.6, 0.2),
        top: rr(4, 4.7, 7.6, 6.2, 0.4, 'slot') + rr(5.3, 1, 5, 2.2, 0.3) + pa('M1 6.5v2.6M14.6 6.5v2.6') + T(7.8, 14.4, 'TOP HOUSING', { anchor: 'middle', size: 1.1 }) }),
      s => { s.box(-1.25, -1.25, 12.5, 18.1, 18.1, 3, { cls: 'lt', r: 1.2 });
        s.box(1.55, 0.2, 15.5, 12.5, 14.6, 5, { k: 'key', cls: 'lt', r: 1.5, top: rr(1, 1, 10.5, 12.6, 1.5) + T(3, 6.5, 'A', { cls: 'mark', size: 4.5 }) }); },
    ];
  },
  offset: (i, st) => st.on && (i === 2 || i === 4) ? [0, 0, -4] : null,
  paint(ui, st) { ui.cls('leaf', 'on', st.on); return st.on ? `key down · contact closed · stroke ${st.n}` : `key up · contact open · ${st.n} stroke${st.n === 1 ? '' : 's'}`; },
});

// ─────────────────────────────────────── 4 · Wristwatch ───────────────────────────────────────
product({
  slug: 'watch', short: 'Wristwatch', name: 'Quartz wristwatch', step: 24, sw: 'crown', keys: { c: 'crown' }, pad: [0, 124, 4, 0],
  hint: 'Drag Explode · press a layer · the crown stops and starts the hands',
  aria: 'Isometric quartz wristwatch taken apart into case back, movement, dial, hands, case and crystal. A slider spreads the layers; pressing one names it; the hands show the time and pulling the crown stops them.',
  note: `${pick(6)} <kbd>C</kbd> or the crown pulls it out, which stops the hands as on a real watch; push it back and they catch up to the time. A generic 40 mm case; the strap is left off.`,
  layers: [
    { name: 'case back', fact: 'stainless steel · seals against a rubber gasket to keep water out' },
    { name: 'movement', fact: 'a quartz crystal rings at 32,768 hz · a stepper motor advances the hands once a second on a 1.55 v cell' },
    { name: 'dial', fact: 'thin brass disc · two feet on its back locate it on the movement' },
    { name: 'hands', fact: 'pressed onto three concentric shafts · hour lowest, seconds on top' },
    { name: 'case', fact: '40 mm steel · lugs carry the strap and the crown sets the time' },
    { name: 'crystal', fact: 'sapphire or mineral glass · pressed into the case on a gasket' },
  ],
  draw() {
    return [
      s => s.cyl(20, 20, 0, 18.5, 1.6, { cls: 'mt', top: ci(0, 0, 17.3) + ci(0, 0, 16.6) + around(6, () => rr(-1.2, -15.6, 2.4, 1.4, 0.2, 'slot')) +
        T(0, -4, 'STAINLESS STEEL', { anchor: 'middle', size: 1.6 }) + T(0, 0.6, 'WATER RESISTANT', { anchor: 'middle', size: 1.6 }) + T(0, 5.2, '5 BAR', { anchor: 'middle', size: 1.6 }) }),
      s => { const z = 1.6;
        s.cyl(20, 20, z, 14.5, 1.4, { cls: 'lt', top: ci(0, 0, 13.6) });                                          // plastic movement holder
        s.cyl(20, 20, z + 1.4, 12.8, 1.4, { cls: 'mt', top: ci(-3, -5, 3.2) + ci(-3, -5, 0.5, 'dot') + ci(2.5, -8, 2) + ci(2.5, -8, 0.4, 'dot') + ci(0, 0, 1.1, 'slot') +
          pa('M-11 1C-6 4 -2 2 3 6') + screw(-9.5, -3, 0.7) + screw(9.5, -2, 0.7) + screw(-1, 10.5, 0.7) });
        s.box(11, 13.5, z + 2.8, 6, 1.6, 0.8, { cls: 'mt', r: 0.6 });                                              // crystal can
        s.chip(24, 12, z + 2.8, 3.5, 3.5, 0.5, 'IC', { size: 1 });
        s.box(10, 23.5, z + 2.8, 8, 3, 0.8, { cls: 'lt', top: vl(0.8, 0.4, 2.2, 9, 0.8) });                       // motor coil
        s.cyl(25, 26, z + 2.8, 3.4, 0.8, { cls: 'mt', top: T(0, 0.6, '377', { anchor: 'middle', size: 1.6 }) });    // cell
        s.cylX(20, z + 2.1, 34.5, 0.5, 4.5, { cls: 'mt' }); },                                                       // setting stem
      s => s.cyl(20, 20, 5.2, 15.3, 0.4, { top: ci(0, 0, 14.4) + around(12, i => i === 3 ? '' : pa(`M0 -13.6V${i % 3 ? -12 : -10.6}`, 'lead')) + rr(8.6, -1.4, 3.6, 2.8, 0.3, 'slot') +
        T(10.4, 0.7, '17', { anchor: 'middle', size: 1.8 }) + T(0, -5.5, 'QUARTZ', { anchor: 'middle', size: 1.6 }) + T(0, 8, '50 M', { anchor: 'middle', size: 1.2 }) + ci(0, 0, 0.6, 'slot') }),
      s => { s.cyl(20, 20, 5.6, 0.9, 0.9, { cls: 'mt' });
        s.raw([7, 7, 6.55, 33, 33, 6.55], topSvg(20, 20, 6.55, `<circle class="hit" r="13"/><g data-id="hh">${rr(-0.7, -7.5, 1.4, 9, 0.6, 'padf')}</g><g data-id="mm">${rr(-0.5, -11.6, 1, 13.2, 0.5, 'padf')}</g>` +
          `<g data-id="ss">${pa('M0 3V-12.6', 'lead')}</g>` + ci(0, 0, 0.7, 'dot'))); },
      s => { const z = 1.6, h = 8;
        s.box(8.5, -6, z + 1, 3, 10, 5, { cls: 'mt', r: 1 }); s.box(28.5, -6, z + 1, 3, 10, 5, { cls: 'mt', r: 1 });   // far lugs go in first so the case covers their roots
        s.raw([0, 0, z, 40, 40, z + h], ringSvg(20, 20, z, 20, 15.5, h, 4, ci(0, 0, 18.6) + ci(0, 0, 16.4)), { cls: 'mt' });
        s.box(8.5, 37.5, z + 1, 3, 9, 5, { cls: 'mt', r: 1 }); s.box(28.5, 37.5, z + 1, 3, 9, 5, { cls: 'mt', r: 1 });
        s.raw([40, 17.8, z + 2.2, 43.5, 22.2, z + 6.6], nest('crown', 'mt', `<g transform="${SIDE(43.5, 24, z + 8.4)}">${HIT(0, 0, 8, 8)}</g>` +
          cylXSvg(20, z + 4.4, 40, 2.2, 3.5, ci(0, 0, 1.2), vl(-1, 0.3, 2.9, 3, 1))), { id: 'crownp' }); },
      s => lens(s, 20, 20, 9.6, 16.5, 1.2, ci(0, 0, 15.5) + pa('M-10 -5A11.2 11.2 0 0 1 -4 -10.5')),
    ];
  },
  paint(ui, st) {
    if (st.on && st.at == null) st.at = Date.now();                    // remember when the crown was pulled
    if (!st.on) st.at = null;
    const d = new Date(st.on ? st.at : Date.now()), h = d.getHours(), m = d.getMinutes(), sec = d.getSeconds();
    ui.turn('hh', (h % 12) * 30 + m / 2, 0, 0); ui.turn('mm', m * 6 + sec / 10, 0, 0); ui.turn('ss', sec * 6, 0, 0);
    ui.move('crownp', st.on ? 1.5 : 0, 0, 0);
    return `${st.on ? 'crown out · stopped at' : 'running ·'} ${two(h)}:${two(m)}:${two(sec)}`;
  },
});

// ─────────────────────────────────────── 5 · Hard disk drive ───────────────────────────────────────
product({
  slug: 'hdd', short: 'Hard disk', name: 'Hard disk drive, 3.5 inch', step: 50, sw: 'pwr', keys: { p: 'pwr' },
  hint: 'Drag Explode · press a layer · the connector powers the drive',
  aria: 'Isometric 3.5 inch hard disk drive taken apart into controller board, base casting, platters, head actuator and cover. A slider spreads the layers; pressing one names it; pressing the connector spins the platters and sweeps the heads.',
  note: `${pick(5)} <kbd>P</kbd> or the connector on the board's front edge applies power: the platters spin and the arm seeks, then parks on its ramp. Outline 101.6 × 147 mm; the two near walls of the base are cut away so the stack shows when assembled, and the spin is slowed to be seen.`,
  layers: [
    { name: 'controller board', fact: 'drives the motor and the voice coil · talks sata at up to 6 gbit/s' },
    { name: 'base casting', fact: 'cast aluminium · the fluid-bearing spindle motor sits in its floor' },
    { name: 'platters', fact: 'aluminium or glass discs 95 mm across · spin at 5400 or 7200 rpm' },
    { name: 'head actuator', fact: 'a voice coil swings the arm · the heads fly a few nanometres above the disc' },
    { name: 'cover', fact: 'steel lid on a gasket · a filtered breather hole evens out the pressure' },
  ],
  draw() {
    const W = 101.6, D = 147, cx = 50.8, cy = 52;
    return [
      s => { s.box(4, 58, 0, 93, 86, 1, { r: 1.5, top: rr(1.5, 1.5, 90, 83, 1) + hole(5, 5, 1.2) + hole(88, 5, 1.2) + hole(5, 78, 1.2) + hole(88, 60, 1.2) +
          [0, 1, 2].map(i => ci(30 + i * 3.4, 9, 1.1, 'padf')).join('') + T(34, 14.5, 'MOTOR', { anchor: 'middle', size: 1.6 }) +
          Array.from({ length: 10 }, (_, i) => rr(60 + i * 2.2, 14, 1.4, 3.4, 0.2, 'padf')).join('') + T(71, 21.5, 'HEADS', { anchor: 'middle', size: 1.6 }) + T(60, 72, 'CONTROLLER', { size: 2.6 }) });
        s.chip(22, 74, 1, 14, 14, 1.2, 'SOC', { size: 2.2, leads: 'xy' }); s.chip(46, 78, 1, 11, 8, 1, 'DRAM', { size: 1.6, leads: 'y' });
        s.chip(64, 96, 1, 9, 9, 1, 'MOTOR', { size: 1.4, leads: 'xy' }); s.chip(30, 100, 1, 6, 5, 0.8, 'ROM', { size: 1.2 });
        smds(s, 1, [[42, 92, 2, 1.2], [46, 92, 2, 1.2], [50, 92, 2, 1.2], [78, 100, 1.2, 2], [81, 100, 1.2, 2], [84, 110, 3, 3, 1.4], [20, 96, 2, 1.2], [20, 99, 2, 1.2]]);
        s.box(8, 140.5, 1, 42, 6.5, 3.4, { k: 'pwr', cls: 'dk', r: 0.4, front: slot(2, 0.9, 13, 1.6, 0.2) + slot(18, 0.9, 21, 1.6, 0.2), top: T(21, 4.4, 'SATA', { anchor: 'middle', size: 2, cls: 'mark' }) }); },
      s => { const z = 4.4;
        s.box(0, 0, z, W, D, 5, { r: 2, top: ci(cx, cy, 49) + ci(cx, cy, 12.6) + rr(66, 104, 33, 41, 3) + rr(8, 106, 22, 30, 2) + hl(11, 111, 16, 6, 4) + T(19, 141, 'FILTER', { anchor: 'middle', size: 2 }) +
          [[97.6, 76], [97.6, 143], [52, 143.5]].map(([x, y]) => hole(x, y, 1.2)).join('') + T(34, 145, 'BASE', { size: 2.8 }) });
        s.box(0, 0, z + 5, W, 3, 15, { top: T(50.8, 2.3, 'NEAR WALLS CUT AWAY', { anchor: 'middle', size: 1.8 }) }); s.box(0, 3, z + 5, 3, D - 3, 15);   // only the two far walls
        s.cyl(cx, cy, z + 5, 12, 2, { cls: 'mt', top: ci(0, 0, 8) + ci(0, 0, 2.5, 'padf') }); },
      s => { const z = 12;
        s.cyl(cx, cy, z, 47.5, 1.2, { cls: 'mt' }); s.cyl(cx, cy, z + 1.2, 14, 2.8, { cls: 'mt' });
        s.cyl(cx, cy, z + 4, 47.5, 1.2, { cls: 'mt', top: `<g class="spin" data-id="plat"><circle r="46" fill="none"/>${pa('M0 -44A44 44 0 0 1 31.1 -31.1M0 30A30 30 0 0 1 -21.2 21.2M-38 0A38 38 0 0 1 -26.9 -26.9')}</g>` + ci(0, 0, 46.5) + ci(0, 0, 17) });
        s.cyl(cx, cy, z + 5.2, 13, 1.2, { cls: 'mt', top: around(6, () => screw(0, -9, 1)) + ci(0, 0, 4) }); },
      s => { const z = 9.4;
        s.box(95, 60, z, 5, 10, 9, { cls: 'lt', r: 0.5, top: T(2.5, 6, 'R', { anchor: 'middle', size: 2 }) });       // parking ramp
        s.cyl(84, 118, z, 6, 9.8, { cls: 'mt' });
        s.box(56, 130, z, 10, 12, 6, { cls: 'dk', r: 1, top: T(5, 7, 'FLEX', { anchor: 'middle', size: 1.8 }) });
        s.box(70, 124, z, 28, 20, 9.6, { cls: 'mt', r: 2, top: pa('M4 15A14 14 0 0 1 24 15') + T(14, 9, 'MAGNET', { anchor: 'middle', size: 2.2 }) + screw(3, 3) + screw(25, 3) + screw(14, 17) });
        s.raw([40, 50, z + 9.9, 104, 124, z + 9.9], topSvg(0, 0, z + 9.9, `<g data-id="arm">${pa('M79 118L82.4 63H85.6L89 118Z', 'padf') + ci(84, 100, 2.2) + ci(84, 86, 1.8) + ci(84, 74, 1.3) +
          rr(82.6, 58.5, 2.8, 4.5, 0.4, 'slot') + pa('M79.5 119L77 131A8 8 0 0 0 91 131L88.5 119', 'lead')}</g>` + ci(84, 118, 5.2, 'padf') + ci(84, 118, 2))); },
      s => s.box(0, 0, 24.4, W, D, 1.2, { cls: 'mt', r: 3, top: rr(4, 4, W - 8, D - 8, 3) + ci(cx, cy, 44) + screw(cx, cy, 1.6) + screw(84, 118, 1.6) +
        [[4, 4], [97.6, 4], [4, 73], [97.6, 73], [4, 143], [97.6, 143]].map(([x, y]) => screw(x, y, 1.3)).join('') +
        rr(18, 102, 46, 36, 1) + T(21, 110, 'HARD DISK', { size: 3.2 }) + T(21, 116, '4 TB · 7200 RPM', { size: 2.2 }) + T(21, 121, '5 V 0.7 A · 12 V 0.6 A', { size: 1.7 }) + hl(21, 125, 40, 4, 3) +
        ci(74, 132, 1, 'slot') + T(77, 133, 'DO NOT COVER', { size: 1.3 }) }),
    ];
  },
  init: ui => ({ rate: ui.spin('plat') }),
  paint(ui, st, now, mem) {
    mem.rate(st.on ? 1.2 : 0);
    ui.turn('arm', st.on ? n3(-3.5 + 13.5 * Math.sin(now / 600)) : 16, 84, 118);   // 16° rests the heads on the ramp, clear of the disc
    return st.on ? 'spinning 7200 rpm · heads seeking' : 'power off · heads parked';
  },
});

// ─────────────────────────────────────── 6 · LED bulb ───────────────────────────────────────
product({
  slug: 'bulb', short: 'LED bulb', name: 'LED light bulb', step: 40, sw: 'pwr', keys: { p: 'pwr' },
  hint: 'Drag Explode · press a part · the LED ring switches the lamp',
  aria: 'Isometric LED light bulb taken apart into screw base, driver, heat sink, LED board and diffuser. A slider spreads the parts; pressing one names it; pressing the ring of LEDs switches them on and off.',
  note: `${pick(5)} <kbd>P</kbd> or the ring of LEDs on the round board switches the lamp (lift the diffuser clear first, or use the key). A generic 60 mm bulb with a 27 mm screw base, about 105 mm tall.`,
  layers: [
    { name: 'screw base', fact: 'e27 edison thread, 27 mm · the tip contact should be live, the shell neutral' },
    { name: 'driver', fact: 'rectifies the mains and feeds the leds a steady current · its capacitor usually fails first' },
    { name: 'heat sink', fact: 'aluminium or thermal plastic · more than half the power still leaves as heat' },
    { name: 'led board', fact: 'aluminium-core board, leds in series · about 800 lumens from 8 or 9 watts' },
    { name: 'diffuser', fact: 'polycarbonate dome · blends the point sources into even light' },
  ],
  draw() {
    const fins = (R, h) => { const q = R / Math.SQRT2; return vl(-q + q / 6, 0.8, h - 1.6, 11, q / 6); };
    return [
      s => { s.cyl(30, 30, -2.5, 7, 2.5, { cls: 'dk' });
        s.cyl(30, 30, 0, 13.5, 20, { cls: 'mt', top: ci(0, 0, 11.5) + ci(-4, 0, 0.8, 'padf') + ci(4, 0, 0.8, 'padf') + T(0, 6.5, 'E27', { anchor: 'middle', size: 2.8 }),
          wall: pa(Array.from({ length: 6 }, (_, i) => `M-9.55 ${2.5 + i * 3}L9.55 ${4 + i * 3}`).join(''), 'lead') }); },
      s => { const z = 20;
        s.box(21, 29.2, z, 18, 1.6, 24, { front: rr(1, 1, 16, 22, 0.5) + T(9, 5, 'DRIVER', { anchor: 'middle', size: 2 }) + rr(2, 8, 5, 3, 0.3, 'padf') });
        s.cyl(26, 34.8, z + 1, 3.6, 13, { cls: 'dk', top: pa('M-2 0H2M0 -2V2') });                                 // smoothing capacitor
        s.box(31.5, 30.8, z + 2, 6.5, 6, 8, { cls: 'mt', r: 0.5, top: rr(1, 1, 4.5, 4, 0.3) });                     // inductor
        s.cyl(24, 30, z + 24, 0.45, 3, { cls: 'mt' }); s.cyl(36, 30, z + 24, 0.45, 3, { cls: 'mt' }); },
      s => { const z = 20;
        s.cyl(30, 30, z, 15, 10, { cls: 'lt', wall: fins(15, 10) }); s.cyl(30, 30, z + 10, 21, 10, { cls: 'lt', wall: fins(21, 10) });
        s.cyl(30, 30, z + 20, 27, 12, { cls: 'lt', wall: fins(27, 12), top: ci(0, 0, 25.5) + ci(0, 0, 4, 'slot') + around(3, () => ci(0, -9, 1, 'slot')) + T(0, 17, 'HEAT SINK', { anchor: 'middle', size: 2.6 }) }); },
      s => s.cyl(30, 30, 52, 25, 1.6, { cls: 'mt', top: ci(0, 0, 22.5) + ci(0, 0, 13) + ci(-2.5, 0, 0.8, 'padf') + ci(2.5, 0, 0.8, 'padf') + around(3, () => screw(0, -9, 1)) + T(0, 7, 'LED BOARD', { anchor: 'middle', size: 2 }) +
        `<g class="press led" data-k="pwr" data-id="leds">${around(12, () => HIT(-3.5, -21.5, 7, 7) + `<rect class="face" x="-1.75" y="-19.75" width="3.5" height="3.5" rx=".4"/>`)}</g>` }),
      s => { const [px, py] = P(30, 30, 52), a = n3(27 * Math.SQRT2 * C), b = n3(27 * Math.SQRT2 * S), R = n3(30 * Math.SQRT2 * C);   // the dome's outline is a sphere's, so it is a true circle on the page
        s.raw([3, 3, 52, 57, 57, 105], `<path class="face top" style="fill-opacity:.12" d="M${n3(px - a)} ${n3(py)}A${R} ${R} 0 1 1 ${n3(px + a)} ${n3(py)}A${a} ${b} 0 0 1 ${n3(px - a)} ${n3(py)}Z"/>` +
          topSvg(30, 30, 52, ci(0, 0, 27, 'edge') + ci(0, 0, 25.6))); },
    ];
  },
  paint(ui, st) { ui.cls('leds', 'on', st.on); return st.on ? 'lit · 9 w · 806 lm' : 'off'; },
});

// ─────────────────────────────────────── 7 · Computer mouse ───────────────────────────────────────
product({
  slug: 'mouse', short: 'Mouse', name: 'Wireless optical mouse', step: 36, sw: 'lmb', hold: true, keys: { c: 'lmb' },
  hint: 'Drag Explode · press a layer · hold the left button to close its switch',
  aria: 'Isometric wireless mouse taken apart into base, circuit board with sensor, switches and wheel, AA cell, top shell and buttons. A slider spreads the layers; pressing one names it; holding the left button closes its micro switch.',
  note: `${pick(5)} Hold <kbd>C</kbd> or the left button: the micro switch beneath it lights while it is closed. A generic 62 × 115 mm mouse drawn as stepped blocks; the wheel sits wholly inside the shell here, where a real one pokes through.`,
  layers: [
    { name: 'base', fact: 'abs plate on low-friction ptfe feet · a window lets the sensor see the desk' },
    { name: 'board', fact: 'the optical sensor photographs the desk thousands of times a second · micro switches are rated for millions of clicks' },
    { name: 'cell', fact: 'one aa cell, 1.5 v · runs a wireless mouse for months' },
    { name: 'top shell', fact: 'abs shell · screws down into posts on the base' },
    { name: 'buttons', fact: 'hinged flaps · each presses a micro switch with well under one newton' },
  ],
  draw() {
    return [
      s => s.box(0, 0, 0, 62, 115, 3, { r: 20, top: rr(3, 3, 56, 109, 17) + rr(26, 61, 8, 8, 1, 'slot') + ci(30, 65, 2) + rr(22, 3, 18, 54, 2) + screw(12, 24) + screw(50, 24) + screw(31, 110) +
        rr(45, 44, 9, 4.5, 1) + rr(45.6, 44.6, 4, 3.3, 0.6, 'padf') + T(49.5, 53, 'ON', { anchor: 'middle', size: 1.8 }) + T(31, 80, 'BASE', { anchor: 'middle', size: 2.8 }) }),
      s => { const z = 3;
        s.box(8, 56, z, 46, 53, 1.6, { r: 3, top: rr(1.5, 1.5, 43, 50, 2) + pa('M3 20h8v-3h-8v-3h8v-3h-8', 'trace') + T(4, 49.5, 'BOARD', { size: 2 }) });
        s.chip(25, 60, z + 1.6, 12, 10, 2.5, 'SENSOR', { size: 1.6 }); s.chip(41, 62, z + 1.6, 8, 8, 1, 'RF MCU', { size: 1 });
        led(s, 'sled', 21, 73, z + 1.6, '');
        s.cylX(92, z + 11.6, 26.5, 9.5, 9, { cls: 'dk', cap: ci(0, 0, 6.5) + ci(0, 0, 1.5, 'padf'), wall: vl(-5.5, 0.6, 7.8, 8, 1.57) });   // scroll wheel, axle along x
        s.box(36.5, 88, z + 1.6, 6, 8, 7, { cls: 'mt', r: 0.5, top: T(3, 4.6, 'ENC', { anchor: 'middle', size: 1.4 }) });
        s.box(12, 94, z + 1.6, 5.8, 12.8, 6.5, { cls: 'led dk', id: 'swl', r: 0.4, top: ci(2.9, 9.5, 1, 'padf') });
        s.box(44.2, 94, z + 1.6, 5.8, 12.8, 6.5, { cls: 'dk', r: 0.4, top: ci(2.9, 9.5, 1, 'padf') }); },
      s => { s.box(24, 2.5, 5, 14, 1.5, 15, { cls: 'mt', r: 0.5 });
        s.cylY(31, 13.25, 4, 7.25, 50.5, { cls: 'mt', cap: ci(0, 0, 2.7, 'padf') });
        s.box(24, 54.5, 5, 14, 1, 15, { cls: 'mt', r: 0.5, front: T(7, 7.5, 'AA', { anchor: 'middle', size: 3 }) + T(7, 11.5, '1.5 V', { anchor: 'middle', size: 2 }) }); },
      s => { s.box(0, 0, 3, 62, 115, 17, { r: 20 });
        s.box(2, 3, 20, 58, 109, 11, { r: 22, top: rr(24.5, 79.5, 9, 19, 2, 'slot') + ci(12.9, 100.5, 1.5, 'slot') + ci(45.1, 100.5, 1.5, 'slot') + pa('M4 59H54') });
        s.box(6, 8, 31, 50, 52, 3, { r: 18, top: rr(4, 4, 42, 44, 14) + T(25, 28, 'TOP SHELL', { anchor: 'middle', size: 2.8 }) }); },
      s => { s.box(2, 62, 31, 28.2, 50, 1.6, { k: 'lmb', r: 6, top: rr(24.3, 18, 3.9, 20, 1.5, 'slot') + hl(25, 20, 3.2, 8, 2.2) + T(12, 34, 'LEFT', { anchor: 'middle', size: 2.4, cls: 'mark' }) });
        s.box(31.8, 62, 31, 28.2, 50, 1.6, { r: 6, top: rr(0, 18, 3.9, 20, 1.5, 'slot') + hl(0, 20, 3.2, 8, 2.2) + T(16, 34, 'RIGHT', { anchor: 'middle', size: 2.4, cls: 'mark' }) }); },
    ];
  },
  paint(ui, st) { ui.cls('swl', 'on', st.on); ui.cls('sled', 'on', true); return st.on ? `left switch closed · click ${st.n}` : `left switch open · ${st.n} click${st.n === 1 ? '' : 's'}`; },
});

// ─────────────────────────────────────── 8 · E-reader ───────────────────────────────────────
product({
  slug: 'ereader', short: 'E-reader', name: 'E-reader, 6 inch', step: 45, keys: { n: 'next', b: 'prev' },
  hint: 'Drag Explode · press a layer · the chin buttons turn the page',
  aria: 'Isometric e-reader taken apart into back shell, battery and board, frame, e-ink panel, front light and bezel. A slider spreads the layers; pressing one names it; two buttons in the bezel turn the page shown on the panel.',
  note: `${pick(6)} <kbd>N</kbd> and <kbd>B</kbd>, or the two buttons in the chin, turn the page forward and back. A generic 115 × 160 mm reader with a 90 × 122 mm screen.`,
  layers: [
    { name: 'back shell', fact: 'soft-touch polycarbonate · the whole reader weighs about 170 to 200 g' },
    { name: 'battery and board', fact: 'about 1500 mah lasts weeks · the screen draws power only while the page changes' },
    { name: 'frame', fact: 'magnesium or aluminium plate · keeps the thin glass panel from flexing' },
    { name: 'e-ink panel', fact: '6 inch electrophoretic screen, 300 ppi · charged black and white particles hold the image with no power' },
    { name: 'front light', fact: 'leds on one edge shine into a light guide over the page · a capacitive layer reads touch' },
    { name: 'bezel', fact: 'front frame · the page buttons sit in its chin' },
  ],
  draw() {
    const W = 115, D = 160;
    return [
      s => s.box(0, 0, 0, W, D, 1.2, { r: 9, top: rr(3, 3, W - 6, D - 6, 7) + hl(80, 20, 28, 12, 7) + [[8, 8], [107, 8], [8, 152], [107, 152], [107, 80]].map(([x, y]) => ci(x, y, 1.6) + ci(x, y, 0.6, 'slot')).join('') + T(14, 154, 'BACK SHELL', { size: 3 }) }),
      s => { const z = 1.2;
        s.box(50, 38, z, 60, 68, 3, { cls: 'lt', r: 2, top: rr(3, 3, 54, 62, 1.5) + T(30, 30, 'Li-ion 3.7 V', { anchor: 'middle', size: 3.2 }) + T(30, 38, '1500 mAh', { anchor: 'middle', size: 3.2 }) + hl(10, 48, 40, 3, 3) });
        s.box(8, 112, z, 99, 40, 0.8, { r: 1.5, top: rr(1.5, 1.5, 96, 37, 1) + T(3, 37, 'MAIN BOARD', { size: 2.2 }) });
        s.chip(20, 118, z + 0.8, 13, 13, 1, 'SOC', { size: 2.2 }); s.chip(40, 120, z + 0.8, 10, 8, 1, 'FLASH', { size: 1.5 });
        s.chip(58, 118, z + 0.8, 8, 8, 0.9, 'PMIC', { size: 1.3 }); s.chip(74, 119, z + 0.8, 9, 9, 0.9, 'WIFI', { size: 1.5 });
        s.box(88, 116, z + 0.8, 14, 6, 0.6, { cls: 'mt', top: pa('M1 5V1h3v4h3V1h3v4h3', 'trace') });               // antenna
        fpc(s, 30, 138, z + 0.8, 20, 'x');
        smds(s, z + 0.8, [[58, 130, 2, 1.2], [62, 130, 2, 1.2], [66, 130, 2, 1.2], [76, 132, 1.2, 2], [80, 132, 1.2, 2], [90, 128, 3, 3, 1.2]]);
        s.box(52.8, 152, z, 9.4, 8, 3.2, { cls: 'mt', r: 0.6, front: usbCFace(9.4, 3.2) });
        wire(s, [70, 106, z + 2], [70, 113, z + 0.8], 3); },
      s => s.box(2, 2, 4.4, W - 4, D - 4, 1, { cls: 'mt', r: 8, top: rr(4, 4, W - 12, D - 12, 5) + pa(`M4 78H${W - 8}M55.5 4V${D - 8}`) + hl(60, 110, 44, 6, 6) +
        [[6, 6], [105, 6], [6, 78], [105, 78], [6, 150], [105, 150]].map(([x, y]) => screw(x, y, 1.1)).join('') + T(12, 151.5, 'FRAME', { size: 2.6 }) }),
      s => s.box(7.5, 8, 5.4, 100, 132, 1, { cls: 'dk', r: 1, top: rr(5, 4, 90, 122, 0) + T(10, 17, '', { cls: 'ot', id: 'ch', size: 4.2 }) +
        pa(Array.from({ length: 14 }, (_, i) => `M10 ${27 + i * 6}H${i % 5 === 4 ? 58 : 90}`).join(''), 'orule') + T(50, 117, '', { cls: 'ot', id: 'pg', size: 3, anchor: 'middle' }) +
        rr(10, 120.6, 80, 1.6, 0.8) + `<rect class="padf" data-id="bar" x="10" y="120.6" width="1" height="1.6"/>` + T(5, 130.6, 'E-INK PANEL', { size: 2 }) }),
      s => sheet(s, 7.5, 8, 6.4, 100, 132, 0.6, 1, Array.from({ length: 5 }, (_, i) => rr(13.5 + i * 17.5, 127.6, 3, 1.4, 0.2, 'padf')).join('') + T(95, 130.6, 'LIGHT GUIDE', { anchor: 'end', size: 2 })),
      s => { frameBox(s, 0, 0, 7, W, D, 1.2, 9, [12.5, 12, 90, 122], rr(11.5, 11, 92, 124, 0.5) + T(8, 139, 'BEZEL', { size: 2.4 }));
        s.box(28, 142, 8.2, 24, 11, 0.8, { k: 'prev', cls: 'mt', r: 2.5, top: pa('M13.5 3L10.5 5.5L13.5 8', 'lead') });
        s.box(63, 142, 8.2, 24, 11, 0.8, { k: 'next', cls: 'mt', r: 2.5, top: pa('M10.5 3L13.5 5.5L10.5 8', 'lead') }); },
    ];
  },
  press(k, st) { if (k === 'next') st.n = Math.min(283, st.n + 1); if (k === 'prev') st.n = Math.max(0, st.n - 1); },
  paint(ui, st) {
    const page = 1 + Math.min(st.n, 283);
    ui.txt('ch', 'chapter ' + (1 + Math.floor((page - 1) / 24))); ui.txt('pg', `page ${page} of 284`); ui.attr('bar', 'width', n3(80 * page / 284));
    return `page ${page} of 284`;
  },
});

// ─────────────────────────────────────── 9 · Smart speaker ───────────────────────────────────────
product({
  slug: 'speaker', short: 'Smart speaker', name: 'Smart speaker, compact', step: 55, sw: 'mute', keys: { m: 'mute' },
  hint: 'Drag Explode · press a layer · the top button mutes the microphones',
  aria: 'Isometric compact smart speaker taken apart into base, amplifier board, driver, enclosure, microphone board and top cap. A slider spreads the layers; pressing one names it; the mute button lights the ring and switches the microphones off.',
  note: `${pick(6)} <kbd>M</kbd> or the round button on the cap mutes the microphones; the ring on the cap and on the board beneath lights while they are off. A generic puck about 98 mm across and 41 mm tall.`,
  layers: [
    { name: 'base', fact: 'rubber foot · the power jack and the screws hide underneath' },
    { name: 'amplifier board', fact: 'power supply, wi-fi and a class-d amplifier · class d runs near 90% efficient, so it needs no heat sink' },
    { name: 'driver', fact: 'full-range driver about 40 mm across · a coil in a magnet gap pushes the cone' },
    { name: 'enclosure', fact: 'sealed plastic drum wrapped in fabric that sound passes through' },
    { name: 'microphone board', fact: 'far-field microphones in a ring · the delay between them tells where a voice is' },
    { name: 'top cap', fact: 'touch-sensitive top · the mute button cuts the microphones in hardware' },
  ],
  draw() {
    const c = 49, mesh = (q, h) => vl(-q + 2, 1, h - 2, Math.floor(q - 1), 2) + hl(-q + 1, 3, 2 * q - 2, Math.floor(h / 3), 3);
    return [
      s => { s.cyl(c, c, 0, 45, 1.5, { cls: 'dk' });
        s.cyl(c, c, 1.5, 47, 4.5, { cls: 'dk', top: ci(0, 0, 44) + around(4, () => screw(0, -38, 1.2)) + rr(-10, 22, 20, 8, 1) + T(0, 27.6, 'DC 15 W', { anchor: 'middle', size: 2.4 }) + T(0, -22, 'BASE', { anchor: 'middle', size: 3 }) });
        s.box(95.6, 45, 1.6, 3, 8, 4.2, { cls: 'dk', r: 0.5, side: jackFace(8, 4.2, 1.4) }); },
      s => { const z = 6;
        s.cyl(c, c, z, 40, 1.2, { top: ci(0, 0, 38.5) + T(0, 35, 'AMPLIFIER', { anchor: 'middle', size: 2.6 }) + pa('M-30 -8h14v10h20', 'trace') });
        s.box(43, 27, z + 1.2, 14, 10, 1.6, { cls: 'mt', r: 0.4, top: T(7, 6, 'WI-FI', { anchor: 'middle', size: 1.8 }) });
        s.cyl(29, 47, z + 1.2, 3.5, 6, { cls: 'dk', top: pa('M-2.2 0H2.2') }); s.cyl(29, 59, z + 1.2, 3.5, 6, { cls: 'dk', top: pa('M-2.2 0H2.2') });   // bulk capacitors
        s.box(69, 45, z + 1.2, 8, 8, 5, { cls: 'mt', r: 1, top: rr(1.5, 1.5, 5, 5, 2.5) }); s.box(69, 57, z + 1.2, 8, 8, 5, { cls: 'mt', r: 1, top: rr(1.5, 1.5, 5, 5, 2.5) });   // output inductors
        s.chip(55, 63, z + 1.2, 9, 9, 1.2, 'AMP', { size: 1.8, leads: 'xy' }); s.chip(39, 65, z + 1.2, 7, 7, 1, 'DSP', { size: 1.4 });
        s.box(45, 76, z + 1.2, 10, 5, 4, { cls: 'lt', r: 0.4, top: ci(3, 2.5, 0.7, 'dot') + ci(7, 2.5, 0.7, 'dot') }); },
      s => { s.cyl(c, c, 14, 11, 6, { cls: 'mt', wall: T(0, 4, 'MAGNET', { anchor: 'middle', size: 1.8 }) });
        s.cyl(c, c, 20, 21, 4, { cls: 'dk', wall: vl(-12, 0.8, 2.4, 9, 3) });
        s.cyl(c, c, 24, 22.5, 1, { cls: 'mt', top: ci(0, 0, 20.5) + ci(0, 0, 17.5) + rings(0, 0, 9, 15, 3) + ci(0, 0, 6, 'padf') + around(4, () => screw(0, -21.3, 0.7)) }); },
      s => s.cyl(c, c, 6, 49, 30, { wall: mesh(49 / Math.SQRT2, 30), top: ci(0, 0, 47) + ci(0, 0, 23, 'slot') + rings(0, 0, 8, 20, 4) + around(6, () => ci(0, -43.5, 1.2, 'slot')) + T(0, 36, 'ENCLOSURE', { anchor: 'middle', size: 3 }) }),
      s => s.cyl(c, c, 36, 43, 1.6, { top: ci(0, 0, 41.5) + `<g class="led" data-id="ring">${around(12, () => `<rect class="face" x="-1.5" y="-40" width="3" height="2.4" rx=".3"/>`)}</g>` +
        around(4, () => `<g transform="rotate(45)">${ci(0, -30, 1.3, 'padf') + ci(0, -30, 0.45, 'dot')}</g>`) + rr(-7, -6, 14, 12, 0.5) + T(0, 1, 'TOUCH', { anchor: 'middle', size: 2 }) +
        rr(-6, 22, 12, 3, 0.4, 'padf') + T(0, 17, 'MIC ARRAY', { anchor: 'middle', size: 2.4 }) }),
      s => { s.cyl(c, c, 36, 49, 5, { cls: 'dk', top: `<g class="led" data-id="halo"><path class="face" fill-rule="evenodd" d="${annulus(46, 43.5)}"/></g>` +
          pa('M-25 0h7M18 0h7M21.5 -3.5v7', 'lead') + ci(0, -18, 2.4) + T(0, -24, 'TOP CAP', { anchor: 'middle', size: 2.4 }) });
        s.cyl(c, 67, 41, 6, 0.8, { k: 'mute', cls: 'mt', top: rr(-1.2, -3.2, 2.4, 4.2, 1.2) + pa('M-2.4 -.6a2.4 2.4 0 0 0 4.8 0M0 1.8v1.6M-3.6 -3.6L3.6 3.6', 'lead') }); },
    ];
  },
  paint(ui, st) { ui.cls('ring', 'on', st.on); ui.cls('halo', 'on', st.on); return st.on ? 'microphones off · ring lit' : 'listening'; },
});
})();
