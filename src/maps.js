'use strict';
/* Maps & wayfinding: places drawn as scale models, each with something that travels through it.
   Every figure states its own scale in its note. North is the -y direction (up and to the right on the page).
   Stacked floors carry one id per floor so the Floors slider can pull them apart. */
(() => {
category('maps', 'Maps & wayfinding');

// ---- shared helpers ----
const NEAR = [1e5, 1e5, 1e5, 1e5, 1e5, 1e5];                       // bounds that sort a part in front of everything (markers)
const pct = v => Math.round(v * 100) + '%';
const FLOORS = { k: 'gap', label: 'Floors', min: 0, max: 1, step: 0.01, format: pct };
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + two(s % 60); };
const span = s => { s = Math.max(0, Math.round(s)); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + two(s % 60) + ' s'; };
const smooth = u => u * u * (3 - 2 * u);
const cap = (w, d, str, size = 5, cls = 'mark') => T(w / 2, d / 2 + size * 0.35, str, { anchor: 'middle', size, cls });

// polylines of [x, y] or [x, y, z]
const seg = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
const plen = p => p.reduce((sum, q, i) => i ? sum + seg(p[i - 1], q) : 0, 0);
function along(p, d) {                                               // the point d along a polyline, and the leg it is on
  for (let i = 1; i < p.length; i++) {
    const l = seg(p[i - 1], p[i]);
    if (d <= l || i === p.length - 1) { const u = l ? clamp(d / l, 0, 1) : 0, a = p[i - 1], b = p[i];
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * u, i - 1]; }
    d -= l;
  }
  return [p[0][0], p[0][1], p[0][2] || 0, 0];
}
const dPath = (p, ox = 0, oy = 0) => p.map((q, i) => (i ? 'L' : 'M') + n3(q[0] - ox) + ' ' + n3(q[1] - oy)).join('');
const upTo = (p, d) => { const out = [p[0]]; for (let i = 1; i < p.length; i++) { const l = seg(p[i - 1], p[i]); if (d < l) { out.push(along([p[i - 1], p[i]], d)); break; } out.push(p[i]); d -= l; } return out; };
const dseg = (p, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], l = vx * vx + vy * vy, u = l ? clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l, 0, 1) : 0; return Math.hypot(p[0] - a[0] - u * vx, p[1] - a[1] - u * vy); };
const dline = (p, pts) => Math.min(...pts.slice(1).map((q, i) => dseg(p, pts[i], q)));
// would box b = [x0,y0,z0,x1,y1,z1] stand between point p and the viewer, who looks along (1,1,1)?
const hides = (b, p) => Math.max(b[0] - p[0], b[1] - p[1], b[2] - p[2], 0.01) < Math.min(b[3] - p[0], b[4] - p[1], b[5] - p[2]);
const inRect = (p, r, m = 0) => p[0] >= r[0] - m && p[0] <= r[2] + m && p[1] >= r[1] - m && p[1] <= r[3] + m;

// a pressable box that can also be moved: the outer group takes the id that ui.move shifts, the inner one sinks when pressed
function pbox(s, k, x, y, z, w, d, h, o = {}) {
  if (!o.id) return s.box(x, y, z, w, d, h, { ...o, k });
  return s.raw([x, y, z, x + w, y + d, z + h], `<g class="press${o.cls ? ' ' + o.cls : ''}" data-k="${k}">` + boxSvg(x, y, z, w, d, h, o.r || 0, o) + '</g>', { id: o.id });
}
// a label lying on the ground that can carry a floor id
function lab(s, x, y, z, str, o = {}) {
  const fs = o.size || 5, w = str.length * fs * 0.62, a = o.anchor || 'middle', x0 = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x;
  return s.raw(o.rot ? [x - fs, y - w, z, x, y, z] : [x0, y - fs, z, x0 + w, y, z], topSvg(x, y, z, T(0, 0, str, { size: fs, anchor: a, cls: o.cls, rot: o.rot })), { cls: 'deco', id: o.id });
}
function tree(s, x, y, z = 0, r = 3, id) {
  s.cyl(x, y, z, r * 0.22, r, { cls: 'deco', id });
  s.cyl(x, y, z + r, r, r * 1.3, { cls: 'deco', id, top: `<circle class="detail" r="${n3(r * 0.5)}"/>` });
}
function north(s, x, y, z = 0, r = 8) {                              // arrow points to -y
  s.flat(x - r, y - r, z, 2 * r, 2 * r, `<circle class="detail" cx="${r}" cy="${r}" r="${r}"/><path class="lead" d="M${r} ${2 * r - 2}V2M${r - 3} 6L${r} 2L${r + 3} 6"/>` + T(r + 2, r + 3, 'N', { size: r * 0.55, cls: 'mark' }), { cls: 'deco' });
}
function scaleBar(s, x, y, z, len, label, size = 4) {
  s.flat(x, y, z, len, size + 6, `<path class="lead" d="M0 0V3H${len}V0M${len / 2} 3V1.2"/>` + T(0, size + 4.5, '0', { size, cls: 'mark' }) + T(len, size + 4.5, label, { size, cls: 'mark', anchor: 'end' }), { cls: 'deco' });
}
const trackX = (len, g = 4, pitch = 3) => { let p = ''; for (let i = 1.5; i < len; i += pitch) p += `M${n3(i)} -1V${g + 1}`; return `<path class="detail" d="${p}"/><path class="lead" d="M0 0H${len}M0 ${g}H${len}"/>`; };
const trackY = (len, g = 4, pitch = 3) => { let p = ''; for (let i = 1.5; i < len; i += pitch) p += `M-1 ${n3(i)}H${g + 1}`; return `<path class="detail" d="${p}"/><path class="lead" d="M0 0V${len}M${g} 0V${len}"/>`; };
const treads = (w, d, alongX = true) => { let p = ''; const n = Math.max(3, Math.round((alongX ? w : d) / 2)); for (let i = 1; i < n; i++) p += alongX ? `M${n3(w * i / n)} 0V${d}` : `M0 ${n3(d * i / n)}H${w}`; return `<rect class="detail" width="${w}" height="${d}"/><path class="detail" d="${p}"/>`; };
function flight(s, x, y, z, w, d, rise, n, dir, o = {}) {            // solid steps climbing toward dir: '+x' '-x' '+y' '-y'
  for (let i = 0; i < n; i++) { const h = rise * (i + 1) / n, a = dir[0] === '+' ? i : n - 1 - i;
    dir[1] === 'x' ? s.box(x + a * w / n, y, z, w / n, d, h, { cls: 'deco', id: o.id }) : s.box(x, y + a * d / n, z, w, d / n, h, { cls: 'deco', id: o.id }); }
}
function wall(s, x0, y0, x1, y1, h, gaps = []) {                      // axis-aligned wall 1.5 thick; gaps are [centre, width] along it
  const horiz = y0 === y1; let at = horiz ? x0 : y0;
  const put = (p, q) => { if (q - p < 0.5) return; horiz ? s.box(p, y0 - 0.75, 0, q - p, 1.5, h, { cls: 'deco' }) : s.box(x0 - 0.75, p, 0, 1.5, q - p, h, { cls: 'deco' }); };
  gaps.slice().sort((m, n) => m[0] - n[0]).forEach(([c, w]) => { put(at, c - w / 2); at = c + w / 2; });
  put(at, horiz ? x1 : y1);
}
// "you are here" markers: a pin on a stalk, lit because it is the live thing on the map
const pinSvg = (z, h = 8, r = 2.4) => cylSvg(0, 0, z, 0.5, h) + cylSvg(0, 0, z + h, r, 1.5);
const pin = (s, id, h, r) => s.raw(NEAR, pinSvg(0, h, r), { id, cls: 'led on deco' });
// one marker per floor, each sorted with its own floor so the slab above hides it properly; only one shows at a time
function levelPins(s, n, rect, H, base, draw) { for (let L = 0; L < n; L++) s.raw([rect[0], rect[1], L * H + base, rect[2], rect[3], (L + 1) * H], draw(L * H + base), { id: 'm' + L, cls: 'led on deco' }); }
function showPin(ui, n, L, x, y, dz) { for (let i = 0; i < n; i++) ui.attr('m' + i, 'display', i === L ? 'inline' : 'none'); ui.move('m' + L, x, y, dz); }
const winRow = (len, h, pitch = 10, w = 6) => { let o = ''; for (let x = (pitch - w) / 2; x < len - w; x += pitch) o += `<rect class="detail" x="${n3(x)}" y="${n3(h * 0.25)}" width="${w}" height="${n3(h * 0.5)}"/>`; return o; };

// ─────────────────────────────── 1 · office building with a lift ───────────────────────────────
{
const W = 150, D = 44, H = 16, N = 5, SP = 30, FH = 4, SPEED = 2.5;
const NAMES = ['g', '1', '2', '3', '4'], USE = ['lobby', 'studio', 'offices', 'workshop', 'canteen'];
BOARDS.push({
  cat: 'maps', slug: 'lift', short: 'Office lift', name: 'Office building · five floors and a lift',
  hint: 'Press a landing · the car travels there',
  aria: 'Isometric cutaway of a five-storey office building with an open lift shaft at one end. Pressing a landing calls the lift car to that floor; a slider pulls the floors apart.',
  note: 'Scale: 1 unit = 25 cm, floors 4 m apart. Press a landing beside the shaft, or <kbd>G</kbd> <kbd>1</kbd>–<kbd>4</kbd>, to call the car. The readout gives the floors crossed, the height and the travel time at a steady 2.5 m/s (no allowance for starting and stopping). The Floors slider lifts each storey clear of the one below so the back rooms show.',
  keys: { g: 'fl0', 1: 'fl1', 2: 'fl2', 3: 'fl3', 4: 'fl4' }, pad: [0, SP * (N - 1), 0, 0], controls: [FLOORS],
  scene() {
    const s = Scene();
    s.box(-14, -14, -2, W + 58, D + 48, 2, { cls: 'deco', top: `<path class="detail" d="M0 ${D + 27}H${W + 58}M${W + 46} 0V${D + 48}"/><rect class="detail" x="64" y="${D + 14}" width="28" height="9"/>` });
    for (let i = 0; i < N; i++) {
      const z = i * H, id = 'f' + i;
      const fit = i === 4 || i === 0 ? '<circle class="detail" cx="8" cy="8" r="3"/><circle class="detail" cx="19" cy="8" r="3"/>' : '<rect class="detail" x="3" y="4" width="8" height="4"/><rect class="detail" x="15" y="4" width="8" height="4"/><path class="detail" d="M7 9.5v2M19 9.5v2"/>';
      s.box(0, 0, z, W, D, 2, { id, top: `<path class="detail" d="M2 21.5H${W - 2}M2 25.5H${W - 34}"/>` });
      s.box(0, 0, z + 2, W, 1, 9, { id, cls: 'deco', front: winRow(W, 9) });
      s.box(0, 1, z + 2, 1, D - 1, 9, { id, cls: 'deco', side: winRow(D - 1, 9) });
      for (let j = 0; j < 5; j++) s.box(3 + j * 29, 2, z + 2, 27, 17, 2.5, { id, cls: 'deco', top: fit + '<path class="lead" d="M10 17h7"/>' });
      for (let j = 0; j < 4; j++) s.box(3 + j * 29, 27, z + 2, 27, 16, 2.5, { id, cls: 'deco', top: fit + '<path class="lead" d="M10 0h7"/>' });
      lab(s, 134, 40, z + 2, USE[i], { size: 4, id });
      s.cyl(124, 30, z + 2, 1.6, 3, { cls: 'deco', id });
      pbox(s, 'fl' + i, W, 24, z, 22, 20, 2, { id, top: '<rect class="detail" x="2" y="2" width="18" height="16" rx="1"/>' + cap(22, 20, NAMES[i].toUpperCase(), 9) });
      [[W + 1.5, 3], [W + 19.5, 3], [W + 1.5, 20.5], [W + 19.5, 20.5]].forEach(([px, py]) => s.box(px, py, z, 1, 1, H, { id, cls: 'deco mt' }));
    }
    // the car: its sorting box spans the whole shaft, so it keeps its place in the drawing order wherever it stands
    s.raw([W + 4, 5, 0, W + 18, 19, N * H], boxSvg(W + 4, 5, 2, 14, 14, 12, 1.5, {
      top: '<rect class="glass" x="2.5" y="3" width="9" height="8" rx="1"/>' + T(7, 9.3, 'G', { cls: 'ot', id: 'ind', size: 6, anchor: 'middle' }),
      front: '<rect class="detail" x="1.5" y="1.5" width="11" height="9.5"/><path class="lead" d="M7 1.5V11"/>', side: '<rect class="detail" x="2" y="2" width="10" height="5"/>' }), { id: 'car', cls: 'mt deco' });
    for (let x = 6; x <= 46; x += 20) tree(s, x, D + 12);
    for (let x = 106; x <= 146; x += 20) tree(s, x, D + 12);
    lab(s, 78, D + 20.5, 0, 'entrance', { size: 4 });
    scaleBar(s, 4, D + 30, 0, 40, '10 m', 3.5);
    north(s, W + 30, D + 12, 0, 7);
    return s.html();
  },
  run(ui) {
    const st = { from: 0, to: 0, t0: -1e9, gap: 0.6, n: 0, m: 0 };
    const dur = () => Math.abs(st.to - st.from) * FH / SPEED * 1000;
    const pos = now => { const d = dur(); return d ? st.from + (st.to - st.from) * clamp((now - st.t0) / d, 0, 1) : st.to; };
    return {
      get: k => st[k], set(k, v) { if (k === 'gap') st.gap = clamp(+v || 0, 0, 1); },
      press(k, down, now) {
        if (!down || !/^fl[0-4]$/.test(k)) return;
        const f = +k[2], p = pos(now); st.n++;
        if (f === st.to) return;
        st.m += (Math.abs(f - p) - Math.abs(st.to - p)) * FH + Math.abs(st.to - p) * FH * 0;   // drop the unfinished part of an interrupted run
        st.m -= 0; st.from = p; st.to = f; st.t0 = now;
      },
      save: () => ({ f: st.to, n: st.n }),
      load(o) {
        if (Number.isInteger(o.f) && o.f >= 0 && o.f < N) { st.from = st.to = o.f; st.t0 = -1e9; }
        if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 9999);
      },
      tick(now) {
        const p = pos(now), g = st.gap * SP, d = Math.abs(st.to - st.from), left = Math.abs(st.to - p);
        for (let i = 0; i < N; i++) { ui.move('f' + i, 0, 0, g * i); ui.kcls('fl' + i, 'sel', i === st.to); }
        ui.move('car', 0, 0, p * (H + g)); ui.txt('ind', NAMES[Math.round(p)].toUpperCase());
        if (left > 1e-6) return `to floor ${NAMES[st.to]} · ${+d.toFixed(1)} floor${d === 1 ? '' : 's'} · ${(d * FH).toFixed(1)} m · ${(d * FH / SPEED).toFixed(1)} s at ${SPEED} m/s · car ${(p * FH).toFixed(1)} m up`;
        return `floor ${NAMES[st.to]} · ${USE[st.to]} · ${(st.to * FH).toFixed(1)} m up · ${st.n} call${st.n === 1 ? '' : 's'}`;
      },
    };
  },
});
}

