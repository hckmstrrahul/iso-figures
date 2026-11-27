'use strict';
/* Lab bench: instruments that join to each other with cables. Sources carry `dir: 'out'` ports whose read(now)
   gives volts as a function of time; instruments carry `dir: 'in'` ports and show what they measure.
   Lengths are millimetres. Outline sizes are typical for each kind of instrument; positions of controls are
   laid out from memory of the type, not copied from any one product. */
(() => {
category('bench', 'Lab bench');

// ---- shared helpers ----
const TAU = Math.PI * 2;
const fin = v => typeof v === 'number' && isFinite(v);
const at = (o, k, n, d) => Number.isInteger(o[k]) && o[k] >= 0 && o[k] < n ? o[k] : d;   // an index from the address, or the value in hand
const flag = (o, k, d) => typeof o[k] === 'boolean' ? o[k] : d;
const wrapIdx = (i, d, n) => (i + d + n) % n;
// Which way a knob turns: the left half of its face turns it down, the right half (and the keyboard) up.
const hand = () => { const u = {}; return { move(k, p) { u[k] = p ? p[0] : 0.5; }, dir(k) { const d = u[k] < 0.5 ? -1 : 1; delete u[k]; return d; }, drop(k) { delete u[k]; } }; };

// Whatever arrives on a cable is untrusted: read it defensively, and reduce its name to plain lowercase text.
const tag = src => `${src.from || ''} ${src.label || ''}`.toLowerCase().replace(/[^a-z0-9 .+]/g, '').trim().slice(0, 26) || 'source';
const wrap = src => src && typeof src.read === 'function' ? {
  read: t => { let v = 0; try { v = +src.read(t); } catch (e) { v = 0; } return isFinite(v) ? clamp(v, -1000, 1000) : 0; },
  name: tag(src), key: `${src.from}|${src.label}` } : null;
const zero = () => 0;

// What a load draws, by the output it hangs on. A supply looks itself up here to find its current.
const LOADS = new Map();

// Sample read() over [t0, t1] and report level statistics and upward crossings of `lvl` (the mid level when not given).
function measure(read, t0, t1, n, lvl) {
  const dt = (t1 - t0) / n, a = new Float64Array(n + 1); let min = Infinity, max = -Infinity, sum = 0;
  for (let i = 0; i <= n; i++) { const v = a[i] = read(t0 + i * dt); if (v < min) min = v; if (v > max) max = v; sum += v; }
  const mean = sum / (n + 1), th = lvl == null ? (min + max) / 2 : lvl, flat = max - min < 1e-6;
  let sq = 0, edges = 0, first = 0, last = 0, hi = 0;
  for (let i = 0; i <= n; i++) { const v = a[i], d = v - mean; sq += d * d; if (v >= th) hi++;
    if (i && !flat && a[i - 1] < th && v >= th) { const tc = t0 + (i - 1 + (th - a[i - 1]) / (v - a[i - 1])) * dt; if (!edges) first = tc; last = tc; edges++; } }
  return { min, max, mean, rms: Math.sqrt(sq / (n + 1)), edges, first, last, hz: edges > 1 ? (edges - 1) * 1000 / (last - first) : 0, duty: flat ? 0 : hi / (n + 1) };
}
// A meter's view of a signal: find its frequency, then average over a whole number of cycles so the reading holds still.
function gauge(read, t) {
  let q = measure(read, t - 50, t, 2000); if (q.edges < 3) q = measure(read, t - 2500, t, 5000);
  if (q.edges < 2) return q;
  const T = 1000 / q.hz, k = Math.max(1, Math.round((q.last - q.first) / T)), w = measure(read, q.last - k * T, q.last, 2000);
  w.hz = q.hz; return w;
}
// The most recent upward crossing of the mid level in [te - span, te], refined by bisection; null when the signal is flat.
function lastRise(read, te, span) {
  const n = 240, d = span / n, a = []; let min = Infinity, max = -Infinity;
  for (let i = 0; i <= n; i++) { const v = a[i] = read(te - i * d); if (v < min) min = v; if (v > max) max = v; }
  if (max - min < 1e-4) return null;
  const th = (min + max) / 2;
  for (let i = 0; i < n; i++) if (a[i + 1] < th && a[i] >= th) { let lo = te - (i + 1) * d, hi = te - i * d;
    for (let j = 0; j < 14; j++) { const m = (lo + hi) / 2; if (read(m) < th) lo = m; else hi = m; } return hi; }
  return null;
}
const fmtHz = f => f >= 1000 ? (f / 1000).toFixed(3) + ' kHz' : f.toFixed(f >= 100 ? 1 : f >= 10 ? 2 : 3) + ' Hz';
const fmtA = i => i >= 99 ? 'over 99 a' : i >= 1 ? i.toFixed(2) + ' a' : (i * 1000).toFixed(i < 0.1 ? 1 : 0) + ' ma';
const fmtR = r => r >= 1000 ? r / 1000 + 'k' : String(r);

// ---- drawing helpers ----
const screwsAt = pts => pts.map(([x, y]) => `<circle class="detail" cx="${n3(x)}" cy="${n3(y)}" r="1.3"/><path class="detail" d="M${n3(x - 0.9)} ${n3(y)}h1.8"/>`).join('');
// tick marks round a knob, in a face where +y runs down; 0 degrees is straight up
const scale = (cx, cy, r0, r1, n, a0 = -135, a1 = 135) => { let d = '';
  for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * i / (n - 1)) * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a);
    d += `M${n3(cx + r0 * sx)} ${n3(cy + r0 * sy)}L${n3(cx + r1 * sx)} ${n3(cy + r1 * sy)}`; }
  return `<path class="detail" d="${d}"/>`; };
const ptr = (i, n, a0 = -135, a1 = 135) => a0 + (a1 - a0) * i / (n - 1);
// an upright knob on a top face, with a pointer the firmware can turn
const dialT = (s, k, cx, cy, z, r, h, id, bar) => s.cyl(cx, cy, z, r, h, { k, cls: 'mt',
  top: `<circle class="detail" r="${n3(r * 0.74)}"/><g data-id="${id}">${bar || `<path class="lead" d="M0 ${n3(-r * 0.2)}V${n3(-r * 0.92)}"/>`}</g>`,
  pre: topSvg(cx - r - 1.5, cy - r - 1.5, z + h, `<rect class="hit" width="${2 * r + 3}" height="${2 * r + 3}"/>`) });

// A bench instrument case with its panel on the face towards the viewer's left (y = max). Returns helpers that
// place controls in panel coordinates: u to the right, v down, from the panel's top-left corner.
// Everything on the panel sticks out towards the viewer, so labels go above their controls, never below-left.
function bench(s, W, Dp, H, o = {}) {
  const px = 3, pz = H - 3, pf = Dp + 1.6, PW = W - 6;
  [[8, 8], [W - 24, 8], [8, Dp - 24], [W - 24, Dp - 24]].forEach(([x, y]) => s.box(x, y, -5, 16, 16, 5, { cls: 'dk', r: 3 }));
  const nv = Math.floor((W - 40) / 18), x0 = (W - nv * 18) / 2 + 3; let vents = '';
  for (let j = 0; j < 3; j++) for (let i = 0; i < nv; i++) vents += slot(x0 + i * 18, 12 + j * 7, 12, 2.4, 1.2);
  let lou = ''; for (let i = 0; i < 7; i++) lou += `M${n3(Dp * 0.4 + i * 6)} ${n3(H * 0.3)}V${n3(H * 0.7)}`;
  s.box(0, 0, 0, W, Dp, H, { r: 3,
    top: vents + `<path class="detail" d="M0 ${Dp - 10}H${W}"/>` + screwsAt([[6, 6], [W - 6, 6], [6, Dp - 16], [W - 6, Dp - 16]]),
    side: `<path class="detail" d="${lou}M8 0V${H}"/>` + screwsAt([[14, 8], [Dp - 8, 8], [14, H - 8], [Dp - 8, H - 8]]) });
  s.box(px, Dp, 3, PW, 1.6, H - 6, { r: 2 });
  if (o.handle) { const hx = W / 2 - 45, hy = Dp / 2 - 5;
    s.box(hx, hy, H, 8, 10, 9, { cls: 'dk', r: 1 }); s.box(hx + 82, hy, H, 8, 10, 9, { cls: 'dk', r: 1 });
    s.box(hx, hy, H + 9, 90, 10, 5, { cls: 'dk', r: 2.5, top: '<path class="detail" d="M12 5H78"/>' }); }
  const p = {
    pf,
    face(svg) { s.raw([px, pf, 3, px + PW, pf, pz], `<g transform="${FRONT(px, pf, pz)}">${svg}</g>`, { cls: 'deco' }); return p; },
    lab(u, v, str, t = {}) { const fs = t.size || 2.4, w = str.length * fs * 0.62, a = t.anchor === 'middle' ? u - w / 2 : t.anchor === 'end' ? u - w : u;
      s.raw([px + a, pf, pz - v, px + a + w, pf, pz - v + fs], `<g transform="${FRONT(px, pf, pz)}">${T(u, v, str, { ...t, size: fs })}</g>`, { cls: 'deco' }); return p; },
    knob(k, u, v, r, id, n = 11) {
      p.face(scale(u, v, r + 3.5, r + 6, n));
      s.cylY(px + u, pz - v, pf, r + 2, 2, { cls: 'dk deco' });
      s.cylY(px + u, pz - v, pf + 2, r, 8, { k, cls: 'mt', cap: `<circle class="hit" r="${r + 2}"/><circle class="detail" r="${n3(r * 0.72)}"/><g data-id="${id}"><path class="lead" d="M0 ${n3(-r * 0.2)}V${n3(-r * 0.92)}"/></g>` });
      return p; },
    btn(k, u, v, w, h, label, t = {}) { const fs = t.size || 2.4;
      s.box(px + u, pf, pz - v - h, w, 2, h, { k, cls: 'mt', r: 1.2, front: t.glyph ? `<path class="trace" d="${t.glyph}"/>` : T(w / 2, h / 2 + fs * 0.36, label, { cls: 'mark', anchor: 'middle', size: fs }) }); return p; },
    bnc(port, u, v, t = {}) { const r = t.r || 5;
      s.cylY(px + u, pz - v, pf, r + 1.5, 1.5, { cls: 'mt deco' });
      s.cylY(px + u, pz - v, pf + 1.5, r, 7, { port, cls: 'mt', cap: `<circle class="hit" r="${r + 2.5}"/><circle class="slot" r="${n3(r * 0.62)}"/><circle class="dot" r="${n3(r * 0.2)}"/><path class="lead" d="M${-r} 0h1.2M${n3(r - 1.2)} 0h1.2"/>` });
      return p; },
    post(port, u, v) {                                              // binding post; without a port name it is only drawn
      s.cylY(px + u, pz - v, pf, 5.5, 1.5, { cls: 'dk deco' });
      s.cylY(px + u, pz - v, pf + 1.5, 4.5, 10, port ? { port, cls: 'mt', cap: '<circle class="hit" r="7"/><circle class="slot" r="1.8"/>' } : { cls: 'dk deco', cap: '<circle class="slot" r="1.8"/>' });
      return p; },
    lamp(id, u, v, r = 1.6) { s.cylY(px + u, pz - v, pf, r, 1, { cls: 'led', id }); return p; },
    screen(u, v, w, h, inner) { s.box(px + u, pf, pz - v - h, w, 1.2, h, { cls: 'dk', r: 2, front: inner }); return p; },
  };
  return p;
}