// ─────────────────────────────── 2 · transit interchange ───────────────────────────────
{
const H = 14, SP = 26, HEAD = 240, PACE = 1.2;
const NAME = { east: 'east door', north: 'north door', p1: 'platform 1', p2: 'platform 2', p3: 'platform 3', p4: 'platform 4' };
const DIRN = { p1: 'eastbound', p2: 'westbound', p3: 'northbound', p4: 'southbound' }, PH = { p1: 0, p2: 0.5, p3: 0.25, p4: 0.75 };
// each place's walk from the middle of the concourse, as [x, y, level]
const WALK = {
  east: [[100, 77, 1], [150, 77, 1], [159, 75, 1]],
  north: [[100, 77, 1], [131, 50, 1], [131, 33, 1]],
  p1: [[100, 77, 1], [90, 104, 1], [86, 114, 1], [66, 114, 0], [100, 117, 0]],
  p2: [[100, 77, 1], [144, 104, 1], [144, 150, 1], [138, 150.5, 1], [118, 150.5, 0], [105, 152, 0]],
  p3: [[100, 77, 1], [62, 63, 1], [12, 63, 1], [12, 48, 2], [12, 40, 2]],
  p4: [[100, 77, 1], [80, 80, 1], [60, 80, 2], [50, 80, 2], [50, 60, 2]],
};
const lev3 = p => p.map(q => [q[0], q[1], q[2] * H]);
const routeOf = (a, b) => lev3(WALK[a].slice().reverse().concat(WALK[b].slice(1)));
// a train's place in its cycle: -1 arriving from afar, 0 standing at the platform, +1 gone
function ride(u) {
  if (u < 0.3) { const a = u / 0.3; return { off: -(1 - a) * (1 - a), vis: clamp(a * 5, 0, 1) }; }
  if (u < 0.6) return { off: 0, vis: 1 };
  if (u < 0.9) { const a = (u - 0.6) / 0.3; return { off: a * a, vis: clamp((1 - a) * 5, 0, 1) }; }
  return { off: 1, vis: 0 };
}
const carX = (x, y, z, L) => boxSvg(x, y, z, L, 6, 6.5, 1.5, { top: `<rect class="detail" x="2" y="1.2" width="${L - 4}" height="3.6" rx="1"/>`, front: `<path class="lead" d="M3 2.4H${L - 3}"/><path class="detail" d="M${L / 3} 1V6.5M${L * 2 / 3} 1V6.5"/>` });
const carY = (x, y, z, L) => boxSvg(x, y, z, 6, L, 6.5, 1.5, { top: `<rect class="detail" x="1.2" y="2" width="3.6" height="${L - 4}" rx="1"/>`, side: `<path class="lead" d="M3 2.4H${L - 3}"/><path class="detail" d="M${L / 3} 1V6.5M${L * 2 / 3} 1V6.5"/>` });
BOARDS.push({
  cat: 'maps', slug: 'interchange', short: 'Interchange', name: 'Transit interchange · two lines and a concourse',
  hint: 'Press two places · walk between them',
  aria: 'Isometric model of a three-level interchange: a low east–west line, a concourse at street level and a north–south line on a viaduct that crosses above. Trains call at four platforms; pressing doors and platforms sets a walking route and the readout gives its length, stairs, time and the next departure.',
  note: 'Scale: 1 unit = 50 cm; the three levels are 7 m apart. Press any two of the doors and platforms: the marker walks from the first to the second and the readout gives the distance, the flights of stairs, the time at 1.2 m/s and when the next train leaves that platform. Each platform has a train every 4 minutes; the scrubber is one such headway. <kbd>E</kbd> <kbd>N</kbd> are the doors, <kbd>1</kbd>–<kbd>4</kbd> the platforms. Platform 2 is reached by the footbridge, platform 3 by the subway under the viaduct.',
  keys: { e: 'east', n: 'north', 1: 'p1', 2: 'p2', 3: 'p3', 4: 'p4' }, pad: [0, SP * 2, 0, 0],
  controls: [timeline({ period: 16, label: 'Headway', format: v => mmss(v * HEAD) }), FLOORS],
  scene() {
    const s = Scene();
    // level 0: line a, east–west, in a cutting
    s.box(-40, 106, -1.5, 300, 56, 1.5, { top: '<path class="detail" d="M0 2H300M0 54H300"/>' });
    s.flat(-40, 126, 0, 300, 4, trackX(300), { cls: 'deco' }); s.flat(-40, 138, 0, 300, 4, trackX(300), { cls: 'deco' });
    s.box(40, 110, 0, 150, 13, 2.5, { k: 'p1', top: '<path class="detail" d="M0 11.5H150"/>' + T(8, 8.5, '1', { cls: 'mark', size: 7 }) + T(104, 7.5, 'eastbound', { size: 4 }) });
    s.box(40, 145, 0, 150, 13, 2.5, { k: 'p2', top: '<path class="detail" d="M0 1.5H150"/>' + T(8, 10.5, '2', { cls: 'mark', size: 7 }) + T(40, 10, 'westbound', { size: 4 }) });
    [[52, 113], [150, 113], [60, 153.5], [160, 153.5]].forEach(([x, y]) => s.box(x, y, 2.5, 8, 2, 1.2, { cls: 'deco' }));
    s.raw([-40, 125, 0, 260, 131, 7.5], [0, 1, 2].map(i => carX(62 + i * 36, 125, 0.6, 34)).join(''), { id: 'ta1', cls: 'mt deco' });
    s.raw([-40, 137, 0, 260, 143, 7.5], [0, 1, 2].map(i => carX(62 + i * 36, 137, 0.6, 34)).join(''), { id: 'ta2', cls: 'mt deco' });
    s.box(238, 121, 0, 24, 26, 10, { cls: 'deco dk', top: T(12, 15, 'tunnel', { size: 4, anchor: 'middle' }) });
    flight(s, 66, 111, 2.5, 20, 7, 11.5, 6, '+x'); flight(s, 118, 147, 2.5, 20, 7, 11.5, 6, '+x');
    lab(s, 196, 160.8, 0, 'line a · east–west', { size: 3.6, anchor: 'start' });
    // level 1: the concourse at street level, with a footbridge to platform 2 and a subway to platform 3
    const v1 = { id: 'v1', cls: 'deco' };
    let tiles = ''; for (let x = 10; x < 90; x += 10) tiles += `M${x} 0V70`; for (let y = 10; y < 70; y += 10) tiles += `M0 ${y}H90`;
    s.box(60, 40, H, 90, 70, 1.5, { id: 'v1', top: `<path class="detail" d="${tiles}"/>` });
    s.box(4, 56, H, 56, 14, 1.5, { id: 'v1', top: `<g transform="translate(2 2)">${treads(14, 10)}</g>` + T(24, 9, 'subway', { size: 3.6 }) });
    s.box(138, 110, H, 12, 42, 1.5, { id: 'v1', top: '<path class="detail" d="M1.5 0V42M10.5 0V42"/>' + T(8, 36, 'bridge', { size: 3.6, rot: -90 }) });
    for (let j = 0; j < 7; j++) s.box(108, 45 + j * 9, H + 1.5, 5, 2, 3.5, { id: 'v1', cls: 'deco mt' });
    for (let j = 0; j < 3; j++) s.box(118 + j * 8, 41, H + 1.5, 5, 3, 5, { id: 'v1', cls: 'deco dk', front: '<rect class="detail" x="1" y="1" width="3" height="2"/>' });
    s.box(122, 92, H + 1.5, 14, 10, 5, { id: 'v1', cls: 'deco', top: cap(14, 10, 'kiosk', 3.2, 'silk') });
    flight(s, 60, 76, H + 1.5, 20, 8, 16.5, 7, '-x', v1);
    pbox(s, 'east', 150, 60, H, 18, 30, 1.5, { id: 'v1', top: '<path class="detail" d="M4 3V27M8 3V27"/>' + T(14.5, 26, 'EAST', { size: 4.5, cls: 'mark', rot: -90 }) });
    pbox(s, 'north', 116, 26, H, 30, 14, 1.5, { id: 'v1', top: '<path class="detail" d="M3 9H27M3 12H27"/>' + cap(30, 9, 'NORTH', 4.5) });
    lab(s, 84, 104, H + 1.5, 'concourse', { size: 4.5, id: 'v1' });
    lab(s, 86, 52, H + 1.5, 'gates', { size: 3.4, id: 'v1' });
    // level 2: line b, north–south, on a viaduct crossing over line a
    s.box(4, -60, 2 * H, 54, 240, 1.5, { id: 'v2' });
    s.flat(23, -60, 2 * H + 1.5, 4, 240, trackY(240), { id: 'v2', cls: 'deco' }); s.flat(35, -60, 2 * H + 1.5, 4, 240, trackY(240), { id: 'v2', cls: 'deco' });
    s.box(4, -60, 2 * H + 1.5, 1, 240, 2, { id: 'v2', cls: 'deco' });
    s.box(57, 100, 2 * H + 1.5, 1, 80, 2, { id: 'v2', cls: 'deco' });
    pbox(s, 'p3', 6, 0, 2 * H + 1.5, 13, 100, 2.5, { id: 'v2', top: '<path class="detail" d="M11.5 0V100"/>' + T(4, 12, '3', { cls: 'mark', size: 7 }) + T(8, 92, 'northbound', { size: 4, rot: -90 }) + `<g transform="translate(1.5 40)">${treads(9, 12, false)}</g>` });
    pbox(s, 'p4', 43, 0, 2 * H + 1.5, 13, 100, 2.5, { id: 'v2', top: '<path class="detail" d="M1.5 0V100"/>' + T(4.5, 12, '4', { cls: 'mark', size: 7 }) + T(9.5, 62, 'southbound', { size: 4, rot: -90 }) });
    s.raw([22, -60, 2 * H + 1.5, 28, 180, 2 * H + 9], [0, 1].map(i => carY(22, 15 + i * 36, 2 * H + 2.1, 34)).join(''), { id: 'tb1', cls: 'mt deco' });
    s.raw([34, -60, 2 * H + 1.5, 40, 180, 2 * H + 9], [0, 1].map(i => carY(34, 15 + i * 36, 2 * H + 2.1, 34)).join(''), { id: 'tb2', cls: 'mt deco' });
    lab(s, 32.8, 176, 2 * H + 1.5, 'line b · north–south', { size: 3.6, rot: -90, anchor: 'start', id: 'v2' });
    scaleBar(s, 196, 172, 0, 40, '20 m', 3.5); north(s, 250, 176, 0, 7);
    pin(s, 'me', 9, 2.4);
    return s.html();
  },
  run(ui) {
    const st = { a: 'east', b: 'p1', t: 0, gap: 0.5 };
    return {
      get: k => st[k], set(k, v) { if (k === 't' || k === 'gap') st[k] = clamp(+v || 0, 0, 1); },
      press(k, down) { if (down && NAME[k] && k !== st.b) { st.a = st.b; st.b = k; } },
      save: () => ({ a: st.a, b: st.b }),
      load(o) { if (typeof o.a === 'string' && typeof o.b === 'string' && NAME.hasOwnProperty(o.a) && NAME.hasOwnProperty(o.b) && o.a !== o.b) { st.a = o.a; st.b = o.b; } },
      tick() {
        const g = st.gap * SP, up = z => z + z / H * g;
        ui.move('v1', 0, 0, g); ui.move('v2', 0, 0, 2 * g);
        const place = (id, u, dx, dy, dz) => { const r = ride(u % 1), far = r.off < 0 ? -r.off : r.off; ui.move(id, dx(r.off, far), dy(r.off, far), dz); ui.attr(id, 'opacity', n3(r.vis)); };
        place('ta1', st.t + PH.p1, (o, f) => o < 0 ? -f * 100 : f * 92, () => 0, 0);
        place('ta2', st.t + PH.p2, (o, f) => o < 0 ? f * 92 : -f * 100, () => 0, 0);
        place('tb1', st.t + PH.p3, () => 0, (o, f) => o < 0 ? f * 95 : -f * 75, 2 * g);
        place('tb2', st.t + PH.p4, () => 0, (o, f) => o < 0 ? -f * 75 : f * 95, 2 * g);
        Object.keys(NAME).forEach(k => ui.kcls(k, 'sel', k === st.a || k === st.b));
        const r = routeOf(st.a, st.b), len = plen(r), me = along(r, st.t * len);
        ui.move('me', me[0], me[1], up(me[2]) + 3);
        const fl = (WALK[st.a][WALK[st.a].length - 1][2] !== 1) + (WALK[st.b][WALK[st.b].length - 1][2] !== 1), secs = len * 0.5 / PACE;
        let out = `${NAME[st.a]} → ${NAME[st.b]} · ${Math.round(len * 0.5)} m · ${fl ? fl + ' flight' + (fl > 1 ? 's' : '') : 'level'} · ${mmss(secs)} at ${PACE} m/s`;
        if (DIRN[st.b]) { const u = (st.t + PH[st.b]) % 1, wait = ((0.6 - u + 1) % 1) * HEAD; out += ` · ${DIRN[st.b]} ${u >= 0.3 && u < 0.6 ? 'boarding · ' : ''}leaves in ${mmss(wait)}`; }
        return out;
      },
    };
  },
});
}

// ─────────────────────────────── 3 · metro line ───────────────────────────────
{
const LINE = [[20, 150], [170, 150], [170, 40], [300, 40]], UNIT = 20, V = 10, DWELL = 30;
const STOPS = [['millrow', 10], ['eelpond', 65], ['cornhall', 120], ['oldgate', 195], ['lanternhill', 228], ['fenpark', 310], ['quayend', 375]];
const SPOS = STOPS.map(([, d]) => along(LINE, d));
const runSecs = (i, j) => Math.abs(STOPS[j][1] - STOPS[i][1]) * UNIT / V;
// one cycle of the timetable: out to the far end and back, standing 30 s at every call
const EV = []; let CYCLE = 0;
{ const order = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  order.forEach((sidx, n) => { const next = order[(n + 1) % order.length], dir = next > sidx ? 1 : -1;
    EV.push({ t0: CYCLE, t1: CYCLE + DWELL, at: sidx, dir }); CYCLE += DWELL;
    EV.push({ t0: CYCLE, t1: CYCLE + runSecs(sidx, next), from: sidx, to: next }); CYCLE += runSecs(sidx, next); }); }
const trainAt = tau => { const e = EV.find(v => tau < v.t1) || EV[EV.length - 1];
  if (e.at !== undefined) return { d: STOPS[e.at][1], e };
  return { d: STOPS[e.from][1] + (STOPS[e.to][1] - STOPS[e.from][1]) * smooth(clamp((tau - e.t0) / (e.t1 - e.t0), 0, 1)), e }; };
BOARDS.push({
  cat: 'maps', slug: 'metro', short: 'Metro line', name: 'Metro line · seven stops',
  hint: 'Press two stops · ride between them',
  aria: 'Isometric town map with a metro line of seven stops bending through it. A train runs stop to stop and back. Pressing two stops gives the stops between them, the distance, the ride time and when the next train leaves.',
  note: 'Scale: 1 unit = 20 m, so the line is 7.3 km end to end. The train runs at 36 km/h between stops and stands 30 seconds at each; the scrubber is one round trip. Press two stops (or <kbd>1</kbd>–<kbd>7</kbd>): the readout counts the stops, measures the track between them, adds up the ride and tells you how long until the next train leaves the first stop in the right direction. Place names are invented.',
  keys: { 1: 's0', 2: 's1', 3: 's2', 4: 's3', 5: 's4', 6: 's5', 7: 's6' },
  controls: [timeline({ period: 36, label: 'Timetable', format: v => mmss(v * CYCLE) })],
  scene() {
    const s = Scene(), rnd = rng(42);
    let streets = ''; for (let x = 22; x < 320; x += 32) streets += `M${x} 0V190`; for (let y = 16; y < 190; y += 32) streets += `M0 ${y}H320`;
    s.box(0, 0, -2, 320, 190, 2, { cls: 'deco', top: `<path class="detail" d="${streets}"/><path class="slot" d="M96 0C108 50 88 110 104 190H120C104 110 124 50 112 0Z"/><rect class="detail" x="196" y="4" width="54" height="26" rx="3"/>` });
    s.flat(20, 148, 0, 150, 4, trackX(150, 4, 4), { cls: 'deco' }); s.flat(168, 40, 0, 4, 110, trackY(110, 4, 4), { cls: 'deco' }); s.flat(170, 38, 0, 130, 4, trackX(130, 4, 4), { cls: 'deco' });
    s.flat(94, 145.5, 0, 26, 9, '<path class="lead" d="M0 0H26M0 9H26"/>', { cls: 'deco' });
    const keep = [], guard = [];                                     // rectangles and points the town must not cover
    SPOS.forEach((p, i) => {
      const name = STOPS[i][0], w = name.length * 5 * 0.62, onY = p[3] === 1;
      const b = onY ? [p[0] + 4, p[1] - 8, 7, 16] : [p[0] - 8, p[1] + 4, 16, 7];
      s.box(b[0], b[1], 0, b[2], b[3], 2.5, { k: 's' + i, top: `<rect class="detail" x="1.5" y="1.5" width="${b[2] - 3}" height="${b[3] - 3}"/><circle class="dot" cx="${b[2] / 2}" cy="${b[3] / 2}" r="1.1"/>` });
      const l = onY ? [p[0] + 15, p[1] + 2, 'start'] : [p[0], p[1] + 19, 'middle'];
      lab(s, l[0], l[1], 0, name, { size: 5, cls: 'mark', anchor: l[2] });
      const lx = onY ? l[0] : l[0] - w / 2;
      keep.push([b[0], b[1], b[0] + b[2], b[1] + b[3]], [lx, l[1] - 5, lx + w, l[1]]);
      for (let u = 0; u <= 1; u += 0.25) guard.push([lx + w * u, l[1] - 2.5, 0], [b[0] + b[2] * u, b[1] + b[3] * u, 2.5], [b[0] + b[2] * u, b[1] + b[3] * (1 - u), 2.5]);
    });
    for (let d = 0; d <= plen(LINE); d += 5) { const p = along(LINE, d); guard.push([p[0], p[1], 0], [p[0], p[1], 4.5]); }
    keep.push([86, 0, 126, 190], [196, 4, 250, 30], [250, 150, 320, 190]);
    for (let gy = 5; gy < 180; gy += 16) for (let gx = 6; gx < 308; gx += 16) {
      const w = 9 + Math.floor(rnd() * 4), d = 9 + Math.floor(rnd() * 4), h = n3(3 + rnd() * 13 * (1 - (gx + gy) / 520)), skip = rnd() < 0.12;
      const b = [gx, gy, 0, gx + w, gy + d, h];
      if (skip || dline([gx + w / 2, gy + d / 2], LINE) < 11 || keep.some(r => gx < r[2] + 2 && gx + w > r[0] - 2 && gy < r[3] + 2 && gy + d > r[1] - 2) || guard.some(p => hides(b, p))) continue;
      s.box(gx, gy, 0, w, d, h, { cls: rnd() < 0.3 ? 'deco lt' : 'deco', top: `<rect class="detail" x="1.5" y="1.5" width="${w - 3}" height="${d - 3}"/>` });
    }
    [[204, 12], [214, 22], [224, 10], [236, 20], [244, 11]].forEach(([x, y]) => tree(s, x, y, 0, 2.6));
    lab(s, 223, 28.5, 0, 'park', { size: 3.6 }); lab(s, 109, 96, 0, 'river', { size: 3.6, rot: -90, anchor: 'start' });
    scaleBar(s, 256, 160, 0, 50, '1 km', 4); north(s, 300, 178, 0, 7);
    // the same train drawn twice, once for each direction the line runs; the firmware shows the one that fits
    s.raw(NEAR, [0, 1, 2].map(i => boxSvg(8.6 + i * 7.7, 148.2, 0.4, 7, 3.6, 3.4, 1, { top: '<rect class="detail" x="1" y="0.8" width="5" height="2"/>' })).join(''), { id: 'trx', cls: 'mt deco' });
    s.raw(NEAR, [0, 1, 2].map(i => boxSvg(18.2, 138.6 + i * 7.7, 0.4, 3.6, 7, 3.4, 1, { top: '<rect class="detail" x="0.8" y="1" width="2" height="5"/>' })).join(''), { id: 'try', cls: 'mt deco' });
    return s.html();
  },
  run(ui) {
    const st = { a: 0, b: 5, t: 0 };
    return {
      get: k => st[k], set(k, v) { if (k === 't') st.t = clamp(+v || 0, 0, 1); },
      press(k, down) { const i = /^s[0-6]$/.test(k) ? +k[1] : -1; if (down && i >= 0 && i !== st.b) { st.a = st.b; st.b = i; } },
      save: () => ({ a: st.a, b: st.b }),
      load(o) { const ok = v => Number.isInteger(v) && v >= 0 && v < STOPS.length; if (ok(o.a) && ok(o.b) && o.a !== o.b) { st.a = o.a; st.b = o.b; } },
      tick() {
        const tau = st.t * CYCLE % CYCLE, tr = trainAt(tau), p = along(LINE, tr.d), onY = p[3] === 1;
        ui.attr('trx', 'display', onY ? 'none' : 'inline'); ui.attr('try', 'display', onY ? 'inline' : 'none');
        ui.move(onY ? 'try' : 'trx', p[0] - 20, p[1] - 150, 0);
        STOPS.forEach((v, i) => ui.kcls('s' + i, 'sel', i === st.a || i === st.b));
        const n = Math.abs(st.b - st.a), dir = st.b > st.a ? 1 : -1, km = Math.abs(STOPS[st.b][1] - STOPS[st.a][1]) * UNIT / 1000;
        const rideSecs = runSecs(st.a, st.b) + (n - 1) * DWELL;
        const dep = EV.find(e => e.at === st.a && e.dir === dir), wait = ((dep.t1 - tau) % CYCLE + CYCLE) % CYCLE;
        const where = tr.e.at !== undefined ? `train at ${STOPS[tr.e.at][0]}` : `train ${STOPS[tr.e.from][0]} → ${STOPS[tr.e.to][0]}`;
        return `${STOPS[st.a][0]} → ${STOPS[st.b][0]} · ${n} stop${n === 1 ? '' : 's'} · ${km.toFixed(1)} km · ${span(rideSecs)} · leaves in ${mmss(wait)} · ${where}`;
      },
    };
  },
});
}