// ─────────────────────────────── 1 · function generator ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'fgen', short: 'Function gen', name: 'Function generator',
  hint: 'Pick a wave · turn the knobs · tap OUT, then an input on another plate',
  aria: 'Isometric function generator with a display, four waveform buttons, frequency, amplitude and offset knobs and two output sockets. Its output can be cabled to the other instruments.',
  note: 'A signal source. <kbd>1</kbd>–<kbd>4</kbd> or the four buttons choose sine, square, triangle or sawtooth. Press the right half of a knob to turn it up and the left half to turn it down; <kbd>F</kbd>, <kbd>A</kbd> and <kbd>D</kbd> step frequency, amplitude and offset, <kbd>X</kbd> and <kbd>Z</kbd> jump a decade, <kbd>O</kbd> switches the output. Tap OUT and then an input on the oscilloscope, counter or multimeter to run a lead between them. SYNC is a 3.3 V square at the same frequency.',
  keys: { 1: 'w:sin', 2: 'w:sqr', 3: 'w:tri', 4: 'w:saw', f: 'freq', a: 'amp', d: 'off', o: 'out', x: 'x10', z: 'd10' },
  WAVES: ['sin', 'sqr', 'tri', 'saw'],
  scene() {
    const s = Scene(), p = bench(s, 220, 150, 90);
    p.lab(8, 7, 'FUNCTION GENERATOR · 1 HZ – 1 KHZ');
    p.screen(8, 10, 74, 44, '<rect class="face glass" x="3" y="3" width="68" height="38" rx="1.5"/><path class="detail" d="M5 24H69"/><polyline class="scope" data-id="fw" points="6,24 68,24"/>' +
      T(6, 10.5, '', { cls: 'ot', id: 'ff', size: 4.6 }) + T(6, 38.6, '', { cls: 'ot', id: 'fa', size: 2.6 }));
    const glyph = ['M3 5C5 0 7 0 8 5S11 10 13 5', 'M3 8V3H8V8H13V3', 'M3 8L5.5 3L10.5 8L13 3', 'M3 8L8 3V8L13 3V8'];
    this.WAVES.forEach((w, i) => { p.btn('w:' + w, 8 + i * 19, 60, 16, 10, '', { glyph: glyph[i] }); p.lamp('wl:' + w, 16 + i * 19, 57, 1.2); });
    p.lab(8, 77, 'WAVEFORM');
    p.knob('freq', 112, 40, 13, 'kf', 10).lab(112, 18.5, 'FREQUENCY', { anchor: 'middle' });
    p.btn('d10', 95, 66, 16, 10, '÷10').btn('x10', 114, 66, 16, 10, '×10');
    p.knob('amp', 156, 32, 8, 'ka', 6).lab(156, 16, 'AMPLITUDE', { anchor: 'middle' });
    p.knob('off', 190, 32, 8, 'ko', 5).lab(190, 16, 'OFFSET', { anchor: 'middle' });
    p.btn('out', 146, 60, 20, 10, 'OUTPUT').lamp('lo', 156, 56);
    p.bnc('out', 182, 66).lab(182, 55.5, 'OUT', { anchor: 'middle' });
    p.bnc('sync', 203, 66).lab(203, 55.5, 'SYNC', { anchor: 'middle' });
    p.lab(192.5, 81.5, '50 Ω · 10 VPP MAX', { anchor: 'middle', size: 2 });
    p.face('<path class="detail" d="M88 6V80M138 6V80M172 48H210"/>');
    return s.html();
  },
  run(ui) {
    const W = this.WAVES, NAME = { sin: 'sine', sqr: 'square', tri: 'triangle', saw: 'sawtooth' };
    const F = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000], A = [0.1, 0.5, 1, 2, 5, 10], O = [-2.5, -1, 0, 1, 2.5];
    const st = { w: 'sin', f: 6, a: 3, o: 2, on: true }, h = hand();
    const shape = (w, x) => w === 'sin' ? Math.sin(TAU * x) : w === 'sqr' ? (x < 0.5 ? 1 : -1) : w === 'tri' ? (x < 0.25 ? 4 * x : x < 0.75 ? 2 - 4 * x : 4 * x - 4) : 2 * x - 1;
    const phase = t => { const x = t * F[st.f] / 1000; return x - Math.floor(x); };   // a pure function of time, so an instrument may ask about the past
    const volts = x => O[st.o] + A[st.a] / 2 * shape(st.w, x);
    return {
      ports: {
        out: { dir: 'out', label: 'OUT', read: t => st.on ? volts(phase(t)) : 0 },
        sync: { dir: 'out', label: 'SYNC', read: t => st.on && phase(t) < 0.5 ? 3.3 : 0 },
      },
      move: h.move,
      press(k, down) {
        if (!down) return h.drop(k);
        if (k[0] === 'w') st.w = k.slice(2);
        else if (k === 'freq') st.f = wrapIdx(st.f, h.dir(k), F.length);
        else if (k === 'amp') st.a = wrapIdx(st.a, h.dir(k), A.length);
        else if (k === 'off') st.o = wrapIdx(st.o, h.dir(k), O.length);
        else if (k === 'x10') st.f = Math.min(st.f + 3, F.length - 1);
        else if (k === 'd10') st.f = Math.max(st.f - 3, 0);
        else if (k === 'out') st.on = !st.on;
      },
      save: () => ({ w: st.w, f: st.f, a: st.a, o: st.o, on: st.on }),
      load(o) { if (W.includes(o.w)) st.w = o.w; st.f = at(o, 'f', F.length, st.f); st.a = at(o, 'a', A.length, st.a); st.o = at(o, 'o', O.length, st.o); st.on = flag(o, 'on', st.on); },
      tick() {
        W.forEach(w => { ui.kcls('w:' + w, 'sel', w === st.w); ui.cls('wl:' + w, 'on', w === st.w); });
        ui.cls('lo', 'on', st.on); ui.kcls('out', 'sel', st.on);
        ui.turn('kf', ptr(st.f, F.length)); ui.turn('ka', ptr(st.a, A.length)); ui.turn('ko', ptr(st.o, O.length));
        let pts = ''; for (let i = 0; i <= 124; i++) { const x = i / 62; pts += `${n3(6 + i * 0.5)},${n3(24 - clamp(volts(x - Math.floor(x)) * 1.2, -10, 10))} `; }   // two cycles, to scale
        ui.attr('fw', 'points', pts);
        const f = F[st.f], off = O[st.o], offs = (off > 0 ? '+' : '') + off;
        ui.txt('ff', f >= 1000 ? '1.000 kHz' : f + '.0 Hz');
        ui.txt('fa', st.on ? `${A[st.a]} Vpp   ${offs} V dc` : 'OUTPUT OFF');
        return `${NAME[st.w]} · ${f} hz · ${A[st.a]} vpp · offset ${offs} v · out ${st.on ? 'on' : 'off'}`;
      },
    };
  },
});