// ─────────────────────────────── 4 · airport terminal ───────────────────────────────
{
const PACE = 1.3, GX = [140, 185, 230, 275];
const DESK = { da: ['a', 76, 90, 78], db: ['b', 104, 118, 105], dc: ['c', 132, 118, 132] };   // letter, desk front y, aisle y, security lane y
const GATES = {}; GX.forEach((x, i) => { GATES['ga' + i] = ['a' + (i + 1), x, 96]; GATES['gb' + i] = ['b' + (i + 1), x, 114]; });
const routeTo = (desk, gate) => { const d = DESK[desk], g = GATES[gate];
  return [[12, 105], [28, d[2]], [50, d[2]], [50, d[1]], [64, d[3]], [88, d[3]], [112, 105], [g[1], 105], [g[1], g[2]]]; };
const PLANE_S = 'M10 6L16 3Q18 0 20 3L26 6V8H20V15L36 24V27L20 23V33Q18 41 16 33V23L0 27V24L16 15V8H10Z';   // nose toward +y
const PLANE_N = 'M10 34L16 37Q18 40 20 37L26 34V32H20V25L36 16V13L20 17V7Q18 -1 16 7V17L0 13V16L16 25V32H10Z';   // nose toward -y
BOARDS.push({
  cat: 'maps', slug: 'terminal', short: 'Air terminal', name: 'Airport terminal · check-in to gate',
  hint: 'Press a desk and a gate · follow the walk',
  aria: 'Isometric plan of an invented airport terminal: a check-in hall with three desk islands, a security line, a lounge and a pier with eight gates and parked aircraft. A passenger marker walks the route from the door to the chosen gate; the readout gives its length and time.',
  note: 'Scale: 1 unit = 1 m. Press a check-in island (<kbd>A</kbd> <kbd>B</kbd> <kbd>C</kbd>) and a gate (<kbd>1</kbd>–<kbd>8</kbd>, far side then near side). The lit line is the walk from the landside door, past that island, through the nearest security lane and along the pier; the readout measures it and times it at 1.3 m/s with no queueing, then says which part the passenger is on. The airport is invented.',
  keys: { a: 'da', b: 'db', c: 'dc', 1: 'ga0', 2: 'ga1', 3: 'ga2', 4: 'ga3', 5: 'gb0', 6: 'gb1', 7: 'gb2', 8: 'gb3' },
  controls: [timeline({ period: 22, label: 'Journey' })],
  scene() {
    const s = Scene();
    let apron = 'M0 16H330'; GX.forEach(x => { apron += `M${x} 16V30M${x} 180V190`; });
    s.box(0, 0, -2, 330, 192, 2, { cls: 'deco', top: `<path class="lead" stroke-dasharray="6 4" d="${apron}"/><path class="detail" d="M9 40V190M0 186H120"/>` });
    let tiles = ''; for (let x = 10; x < 100; x += 10) tiles += `M${x} 0V90`;
    s.box(10, 60, 0, 100, 90, 1, { top: `<path class="detail" d="${tiles}"/>` });
    s.box(110, 95, 0, 200, 20, 1, { top: '<path class="detail" d="M4 8H196M4 12H196"/>' + T(100, 6, 'pier', { size: 3.6, anchor: 'middle' }) });
    s.flat(0, 0, 1.02, 330, 192, '<path class="scope" data-id="route" d=""/>', { cls: 'deco' });
    s.box(10, 58.5, 1, 100, 1.5, 9, { cls: 'deco', front: winRow(100, 9) });
    s.box(8.5, 58.5, 1, 1.5, 91.5, 9, { cls: 'deco', side: '<rect class="slot" x="39" y="2.5" width="12" height="6.5"/><path class="detail" d="M45 2.5V9"/>' + winRow(34, 9) });
    s.box(1.5, 76, 0, 5.5, 15, 4.5, { cls: 'deco', top: '<rect class="detail" x="1" y="1.5" width="3.5" height="12"/>' });
    s.box(2, 112, 0, 4.5, 9, 3, { cls: 'deco' }); s.box(2, 126, 0, 4.5, 9, 3, { cls: 'deco' });
    lab(s, 22, 104, 1, 'door', { size: 3.4 });
    Object.entries(DESK).forEach(([k, d]) => { const y0 = d[1] - 10;
      s.box(30, y0, 1, 4, 20, 1.5, { cls: 'deco dk' });
      s.box(36, y0, 1, 7, 20, 3, { k, top: '<path class="detail" d="M0 5H7M0 10H7M0 15H7"/>' + T(3.5, 13.5, d[0].toUpperCase(), { size: 6, cls: 'mark', anchor: 'middle', rot: -90 }) });
      s.flat(45, y0 + 2, 1.02, 14, 16, '<path class="detail" d="M0 0H14M0 5.3H14M0 10.6H14M0 16H14"/>', { cls: 'deco' }); });
    lab(s, 40, 149, 1, 'check-in', { size: 3.6 });
    [[60, 72], [84, 99], [111, 126], [138, 150]].forEach(([a, b]) => s.box(70, a, 1, 1.5, b - a, 3, { cls: 'deco' }));
    [78, 105, 132].forEach(y => { s.box(73, y - 5.5, 1, 11, 3, 2.5, { cls: 'deco mt', top: '<path class="detail" d="M2 0V3M5 0V3M8 0V3"/>' }); s.box(77, y + 1, 1, 1, 1, 6, { cls: 'deco' }); s.box(77, y + 5, 1, 1, 1, 6, { cls: 'deco' }); });
    lab(s, 79, 149, 1, 'security', { size: 3.6 });
    for (let y = 66; y < 146; y += 13) if (Math.abs(y - 105) > 12) s.box(94, y, 1, 10, 2.5, 1.5, { cls: 'deco' });
    s.box(96, 61, 1, 12, 7, 4, { cls: 'deco', top: cap(12, 7, 'shop', 3, 'silk') });
    lab(s, 99, 149, 1, 'lounge', { size: 3.6 });
    GX.forEach((x, i) => {
      s.box(x - 9, 86, 0, 18, 9, 3, { k: 'ga' + i, top: cap(18, 9, 'A' + (i + 1), 5.5) });
      s.box(x - 9, 115, 0, 18, 9, 3, { k: 'gb' + i, top: cap(18, 9, 'B' + (i + 1), 5.5) });
      s.box(x - 2, 68, 2, 4, 18, 3, { cls: 'deco mt', top: '<path class="detail" d="M0 6H4M0 12H4"/>' }); s.box(x - 2, 124, 2, 4, 18, 3, { cls: 'deco mt', top: '<path class="detail" d="M0 6H4M0 12H4"/>' });
      s.extrude(x - 18, 28, 1.5, 36, 40, 4, PLANE_S, { cls: 'deco lt', top: '<path class="detail" d="M18 6V34"/>' });
      s.extrude(x - 18, 142, 1.5, 36, 40, 4, PLANE_N, { cls: 'deco lt', top: '<path class="detail" d="M18 6V34"/>' });
    });
    s.cyl(316, 30, 0, 4.5, 30, { cls: 'deco' }); s.cyl(316, 30, 30, 7, 5, { cls: 'deco dk', top: '<circle class="detail" r="4"/>' }); s.cyl(316, 30, 35, 0.6, 7, { cls: 'deco' });
    for (let y = 44; y <= 56; y += 12) for (let x = 20; x <= 100; x += 16) tree(s, x, y - 2, 0, 2.6);
    scaleBar(s, 14, 162, 0, 50, '50 m', 4); north(s, 86, 172, 0, 7);
    pin(s, 'me', 8, 2.4);
    return s.html();
  },
  run(ui) {
    const st = { desk: 'db', gate: 'ga2', t: 0 };
    return {
      get: k => st[k], set(k, v) { if (k === 't') st.t = clamp(+v || 0, 0, 1); },
      press(k, down) { if (!down) return; if (DESK[k]) st.desk = k; else if (GATES[k]) st.gate = k; },
      save: () => ({ d: st.desk, g: st.gate }),
      load(o) { if (typeof o.d === 'string' && DESK.hasOwnProperty(o.d)) st.desk = o.d; if (typeof o.g === 'string' && GATES.hasOwnProperty(o.g)) st.gate = o.g; },
      tick() {
        const r = routeTo(st.desk, st.gate), len = plen(r), at = st.t * len, me = along(r, at);
        ui.attr('route', 'd', dPath(r)); ui.move('me', me[0], me[1], 1);
        Object.keys(DESK).forEach(k => ui.kcls(k, 'sel', k === st.desk)); Object.keys(GATES).forEach(k => ui.kcls(k, 'sel', k === st.gate));
        const stage = ['to check-in', 'to check-in', 'at check-in', 'to security', 'in security', 'through the lounge', 'along the pier', 'at the gate'][me[3]];
        return `desk ${DESK[st.desk][0]} → gate ${GATES[st.gate][0]} · ${Math.round(len)} m · ${span(len / PACE)} at ${PACE} m/s · ${stage} · ${Math.round(at)} m`;
      },
    };
  },
});
}

// ─────────────────────────────── 5 · multi-storey car park ───────────────────────────────
{
const H = 14, SP = 50, NL = 3, U = 0.25, KMH = 10;
const OCC = {}, BAYS = [];
{ const rnd = rng(11); for (let L = 0; L < NL; L++) for (const r of ['f', 'n']) for (let j = 0; j < 11; j++) { const k = `b${L}${r}${j}`; OCC[k] = rnd() < 0.48; BAYS.push(k); } }
const parse = k => { const m = /^b([0-2])([fn])(10|\d)$/.exec(k); return m ? { L: +m[1], far: m[2] === 'f', j: +m[3] } : null; };
const bayName = k => { const b = parse(k); return `${b.L}-${b.far ? 'f' : 'n'}${two(b.j + 1)}`; };
function drive(k) {                                                  // from the barrier to a bay, [x, y, z] at rest
  const { L, far, j } = parse(k), p = [[149, -8, 0], [149, 3, 0]];
  if (L >= 1) p.push([133, 3, 0], [133, 8, 0], [133, 56, H], [133, 61, H]);
  if (L === 2) p.push([149, 61, H], [149, 56, H], [149, 8, 2 * H], [149, 3, 2 * H]);
  const z = L * H, bx = j * 10 + 6;
  p.push([117, L === 1 ? 61 : 3, z], [117, 32, z], [bx, 32, z], [bx, far ? 12 : 52, z]);
  return p;
}
const rampA = g => plane([126, 8, 2], [1, 0, 0], [0, 1, (H + g) / 48]);
const rampB = g => plane([142, 8, 2 * H + 2 + 2 * g], [1, 0, 0], [0, 1, -(H + g) / 48]);
const rampFace = dir => `<rect class="face top" width="14" height="48"/><path class="detail" d="M0 8H14M0 16H14M0 24H14M0 32H14M0 40H14"/><path class="lead" d="${dir > 0 ? 'M7 14V34M4 30L7 34L10 30' : 'M7 34V14M4 18L7 14L10 18'}"/>`;
BOARDS.push({
  cat: 'maps', slug: 'carpark', short: 'Car park', name: 'Multi-storey car park · three decks',
  hint: 'Press a bay · a car drives to it',
  aria: 'Isometric model of a three-deck car park with two ramps, a stair tower and sixty-six bays, some taken. Pressing a bay sends a car from the barrier to it; the readout gives the level, ramps, driving distance and time, and the walk to the stairs.',
  note: 'Scale: 1 unit = 25 cm; bays are 2.5 m wide, decks 3.5 m apart. Press any bay. If it is free the car drives there from the barrier; if a car is already in it, the readout names the nearest free bay by driving distance and the car goes there instead. Distance includes the slope of each ramp; time is at 10 km/h. The Floors slider spreads the decks, and the ramps stretch with them.',
  pad: [0, SP * (NL - 1), 0, 0], controls: [timeline({ period: 12, label: 'Drive' }), FLOORS],
  scene() {
    const s = Scene();
    s.box(-24, -14, -2, 198, 104, 2, { cls: 'deco', top: '<path class="detail" d="M166 0V12M180 0V12"/><path class="lead" stroke-dasharray="4 3" d="M173 0V10"/>' });
    for (let L = 0; L < NL; L++) {
      const z = L * H, id = 'd' + L;
      s.box(0, 0, z, 124, 64, 2, { id, top: '<path class="lead" d="M20 32H100M96 29L100 32L96 35"/><path class="detail" d="M111 0V64"/>' });
      s.box(0, 0, z + 2, 124, 0.8, 3, { id, cls: 'deco' }); s.box(0, 0.8, z + 2, 0.8, 63.2, 3, { id, cls: 'deco' });
      for (let j = 0; j < 11; j++) for (const far of [true, false]) {
        const k = `b${L}${far ? 'f' : 'n'}${j}`, x = 1 + j * 10, y = far ? 1 : 44;
        pbox(s, k, x + 0.4, y, z + 2, 9.2, 19, 0.5, { id, top: T(4.6, far ? 17 : 4.5, two(j + 1), { size: 3, anchor: 'middle' }) });
        if (OCC[k]) s.box(x + 2.2, y + 3, z + 2.5, 5.2, 13, 4.5, { id, cls: 'deco lt', r: 1, top: '<rect class="detail" x="0.8" y="3" width="3.6" height="7" rx="0.8"/>' });
      }
      if (L < NL - 1) [0.8, 40, 80, 109].forEach(cx => [20.5, 42].forEach(cy => s.box(cx, cy, z + 2, 1.5, 1.5, H - 2, { id, cls: 'deco' })));
      lab(s, 119.5, 52, z + 2, 'level ' + L, { size: 4, rot: -90, anchor: 'start', id, cls: 'mark' });
      // stair tower
      s.box(-16, 22, z, 16, 20, 2, { id, top: `<g transform="translate(2 3)">${treads(12, 6)}</g><g transform="translate(2 11)">${treads(12, 6)}</g>` });
      s.box(-16, 22, z + 2, 1, 20, 8, { id, cls: 'deco' }); s.box(-15, 22, z + 2, 15, 1, 8, { id, cls: 'deco' });
      // landings where the ramps meet the deck
      s.box(124, L === 1 ? 56 : -2, z, 34, 10, 2, { id, top: '<path class="detail" d="M2 5H32"/>' });
    }
    lab(s, -8, 50, 0, 'stairs', { size: 3.4 }); s.box(-10, 53, 0, 4, 3, 5, { cls: 'deco dk' }); lab(s, -8, 62, 0, 'pay', { size: 3.4 });
    s.raw([126, 8, 2, 140, 56, H + 2], `<g data-id="rampA" transform="${rampA(0)}">${rampFace(1)}</g>`, { cls: 'deco' });
    s.raw([142, 8, H + 2, 156, 56, 2 * H + 2], `<g data-id="rampB" transform="${rampB(0)}">${rampFace(-1)}</g>`, { cls: 'deco' });
    s.box(140.5, -6.5, 0, 1.5, 1.5, 5, { cls: 'deco dk' }); s.box(142, -6, 3.6, 14, 0.6, 0.6, { cls: 'deco' });
    lab(s, 149, -9, 0, 'in', { size: 3.6, cls: 'mark' });
    [[-18, 76], [-6, 80], [10, 76], [30, 80], [50, 76], [70, 80], [90, 76]].forEach(([x, y]) => tree(s, x, y, 0, 2.6));
    scaleBar(s, 104, 74, 0, 40, '10 m', 3.5); north(s, 162, 78, 0, 7);
    levelPins(s, NL, [-30, -14, 176, 92], H, 2.5, z => boxSvg(-3, -3, z, 6, 6, 3, 1.2, { top: '<rect class="detail" x="1.2" y="1.2" width="3.6" height="3.6"/>' }));
    return s.html();
  },
  run(ui) {
    const st = { bay: 'b1n6', t: 0, gap: 1 };
    const lenM = k => plen(drive(k)) * U;
    const free = BAYS.filter(k => !OCC[k]);
    return {
      get: k => st[k], set(k, v) { if (k === 't' || k === 'gap') st[k] = clamp(+v || 0, 0, 1); },
      press(k, down) { if (down && parse(k)) st.bay = k; },
      save: () => ({ b: st.bay }),
      load(o) { if (typeof o.b === 'string' && o.b.length < 7 && parse(o.b)) st.bay = o.b; },
      tick() {
        const g = st.gap * SP, taken = OCC[st.bay];
        const goal = taken ? free.reduce((best, k) => { const a = Math.abs(lenM(k) - lenM(st.bay)), b = Math.abs(lenM(best) - lenM(st.bay)); return a < b || (a === b && lenM(k) < lenM(best)) ? k : best; }) : st.bay;
        for (let L = 0; L < NL; L++) ui.move('d' + L, 0, 0, g * L);
        ui.attr('rampA', 'transform', rampA(g)); ui.attr('rampB', 'transform', rampB(g));
        BAYS.forEach(k => ui.kcls(k, 'sel', k === st.bay || k === goal));
        const r = drive(goal), len = plen(r), me = along(r, Math.min(1, st.t * 1.1) * len), L = clamp(Math.floor(me[2] / H + 1e-6), 0, NL - 1);
        showPin(ui, NL, L, me[0], me[1], me[2] + me[2] / H * g - L * H);
        const b = parse(goal), m = len * U, walk = ((b.j * 10 + 6) + 12) * U, lot = free.filter(k => parse(k).L === b.L).length;
        return `${taken ? `bay ${bayName(st.bay)} taken · nearest free ${bayName(goal)}` : `bay ${bayName(goal)}`} · level ${b.L} · ${b.L} ramp${b.L === 1 ? '' : 's'} · ${Math.round(m)} m drive · ${span(m / (KMH / 3.6))} at ${KMH} km/h · ${Math.round(walk)} m to stairs · ${lot} free on level`;
      },
    };
  },
});
}

// ─────────────────────────────── 6 · museum with a one-way route ───────────────────────────────
{
const U = 0.25, PACE = 0.8;
const ROOMS = [['hall', 80, 105, 160, 160, 1], ['antiquity', 160, 105, 240, 160, 5], ['ceramics', 160, 55, 240, 105, 10], ['maps', 160, 0, 240, 55, 13],
  ['portraits', 80, 0, 160, 55, 18], ['instruments', 0, 0, 80, 55, 22], ['textiles', 0, 55, 80, 105, 26], ['moderns', 0, 105, 80, 160, 30]];   // name, rect, the route point that stands for it
const ROUTE = [[120, 168], [120, 150], [140, 134], [160, 132], [182, 140], [222, 146], [224, 118], [200, 112], [200, 105], [200, 92], [222, 80], [200, 66],
  [200, 55], [222, 40], [214, 16], [180, 27], [160, 27], [140, 38], [120, 18], [98, 36], [80, 27], [60, 14], [22, 20], [40, 44],
  [40, 55], [20, 70], [56, 84], [40, 98], [40, 105], [20, 125], [52, 146], [68, 132], [80, 132], [96, 140], [96, 168]];
const TOTAL = plen(ROUTE), DIST = ROOMS.map(r => plen(ROUTE.slice(0, r[5] + 1)));
const roomAt = p => ROOMS.findIndex(r => p[0] >= r[1] && p[0] <= r[3] && p[1] >= r[2] && p[1] <= r[4]);
BOARDS.push({
  cat: 'maps', slug: 'museum', short: 'Museum', name: 'Museum floor · one-way visitor route',
  hint: 'Press a gallery · see how far along it is',
  aria: 'Isometric cutaway plan of an invented museum: an entrance hall and seven galleries in a ring around a courtyard, joined by a one-way route. A visitor marker walks the route. Pressing a gallery gives its place in the sequence and the distance walked to it and on to the exit.',
  note: 'Scale: 1 unit = 25 cm; the building is 60 m by 40 m with walls cut down to 1.25 m. The dashed line is the one-way route: in at the right-hand door, round the seven galleries and out through the hall. Press a gallery or <kbd>1</kbd>–<kbd>8</kbd>: the lit part of the line is the walk to it, and the readout gives its number in the sequence, metres walked, time at a strolling 0.8 m/s, metres left to the exit, and where the visitor is now.',
  keys: { 1: 'r0', 2: 'r1', 3: 'r2', 4: 'r3', 5: 'r4', 6: 'r5', 7: 'r6', 8: 'r7' },
  controls: [timeline({ period: 40, label: 'Visit' })],
  scene() {
    const s = Scene(), rnd = rng(9);
    s.box(-8, -8, -2, 256, 186, 2, { cls: 'deco', top: '<path class="detail" d="M118 170H140M88 170H112"/>' });
    const keep = [];
    ROOMS.forEach((r, i) => { const [name, x0, y0, x1, y1] = r, w = x1 - x0 - 1.5, d = y1 - y0 - 1.5, text = i ? `${i} ${name}` : name;
      s.box(x0 + 0.75, y0 + 0.75, 0, w, d, 0.5, { k: 'r' + i, top: T(5, 9, text, { size: 5, cls: 'mark' }) });
      for (let u = 0; u <= 1; u += 0.25) keep.push([x0 + 6 + text.length * 3.1 * u, y0 + 7, 0.5]); });
    s.flat(-8, -8, 0.52, 256, 186, `<path class="lead" stroke-dasharray="4 3" d="${dPath(ROUTE, -8, -8)}"/><path class="scope" data-id="route" d=""/>`, { cls: 'deco' });
    s.flat(81, 56, 0, 78, 48, '<rect class="detail" x="6" y="6" width="66" height="36" rx="4"/>' + T(39, 44.5, 'courtyard', { size: 4, anchor: 'middle' }), { cls: 'deco' });
    // outer walls, the far two full height with pictures hung on them
    let hung = ''; for (let x = 8; x < 232; x += 20) if (Math.abs(x - 80) > 12 && Math.abs(x - 160) > 12) hung += `<rect class="detail" x="${x}" y="1.5" width="${8 + (x % 3) * 2}" height="3.5"/>`;
    s.box(0, -0.75, 0, 240, 1.5, 7, { cls: 'deco', front: hung }); s.box(-0.75, 0.75, 0, 1.5, 159.25, 7, { cls: 'deco', side: winRow(159, 7, 22, 10) });
    wall(s, 0, 160, 240, 160, 3.5, [[120, 12], [96, 10]]); wall(s, 240, 0, 240, 160, 3.5);
    wall(s, 160, 0, 160, 55, 5, [[27, 10]]); wall(s, 160, 105, 160, 160, 5, [[132, 10]]); wall(s, 80, 0, 80, 55, 5, [[27, 10]]); wall(s, 80, 105, 80, 160, 5, [[132, 10]]);
    wall(s, 0, 55, 80, 55, 5, [[40, 10]]); wall(s, 160, 55, 240, 55, 5, [[200, 10]]); wall(s, 0, 105, 80, 105, 5, [[40, 10]]); wall(s, 160, 105, 240, 105, 5, [[200, 10]]);
    wall(s, 80, 55, 160, 55, 3); wall(s, 80, 105, 160, 105, 3); wall(s, 80, 55, 80, 105, 3); wall(s, 160, 55, 160, 105, 3);
    // exhibits scattered clear of the route and of the room names
    ROOMS.slice(1).forEach(r => { let placed = 0;
      for (let n = 0; n < 40 && placed < 5; n++) {
        const x = r[1] + 7 + rnd() * (r[3] - r[1] - 22), y = r[2] + 12 + rnd() * (r[4] - r[2] - 22), kind = Math.floor(rnd() * 3);
        const b = kind === 0 ? [x, y, 0.5, x + 5, y + 5, 8] : kind === 1 ? [x, y, 0.5, x + 12, y + 5, 4] : [x, y, 0.5, x + 10, y + 3, 2];
        if (dline([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2], ROUTE) < 8 || keep.some(p => hides(b, p))) continue;
        if (kind === 0) { s.box(x, y, 0.5, 5, 5, 3.5, { cls: 'deco' }); s.cyl(x + 2.5, y + 2.5, 4, 1.6, 4, { cls: 'deco lt' }); }
        else if (kind === 1) s.box(x, y, 0.5, 12, 5, 3.5, { cls: 'deco dk', top: '<rect class="detail" x="1" y="1" width="10" height="3"/>' });
        else s.box(x, y, 0.5, 10, 3, 1.5, { cls: 'deco' });
        placed++; } });
    s.box(100, 112, 0.5, 16, 5, 3.5, { cls: 'deco', top: cap(16, 5, 'tickets', 2.6, 'silk') }); s.box(84, 146, 0.5, 5, 10, 4, { cls: 'deco', top: T(3.6, 9, 'shop', { size: 2.6, rot: -90 }) });
    s.cyl(120, 80, 0, 6, 1.2, { cls: 'deco', top: '<circle class="detail" r="4"/>' }); s.cyl(120, 80, 1.2, 1.2, 3, { cls: 'deco' });
    [[96, 68], [144, 68], [96, 92], [144, 92]].forEach(([x, y]) => tree(s, x, y, 0, 3));
    lab(s, 129, 174, 0, 'in', { size: 4, cls: 'mark', anchor: 'start' }); lab(s, 88, 174, 0, 'out', { size: 4, cls: 'mark', anchor: 'end' });
    scaleBar(s, 170, 166, 0, 40, '10 m', 3.5); north(s, 232, 170, 0, 6);
    pin(s, 'me', 9, 2.6);
    return s.html();
  },
  run(ui) {
    const st = { sel: 4, t: 0 };
    return {
      get: k => st[k], set(k, v) { if (k === 't') st.t = clamp(+v || 0, 0, 1); },
      press(k, down) { if (down && /^r[0-7]$/.test(k)) st.sel = +k[1]; },
      save: () => ({ r: st.sel }),
      load(o) { if (Number.isInteger(o.r) && o.r >= 0 && o.r < ROOMS.length) st.sel = o.r; },
      tick() {
        const me = along(ROUTE, st.t * TOTAL), here = roomAt(me), d = DIST[st.sel];
        ui.move('me', me[0], me[1], 0.5);
        ui.attr('route', 'd', dPath(upTo(ROUTE, d), -8, -8));
        ROOMS.forEach((r, i) => ui.kcls('r' + i, 'sel', i === st.sel));
        const who = `visitor ${here < 0 ? 'outside' : 'in ' + ROOMS[here][0]}`;
        if (!st.sel) return `hall · start and finish · whole route ${Math.round(TOTAL * U)} m · ${span(TOTAL * U / PACE)} at ${PACE} m/s · ${who}`;
        return `${ROOMS[st.sel][0]} · gallery ${st.sel} of 7 · ${Math.round(d * U)} m in · ${span(d * U / PACE)} at ${PACE} m/s · ${Math.round((TOTAL - d) * U)} m to the exit · ${who}`;
      },
    };
  },
});
}