// ─────────────────────────────── 2 · oscilloscope ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'scope', short: 'Scope', name: 'Two-channel oscilloscope',
  hint: 'Tap CAL, then CH1 · or bring a lead from another plate',
  aria: 'Isometric two-channel oscilloscope with a ten by eight division screen, volts per division and timebase knobs, run, auto, channel and trigger buttons, two input sockets and a calibration output.',
  note: 'Two inputs, each drawn as a trace. With nothing connected the traces lie flat on their zero lines; tap CAL and then CH1 to see the built-in 1 kHz, 3 V square, or bring a lead from the function generator, the test board or the supply. <kbd>V</kbd> and <kbd>B</kbd> step the volts per division of channel 1 and 2, <kbd>T</kbd> the timebase (right half of a knob up, left half down). <kbd>A</kbd> sets both from the signal, <kbd>R</kbd> freezes the picture, <kbd>1</kbd> and <kbd>2</kbd> hide a channel, <kbd>G</kbd> moves the trigger to the other channel, <kbd>P</kbd> is power. From 200 ms a division the screen rolls instead of triggering.',
  keys: { v: 'v1', b: 'v2', t: 'tb', r: 'run', a: 'auto', 1: 'c1', 2: 'c2', g: 'trg', p: 'pwr' },
  scene() {
    const s = Scene(), p = bench(s, 300, 140, 150, { handle: true });
    let grid = ''; for (let i = 1; i < 10; i++) grid += `M${4 + i * 16} 4V108`; for (let j = 1; j < 8; j++) grid += `M4 ${4 + j * 13}H164`;
    let fine = ''; for (let i = 0; i <= 50; i++) fine += `M${n3(4 + i * 3.2)} 55.2v1.6`; for (let j = 0; j <= 40; j++) fine += `M83.2 ${n3(4 + j * 2.6)}h1.6`;
    p.screen(8, 10, 168, 112, `<rect class="face glass" x="4" y="4" width="160" height="104" rx="2"/><path class="detail" d="${grid}"/><path class="detail" d="${fine}"/>` +
      '<path class="lead" d="M4 67.5l2.6 1.5l-2.6 1.5zM4 93.5l2.6 1.5l-2.6 1.5z"/>' +
      '<polyline class="scope" data-id="tr1" points=""/><polyline class="scope" data-id="tr0" points=""/>' +
      T(7, 10.5, '', { cls: 'ot', id: 'sc1', size: 3 }) + T(161, 10.5, '', { cls: 'ot', id: 'sct', size: 3, anchor: 'end' }) +
      T(7, 105.5, '', { cls: 'ot', id: 'sc2', size: 3 }) + T(161, 105.5, '', { cls: 'ot', id: 'scm', size: 3, anchor: 'end' }));
    p.lab(190, 10, 'DIGITAL STORAGE OSCILLOSCOPE');
    p.knob('v1', 206, 40, 9, 'kv1', 7).lab(206, 23, 'CH1 V/DIV', { anchor: 'middle', size: 2.3 });
    p.knob('v2', 240, 40, 9, 'kv2', 7).lab(240, 23, 'CH2 V/DIV', { anchor: 'middle', size: 2.3 });
    p.knob('tb', 274, 40, 9, 'ktb', 12).lab(274, 23, 'TIME/DIV', { anchor: 'middle', size: 2.3 });
    p.btn('run', 194, 64, 18, 10, 'RUN').btn('auto', 215, 64, 18, 10, 'AUTO').btn('c1', 236, 64, 14, 10, 'CH1').btn('c2', 253, 64, 14, 10, 'CH2').btn('trg', 270, 64, 18, 10, 'TRIG');
    p.lamp('lr', 203, 60, 1.2);
    p.lab(190, 88, '1 MΩ · 30 V PK', { size: 2.2 }).lab(288, 88, 'CAL 3 V · 1 KHZ', { size: 2.2, anchor: 'end' });
    p.bnc('ch1', 206, 114).lab(206, 103, 'CH1', { anchor: 'middle' });
    p.bnc('ch2', 240, 114).lab(240, 103, 'CH2', { anchor: 'middle' });
    p.bnc('cal', 274, 114, { r: 3 }).lab(274, 105, 'CAL', { anchor: 'middle' });
    p.btn('pwr', 8, 128, 16, 10, 'PWR').lamp('lp', 30, 133);
    p.lab(40, 134.5, 'DS-2 · 2 CHANNEL · 10 × 8 DIV', { size: 2.2 });
    p.face('<path class="detail" d="M184 16V138M190 80H288M190 94H288"/>' + slot(150, 130, 13, 5.5, 0.6) + '<path class="lead" d="M152 133.6h9"/>');
    return s.html();
  },
  run(ui) {
    const TB = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500], VD = [0.1, 0.2, 0.5, 1, 2, 5, 10], Z = [69, 95], UP = [5, 7], DN = [3, 1];
    const st = { tb: 5, v: [3, 3], show: [true, true], run: true, on: true, trg: 0 }, ins = [null, null], h = hand();
    let hold = null, meas = 'no signal', lastM = -1e9;
    const cal = t => t - Math.floor(t) < 0.5 ? 3 : 0;               // 1 kHz, because t is in milliseconds
    const trace = (read, t0, W, z, vd) => { const a = []; for (let i = 0; i <= 160; i++) a.push(`${4 + i},${n3(clamp(z - read(t0 + W * i / 160) / vd * 13, 4, 108))}`); return a.join(' '); };
    function draw(now) {
      if (!st.on) { ui.attr('tr0', 'points', ''); ui.attr('tr1', 'points', ''); return; }
      if (st.run || hold === null) hold = now;                      // a stopped scope keeps looking at the same moment
      const W = 10 * TB[st.tb], src = ins[st.trg] || ins[1 - st.trg]; let t0 = hold - W;
      if (src && TB[st.tb] < 200) { const e = lastRise(src.read, hold - W, 2 * W); if (e !== null) t0 = e; }   // start the sweep on a rising edge so it holds still
      for (let c = 0; c < 2; c++) ui.attr('tr' + c, 'points', st.show[c] ? trace(ins[c] ? ins[c].read : zero, t0, W, Z[c], VD[st.v[c]]) : '');
    }
    const vdiv = v => v < 1 ? v * 1000 + ' mV' : v + ' V';
    return {
      ports: { ch1: { dir: 'in', label: 'CH1' }, ch2: { dir: 'in', label: 'CH2' }, cal: { dir: 'out', label: 'CAL', read: cal } },
      plug(name, source) { const c = name === 'ch2' ? 1 : 0; ins[c] = wrap(source); if (ins[c]) st.show[c] = true; lastM = -1e9; },
      move: h.move,
      press(k, down, now) {
        if (!down) return h.drop(k);
        if (k === 'pwr') st.on = !st.on;
        else if (k === 'v1') st.v[0] = wrapIdx(st.v[0], h.dir(k), VD.length);
        else if (k === 'v2') st.v[1] = wrapIdx(st.v[1], h.dir(k), VD.length);
        else if (k === 'tb') st.tb = wrapIdx(st.tb, h.dir(k), TB.length);
        else if (k === 'run') { st.run = !st.run; hold = fin(now) ? now : null; }
        else if (k === 'c1') st.show[0] = !st.show[0];
        else if (k === 'c2') st.show[1] = !st.show[1];
        else if (k === 'trg') st.trg = 1 - st.trg;
        else if (k === 'auto' && fin(now)) {                        // choose scales that fit what is actually there
          let hz = 0;
          for (let c = 0; c < 2; c++) { if (!ins[c]) continue; const q = gauge(ins[c].read, now); if (!hz) hz = q.hz;
            let i = VD.findIndex(v => q.max <= UP[c] * v * 0.95 && -q.min <= DN[c] * v * 0.95); st.v[c] = i < 0 ? VD.length - 1 : i; st.show[c] = true; }
          const want = hz ? 300 / hz : 5, j = TB.findIndex(v => v >= want); st.tb = j < 0 ? TB.length - 1 : j; st.run = true;
        }
        lastM = -1e9;
      },
      save: () => ({ tb: st.tb, v1: st.v[0], v2: st.v[1], s1: st.show[0], s2: st.show[1], run: st.run, on: st.on, trg: st.trg }),
      load(o) { st.tb = at(o, 'tb', TB.length, st.tb); st.v[0] = at(o, 'v1', VD.length, st.v[0]); st.v[1] = at(o, 'v2', VD.length, st.v[1]);
        st.show[0] = flag(o, 's1', st.show[0]); st.show[1] = flag(o, 's2', st.show[1]); st.run = flag(o, 'run', st.run); st.on = flag(o, 'on', st.on); st.trg = at(o, 'trg', 2, st.trg); hold = null; lastM = -1e9; },
      frame() { draw(performance.now()); },
      tick(now) {
        draw(now);
        const src = ins[st.trg] || ins[1 - st.trg];
        if (now - lastM > 250 || now < lastM) { lastM = now;
          if (!src) meas = 'no signal'; else { const q = gauge(src.read, hold === null ? now : hold); meas = q.hz ? `${fmtHz(q.hz)}  ${(q.max - q.min).toFixed(2)} Vpp` : `DC ${q.mean.toFixed(2)} V`; } }
        ui.cls('lp', 'on', st.on); ui.cls('lr', 'on', st.on && st.run); ui.kcls('run', 'sel', st.on && st.run);
        ui.kcls('c1', 'sel', st.on && st.show[0]); ui.kcls('c2', 'sel', st.on && st.show[1]);
        ui.turn('kv1', ptr(st.v[0], VD.length)); ui.turn('kv2', ptr(st.v[1], VD.length)); ui.turn('ktb', ptr(st.tb, TB.length));
        const roll = TB[st.tb] >= 200;
        ui.txt('sc1', st.on ? (st.show[0] ? `CH1 ${vdiv(VD[st.v[0]])}` : 'CH1 off') : '');
        ui.txt('sc2', st.on ? (st.show[1] ? `CH2 ${vdiv(VD[st.v[1]])}` : 'CH2 off') : '');
        ui.txt('sct', st.on ? `${TB[st.tb]} ms  ${st.run ? (roll ? 'ROLL' : 'T' + (st.trg + 1)) : 'STOP'}` : '');
        ui.txt('scm', st.on ? meas : '');
        if (!st.on) return 'power off';
        return `${meas.replace(/\s+/g, ' ')} · ch1 ${ins[0] ? ins[0].name : 'open'} · ch2 ${ins[1] ? ins[1].name : 'open'} · ${TB[st.tb]} ms/div · ${st.run ? (roll ? 'roll' : 'run') : 'stop'}`.toLowerCase();
      },
    };
  },
});

// ─────────────────────────────── 3 · digital multimeter ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'dmm', short: 'Multimeter', name: 'Digital multimeter',
  hint: 'Turn the dial · tap the V socket, then an output on another plate',
  aria: 'Isometric handheld digital multimeter lying on the bench, with a large display, hold, range and relative buttons, a rotary function dial and four sockets, one of which takes a cable.',
  note: 'A handheld meter on its back. <kbd>M</kbd> or the dial steps through off, DC volts, AC volts (true RMS of the alternating part), frequency and duty cycle; press the right half of the dial to go on and the left half to go back. <kbd>R</kbd> cycles the range between automatic, 2 V, 20 V and 200 V, and the display reads OL when the input is too large for it. <kbd>H</kbd> holds the reading and <kbd>L</kbd> shows the change from the reading it had when pressed. With nothing in the V socket it reads zero. Try the supply on DC, the function generator on AC or Hz, and the test board’s PWM pin on duty.',
  keys: { m: 'dial', h: 'hold', r: 'rng', l: 'rel' },
  MODES: ['off', 'dc', 'ac', 'hz', 'duty'],
  scene() {
    const s = Scene(), Zt = 41;
    let ribs = ''; for (let i = 0; i < 12; i++) ribs += `M${50 + i * 7} 9V29`;
    s.box(0, 0, 0, 90, 185, 38, { cls: 'dk', r: 9, side: `<path class="detail" d="${ribs}"/>`, front: '<rect class="detail" x="22" y="8" width="46" height="22" rx="3"/><path class="detail" d="M30 19H60"/>' });
    let bar = ''; for (let i = 0; i <= 10; i++) bar += `M${n3(11 + i * 5.8)} 39.4v${i % 5 ? 0.9 : 1.6}`;
    s.box(5, 5, 38, 80, 175, 3, { r: 5, top:
      T(8, 5.8, 'TRUE RMS MULTIMETER', { size: 2.1 }) + '<rect class="face glass" x="8" y="8" width="64" height="38" rx="2"/>' +
      T(11, 14.5, '', { cls: 'ot', id: 'dm', size: 3 }) + T(69, 33.5, '', { cls: 'ot', id: 'dv', size: 12, anchor: 'end' }) +
      `<path class="scope" data-id="bar" d="M11 37.6H11"/><path class="detail" d="${bar}"/>` + T(69, 44.3, '', { cls: 'ot', id: 'du', size: 2.8, anchor: 'end' }) +
      '<path class="detail" d="M6 136H74M6 169H74"/>' });
    [['hold', 'HOLD'], ['rng', 'RANGE'], ['rel', 'REL']].forEach(([k, t], i) => s.box(10 + i * 25, 59, Zt, 20, 8, 2.5, { k, cls: 'mt', r: 2, top: T(10, 5, t, { cls: 'mark', anchor: 'middle', size: 2.6 }) }));
    // function dial with its legends on a ring; the dial is kept low so it hides none of them
    s.cyl(45, 107, Zt, 22, 1.2, { cls: 'dk deco' });
    dialT(s, 'dial', 45, 107, Zt + 1.2, 19, 5, 'dp', '<rect class="padf" x="-4.5" y="-18" width="9" height="36" rx="4"/><path class="lead" d="M0 -17V-9"/>');
    [['OFF', 'end'], ['V DC', 'end'], ['V AC', 'middle'], ['HZ', 'start'], ['DUTY %', 'start']].forEach(([t, anchor], i) => { const a = (-90 + i * 45) * Math.PI / 180, R = i === 2 ? 28 : 30;
      s.text(n3(45 + R * Math.sin(a)), n3(107 - R * Math.cos(a) + 1), Zt, t, { anchor, size: 2.8 }); });
    s.flat(5, 5, Zt, 80, 175, scale(40, 102, 23.5, 25.5, 5, -90, 90), { cls: 'deco' });
    [['10A', 18], ['MA', 36], ['COM', 54]].forEach(([t, x]) => { s.cyl(x, 157, Zt, 4.5, 3, { cls: 'dk deco', top: '<circle class="slot" r="2"/>' }); s.text(x, 164.9, Zt, t, { anchor: 'middle', size: 2.2 }); });
    jack(s, 'v', 72, 157, Zt, { r: 4.5, h: 3, label: 'V HZ %', size: 2.2 });
    s.text(45, 175, Zt, 'CAT III 600 V', { anchor: 'middle', size: 2 });
    return s.html();
  },
  run(ui) {
    const M = this.MODES, RG = [0, 2, 20, 200], UNIT = { dc: 'V DC', ac: 'V AC', hz: 'Hz', duty: '%' };
    const st = { m: 1, r: 0, hold: false, rel: false, relv: 0 }, h = hand();
    let src = null, last = -1e9, raw = 0, show = { txt: '0.000', unit: 'V DC  AUTO', frac: 0 };
    function reading(now) {
      const mode = M[st.m], q = src ? gauge(src.read, now) : null;
      raw = !q ? 0 : mode === 'dc' ? q.mean : mode === 'ac' ? q.rms : mode === 'hz' ? q.hz : q.duty * 100;
      if (mode === 'hz') return { txt: raw.toFixed(raw >= 1000 ? 0 : raw >= 100 ? 1 : raw >= 10 ? 2 : 3), unit: 'Hz', frac: clamp(raw / 1000, 0, 1) };
      if (mode === 'duty') return { txt: raw.toFixed(1), unit: '%', frac: clamp(raw / 100, 0, 1) };
      const v = raw - (st.rel ? st.relv : 0), mag = Math.abs(v), auto = !RG[st.r], rg = auto ? (mag < 2 ? 2 : mag < 20 ? 20 : 200) : RG[st.r], dec = rg === 2 ? 3 : rg === 20 ? 2 : 1;
      const z = Math.abs(v) < 0.5 * Math.pow(10, -dec) ? 0 : v;       // never show a negative zero
      return { txt: mag >= rg ? 'OL' : z.toFixed(dec), unit: `${UNIT[mode]}  ${auto ? 'AUTO' : rg + ' V'}`, frac: clamp(mag / rg, 0, 1) };
    }
    return {
      ports: { v: { dir: 'in', label: 'V' } },
      plug(name, source) { src = wrap(source); last = -1e9; },
      move: h.move,
      press(k, down) {
        if (!down) return h.drop(k);
        if (k === 'dial') { st.m = wrapIdx(st.m, h.dir(k), M.length); st.rel = false; st.hold = false; }
        else if (k === 'hold') st.hold = !st.hold;
        else if (k === 'rng') st.r = (st.r + 1) % RG.length;
        else if (k === 'rel') { st.rel = !st.rel; st.relv = st.rel ? raw : 0; }
        if (k !== 'hold') last = -1e9;
      },
      save: () => ({ m: st.m, r: st.r, hold: st.hold, rel: st.rel, relv: +st.relv.toFixed(3) }),
      load(o) { st.m = at(o, 'm', M.length, st.m); st.r = at(o, 'r', RG.length, st.r); st.hold = flag(o, 'hold', st.hold); st.rel = flag(o, 'rel', st.rel);
        if (fin(o.relv)) st.relv = clamp(o.relv, -1000, 1000); last = -1e9; },
      tick(now) {
        const mode = M[st.m], on = mode !== 'off';
        if (on && (!st.hold || last < 0) && (now - last >= 250 || now < last)) { last = now; show = reading(now); }   // about four readings a second, like the real thing
        ui.turn('dp', -90 + st.m * 45);
        ui.kcls('hold', 'sel', on && st.hold); ui.kcls('rel', 'sel', on && st.rel); ui.kcls('rng', 'sel', on && st.r > 0);
        ui.txt('dv', on ? show.txt : ''); ui.txt('du', on ? show.unit : '');
        ui.txt('dm', on ? [st.hold ? 'HOLD' : '', st.rel ? 'REL' : '', src ? '' : 'OPEN'].filter(Boolean).join('  ') : '');
        ui.attr('bar', 'd', `M11 37.6H${n3(11 + (on ? show.frac : 0) * 58)}`);
        if (!on) return 'off · turn the dial';
        return `${show.txt} ${show.unit.replace(/\s+/g, ' ')} · ${src ? src.name : 'leads open'}${st.hold ? ' · hold' : ''}${st.rel ? ' · rel' : ''}`.toLowerCase();
      },
    };
  },
});

// ─────────────────────────────── 4 · bench power supply ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'psu', short: 'Bench supply', name: 'Bench power supply',
  hint: 'Set volts and the current limit · tap + OUT, then a load',
  aria: 'Isometric bench power supply with voltage and current displays, constant-voltage and constant-current lamps, two knobs, an output button and three binding posts, the positive one of which takes a cable.',
  note: 'A regulated supply, 0–30 V. <kbd>V</kbd> and <kbd>C</kbd> step the voltage and the current limit (right half of a knob up, left half down), <kbd>O</kbd> switches the output. Tap the + post and then the LED breadboard or the decade load: the ammeter shows what the load draws, and when that would pass the limit the supply drops its voltage to hold the current there and the C.C. lamp lights. With nothing connected it sits in constant voltage at no current, which a multimeter or scope on the post will confirm.',
  keys: { v: 'vk', c: 'ik', o: 'out' },
  scene() {
    const s = Scene(), p = bench(s, 140, 150, 150, { handle: true });
    p.screen(8, 8, 118, 40, '<rect class="face glass" x="3" y="3" width="112" height="34" rx="1.5"/><path class="detail" d="M61 6V29"/>' +
      T(52, 26, '', { cls: 'ot', id: 'pv', size: 12, anchor: 'end' }) + T(53.5, 26, 'V', { cls: 'ot', size: 4 }) +
      T(104, 26, '', { cls: 'ot', id: 'pa', size: 12, anchor: 'end' }) + T(105.5, 26, 'A', { cls: 'ot', size: 4 }) +
      T(6, 34.6, '', { cls: 'ot', id: 'pm', size: 2.8 }) + T(112, 34.6, '', { cls: 'ot', id: 'pw', size: 2.8, anchor: 'end' }));
    p.lamp('lcv', 14, 56).lab(18, 57, 'C.V.').lamp('lcc', 40, 56).lab(44, 57, 'C.C.').lab(126, 57, 'DC 0–30 V · 3 A', { anchor: 'end', size: 2.2 });
    p.knob('vk', 38, 86, 11, 'kv', 11).lab(38, 67.5, 'VOLTAGE', { anchor: 'middle' });
    p.knob('ik', 96, 86, 11, 'ki', 9).lab(96, 67.5, 'CURRENT', { anchor: 'middle' });
    p.btn('out', 57, 102, 20, 10, 'OUTPUT').lamp('lo', 67, 98);
    p.post(null, 30, 128).lab(30, 119, '–', { anchor: 'middle', size: 3.2 });
    p.post(null, 67, 128).lab(67, 119, 'GND', { anchor: 'middle' });
    p.post('out', 104, 128).lab(104, 119, '+ OUT', { anchor: 'middle' });
    p.face('<path class="detail" d="M8 62H126M8 114H126"/>');
    return s.html();
  },
  run(ui) {
    const VS = [0, 1.5, 3.3, 5, 6, 9, 12, 15, 18, 24, 30], IS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 3], KEY = 'Bench supply|OUT+';
    const st = { v: 3, i: 5, on: true }, h = hand();
    // Constant voltage until the load would draw more than the limit; then the voltage at which it draws exactly the limit.
    const solve = () => {
      if (!st.on) return { v: 0, i: 0, cc: false };
      const f = LOADS.get(KEY), vs = VS[st.v], lim = IS[st.i];
      const draw = v => { let a = 0; try { a = f ? +f(v) : 0; } catch (e) { a = 0; } return a > 0 ? Math.min(a, 1e9) : 0; };
      const i0 = draw(vs); if (i0 <= lim) return { v: vs, i: i0, cc: false };
      let lo = 0, hi = vs; for (let j = 0; j < 24; j++) { const m = (lo + hi) / 2; if (draw(m) > lim) hi = m; else lo = m; }
      return { v: lo, i: lim, cc: true };
    };
    return {
      ports: { out: { dir: 'out', label: 'OUT+', read: () => solve().v } },
      move: h.move,
      press(k, down) {
        if (!down) return h.drop(k);
        if (k === 'vk') st.v = wrapIdx(st.v, h.dir(k), VS.length);
        else if (k === 'ik') st.i = wrapIdx(st.i, h.dir(k), IS.length);
        else if (k === 'out') st.on = !st.on;
      },
      save: () => ({ v: st.v, i: st.i, on: st.on }),
      load(o) { st.v = at(o, 'v', VS.length, st.v); st.i = at(o, 'i', IS.length, st.i); st.on = flag(o, 'on', st.on); },
      tick() {
        const r = solve(), loaded = LOADS.has(KEY);
        ui.turn('kv', ptr(st.v, VS.length)); ui.turn('ki', ptr(st.i, IS.length));
        ui.cls('lo', 'on', st.on); ui.kcls('out', 'sel', st.on); ui.cls('lcv', 'on', st.on && !r.cc); ui.cls('lcc', 'on', st.on && r.cc);
        ui.txt('pv', (st.on ? r.v : VS[st.v]).toFixed(2)); ui.txt('pa', (st.on ? r.i : IS[st.i]).toFixed(3));
        ui.txt('pm', st.on ? (r.cc ? 'CC · LIMITING' : 'CV') : 'SET · OUTPUT OFF'); ui.txt('pw', st.on ? (r.v * r.i).toFixed(2) + ' W' : '');
        if (!st.on) return `output off · set ${VS[st.v].toFixed(2)} v · limit ${IS[st.i].toFixed(3)} a`;
        return `${r.v.toFixed(2)} v · ${r.i.toFixed(3)} a · ${r.cc ? 'cc' : 'cv'} · ${(r.v * r.i).toFixed(2)} w · ${loaded ? 'load on' : 'no load'}`;
      },
    };
  },
});