// ─────────────────────────────── 7 · hospital wings and floors ───────────────────────────────
{
const H = 9, SP = 34, NF = 3, U = 0.5, PACE = 1.2, WAIT = 15, PER = 6;
// rooms repeat on every floor: wing, x, y, w, d, the corridor point outside the door
const PLAN = [['a', 91, 1, 79, 13, 130, 18], ['a', 170, 1, 79, 13, 210, 18], ['a', 114, 22, 66, 13, 147, 18], ['a', 180, 22, 69, 13, 214, 18],
  ['b', 1, 63, 37, 13, 20, 80], ['b', 38, 63, 38, 13, 57, 80], ['b', 1, 84, 23, 13, 12, 80], ['b', 40, 84, 59, 13, 70, 80]];
const DEPT = [['imaging', 'emergency', 'pharmacy', 'outpatients', 'bloods', 'fractures', 'shop', 'cafe'],
  ['theatres', 'recovery', 'day surgery', 'endoscopy', 'cardiology', 'renal', 'ent', 'eye clinic'],
  ['maternity', 'neonatal', 'children', 'ward 7', 'pathology', 'admin', 'chapel', 'physio']];
const parse = k => { const m = /^q([0-2])([0-7])$/.exec(k); return m ? { f: +m[1], i: +m[2] } : null; };
// the walk from the main entrance as timed points [x, y, z, seconds]; the lift waits, then climbs
function journey(k) {
  const { f, i } = parse(k), r = PLAN[i], z = f * H, door = [r[5], r[6] < 50 ? (r[2] < 18 ? 14 : 22) : (r[2] < 80 ? 76 : 84)];
  const pts = [[32, 106, 0], [32, 80, 0]];
  if (f > 0 || r[0] === 'a') pts.push([94, 80, 0], [94, 48, 0]);
  const rise = pts.length;
  if (f > 0) pts.push([94, 48, z]);
  if (r[0] === 'a') pts.push([94, 18, z]); else if (f > 0) pts.push([94, 80, z]);
  pts.push([door[0], r[6], z], [door[0], door[1], z]);
  let t = 0, m = 0; const out = [[...pts[0], 0]];
  for (let n = 1; n < pts.length; n++) {
    if (f > 0 && n === rise) { t += WAIT; out.push([...pts[n - 1], t]); t += f * PER; }
    else { const d = seg(pts[n - 1], pts[n]) * U; m += d; t += d / PACE; }
    out.push([...pts[n], t]);
  }
  return { out, m, t, f, wing: r[0], rise: f > 0 ? rise : -1 };
}
BOARDS.push({
  cat: 'maps', slug: 'hospital', short: 'Hospital', name: 'Hospital · two wings, three floors',
  hint: 'Press a department · follow the way there',
  aria: 'Isometric model of an invented hospital with two staggered wings joined by a lift and stair core, on three floors that can be pulled apart. Pressing one of twenty-four departments sends a marker from the main entrance to it; the readout gives wing, floor, distance, floors by lift and time.',
  note: 'Scale: 1 unit = 50 cm; floors are 4.5 m apart. Wing A is the long far block, wing B the near one with the main entrance; the core between them holds the lift and stairs. Press any department: the marker walks from the entrance along the corridors and rides the lift if it has to. The readout gives the metres on foot, the floors climbed and the total time at 1.2 m/s, allowing 15 s for the lift to come and 6 s per floor.',
  pad: [0, SP * (NF - 1), 0, 0], controls: [timeline({ period: 14, label: 'Walk' }), FLOORS],
  scene() {
    const s = Scene();
    let lot = ''; for (let x = 0; x <= 110; x += 10) lot += `M${x} 0V16M${x} 26V42`;
    s.box(-12, -12, -2, 276, 128, 2, { cls: 'deco', top: `<g transform="translate(140 62)"><path class="detail" d="${lot}"/></g><circle class="detail" cx="48" cy="38" r="15"/>` + T(48, 42.5, 'H', { size: 12, anchor: 'middle' }) + '<rect class="detail" x="36" y="110" width="16" height="8"/>' });
    for (let f = 0; f < NF; f++) {
      const z = f * H, id = 'h' + f, o = { id, cls: 'deco' };
      s.box(90, 0, z, 160, 36, 1.5, { id, top: '<path class="detail" d="M24 14H160M24 22H160"/>' + T(6, 20, 'A', { size: 6, cls: 'mark' }) });
      s.box(76, 36, z, 38, 26, 1.5, { id, top: T(19, 24, 'floor ' + f, { size: 3.4, anchor: 'middle', cls: 'mark' }) });
      s.box(0, 62, z, 100, 36, 1.5, { id, top: '<path class="detail" d="M0 14H76M0 22H100"/>' + T(84, 9, 'B', { size: 6, cls: 'mark' }) });
      s.box(90, 0, z + 1.5, 160, 0.8, 5, { ...o, front: winRow(160, 5, 8, 4) }); s.box(90, 0.8, z + 1.5, 0.8, 35.2, 5, o);
      s.box(0, 62, z + 1.5, 76, 0.8, 5, { ...o, front: winRow(76, 5, 8, 4) }); s.box(0, 62.8, z + 1.5, 0.8, 35.2, 5, o);
      PLAN.forEach((r, i) => { const far = r[2] < 18 || (r[2] > 60 && r[2] < 80); let beds = '';
        for (let x = 4; x < r[3] - 8; x += 9) beds += `<rect class="detail" x="${x}" y="${far ? 1.5 : 7.5}" width="4" height="4"/>`;
        pbox(s, `q${f}${i}`, r[1], r[2], z + 1.5, r[3], r[4], 2.5, { id, top: beds + `<path class="lead" d="M${r[5] - r[1] - 3} ${far ? r[4] : 0}h6"/>` + T(r[3] / 2, far ? 10.5 : 6, DEPT[f][i], { size: 3.6, anchor: 'middle', cls: 'mark' }) }); });
      s.box(78, 43, z + 1.5, 10, 10, 5, { id, cls: 'deco mt', top: '<path class="lead" d="M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5"/>' });
      s.flat(101, 40, z + 1.5, 11, 14, treads(11, 14, false), o);
    }
    s.box(252, 8, 0, 6, 12, 4.5, { cls: 'deco lt', top: '<path class="lead" d="M3 3.5V8.5M0.8 6H5.2"/>' });
    lab(s, 32, 108.5, 0, 'main entrance', { size: 3.6, cls: 'mark' }); lab(s, 255, 27, 0, 'a+e', { size: 3.4 });
    [[124, 50], [140, 52], [160, 50], [180, 52], [200, 50], [220, 52], [240, 50], [112, 96], [130, 110], [150, 110]].forEach(([x, y]) => tree(s, x, y, 0, 2.6));
    scaleBar(s, 176, 108, 0, 40, '20 m', 3.5); north(s, 244, 104, 0, 7);
    levelPins(s, NF, [-12, -12, 264, 116], H, 1.5, z => pinSvg(z, 5, 2.2));
    return s.html();
  },
  run(ui) {
    const st = { room: 'q10', t: 0, gap: 1 };
    return {
      get: k => st[k], set(k, v) { if (k === 't' || k === 'gap') st[k] = clamp(+v || 0, 0, 1); },
      press(k, down) { if (down && parse(k)) st.room = k; },
      save: () => ({ q: st.room }),
      load(o) { if (typeof o.q === 'string' && o.q.length === 3 && parse(o.q)) st.room = o.q; },
      tick() {
        const g = st.gap * SP, j = journey(st.room), tau = Math.min(1, st.t * 1.12) * j.t, { i } = parse(st.room);
        for (let f = 0; f < NF; f++) ui.move('h' + f, 0, 0, g * f);
        let n = 1; while (n < j.out.length - 1 && j.out[n][3] < tau) n++;
        const a = j.out[n - 1], b = j.out[n], u = b[3] > a[3] ? clamp((tau - a[3]) / (b[3] - a[3]), 0, 1) : 1;
        const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u, L = clamp(Math.floor(z / H + 1e-6), 0, NF - 1);
        showPin(ui, NF, L, x, y, z + z / H * g - L * H);
        for (let f = 0; f < NF; f++) for (let r = 0; r < 8; r++) ui.kcls(`q${f}${r}`, 'sel', st.room === `q${f}${r}`);
        const where = tau >= j.t ? 'arrived' : j.rise > 0 && n === j.rise ? 'waiting for the lift' : j.rise > 0 && n === j.rise + 1 ? 'in the lift' : 'walking';
        return `${DEPT[j.f][i]} · wing ${j.wing} · floor ${j.f} · ${Math.round(j.m)} m on foot · ${j.f ? `${j.f} floor${j.f > 1 ? 's' : ''} by lift` : 'no lift'} · ${span(j.t)} at ${PACE} m/s · ${where}`;
      },
    };
  },
});
}