// ─────────────────────────────── 5 · logic analyser ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'logic', short: 'Logic analyser', name: 'Four-channel logic analyser',
  hint: 'Press TEST · or cable D0–D3 to the test board',
  aria: 'Isometric four-channel logic analyser with a screen of four lanes, timebase and threshold knobs, run, test and trigger buttons and four input sockets.',
  note: 'Four inputs, each shown as a lane that is high or low depending on whether the input is above the threshold. Cable D0–D3 to the four pins of the test board and the lanes show it counting; the value of the four inputs read as one hexadecimal digit is in the corner. <kbd>D</kbd> steps the time per division and <kbd>H</kbd> the threshold (right half of a knob up, left half down). <kbd>T</kbd> feeds every unconnected input from a built-in pattern, so the instrument can be tried alone. <kbd>R</kbd> freezes the capture; <kbd>G</kbd> switches triggering on the first live channel, which steadies fast signals. Slow timebases scroll.',
  keys: { d: 'tb', h: 'th', r: 'run', t: 'test', g: 'trig' },
  scene() {
    const s = Scene(), p = bench(s, 240, 120, 110);
    let grid = ''; for (let i = 0; i <= 10; i++) grid += `M${n3(18 + i * 12.6)} 6V63`;
    let inner = `<rect class="face glass" x="3" y="3" width="144" height="70" rx="1.5"/><path class="detail" d="${grid}"/>`;
    for (let i = 0; i < 4; i++) inner += T(6, 16 + i * 14, 'D' + i, { cls: 'ot', size: 3 }) + `<polyline class="scope" data-id="ln${i}" points=""/>`;
    p.screen(8, 8, 150, 76, inner + T(6, 69.8, '', { cls: 'ot', id: 'ls', size: 2.8 }) + T(144, 69.8, '', { cls: 'ot', id: 'lh', size: 2.8, anchor: 'end' }));
    p.knob('tb', 182, 32, 8, 'ktb', 9).lab(182, 16.5, 'TIME/DIV', { anchor: 'middle' });
    p.knob('th', 214, 32, 8, 'kth', 4).lab(214, 16.5, 'THRESHOLD', { anchor: 'middle' });
    p.btn('run', 166, 52, 20, 10, 'RUN').btn('test', 189, 52, 20, 10, 'TEST').btn('trig', 212, 52, 20, 10, 'TRIG');
    for (let i = 0; i < 4; i++) p.bnc('d' + i, 172 + i * 18, 86, { r: 3.5 }).lab(172 + i * 18, 77.5, 'D' + i, { anchor: 'middle' });
    p.lab(199, 100, 'INPUTS · 0–5 V LOGIC', { anchor: 'middle', size: 2 });
    p.lab(8, 96, 'LOGIC ANALYSER · 4 CH', { size: 2.6 }).lamp('lp', 150, 94);
    p.face('<path class="detail" d="M163 6V98M166 68H232"/>' + slot(118, 91.5, 9, 3.6, 0.6));
    return s.html();
  },
  run(ui) {
    const TB = [1, 2, 5, 10, 20, 50, 100, 200, 500], TH = [0.8, 1.4, 1.65, 2.5];
    const st = { tb: 7, th: 1, run: true, test: false, trig: true }, ins = [null, null, null, null], h = hand(); let hold = null;
    const pattern = i => t => (Math.floor(t / TB[st.tb]) >> i) & 1 ? 3.3 : 0;   // a counter that steps once a division, whatever the timebase
    const rd = i => ins[i] ? ins[i].read : st.test ? pattern(i) : zero;
    const lane = (read, t0, W, yc, th) => { const N = 252, y = hi => yc + (hi ? -5 : 4); let hi = read(t0) >= th, pts = `18,${y(hi)}`;
      for (let i = 1; i <= N; i++) { const now = read(t0 + W * i / N) >= th; if (now !== hi) { const x = n3(18 + 126 * i / N); pts += ` ${x},${y(hi)} ${x},${y(now)}`; hi = now; } }
      return pts + ` 144,${y(hi)}`; };
    function draw(now) {
      if (st.run || hold === null) hold = now;
      const W = 10 * TB[st.tb], th = TH[st.th], live = [0, 1, 2, 3].find(i => ins[i] || st.test); let t0 = hold - W;
      if (st.trig && live !== undefined && TB[st.tb] < 100) { const e = lastRise(rd(live), hold - 0.9 * W, 2 * W); if (e !== null) t0 = e - 0.1 * W; }
      for (let i = 0; i < 4; i++) ui.attr('ln' + i, 'points', lane(rd(i), t0, W, 14 + i * 14, th));
      let v = 0; for (let i = 0; i < 4; i++) if (rd(i)(hold) >= th) v |= 1 << i;
      return v;
    }
    return {
      ports: { d0: { dir: 'in', label: 'D0' }, d1: { dir: 'in', label: 'D1' }, d2: { dir: 'in', label: 'D2' }, d3: { dir: 'in', label: 'D3' } },
      plug(name, source) { const i = +name.slice(1); if (i >= 0 && i < 4) ins[i] = wrap(source); },
      move: h.move,
      press(k, down, now) {
        if (!down) return h.drop(k);
        if (k === 'tb') st.tb = wrapIdx(st.tb, h.dir(k), TB.length);
        else if (k === 'th') st.th = wrapIdx(st.th, h.dir(k), TH.length);
        else if (k === 'run') { st.run = !st.run; hold = fin(now) ? now : null; }
        else if (k === 'test') st.test = !st.test;
        else if (k === 'trig') st.trig = !st.trig;
      },
      save: () => ({ tb: st.tb, th: st.th, run: st.run, test: st.test, trig: st.trig }),
      load(o) { st.tb = at(o, 'tb', TB.length, st.tb); st.th = at(o, 'th', TH.length, st.th); st.run = flag(o, 'run', st.run); st.test = flag(o, 'test', st.test); st.trig = flag(o, 'trig', st.trig); hold = null; },
      frame() { draw(performance.now()); },
      tick(now) {
        const v = draw(now), n = ins.filter(Boolean).length, hex = '0x' + v.toString(16), mode = !st.run ? 'stop' : TB[st.tb] >= 100 || !st.trig ? 'roll' : 'trig';
        ui.cls('lp', 'on', true); ui.kcls('run', 'sel', st.run); ui.kcls('test', 'sel', st.test); ui.kcls('trig', 'sel', st.trig);
        ui.turn('ktb', ptr(st.tb, TB.length)); ui.turn('kth', ptr(st.th, TH.length));
        ui.txt('ls', `${TB[st.tb]} ms/div · ${TH[st.th]} V · ${mode.toUpperCase()}`); ui.txt('lh', hex.toUpperCase().replace('X', 'x'));
        return `${n ? n + ' of 4 probes' : st.test ? 'test pattern' : 'no probes'} · ${hex} · ${TB[st.tb]} ms/div · threshold ${TH[st.th]} v · ${mode}`;
      },
    };
  },
});

// ─────────────────────────────── 6 · blinker test board ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'blinker', short: 'Test board', name: 'Blinker test board',
  hint: 'Tap a pin, then an input · MODE, RATE and DUTY change the pattern',
  aria: 'Isometric small circuit board with a microcontroller, six lamps, four buttons and six test pins that can be cabled to instruments: four logic outputs, a pulse-width output and a 3.3 volt rail.',
  note: 'A device under test: 86 × 52 mm, with a microcontroller driving four pins at 3.3 V logic. In count mode D0 is the fastest bit of a four-bit counter and each pin beyond it runs at half the rate, so four leads to the logic analyser show binary counting. <kbd>M</kbd> changes the pattern (count, chase, Gray code, pseudo-random), <kbd>R</kbd> the step rate, <kbd>D</kbd> the duty cycle of the 50 Hz PWM pin, and <kbd>X</kbd> resets the count after holding the pins low for a moment. The 3V3 pin is a steady rail for a multimeter. Put PWM on the LED breadboard and its brightness follows the duty.',
  keys: { x: 'rst', m: 'mode', r: 'rate', d: 'duty' },
  MODES: ['count', 'chase', 'gray', 'random'],
  scene() {
    const s = Scene(), Z = 1.6;
    [[4, 4], [82, 4], [4, 48], [82, 48]].forEach(([x, y]) => s.cyl(x, y, -6, 2.6, 6, { cls: 'mt' }));
    let tr = 'M38 25H59.8M70 22.8V2.6H19M12.5 6V15H16M21 18H26M12 24H26';
    for (let i = 0; i < 4; i++) tr += `M38 ${n3(17 + i * 1.6)}H${50 + i * 8}M${50 + i * 8} 9.4V37.8`;
    s.box(0, 0, 0, 86, 52, Z, { r: 2.5, top: hole(4, 4, 1.6) + hole(82, 4, 1.6) + hole(4, 48, 1.6) + hole(82, 48, 1.6) + `<path class="detail" d="${tr}"/>` + T(24, 6.2, 'BLINK-4 · 3V3 LOGIC', { size: 1.8 }) });
    s.box(8, -1.5, Z, 9, 7.4, 3.2, { cls: 'mt', r: 0.6, top: '<path class="detail" d="M1.5 2H7.5M1.5 4H7.5"/>' });      // USB socket, for power
    s.chip(26, 15, Z, 12, 12, 1.2, 'MCU', { leads: 'xy', size: 1.6 });
    s.box(16, 17, Z, 5, 2.2, 1.6, { cls: 'mt', r: 1 });                                                               // crystal
    s.chip(8, 22, Z, 4, 3.4, 1, '', { leads: 'y' });                                                                  // regulator
    smds(s, Z, [[16, 21, 1, 2], [18.5, 21, 1, 2], [22, 12, 2, 1], [9, 28, 2, 1], [9, 30.5, 2, 1], [40, 20, 1, 2], [42.5, 20, 1, 2]]);
    led(s, 'lp', 20, 8, Z, 'PWR', { size: 1.2 }); led(s, 'lw', 41, 8, Z, 'PWM', { size: 1.2 });
    for (let i = 0; i < 4; i++) { led(s, 'l' + i, 49 + i * 8, 8, Z, 'D' + i, { size: 1.2 }); smds(s, Z, [[49.5 + i * 8, 11.6, 1, 2]]);
      jack(s, 'd' + i, 50 + i * 8, 40, Z, { r: 2.2, h: 3, label: 'D' + i, size: 1.7 }); }
    jack(s, 'pwm', 62, 25, Z, { r: 2.2, h: 3, label: 'PWM', size: 1.7 });
    jack(s, 'vcc', 70, 25, Z, { r: 2.2, h: 3, label: '3V3', size: 1.7 });
    [['rst', 'RST'], ['mode', 'MODE'], ['rate', 'RATE'], ['duty', 'DUTY']].forEach(([k, t], i) => { tact(s, k, 10 + i * 9, 34, Z, 6, 6); s.text(13 + i * 9, 44.6, Z, t, { anchor: 'middle', size: 1.7 }); });
    return s.html();
  },
  run(ui) {
    const MODES = this.MODES, RATES = [1, 2, 4, 8, 16, 64], DUTY = [10, 25, 50, 75, 90], HI = 3.3;
    const st = { m: 0, r: 3, d: 2 }; let t0 = 0;
    // Every pin is a pure function of time since reset, so instruments can sample the past as well as the present.
    const nib = t => { const n = Math.floor((t - t0) * RATES[st.r] / 1000); if (n < 0) return 0;
      if (st.m === 0) return n & 15; if (st.m === 1) return 1 << (n % 4); if (st.m === 2) return (n ^ (n >> 1)) & 15;
      const x = Math.imul((n & 0xffff) + 1, 2654435761) >>> 0; return (x >>> 13) & 15; };
    const pwm = t => { const x = t / 20; return x - Math.floor(x) < DUTY[st.d] / 100 ? HI : 0; };
    const pin = i => ({ dir: 'out', label: 'D' + i, read: t => (nib(t) >> i) & 1 ? HI : 0 });
    return {
      ports: { d0: pin(0), d1: pin(1), d2: pin(2), d3: pin(3), pwm: { dir: 'out', label: 'PWM', read: pwm }, vcc: { dir: 'out', label: '3V3', read: () => HI } },
      press(k, down, now) {
        if (!down) return;
        if (k === 'rst') t0 = (fin(now) ? now : 0) + 400;
        else if (k === 'mode') st.m = (st.m + 1) % MODES.length;
        else if (k === 'rate') st.r = (st.r + 1) % RATES.length;
        else if (k === 'duty') st.d = (st.d + 1) % DUTY.length;
      },
      save: () => ({ m: st.m, r: st.r, d: st.d }),
      load(o) { st.m = at(o, 'm', MODES.length, st.m); st.r = at(o, 'r', RATES.length, st.r); st.d = at(o, 'd', DUTY.length, st.d); },
      tick(now) {
        const v = nib(now), held = now < t0;
        for (let i = 0; i < 4; i++) ui.cls('l' + i, 'on', (v >> i) & 1);
        ui.cls('lp', 'on', true); ui.cls('lw', 'on', pwm(now) > 0);
        return `${MODES[st.m]} · 0x${v.toString(16)} · ${RATES[st.r]} steps/s · pwm ${DUTY[st.d]}%${held ? ' · in reset' : ''}`;
      },
    };
  },
});

// ─────────────────────────────── 7 · frequency counter ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'counter', short: 'Counter', name: 'Frequency counter',
  hint: 'Cable INPUT A to a source · or press CHECK',
  aria: 'Isometric frequency counter with a digit display, a gate lamp, frequency, period, total and check buttons, a reset button, gate time and trigger level knobs and one input socket.',
  note: 'Counts upward crossings of the trigger level during a gate and divides by the gate time, so a longer gate gives a finer answer and a slower display, and the last digit wobbles by one count, as it does on a real counter. <kbd>F</kbd> frequency, <kbd>P</kbd> period, <kbd>T</kbd> a running total of edges, <kbd>C</kbd> counts the internal 1 kHz reference so the instrument can be checked with nothing connected. <kbd>G</kbd> steps the gate time and <kbd>L</kbd> the trigger level (right half of a knob up, left half down); set the level outside the signal and the count stops. <kbd>R</kbd> clears.',
  keys: { f: 'm:freq', p: 'm:per', t: 'm:total', c: 'm:check', r: 'reset', g: 'gate', l: 'lvl' },
  MODES: ['freq', 'per', 'total', 'check'],
  scene() {
    const s = Scene(), p = bench(s, 230, 130, 80);
    p.screen(8, 8, 120, 34, '<rect class="face glass" x="3" y="3" width="114" height="28" rx="1.5"/>' +
      T(96, 22, '', { cls: 'ot', id: 'cd', size: 11, anchor: 'end' }) + T(98, 22, '', { cls: 'ot', id: 'cu', size: 4.2 }) + T(6, 28.6, '', { cls: 'ot', id: 'cs', size: 2.4 }));
    p.lamp('lg', 136, 13).lab(140, 14, 'GATE');
    p.knob('gate', 150, 44, 8, 'kg', 4).lab(150, 28.5, 'GATE TIME', { anchor: 'middle' });
    p.knob('lvl', 182, 44, 8, 'kl', 5).lab(182, 28.5, 'LEVEL', { anchor: 'middle' });
    p.bnc('a', 208, 46).lab(208, 36, 'INPUT A', { anchor: 'middle' }).lab(208, 63, '1 MΩ · 30 V MAX', { anchor: 'middle', size: 2 });
    [['freq', 'FREQ'], ['per', 'PER'], ['total', 'TOTAL'], ['check', 'CHECK']].forEach(([k, t], i) => p.btn('m:' + k, 8 + i * 22, 50, 18, 10, t));
    p.btn('reset', 100, 50, 18, 10, 'RESET');
    p.lab(8, 70, 'UNIVERSAL COUNTER · 0.5 HZ – 5 KHZ', { size: 2.2 });
    p.face('<path class="detail" d="M132 6V68M8 46H126"/>');
    return s.html();
  },
  run(ui) {
    const MD = this.MODES, G = [100, 500, 1000, 2000], LV = [null, 0, 0.5, 1.4, 2.5];
    const st = { m: 'freq', g: 2, l: 0, total: 0 }, h = hand(); let src = null, g0 = null, res = null;
    const ref = t => t - Math.floor(t) < 0.5 ? 3.3 : 0;             // internal reference: 1 kHz, t being in milliseconds
    const clear = () => { g0 = null; res = null; };
    return {
      ports: { a: { dir: 'in', label: 'A' } },
      plug(name, source) { src = wrap(source); clear(); },
      move: h.move,
      press(k, down) {
        if (!down) return h.drop(k);
        if (k[0] === 'm') st.m = k.slice(2);
        else if (k === 'gate') st.g = wrapIdx(st.g, h.dir(k), G.length);
        else if (k === 'lvl') st.l = wrapIdx(st.l, h.dir(k), LV.length);
        else if (k === 'reset') st.total = 0;
        clear();
      },
      save: () => ({ m: st.m, g: st.g, l: st.l, total: st.total }),
      load(o) { if (MD.includes(o.m)) st.m = o.m; st.g = at(o, 'g', G.length, st.g); st.l = at(o, 'l', LV.length, st.l);
        if (Number.isInteger(o.total)) st.total = clamp(o.total, 0, 99999999); clear(); },
      tick(now) {
        const gt = G[st.g], read = st.m === 'check' ? ref : src ? src.read : null;
        if (g0 === null || now < g0 || now - g0 > 3 * gt + 1000) g0 = now;                 // a gate is timed from a stored start, never by counting ticks
        if (now - g0 >= gt) {
          if (read) { const q = measure(read, g0, g0 + gt, gt * 20, LV[st.l]);
            res = { n: q.edges, hz: q.edges * 1000 / gt, per: q.edges > 1 ? (q.last - q.first) / (q.edges - 1) : 0 };
            if (st.m === 'total') st.total = Math.min(st.total + q.edges, 99999999); }
          else res = { n: 0, hz: 0, per: 0 };
          g0 += gt; if (now - g0 > gt) g0 = now;
        }
        const quiet = !read ? 'no signal' : res && !res.n ? 'no trigger' : '';
        let digits = '-----', unit = 'Hz';
        if (st.m === 'total') { digits = String(st.total); unit = 'cnt'; }
        else if (res && st.m === 'per') { digits = res.per ? res.per.toFixed(4) : '0.0000'; unit = 'ms'; }
        else if (res) digits = res.hz.toFixed(gt >= 2000 ? 1 : 0);
        MD.forEach(m => ui.kcls('m:' + m, 'sel', m === st.m));
        ui.turn('kg', ptr(st.g, G.length)); ui.turn('kl', ptr(st.l, LV.length));
        ui.cls('lg', 'on', now - g0 < gt * 0.6);
        const lvl = LV[st.l] === null ? 'auto' : LV[st.l] + ' V';
        ui.txt('cd', digits); ui.txt('cu', unit);
        ui.txt('cs', `${st.m.toUpperCase()} · GATE ${gt / 1000} s · LEVEL ${lvl.toUpperCase()}${quiet ? ' · ' + quiet.toUpperCase() : ''}`);
        return `${st.m} · ${digits} ${unit} · gate ${gt / 1000} s · level ${lvl} · ${st.m === 'check' ? 'internal 1 khz' : src ? src.name : 'no signal'}${quiet === 'no trigger' ? ' · no trigger' : ''}`.toLowerCase();
      },
    };
  },
});