// ─────────────────────────────── 8 · campus paths ───────────────────────────────
{
const PACE = 1.3;
// name, x, y, w, d, h, the path node at its door. Tall blocks stand at the far side so nothing nearer is hidden.
const BLD = { lib: ['library', 30, 18, 50, 30, 14, 'a'], hall: ['great hall', 112, 14, 58, 28, 12, 'b'], lab: ['labs', 212, 20, 58, 28, 10, 'c'], gym: ['gym', 226, 96, 48, 38, 7, 'g'],
  cafe: ['cafe', 105, 88, 26, 20, 5, 'f'], dorm: ['dorms', 20, 120, 46, 34, 6, 'e'], thr: ['theatre', 150, 152, 44, 28, 5, 't'], south: ['south gate', 262, 170, 14, 12, 3.5, 'z'], west: ['west gate', 4, 78, 10, 14, 3.5, 'w'] };
const NODE = { a: [55, 52], b: [140, 46], c: [240, 52], j1: [55, 68], j2: [140, 68], j3: [240, 68], w: [18, 85], k1: [48, 100], k2: [72, 116], e: [70, 130], m: [140, 100], f: [134, 100],
  n1: [140, 125], q: [215, 90], g: [222, 112], r: [172, 138], t: [172, 148], s2: [215, 148], z: [258, 176] };
const EDGE = [['a', 'j1'], ['b', 'j2'], ['c', 'j3'], ['j1', 'j2'], ['j2', 'j3'], ['j1', 'w'], ['j1', 'k1'], ['w', 'k1'], ['k1', 'k2'], ['k2', 'e'], ['k2', 'n1'], ['j2', 'm'], ['m', 'f'], ['m', 'n1'],
  ['j3', 'q'], ['q', 'g'], ['q', 'm'], ['n1', 'r'], ['r', 't'], ['r', 's2'], ['g', 's2'], ['s2', 'z']];
const ADJ = {}; EDGE.forEach(([p, q]) => { const l = seg(NODE[p], NODE[q]); (ADJ[p] = ADJ[p] || []).push([q, l]); (ADJ[q] = ADJ[q] || []).push([p, l]); });
function shortest(from, to) {                                        // Dijkstra over the path network
  const dist = { [from]: 0 }, prev = {}, done = new Set();
  for (;;) { let u = null; for (const k in dist) if (!done.has(k) && (u === null || dist[k] < dist[u])) u = k;
    if (u === null || u === to) break; done.add(u);
    ADJ[u].forEach(([v, l]) => { if (dist[u] + l < (dist[v] === undefined ? Infinity : dist[v])) { dist[v] = dist[u] + l; prev[v] = u; } }); }
  const ids = [to]; while (ids[0] !== from && prev[ids[0]] !== undefined) ids.unshift(prev[ids[0]]);
  return { pts: ids.map(k => NODE[k]), len: dist[to] || 0, legs: ids.length - 1 };
}
BOARDS.push({
  cat: 'maps', slug: 'campus', short: 'Campus', name: 'Campus · shortest way on foot',
  hint: 'Press two places · the shortest path lights',
  aria: 'Isometric map of an invented campus: nine buildings and gates joined by a network of footpaths around a pond. Pressing two places lights the shortest path between them and a walker follows it; the readout gives its length, time and how it compares with a straight line.',
  note: 'Scale: 1 unit = 1 m. Press any two buildings or gates. The shortest way along the footpaths is worked out afresh each time (Dijkstra over 19 junctions and 22 paths), lit, and walked by the marker. The readout gives its length, the time at 1.3 m/s, the number of path sections and the straight-line distance between the two doors for comparison.',
  keys: { l: 'lib', h: 'hall', b: 'lab', g: 'gym', c: 'cafe', d: 'dorm', t: 'thr', s: 'south', w: 'west' },
  controls: [timeline({ period: 14, label: 'Walk' })],
  scene() {
    const s = Scene(), rnd = rng(5);
    const paths = EDGE.map(([p, q]) => `M${NODE[p][0]} ${NODE[p][1]}L${NODE[q][0]} ${NODE[q][1]}`).join(''), dots = Object.values(NODE).map(p => `<circle class="dot" cx="${p[0]}" cy="${p[1]}" r="1.1"/>`).join('');
    s.box(0, 0, -2, 300, 198, 2, { cls: 'deco', top: `<rect class="detail" x="3" y="3" width="294" height="192" rx="4"/><ellipse class="slot" cx="74" cy="94" rx="16" ry="10"/><ellipse class="detail" cx="74" cy="94" rx="10" ry="5.5"/><path class="trace" d="${paths}"/>${dots}<path class="scope" data-id="route" d=""/>` + T(74, 80.5, 'pond', { size: 3.6, anchor: 'middle' }) });
    const guard = [];
    Object.entries(BLD).forEach(([k, b]) => { const [name, x, y, w, d, h] = b, small = w < 20;
      s.box(x, y, 0, w, d, h, { k, top: `<rect class="detail" x="2" y="2" width="${w - 4}" height="${d - 4}"/>` + (small ? '' : cap(w, d, name, 5)), front: winRow(w, h, 8, 4), side: winRow(d, h, 8, 4) });
      if (small) lab(s, x + w / 2, y + d + 6.5, 0, name, { size: 4.2, cls: 'mark' });
      for (const u of [0.2, 0.5, 0.8]) guard.push([x + w * u, y + d * 0.5, h], [x + w * u, y + d + 4, 0]); });
    Object.values(NODE).forEach(p => guard.push([p[0], p[1], 0]));
    const segs = EDGE.map(([p, q]) => [NODE[p], NODE[q]]);
    for (let n = 0, put = 0; n < 400 && put < 46; n++) {
      const x = 8 + rnd() * 284, y = 8 + rnd() * 180, r = 2.4 + rnd() * 1.2, b = [x - r, y - r, 0, x + r, y + r, r * 2.3];
      if (segs.some(e => dseg([x, y], e[0], e[1]) < r + 4) || Object.values(BLD).some(v => inRect([x, y], [v[1], v[2], v[1] + v[3], v[2] + v[4]], r + 3))) continue;
      if (Math.hypot((x - 74) / 22, (y - 94) / 16) < 1 || inRect([x, y], [6, 160, 110, 198]) || inRect([x, y], [240, 182, 300, 198]) || guard.some(p => hides(b, p))) continue;
      tree(s, n3(x), n3(y), 0, n3(r)); put++;
    }
    scaleBar(s, 46, 176, 0, 50, '50 m', 4); north(s, 22, 180, 0, 7);
    pin(s, 'me', 9, 2.6);
    return s.html();
  },
  run(ui) {
    const st = { a: 'lib', b: 'gym', t: 0 };
    return {
      get: k => st[k], set(k, v) { if (k === 't') st.t = clamp(+v || 0, 0, 1); },
      press(k, down) { if (down && BLD[k] && k !== st.b) { st.a = st.b; st.b = k; } },
      save: () => ({ a: st.a, b: st.b }),
      load(o) { if (typeof o.a === 'string' && typeof o.b === 'string' && BLD.hasOwnProperty(o.a) && BLD.hasOwnProperty(o.b) && o.a !== o.b) { st.a = o.a; st.b = o.b; } },
      tick() {
        const na = BLD[st.a][6], nb = BLD[st.b][6], r = shortest(na, nb), me = along(r.pts, st.t * r.len);
        ui.attr('route', 'd', dPath(r.pts)); ui.move('me', me[0], me[1], 0);
        Object.keys(BLD).forEach(k => ui.kcls(k, 'sel', k === st.a || k === st.b));
        return `${BLD[st.a][0]} → ${BLD[st.b][0]} · ${Math.round(r.len)} m · ${span(r.len / PACE)} at ${PACE} m/s · ${r.legs} path${r.legs === 1 ? '' : 's'} · ${Math.round(seg(NODE[na], NODE[nb]))} m in a straight line · walker ${Math.round(st.t * r.len)} m`;
      },
    };
  },
});
}

// ─────────────────────────────── 9 · harbour ferry ───────────────────────────────
{
const U = 4, KN = 6, MS = KN * 0.5144, LEG = 92, SAIL = LEG * U / MS, DWELL = 120, STEP = SAIL + DWELL, CYCLE = 4 * STEP;
const STOP = { west: ['west quay', 0], isl: ['island', 1], east: ['east quay', 2] }, CALLS = [0, 1, 2, 1];
const boatAt = tau => { const k = Math.min(3, Math.floor(tau / STEP)), u = tau - k * STEP, a = CALLS[k], b = CALLS[(k + 1) % 4];
  return u < DWELL ? { x: a, at: a, k } : { x: a + (b - a) * smooth((u - DWELL) / SAIL), from: a, to: b, k }; };
BOARDS.push({
  cat: 'maps', slug: 'ferry', short: 'Harbour ferry', name: 'Harbour · ferry between two quays and an island',
  hint: 'Press two piers · catch the next boat',
  aria: 'Isometric map of an invented harbour: two shores, an island with a lighthouse, three piers and a double-ended ferry that shuttles between them. Pressing two piers gives the crossing distance, when the boat next leaves and when it arrives. The lighthouse lamp can be switched.',
  note: 'Scale: 1 unit = 4 m. The ferry sails west quay, island, east quay, island and back again at 6 knots, lying two minutes at each pier; the scrubber is one full round. Press two piers or their buildings (<kbd>W</kbd> <kbd>I</kbd> <kbd>E</kbd>): the readout measures the crossing, counts down to the next sailing in that direction and adds up the passage, including the call at the island. <kbd>L</kbd> or the lantern switches the lighthouse, which then flashes once every four seconds.',
  keys: { w: 'west', i: 'isl', e: 'east', l: 'lamp' },
  controls: [timeline({ period: 28, label: 'Timetable', format: v => mmss(v * CYCLE) })],
  scene() {
    const s = Scene(), rnd = rng(3);
    let waves = ''; for (let n = 0; n < 90; n++) { const x = 64 + rnd() * 200, y = 4 + rnd() * 190; if (!(x > 128 && x < 204 && y > 20 && y < 94) && Math.abs(y - 120) > 7) waves += `M${n3(x)} ${n3(y)}h5`; }
    s.box(0, 0, -3, 330, 200, 3, { cls: 'deco dk', top: `<path class="detail" d="${waves}"/><path class="lead" stroke-dasharray="5 4" d="M84 120H246"/>` });
    s.box(0, 0, 0, 60, 200, 4, { top: '<path class="detail" d="M36 0V200M36 106H60M0 130H36"/>' });
    s.box(270, 0, 0, 60, 200, 4, { top: '<path class="detail" d="M24 0V200M0 106H24M24 140H60"/>' });
    s.box(135, 28, 0, 62, 58, 4, { r: 16, top: '<path class="detail" d="M30 16V58M15 16H30"/>' });
    const piles = n => { let o = ''; for (let x = 2; x < n; x += 4) o += `M${x} 0V3.5`; return `<path class="detail" d="${o}"/>`; };
    s.box(60, 106, 0, 26, 8, 3.5, { k: 'west', front: piles(26), top: '<path class="detail" d="M2 4H24"/>' });
    s.box(160, 86, 0, 10, 28, 3.5, { k: 'isl', side: piles(28), top: '<path class="detail" d="M5 2V26"/>' });
    s.box(244, 106, 0, 26, 8, 3.5, { k: 'east', front: piles(26), top: '<path class="detail" d="M2 4H24"/>' });
    s.box(22, 96, 4, 30, 20, 6, { k: 'west', top: cap(30, 20, 'west quay', 4), front: winRow(30, 6, 6, 3) });
    s.box(278, 96, 4, 32, 20, 6, { k: 'east', top: cap(32, 20, 'east quay', 4), front: winRow(32, 6, 6, 3) });
    s.box(172, 66, 4, 20, 12, 4, { k: 'isl', top: cap(20, 12, 'island', 3.8), front: winRow(20, 4, 6, 3) });
    // lighthouse: a tower, a gallery and a lantern that can be lit
    s.cyl(150, 44, 4, 4, 20, { cls: 'deco', wall: '<path class="detail" d="M-2.8 5H2.8M-2.8 10H2.8M-2.8 15H2.8"/>' }); s.cyl(150, 44, 24, 5.5, 1, { cls: 'deco' });
    s.cyl(150, 44, 25, 3, 4, { k: 'lamp', cls: 'led', id: 'lamp' });
    const guard = [[73, 110, 3.5], [165, 100, 3.5], [257, 110, 3.5], [37, 106, 10], [294, 106, 10], [182, 72, 8]];
    const town = (x0, x1) => { for (let y = 8; y < 196; y += 15) for (let x = x0; x < x1 - 10; x += 15) { const w = 9 + Math.floor(rnd() * 3), d = 9 + Math.floor(rnd() * 3), h = n3(3 + rnd() * 11 * (1 - y / 200)), b = [x, y, 4, x + w, y + d, 4 + h];
      if (rnd() < 0.2 || (y > 82 && y < 132) || y > 150 || guard.some(p => hides(b, p))) continue;
      s.box(x, y, 4, w, d, h, { cls: 'deco', top: `<rect class="detail" x="1.5" y="1.5" width="${w - 3}" height="${d - 3}"/>` }); } };
    town(4, 36); town(40, 60); town(274, 294); town(298, 328);
    [[166, 40], [178, 46], [186, 56], [146, 62], [152, 74]].forEach(([x, y]) => tree(s, x, y, 4, 2.6));
    [[110, 112], [220, 112], [110, 128], [135, 128], [195, 128], [220, 128]].forEach(([x, y]) => { s.cyl(x, y, 0, 1.4, 2.5, { cls: 'deco' }); s.cyl(x, y, 2.5, 0.5, 2, { cls: 'deco' }); });
    const hull = (w, d) => `M0 ${d / 2}L${w / 6} 0H${w * 5 / 6}L${w} ${d / 2}L${w * 5 / 6} ${d}H${w / 6}Z`;
    [[62, 150], [62, 162], [258, 152], [258, 168], [200, 66]].forEach(([x, y]) => s.extrude(x, y, 0, 10, 4, 1.5, hull(10, 4), { cls: 'deco lt' }));
    // the ferry, drawn at the west pier; its sorting box covers the whole lane
    s.raw([64, 117, 0, 266, 123, 8], extrudeSvg(64, 117, 0, 2.5, hull(18, 6), '<path class="detail" d="M3 3H15"/>') +
      boxSvg(68, 118, 2.5, 10, 4, 2.5, 0.8, { top: '<rect class="detail" x="1" y="1" width="8" height="2"/>', front: '<path class="lead" d="M1 1.1H9"/>' }) + cylSvg(73, 120, 5, 0.9, 2.2), { id: 'boat', cls: 'mt deco' });
    lab(s, 30, 152, 4, 'fish dock', { size: 3.4 }); lab(s, 210, 141, 0, 'ferry lane', { size: 3.4 });
    scaleBar(s, 6, 180, 4, 25, '100 m', 3.5); north(s, 48, 166, 4, 6);
    return s.html();
  },
  run(ui) {
    const st = { a: 'west', b: 'east', t: 0, lamp: false };
    return {
      get: k => st[k], set(k, v) { if (k === 't') st.t = clamp(+v || 0, 0, 1); },
      press(k, down) { if (!down) return; if (k === 'lamp') st.lamp = !st.lamp; else if (STOP[k] && k !== st.b) { st.a = st.b; st.b = k; } },
      save: () => ({ a: st.a, b: st.b, l: st.lamp }),
      load(o) { if (typeof o.a === 'string' && typeof o.b === 'string' && STOP.hasOwnProperty(o.a) && STOP.hasOwnProperty(o.b) && o.a !== o.b) { st.a = o.a; st.b = o.b; } if (typeof o.l === 'boolean') st.lamp = o.l; },
      tick(now) {
        const tau = st.t * CYCLE % CYCLE, boat = boatAt(tau), a = STOP[st.a][1], b = STOP[st.b][1], legs = Math.abs(b - a);
        ui.move('boat', boat.x * LEG, 0, 0);
        ui.cls('lamp', 'on', st.lamp && now % 4000 < 1000);
        Object.keys(STOP).forEach(k => ui.kcls(k, 'sel', k === st.a || k === st.b)); ui.kcls('lamp', 'sel', st.lamp);
        const k = a === 0 ? 0 : a === 2 ? 2 : b > a ? 1 : 3, wait = ((k * STEP + DWELL - tau) % CYCLE + CYCLE) % CYCLE, cross = legs * SAIL + (legs - 1) * DWELL;
        const names = ['west quay', 'island', 'east quay'], where = boat.at !== undefined ? `boat at ${names[boat.at]}` : `boat ${names[boat.from]} → ${names[boat.to]}`;
        return `${STOP[st.a][0]} → ${STOP[st.b][0]} · ${legs * LEG * U} m · sails in ${mmss(wait)} · ${mmss(cross)} at ${KN} kn · ashore in ${mmss(wait + cross)} · ${where} · light ${st.lamp ? 'fl 4 s' : 'off'}`;
      },
    };
  },
});
}