// ─────────────────────────────── 8 · breadboard LED circuit ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'ledboard', short: 'LED breadboard', name: 'Breadboard LED circuit',
  hint: 'Slide the switch · press the resistor or the LED · cable IN to a source',
  aria: 'Isometric half-size breadboard carrying a slide switch, a resistor and a light-emitting diode, with a nine volt battery behind it and an input pin for an external source.',
  note: 'The first circuit everyone builds: a resistor in series with an LED, on a half-size breadboard (82 × 55 mm, holes on a 2.54 mm grid). <kbd>S</kbd> or the slide switch chooses between the 9 V battery and the IN pin; plugging a lead into IN switches to it. <kbd>R</kbd> or the resistor swaps its value (right half up, left half down), and <kbd>L</kbd> or the LED turns it round, which stops it conducting. Brightness follows the average current, so the test board’s PWM pin dims it and a slow square wave blinks it. More than 50 mA for most of a second burns the LED out; press it to fit a new one. Feed it from the bench supply with a 20 mA limit and it cannot be harmed. Wiring is drawn to suggest the circuit, not hole for hole.',
  keys: { s: 'sw', r: 'res', l: 'led' },
  scene() {
    const s = Scene(), Z = 9, col = c => 4.2 + c * 2.54, sq = (x, y) => `M${n3(x - 0.5)} ${n3(y - 0.5)}h1v1h-1z`;
    let holes = '';
    for (let c = 0; c < 30; c++) { for (let r = 0; r < 5; r++) holes += sq(col(c), 12.5 + r * 2.54) + sq(col(c), 32.34 + r * 2.54);
      if (c % 6 !== 5) [3.2, 5.74, 49.3, 51.84].forEach(y => { holes += sq(col(c), y); }); }
    s.box(0, 0, 0, 82, 55, Z, { cls: 'lt', r: 1.5, front: '<path class="detail" d="M0 6.5H82"/>', side: '<path class="detail" d="M0 6.5H55"/>',
      top: `<path class="slot" d="${holes}"/><path class="detail" d="M3 1.7H79M3 7.3H79M3 47.8H79M3 53.3H79M0 25.9H82M0 29.1H82"/>` + T(1, 4, '+', { size: 1.8 }) + T(1, 6.6, '–', { size: 1.8 }) });
    // nine volt battery behind the board, snaps towards the viewer, leads down to the board
    s.box(10, -58, 0, 26.5, 48.5, 17.5, { cls: 'dk', r: 2, top: T(13.2, 22, '9 V', { size: 5, anchor: 'middle' }) + T(13.2, 28, 'ALKALINE', { size: 2, anchor: 'middle' }) + '<path class="detail" d="M3 10H23.5M3 34H23.5"/>' });
    s.cylY(17, 8.75, -9.5, 2.8, 2.5, { cls: 'mt' }); s.cylY(29.5, 8.75, -9.5, 3.6, 2.5, { cls: 'mt' });
    wire(s, [17, -7, 8.75], [col(6), 12.5, Z], 6); wire(s, [29.5, -7, 8.75], [col(10), 5.74, Z], 5);
    // input pin on the + rail, and a link from that rail to the switch
    jack(s, 'in', col(1) + 1.27, 4.47, Z, { r: 2.6, h: 5, label: 'IN', size: 1.8 });
    wire(s, [col(4), 3.2, Z], [col(4), 12.5, Z], 3);
    // slide switch across three columns: left is the IN pin, right is the battery
    s.box(col(4) - 1.5, 15.3, Z, 8.1, 4.6, 3.5, { cls: 'mt', r: 0.4 });
    s.box(col(4) - 0.7, 16.4, Z + 3.5, 3, 2.4, 2.5, { k: 'sw', id: 'lever', cls: 'dk', r: 0.4, pre: topSvg(col(4) - 1.5, 15.3, Z + 3.5, '<rect class="hit" width="8.1" height="4.6"/>') });
    // resistor from the switch's middle column to the LED's column
    wire(s, [col(5), 12.5, Z], [23.8, 12.5, Z + 2], 1); wire(s, [32.8, 12.5, Z + 2], [col(14), 12.5, Z], 1);
    s.raw([23.8, 11.2, Z + 0.7, 32.8, 13.8, Z + 3.3], topSvg(22.8, 10.3, Z + 3.3, '<rect class="hit" width="11" height="4.4"/>') +
      cylXSvg(12.5, Z + 2, 23.8, 1.3, 9, '', '<path class="lead" d="M-.92 1.6H.92M-.92 3H.92M-.92 4.4H.92M-.92 7.2H.92"/>'), { k: 'res', cls: 'lt' });
    // the LED, standing on its two legs, with rays the firmware fades in
    const lx = (col(14) + col(15)) / 2, ly = 20.12;
    s.box(col(14) - 0.25, ly - 0.25, Z, 0.5, 0.5, 2, { cls: 'pin' }); s.box(col(15) - 0.25, ly - 0.25, Z, 0.5, 0.5, 2, { cls: 'pin' });
    s.cyl(lx, ly, Z + 2, 2.5, 5.5, { k: 'led', id: 'led', cls: 'led', top: '<circle class="detail" r="1.4"/>', pre: topSvg(lx - 4, ly - 4, Z + 7.5, '<rect class="hit" width="8" height="8"/>') });
    let rays = ''; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; rays += `M${n3(4 * Math.cos(a))} ${n3(4 * Math.sin(a))}L${n3(8 * Math.cos(a))} ${n3(8 * Math.sin(a))}`; }
    s.raw([lx - 8, ly - 8, Z + 7.5, lx + 8, ly + 8, Z + 7.5], topSvg(lx, ly, Z + 7.5, `<g data-id="rays" opacity="0"><path class="scope" d="${rays}"/></g>`), { cls: 'deco' });
    wire(s, [col(15), 12.5, Z], [col(15), 5.74, Z], 3);
    // what the circuit is doing, written in the channel between the two halves
    s.raw([4, 26, Z, 80, 29, Z], topSvg(0, 0, Z, T(4, 28.5, '', { id: 'tsrc', size: 2 }) + T(24, 28.5, '', { id: 'tres', size: 2 }) + T(39, 28.5, '', { id: 'tcur', size: 2 })), { cls: 'deco' });
    return s.html();
  },
  run(ui) {
    const RS = [220, 470, 1000, 4700], VF = 1.9, BAT = 9;
    const st = { src: 'bat', r: 1, rev: false, blown: false }, h = hand(); let src = null, key = null, hot = null;
    const amps = v => { if (st.blown) return 0; const f = st.rev ? -v : v; return f > VF ? (f - VF) / RS[st.r] : 0; };   // nothing flows until the forward voltage is reached
    return {
      ports: { in: { dir: 'in', label: 'IN' } },
      plug(name, source) {
        if (key) { LOADS.delete(key); key = null; }
        src = wrap(source);
        if (src) { st.src = 'ext'; key = src.key; LOADS.set(key, v => st.src === 'ext' && fin(v) ? amps(v) : 0); }   // tell a supply what this board draws
      },
      move: h.move,
      press(k, down) {
        if (!down) return h.drop(k);
        if (k === 'sw') st.src = st.src === 'bat' ? 'ext' : 'bat';
        else if (k === 'res') st.r = wrapIdx(st.r, h.dir(k), RS.length);
        else if (k === 'led') { if (st.blown) st.blown = false; else st.rev = !st.rev; }
        hot = null;
      },
      save: () => ({ src: st.src, r: st.r, rev: st.rev, blown: st.blown }),
      load(o) { if (o.src === 'bat' || o.src === 'ext') st.src = o.src; st.r = at(o, 'r', RS.length, st.r); st.rev = flag(o, 'rev', st.rev); st.blown = flag(o, 'blown', st.blown); hot = null; },
      tick(now) {
        let v = 0, i = 0;
        if (st.src === 'bat') { v = BAT; i = amps(BAT); }
        else if (src) { for (let j = 0; j < 40; j++) { const x = src.read(now - j * 2.5); v += x / 40; i += amps(x) / 40; } }   // the eye sees the average of a fast signal
        if (i > 0.05) { if (hot === null || now < hot) hot = now; if (now - hot > 800) { st.blown = true; i = 0; hot = null; } } else hot = null;
        const lit = i > 0.0005, b = clamp(i / 0.02, 0, 1);
        ui.cls('led', 'on', lit); ui.attr('rays', 'opacity', n3(lit ? 0.25 + 0.75 * b : 0)); ui.attr('rays', 'transform', `scale(${n3(0.7 + 0.5 * b)})`);
        ui.move('lever', st.src === 'bat' ? 3.6 : 0, 0, 0);
        const from = st.src === 'bat' ? 'battery' : src ? src.name : 'in open', ma = (i * 1000).toFixed(1);
        ui.txt('tsrc', `${st.src === 'bat' ? 'BAT' : 'EXT'} ${v.toFixed(2)} V`); ui.txt('tres', `${fmtR(RS[st.r])} Ω`); ui.txt('tcur', st.blown ? 'LED OPEN' : `${ma} mA`);
        const state = st.blown ? 'led burnt out, press it to fit a new one' : lit ? (i > 0.03 ? 'too bright, over 30 ma' : 'lit') : st.rev ? 'dark, led is backwards' : 'dark';
        return `${from} ${v.toFixed(2)} v · ${fmtR(RS[st.r])} ohm · ${ma} ma · ${state}`.toLowerCase();
      },
    };
  },
});

// ─────────────────────────────── 9 · decade load with meter ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'load', short: 'Decade load', name: 'Decade load box',
  hint: 'Turn the three dials · cable + IN to the supply',
  aria: 'Isometric resistance decade box with a moving-needle ammeter, three ten-position dials for hundreds, tens and units of ohms, a meter range button and two binding posts, one of which takes a cable.',
  note: 'Three ten-position dials set a resistance from 0 to 999 Ω, and the needle shows the current through it. <kbd>A</kbd>, <kbd>B</kbd> and <kbd>C</kbd> step the hundreds, tens and units (right half of a dial up, left half down); <kbd>M</kbd> switches the meter between 1 A and 0.1 A full scale. Cable + IN to the bench supply and lower the resistance: the current rises until it meets the supply’s limit, where the supply gives up voltage instead. All dials at zero is a short circuit. The box is rated 5 W and says so when you pass it. With nothing connected the needle rests at zero.',
  keys: { a: 'd0', b: 'd1', c: 'd2', m: 'rng' },
  scene() {
    const s = Scene(), Zt = 52;
    [[12, 12], [148, 12], [12, 98], [148, 98]].forEach(([x, y]) => s.cyl(x, y, -3, 5, 3, { cls: 'dk' }));
    s.box(0, 0, 0, 160, 110, 50, { cls: 'dk', r: 4, front: '<rect class="detail" x="50" y="14" width="60" height="20" rx="2"/>' + T(80, 26.5, 'R-DECADE 999', { size: 3.4, anchor: 'middle' }), side: '<path class="detail" d="M10 8H100M10 42H100"/>' });
    s.box(4, 4, 50, 152, 102, 2, { r: 3, top: screwsAt([[5, 5], [147, 5], [5, 97], [147, 97]]) + '<path class="detail" d="M8 49H122M122 8V98"/>' });
    // moving-needle meter: arc scale, pivot near the bottom edge
    const X = (a, r) => n3(42 + r * Math.sin(a * Math.PI / 180)), Y = (a, r) => n3(33 - r * Math.cos(a * Math.PI / 180));
    let tk = ''; for (let i = 0; i <= 10; i++) { const a = -50 + i * 10; tk += `M${X(a, i % 5 ? 23 : 21.5)} ${Y(a, i % 5 ? 23 : 21.5)}L${X(a, 25)} ${Y(a, 25)}`; }
    s.box(14, 10, Zt, 84, 40, 6, { cls: 'dk', r: 3, top: '<rect class="face glass" x="3" y="3" width="78" height="34" rx="2"/>' +
      `<path class="detail" d="M${X(-50, 25)} ${Y(-50, 25)}A25 25 0 0 1 ${X(50, 25)} ${Y(50, 25)}${tk}"/>` +
      T(X(-50, 17.5), Y(-50, 17.5) + 1, '0', { cls: 'ot', size: 2.6, anchor: 'middle' }) + T(42, 17.5, '5', { cls: 'ot', size: 2.6, anchor: 'middle' }) + T(X(50, 17.5), Y(50, 17.5) + 1, '10', { cls: 'ot', size: 2.6, anchor: 'middle' }) +
      T(78, 34.5, '', { cls: 'ot', id: 'mu', size: 2.4, anchor: 'end' }) + T(6, 34.5, 'DC', { cls: 'ot', size: 2.4 }) +
      '<g data-id="needle"><path class="scope" d="M42 33V9.5"/></g><circle class="padf" cx="42" cy="33" r="2"/>' });
    s.text(102, 18, Zt, 'DECADE LOAD', { size: 3 }); s.text(102, 23.5, Zt, '0–999 Ω · 5 W', { size: 2.2 });
    // three decades, each with a window that shows its digit
    ['×100 Ω', '×10 Ω', '×1 Ω'].forEach((t, i) => { const cx = 28 + i * 38, cy = 80;
      s.flat(cx - 4.5, 54, Zt, 9, 7.5, '<rect class="face glass" width="9" height="7.5" rx="1"/>' + T(4.5, 5.9, '', { cls: 'ot', id: 'dg' + i, size: 5, anchor: 'middle' }), { cls: 'deco' });
      s.flat(cx - 18, cy - 18, Zt, 36, 36, scale(18, 18, 15, 17, 10, -135, 135), { cls: 'deco' });
      s.cyl(cx, cy, Zt, 13.5, 1, { cls: 'dk deco' });
      dialT(s, 'd' + i, cx, cy, Zt + 1, 11.5, 6, 'dn' + i);
      s.text(cx, 102.5, Zt, t, { anchor: 'middle', size: 2.6 }); });
    jack(s, 'in', 140, 24, Zt, { r: 4.5, h: 9, label: '+ IN', size: 2.4 });
    s.cyl(140, 48, Zt, 4.5, 9, { cls: 'dk deco', top: '<circle class="slot" r="2"/>' }); s.text(140, 56.1, Zt, 'COM', { anchor: 'middle', size: 2.4 });
    s.box(131, 74, Zt, 18, 10, 3, { k: 'rng', cls: 'mt', r: 1.5, top: T(9, 6.2, '', { cls: 'mark', id: 'rgl', anchor: 'middle', size: 2.8 }) });
    s.text(140, 89.5, Zt, 'METER', { anchor: 'middle', size: 2.4 });
    return s.html();
  },
  run(ui) {
    const FS = [1, 0.1];
    const st = { d: [1, 0, 0], rng: 0 }, h = hand(); let src = null, key = null, ang = -50, lastT = null;
    const ohms = () => st.d[0] * 100 + st.d[1] * 10 + st.d[2];
    const amps = v => Math.abs(v) / Math.max(ohms(), 0.05);         // all zeros is a short through the wiring
    return {
      ports: { in: { dir: 'in', label: '+ IN' } },
      plug(name, source) { if (key) { LOADS.delete(key); key = null; } src = wrap(source); if (src) { key = src.key; LOADS.set(key, v => fin(v) ? amps(v) : 0); } },
      move: h.move,
      press(k, down) {
        if (!down) return h.drop(k);
        if (k === 'rng') st.rng = 1 - st.rng; else { const i = +k.slice(1); if (i >= 0 && i < 3) st.d[i] = wrapIdx(st.d[i], h.dir(k), 10); }
      },
      save: () => ({ d: st.d.slice(), rng: st.rng }),
      load(o) { if (Array.isArray(o.d) && o.d.length === 3 && o.d.every(n => Number.isInteger(n) && n >= 0 && n <= 9)) st.d = o.d.slice(); st.rng = at(o, 'rng', 2, st.rng); },
      tick(now) {
        let sq = 0; if (src) for (let j = 0; j < 50; j++) { const x = src.read(now - j * 2); sq += x * x / 50; }
        const v = Math.sqrt(sq), r = ohms(), i = amps(v), w = v * i;
        const want = -50 + clamp(i / FS[st.rng], 0, 1.06) * 100, dt = lastT === null || now < lastT ? 1000 : Math.min(now - lastT, 1000); lastT = now;
        ang += (want - ang) * (1 - Math.exp(-dt / 120));              // the needle has weight: it swings to the reading rather than jumping
        ui.turn('needle', ang, 42, 33);
        for (let d = 0; d < 3; d++) { ui.turn('dn' + d, -135 + st.d[d] * 30); ui.txt('dg' + d, String(st.d[d])); }
        ui.txt('rgl', FS[st.rng] + ' A'); ui.txt('mu', st.rng ? 'A × 0.01' : 'A × 0.1');
        if (!src) return `${r} ohm · open · 0 ma`;
        return `${r} ohm · ${v.toFixed(2)} v · ${fmtA(i)} · ${w >= 100 ? 'over 99' : w.toFixed(2)} w${r === 0 ? ' · short circuit' : ''}${w > 5 ? ' · over its 5 w rating' : ''} · ${src.name}`.toLowerCase();
      },
    };
  },
});