// ─────────────────────────────── 10 · mountain trail ───────────────────────────────
{
const STEP = 6, U = 20, BASE = 900, NT = 8;
const TERR = Array.from({ length: NT }, (v, i) => [i * 4, i * 3, 260 - i * 28, 200 - i * 22]);   // each 100 m contour as a slab, the summit at the far corner
// x, y, terrace, then for the named ones: name and where its caption sits
const WAY = [[240, 188, 0, 'trailhead', -6, 2, 'end'], [218, 168, 1], [196, 146, 2], [134, 146, 2, 'tarn', -6, 2, 'end'], [156, 124, 3, 'lookout', -6, 2, 'end'], [134, 100, 4, 'hut', -6, 2, 'end'],
  [106, 100, 4], [106, 80, 5], [106, 58, 5], [80, 56, 6, 'col', -6, 2, 'end'], [80, 36, 6], [50, 34, 7, 'summit', 0, 10, 'middle']];
const PTS = WAY.map(w => [w[0], w[1], STEP * (w[2] + 1)]), FLAT = WAY.map(w => [w[0], w[1]]);
const CUM = WAY.map((w, i) => plen(FLAT.slice(0, i + 1))), TOTAL = CUM[CUM.length - 1], LEN3 = plen(PTS);
const NAMED = WAY.map((w, i) => i).filter(i => WAY[i][3]);
const elev = lev => BASE + 100 * lev;
const scr = p => { const q = P(p[0], p[1], p[2]); return n3(q[0]) + ' ' + n3(q[1]); };
const px = d => 14 + 196 * d / TOTAL, py = e => 40 - 34 * (e - BASE) / 700;
const hm = h => `${Math.floor(h)} h ${two(Math.round((h - Math.floor(h)) * 60) % 60)} min`;
// where the hiker is a fraction u of the way up, measured along the map
function hiker(u) { const d = u * TOTAL; let i = 1; while (i < WAY.length - 1 && CUM[i] < d) i++;
  const f = CUM[i] > CUM[i - 1] ? clamp((d - CUM[i - 1]) / (CUM[i] - CUM[i - 1]), 0, 1) : 0, a = PTS[i - 1], b = PTS[i];
  return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], d, e: elev(WAY[i - 1][2]) + (elev(WAY[i][2]) - elev(WAY[i - 1][2])) * f }; }
BOARDS.push({
  cat: 'maps', slug: 'trail', short: 'Mountain trail', name: 'Mountain trail · with its elevation profile',
  hint: 'Press a waypoint · read the climb to it',
  aria: 'Isometric relief model of an invented mountain built from eight stacked contour slabs, with a trail from the trailhead past a tarn, a lookout, a hut and a col to the summit, and an elevation profile laid in front. A hiker climbs the trail. Pressing a waypoint gives distance, ascent and walking time to it.',
  note: 'Scale: 1 unit = 20 m on the map; each slab is a 100 m contour, drawn 1.2 times too tall so the steps read. Press a waypoint or <kbd>1</kbd>–<kbd>6</kbd>: the trail lights as far as that point, on the model and on the profile, and the readout gives the distance, the height gained and the time by the walkers’ rule of 5 km/h plus 10 minutes for every 100 m climbed. The dot on the profile follows the hiker.',
  keys: { 1: 'w0', 2: 'w3', 3: 'w4', 4: 'w5', 5: 'w9', 6: 'w11' },
  controls: [timeline({ period: 24, label: 'Climb' })],
  scene() {
    const s = Scene(), rnd = rng(21);
    s.box(-6, -6, -2, 290, 280, 2, { cls: 'deco' });
    TERR.forEach((t, i) => s.box(t[0], t[1], i * STEP, t[2] - t[0], t[3] - t[1], STEP, { r: 10, top: T(t[2] - t[0] - 12, t[3] - t[1] - 3, elev(i) + ' m', { size: 3.4, anchor: 'end' }) }));
    const level = (x, y) => { let l = -1; TERR.forEach((t, i) => { if (x >= t[0] && x <= t[2] && y >= t[1] && y <= t[3]) l = i; }); return l; };
    s.flat(78, 140, 3 * STEP, 28, 12, '<ellipse class="slot" cx="14" cy="6" rx="13" ry="5"/><ellipse class="detail" cx="14" cy="6" rx="8" ry="2.6"/>', { cls: 'deco' });
    const keep = [[78, 138, 108, 154]];
    NAMED.forEach(i => { const w = WAY[i], z = STEP * (w[2] + 1), len = w[3].length * 4.5 * 0.62, x1 = w[0] + w[4];
      s.box(w[0] - 4, w[1] - 4, z, 8, 8, 3, { k: 'w' + i, cls: 'lt', top: '<path class="lead" d="M2 6L4 2L6 6Z"/>' });
      lab(s, x1, w[1] + w[5], z, w[3], { size: 4.5, cls: 'mark', anchor: w[6] });
      keep.push(w[6] === 'end' ? [x1 - len, w[1] + w[5] - 5, x1, w[1] + w[5]] : [x1 - len / 2, w[1] + w[5] - 5, x1 + len / 2, w[1] + w[5]]); });
    s.box(49.5, 27, 8 * STEP, 1, 1, 7, { cls: 'deco' }); s.box(47.5, 27, 8 * STEP + 4.5, 5, 1, 1, { cls: 'deco' });
    for (let n = 0, put = 0; n < 500 && put < 70; n++) {
      const x = 6 + rnd() * 250, y = 6 + rnd() * 190, l = level(x, y), r = 2.2 + rnd();
      if (l < 0 || l > 3 || [[-4, -4], [4, -4], [-4, 4], [4, 4]].some(([dx, dy]) => level(x + dx, y + dy) !== l) || dline([x, y], FLAT) < 8 || keep.some(k => inRect([x, y], k, 4))) continue;
      tree(s, n3(x), n3(y), STEP * (l + 1), n3(r)); put++;
    }
    for (let n = 0, put = 0; n < 200 && put < 14; n++) {
      const x = 20 + rnd() * 130, y = 16 + rnd() * 100, l = level(x, y);
      if (l < 4 || [[-3, -3], [3, -3], [-3, 3], [3, 3]].some(([dx, dy]) => level(x + dx, y + dy) !== l) || dline([x, y], FLAT) < 7 || keep.some(k => inRect([x, y], k, 3))) continue;
      s.box(n3(x), n3(y), STEP * (l + 1), 2.5, 2, 1.4, { cls: 'deco dk' }); put++;
    }
    // the profile board: distance along the trail against height
    const prof = 'M' + WAY.map((w, i) => `${n3(px(CUM[i]))} ${n3(py(elev(w[2])))}`).join('L');
    let ticks = ''; NAMED.forEach(i => { ticks += `M${n3(px(CUM[i]))} 40V42.5`; });
    s.box(20, 214, 0, 224, 52, 1.5, { cls: 'deco', top: `<path class="detail" d="M14 6V40H212M14 23H212M14 6H212${ticks}"/><path class="trace" d="${prof}"/><path class="scope" data-id="prof" d=""/><path class="orule" data-id="cur" d="M0 6V40"/><circle class="cdot" data-id="dot" r="1.7" cx="14" cy="40"/>` +
      NAMED.map(i => T(px(CUM[i]), 47, WAY[i][3], { size: 3, anchor: i ? (i === WAY.length - 1 ? 'end' : 'middle') : 'start' })).join('') + T(12.5, 41, String(BASE), { size: 3, anchor: 'end' }) + T(12.5, 8.5, String(BASE + 700), { size: 3, anchor: 'end' }) + T(216, 41, 'km ' + (TOTAL * U / 1000).toFixed(1), { size: 3 }) });
    scaleBar(s, 250, 246, 0, 25, '500 m', 3.5); north(s, 262, 226, 0, 7);
    s.raw(NEAR, `<path class="lead" stroke-dasharray="3 2" d="M${PTS.map(scr).join('L')}"/><path class="scope" data-id="route" d=""/>`, { cls: 'deco' });
    pin(s, 'me', 8, 2.4);
    return s.html();
  },
  run(ui) {
    const st = { sel: WAY.length - 1, t: 0 };
    return {
      get: k => st[k], set(k, v) { if (k === 't') st.t = clamp(+v || 0, 0, 1); },
      press(k, down) { const i = /^w\d{1,2}$/.test(k) ? +k.slice(1) : -1; if (down && NAMED.includes(i)) st.sel = i; },
      save: () => ({ w: st.sel }),
      load(o) { if (Number.isInteger(o.w) && NAMED.includes(o.w)) st.sel = o.w; },
      tick() {
        const h = hiker(Math.min(1, st.t * 1.08)), w = WAY[st.sel], km = CUM[st.sel] * U / 1000, up = elev(w[2]) - BASE;
        ui.move('me', h.p[0], h.p[1], h.p[2]);
        ui.attr('route', 'd', st.sel ? 'M' + PTS.slice(0, st.sel + 1).map(scr).join('L') : '');
        ui.attr('prof', 'd', st.sel ? 'M' + WAY.slice(0, st.sel + 1).map((v, i) => `${n3(px(CUM[i]))} ${n3(py(elev(v[2])))}`).join('L') : '');
        ui.attr('cur', 'transform', `translate(${n3(px(h.d))} 0)`); ui.attr('dot', 'cx', n3(px(h.d))); ui.attr('dot', 'cy', n3(py(h.e)));
        NAMED.forEach(i => ui.kcls('w' + i, 'sel', i === st.sel));
        const tail = `hiker at ${Math.round(h.e)} m · ${(h.d * U / 1000).toFixed(1)} km`;
        if (!st.sel) return `trailhead · ${BASE} m · summit is ${(TOTAL * U / 1000).toFixed(1)} km and ${elev(NT - 1) - BASE} m above · ${tail}`;
        return `${w[3]} · ${elev(w[2])} m · ${km.toFixed(1)} km · +${up} m · ${hm(km / 5 + up / 600)} at 5 km/h + 10 min per 100 m · ${tail}`;
      },
    };
  },
});
}
})();