// ─────────────────────────────── 10 · soldering station ───────────────────────────────
BOARDS.push({
  cat: 'bench', slug: 'iron', short: 'Solder station', name: 'Soldering station',
  hint: 'Press POWER · set the temperature · wipe the tip on the sponge',
  aria: 'Isometric soldering station with a temperature display, heat and ready lamps, a temperature knob and a power button, beside a stand holding the iron over a sponge. A monitor socket gives the tip temperature as a voltage.',
  note: 'A 60 W temperature-controlled iron. <kbd>P</kbd> switches it on; the tip climbs quickly at first and more slowly as it nears the set point, then the heater only tops it up and the HEAT lamp blinks. <kbd>T</kbd> or the knob steps the set point between 200 and 450 °C (right half up, left half down). <kbd>W</kbd> or the sponge wipes the tip, which costs it about 25 degrees. Switched off it cools far more slowly than it heated. The TC socket puts out 10 mV per degree: read it with the multimeter on DC, or put the scope on it at 500 ms a division and watch the warm-up curve roll past.',
  keys: { p: 'pwr', t: 'temp', w: 'wipe' },
  scene() {
    const s = Scene(), p = bench(s, 110, 140, 90);
    p.lab(8, 6.5, '60 W SOLDERING STATION', { size: 2.2 });
    p.screen(8, 8, 60, 30, '<rect class="face glass" x="3" y="3" width="54" height="24" rx="1.5"/>' +
      T(42, 20.5, '', { cls: 'ot', id: 'it', size: 10, anchor: 'end' }) + T(43.5, 20.5, '°C', { cls: 'ot', size: 4 }) + T(6, 25.4, '', { cls: 'ot', id: 'is', size: 2.2 }));
    p.lamp('lh', 78, 14).lab(82, 15, 'HEAT').lamp('lr', 78, 26).lab(82, 27, 'READY');
    p.knob('temp', 34, 62, 11, 'kt', 8).lab(34, 43.5, 'TEMPERATURE', { anchor: 'middle' });
    p.btn('pwr', 70, 50, 20, 12, 'POWER');
    p.bnc('tc', 62, 76, { r: 3 }).lab(62, 68.5, 'TC OUT', { anchor: 'middle' });
    p.lab(90, 68.5, 'IRON', { anchor: 'middle' });
    s.cylY(3 + 90, 87 - 76, p.pf, 5.5, 1.5, { cls: 'dk deco' }); s.cylY(3 + 90, 87 - 76, p.pf + 1.5, 4, 9, { cls: 'dk deco' });   // the iron's plug
    p.face('<path class="detail" d="M8 40H98"/>');
    // stand: plate, sponge tray, two cradle posts and a reel of solder
    s.box(128, 20, 0, 60, 105, 6, { cls: 'mt', r: 5 });
    s.box(154, 78, 6, 30, 42, 5, { cls: 'dk', r: 3 });
    let pores = ''; for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) pores += `<circle class="detail" cx="${5 + i * 7 + (j % 2) * 3}" cy="${4.5 + j * 6.8}" r="1.1"/>`;
    s.box(157, 81, 11, 24, 36, 3, { k: 'wipe', cls: 'lt', r: 2, top: pores });
    s.box(136, 30, 6, 10, 4, 22, { cls: 'mt', r: 0.5 }); s.box(134, 70, 6, 14, 4, 18, { cls: 'mt', r: 0.5 });
    s.cyl(170, 44, 6, 9, 1.5, { cls: 'lt' }); s.cyl(170, 44, 7.5, 6, 11, { cls: 'mt' }); s.cyl(170, 44, 18.5, 9, 1.5, { cls: 'lt', top: '<circle class="slot" r="2.5"/>' });
    // the iron, lying in the cradle with its tip away from the viewer
    s.cylY(141, 31, 6, 1.4, 12, { cls: 'led', id: 'tip' });
    s.cylY(141, 31, 18, 3, 38, { cls: 'mt' });
    s.cylY(141, 31, 56, 5, 4, { cls: 'mt' });
    s.cylY(141, 31, 60, 7, 64, { cls: 'dk' });
    s.cylY(141, 31, 124, 3.5, 8, { cls: 'dk' });
    wire(s, [141, 132, 31], [93, p.pf + 10.5, 11], -16);
    return s.html();
  },
  run(ui) {
    const SETS = [200, 250, 300, 330, 350, 380, 400, 450], ROOM = 25;
    const st = { on: false, s: 4, T: ROOM, wipes: 0 }, h = hand(), hist = []; let last = null;
    // Heating is a first-order climb towards what the element would reach flat out, capped at the set point;
    // cooling is a slower fall to room temperature. Both are exact for any step, so time off screen is not lost.
    function advance(now) {
      if (last === null || now < last) { last = now; hist.length = 0; }
      const dt = now - last, set = SETS[st.s], floor = st.on ? set : ROOM; if (dt <= 0) return;
      last = now;
      if (st.on && st.T < set) st.T = Math.min(set, 600 - (600 - st.T) * Math.exp(-dt / 9000));
      else if (st.T > floor) st.T = Math.max(floor, ROOM + (st.T - ROOM) * Math.exp(-dt / 40000));
      hist.push([now, st.T]); if (hist.length > 600) hist.shift();
    }
    const tempAt = t => {                                           // an instrument may ask about a moment ago: answer from the record
      if (last === null || t >= last) { advance(t); return st.T; }
      for (let i = hist.length - 1; i >= 0; i--) if (hist[i][0] <= t) return hist[i][1];
      return hist.length ? hist[0][1] : st.T;
    };
    return {
      ports: { tc: { dir: 'out', label: 'TC', read: t => tempAt(t) / 100 } },
      move: h.move,
      press(k, down, now) {
        if (!down) return h.drop(k);
        if (fin(now)) advance(now);
        if (k === 'pwr') st.on = !st.on;
        else if (k === 'temp') st.s = wrapIdx(st.s, h.dir(k), SETS.length);
        else if (k === 'wipe') { st.T = Math.max(ROOM, st.T - (st.T > 60 ? 25 : 0)); st.wipes = Math.min(st.wipes + 1, 9999); }
      },
      save: () => ({ on: st.on, s: st.s, T: Math.round(st.T), wipes: st.wipes }),
      load(o) { st.on = flag(o, 'on', st.on); st.s = at(o, 's', SETS.length, st.s); if (fin(o.T)) st.T = clamp(o.T, ROOM, 460);
        if (Number.isInteger(o.wipes)) st.wipes = clamp(o.wipes, 0, 9999); last = null; },
      tick(now) {
        advance(now);
        const set = SETS[st.s], T = Math.round(st.T), heating = st.on && st.T < set - 0.5, ready = st.on && Math.abs(st.T - set) <= 3, cooling = st.T > (st.on ? set : ROOM) + 1;
        ui.turn('kt', ptr(st.s, SETS.length)); ui.kcls('pwr', 'sel', st.on);
        ui.cls('lh', 'on', heating || (ready && now % 1500 < 200)); ui.cls('lr', 'on', ready); ui.cls('tip', 'on', st.T >= 180);
        ui.txt('it', st.on ? String(T) : ''); ui.txt('is', st.on ? `SET ${set} · ${heating ? 'HEATING' : ready ? 'READY' : 'COOLING'}` : '');
        const state = heating ? 'heating' : ready ? 'ready' : cooling ? 'cooling' : 'cold';
        return `${st.on ? 'on' : 'off'} · tip ${T} °c · set ${set} · ${state} · tc ${(st.T / 100).toFixed(2)} v${st.wipes ? ` · ${st.wipes} wipe${st.wipes === 1 ? '' : 's'}` : ''}`;
      },
    };
  },
});
})();
