'use strict';
/* Mechanisms: figures whose point is how parts move each other. Every figure keeps a phase t in 0..1 that the
   plate's timeline scrubs and plays, and draws each moving part as a function of t. Lengths are millimetres.
   Sizes are believable for bench models and for the real lock cylinder; positions are from memory, not drawings. */
(() => {
category('mechanisms', 'Mechanisms');

// ---- shared helpers ----
const TAU = Math.PI * 2, rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const mod = (a, n) => ((a % n) + n) % n;
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const pol = (r, a) => `${n3(r * Math.cos(a))} ${n3(r * Math.sin(a))}`;          // polar point, angle in radians
const sg = (v, d = 1) => { const a = Math.abs(v).toFixed(d); return (v < 0 && +a !== 0 ? '−' : '+') + a; };
const ring = r => `M${r} 0A${r} ${r} 0 1 0 ${-r} 0A${r} ${r} 0 1 0 ${r} 0Z`;
const screw = (x, y, r = 1.7) => `<circle class="padf" cx="${x}" cy="${y}" r="${r}"/><path class="lead" d="M${n3(x - r * 0.7)} ${n3(y - r * 0.7)}L${n3(x + r * 0.7)} ${n3(y + r * 0.7)}"/>`;
const holes = (n, R, r, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i * TAU / n; return `<circle class="thru" cx="${n3(R * Math.cos(a))}" cy="${n3(R * Math.sin(a))}" r="${r}"/>`; }).join('');
const spokes = (n, r0, r1, a0 = 0) => `<path class="detail" d="${Array.from({ length: n }, (_, i) => `M${pol(r0, a0 + i * TAU / n)}L${pol(r1, a0 + i * TAU / n)}`).join('')}"/>`;
// a zigzag spring between two heights of a face, redrawn as it is squeezed
const coil = (x0, x1, y0, y1, n) => { const m = n3((x0 + x1) / 2); let d = `M${m} ${n3(y0)}`; for (let i = 0; i < n; i++) d += `L${i % 2 ? x1 : x0} ${n3(y0 + (y1 - y0) * (i + 0.5) / n)}`; return d + `L${m} ${n3(y1)}`; };

// spur gear outline centred on 0,0 with one tooth on the +x axis; module = 2 * rp / N
function gearPath(N, rp) {
  const m = 2 * rp / N, ra = rp + m, rr = rp - 1.25 * m, p = TAU / N; let d = '';
  for (let i = 0; i < N; i++) { const a = i * p; d += (i ? 'L' : 'M') + pol(rr, a - 0.3 * p) + 'L' + pol(ra, a - 0.15 * p) + 'L' + pol(ra, a + 0.15 * p) + 'L' + pol(rr, a + 0.3 * p); }
  return d + 'Z';
}
// A flat outline given thickness by stacking copies along an axis. body(cls, last, i) returns one layer's SVG,
// so a layer can sit inside a group that ui.turn rotates: every layer then turns together.
const stack = (n, at, body) => { let g = ''; for (let i = 0; i <= n; i++) g += `<g transform="${at(i / n)}">${body(i === 0 ? 'face' : i === n ? 'face top' : 'face wall', i === n, i)}</g>`; return g; };
const turning = (id, d, top = '') => (cls, last) => `<g${id ? ` data-id="${id}"` : ''}><path class="${cls}" d="${d}"/>${last ? top : ''}</g>`;
const upY = (cx, y, cz) => plane([cx, y, cz], [1, 0, 0], [0, 0, -1]);         // a plane facing lower-left, origin on an axis
// rotor about a vertical axis, and about an axis along y (its near face looks lower-left)
const rotZ = (s, id, cx, cy, z, h, R, d, o = {}) => s.raw(o.b || [cx - R, cy - R, z, cx + R, cy + R, z + h],
  stack(Math.max(1, Math.round(h)), f => TOP(cx, cy, z + h * f), turning(id, d, o.top)), { cls: o.cls });
const rotY = (s, id, cx, cz, y, w, R, d, o = {}) => s.raw(o.b || [cx - R, y, cz - R, cx + R, y + w, cz + R],
  stack(Math.max(1, Math.round(w)), f => upY(cx, y + w * f, cz), turning(id, d, o.top)), { cls: o.cls });

// base plate with a border line and four screws
function base(s, w, d, o = {}) {
  s.box(0, 0, 0, w, d, 6, { r: 3, front: o.front, side: o.side,
    top: `<rect class="detail" x="3" y="3" width="${w - 6}" height="${d - 6}" rx="2"/>` + screw(7, 7) + screw(w - 7, 7) + screw(7, d - 7) + screw(w - 7, d - 7) + (o.top || '') });
}
// a push button in a dark bezel; the caption stays when labels are hidden
function btn(s, k, x, y, z, w, d, label, size = 2.4) {
  s.box(x - 1.5, y - 1.5, z, w + 3, d + 3, 1.2, { cls: 'dk', r: 1.2 });
  s.box(x, y, z + 1.2, w, d, 3, { k, cls: 'mt', r: 1.2, top: T(w / 2, d / 2 + size * 0.36, label, { cls: 'mark', anchor: 'middle', size }) });
}
const CAT = 'mechanisms';
const phaseOf = st => ({ get: () => st.t, set: (k, v) => { st.t = clamp(+v || 0, 0, 1); } });

// ================= 1. Pin-tumbler lock =================
// Real cylinder sizes: 12.7 mm plug, 2.9 mm pins on a 3.96 mm pitch, first pin 6.3 mm from the face,
// cut depths stepping 0.584 mm. The section is cut on the plug axis; the key enters from the far side.
const LK = { YC: 20, ZC: 13, PX: [0, 1, 2, 3, 4].map(i => 26.3 + 3.96 * i), RIGHT: [3, 5, 2, 6, 4], KEYS: { a: [3, 5, 2, 6, 4], b: [3, 2, 5, 6, 1] } };
LK.CUT = LK.PX.map(x => 47.4 - x);                                               // distance of each cut from the key tip
LK.h = c => 8.36 - 0.584 * (c - 1);                                              // cut height above the blade's bottom edge
LK.len = LK.RIGHT.map(c => 11.35 - LK.h(c));                                     // key pin lengths that reach the shear line with the right key
LK.top = (u, code) => { let k = Math.min(8.36, 2.6 + 1.4 * u); code.forEach((c, i) => { k = Math.min(k, LK.h(c) + Math.max(0, Math.abs(u - LK.CUT[i]) - 0.5) * 1.1); }); return k; };
LK.keyPath = code => { let d = 'M0 2.4'; for (let i = 1; i <= 137; i++) { const u = i * 0.2; d += `L${n3(-u)} ${n3(5 - LK.top(u, code))}`; }
  return d + 'L-27.4 -6.2L-29.5 -6.2A11 11 0 1 0 -29.5 7.2L-27.4 7.2L-27.4 5L-0.9 5Z'; };
LK.plane = (x, tau) => plane([x, LK.YC, LK.ZC], [1, 0, 0], [0, -Math.sin(tau), -Math.cos(tau)]);   // the cut plane turned about the plug axis
LK.spring = (i, lift) => coil(LK.PX[i] - 20 - 1.2, LK.PX[i] - 20 + 1.2, 3, 37 - (16.5 + LK.len[i] + lift), 7);

BOARDS.push({
  cat: CAT, slug: 'pin-tumbler', short: 'Pin-tumbler lock', name: 'Pin-tumbler lock · 5 pins, cut on the plug axis',
  hint: 'Pick key A or B · scrub to push it in and turn',
  aria: 'Isometric cutaway of a five pin lock cylinder. A key slides in, lifts the pin stacks, and if every stack meets the shear line the plug turns and draws the bolt. Two buttons choose the right or the wrong key.',
  note: '<kbd>A</kbd> is the key cut for this cylinder, <kbd>B</kbd> is a stranger. The timeline pushes the key in, turns it, then turns back and withdraws. Each key pin rides the key&rsquo;s cuts; the plug is free only when all five gaps sit on the shear line, otherwise the readout names the pin that blocks and by how much.',
  keys: { a: 'ka', b: 'kb' }, controls: [timeline({ period: 12, label: 'Key' })],
  scene() {
    const s = Scene(), { YC, ZC, PX } = LK;
    s.box(8, 0, 0, 68, 62, 4, { r: 2, top: '<rect class="detail" x="2.5" y="2.5" width="63" height="57" rx="1.5"/>' + screw(5, 5, 1.3) + screw(63, 5, 1.3) + screw(5, 57, 1.3) + screw(63, 57, 1.3) });
    // housing: the front face is the section, with the bore for the plug and five pin chambers
    let sec = '<rect class="slot" x="0" y="17.65" width="32" height="12.7"/><path class="detail" d="M25.5 15l5 -5M25.5 11l5 -5M27 16.8l4 -4M1 8l2.6 -2.6M1 12l2.6 -2.6M1 16l2.6 -2.6M2 34l3 -3M10 34l3 -3M18 34l3 -3M26 34l3 -3"/>';
    PX.forEach((x, i) => { sec += `<rect class="slot" x="${n3(x - 21.6)}" y="3" width="3.2" height="14.65"/>` + T(x - 20, 2.3, String(i + 1), { size: 1.7, anchor: 'middle' }); });
    s.box(20, 6, 4, 32, 14, 33, { front: sec, top: PX.map(x => screw(n3(x - 20), 9, 1.5)).join('') + '<rect class="detail" x="2" y="5" width="28" height="8" rx="1"/>',
      side: '<circle class="detail" cx="7" cy="24" r="6.35"/>' });
    // the slice of plug on the cut plane: keyway, pin holes and the five key pins; it turns with the key
    let plug = '<rect class="face" x="0" y="-6.35" width="32" height="12.7"/><rect class="slot" x="0" y="-3.6" width="30" height="8.9"/>';
    PX.forEach((x, i) => { const c = x - 20, l = LK.len[i];
      plug += `<rect class="slot" x="${n3(c - 1.6)}" y="-6.35" width="3.2" height="7.35"/><g data-id="kp${i}"><path class="padf" d="M${n3(c - 1.35)} ${n3(1 - l)}h2.7V.1L${n3(c)} 1L${n3(c - 1.35)} .1Z"/></g>`; });
    s.raw([20, YC, 6.65, 52, YC + 0.05, 19.35], `<g data-id="pl" transform="${LK.plane(20, 0)}">${plug}</g>`, { cls: 'deco' });
    // the key: blade profile is redrawn when the keys are swapped
    s.raw([-33, YC + 0.05, 5, 48, YC + 0.1, 21], `<g data-id="kpl" transform="${LK.plane(17, 0)}"><path class="padf" data-id="kpath" d="${LK.keyPath(LK.KEYS.a)}"/>` +
      '<circle class="thru" cx="-43.5" cy=".5" r="2.3"/><path class="detail" d="M-27 3.2H-3M-27 1.4H-6"/>' + T(-35.5, 2.4, 'A', { cls: 'mark', id: 'klab', size: 5, anchor: 'middle' }) + '</g>', { cls: 'deco', id: 'key' });
    // driver pins and their springs stay in the housing
    PX.forEach((x, i) => s.raw([x - 1.4, YC + 0.1, 19.35, x + 1.4, YC + 0.2, 34],
      `<g transform="${FRONT(x - 1.35, YC + 0.02, 16.5 + LK.len[i])}"><rect class="padf" width="2.7" height="4.5" rx=".4"/></g>`, { cls: 'deco', id: 'dp' + i }));
    s.raw([20, YC + 0.1, 19.35, 52, YC + 0.2, 34], `<g transform="${FRONT(20, YC + 0.02, 37)}">` + PX.map((x, i) => `<path class="lead" data-id="sp${i}" d="${LK.spring(i, 0)}"/>`).join('') + '</g>', { cls: 'deco' });
    // tailpiece, cam and bolt at the near end
    s.raw([52.5, 4, 4, 56.5, 47, 9], boxSvg(52.5, 16, 4, 4, 31, 5, 0.6, { top: '<path class="detail" d="M2 3V28"/>' }), { cls: 'mt', id: 'bolt' });
    s.box(50.5, 48, 4, 8, 9, 8, { cls: 'dk', r: 0.6, top: '<rect class="slot" x="1.6" y="0" width="4.8" height="3"/>' + T(4, 7.4, 'KEEP', { size: 1.5, anchor: 'middle' }) });
    s.cylX(YC, ZC, 52, 3, 5, { cls: 'mt' });
    s.raw([57, 11, 4, 59, 29, 22], stack(2, f => plane([57 + 2 * f, YC, ZC], [0, -1, 0], [0, 0, -1]),
      turning('cam', 'M-4.5 0A4.5 4.5 0 0 1 4.5 0L2 8A2 2 0 0 1 -2 8Z', '<circle class="dot" cx="0" cy="7" r=".9"/><path class="lead" d="M-2.2 0H2.2"/>')), { cls: 'mt deco' });
    btn(s, 'ka', 13, 48, 4, 13, 9, 'KEY A');
    btn(s, 'kb', 31, 48, 4, 13, 9, 'KEY B');
    s.text(12, 42, 4, 'KEYS', { size: 2 }); s.text(60, 60.5, 4, 'BOLT', { size: 2 }); s.text(12, 60.8, 4, '5 PINS · PITCH 3.96 · STEP 0.584', { size: 1.5 });
    return s.html();
  },
  run(ui) {
    const st = { t: 0, key: 'a' };
    return { ...phaseOf(st),
      press(k, down) { if (down && (k === 'ka' || k === 'kb')) st.key = k[1]; },
      save: () => ({ key: st.key }),
      load(o) { if (o && (o.key === 'a' || o.key === 'b')) st.key = o.key; },
      tick() {
        const code = LK.KEYS[st.key], p = st.t < 0.5 ? st.t * 2 : 2 - st.t * 2;
        const ins = ease(p / 0.62), dx = 30.4 * ins, full = ins > 0.999, want = ease((p - 0.7) / 0.28);
        const lift = [], gap = [];
        LK.PX.forEach((x, i) => { const u = 17 + dx - x, b = u < 0 ? 4 : Math.max(4, LK.top(u, code)); lift[i] = b - 4; gap[i] = b + LK.len[i] - 11.35; });
        const bad = gap.findIndex(e => Math.abs(e) > 0.05), open = full && bad < 0;
        const tau = full ? (open ? 90 * want : Math.min(2, 90 * want)) : 0, tr = rad(tau);
        ui.move('key', dx, 0, 0); ui.attr('kpl', 'transform', LK.plane(17, tr)); ui.attr('pl', 'transform', LK.plane(20, tr));
        LK.PX.forEach((x, i) => { ui.attr('kp' + i, 'transform', `translate(0 ${n3(-lift[i])})`); ui.move('dp' + i, 0, 0, lift[i]); ui.attr('sp' + i, 'd', LK.spring(i, lift[i])); });
        ui.turn('cam', -tau); ui.move('bolt', 0, -7 * Math.sin(tr), 0);
        ui.attr('kpath', 'd', LK.keyPath(code)); ui.txt('klab', st.key.toUpperCase());
        ui.kcls('ka', 'sel', st.key === 'a'); ui.kcls('kb', 'sel', st.key === 'b');
        const at = gap.filter(e => Math.abs(e) <= 0.05).length, head = `key ${st.key}`;
        if (dx < 0.05) return `${head} · out · ${at}/5 at shear · drivers bar the plug`;
        if (!full) { const up = lift.map((l, i) => (l > 0.05 ? i + 1 : 0)).filter(Boolean); return `${head} · ${dx.toFixed(1)} mm in · lifting ${up.length ? up.join(' ') : 'none'} · ${at}/5 at shear`; }
        if (open) return `${head} · 5/5 at shear · plug ${tau.toFixed(0)}° · bolt ${(7 * Math.sin(tr)).toFixed(1)} mm back`;
        const e = gap[bad];
        return `${head} · ${at}/5 at shear · pin ${bad + 1} ${e < 0 ? 'driver ' + (-e).toFixed(2) + ' mm into plug' : 'key pin ' + e.toFixed(2) + ' mm into housing'} · blocked`;
      } };
  },
});

// ================= 2. Anchor escapement =================
// A 30 tooth escape wheel, a recoil anchor spanning 7.5 teeth, and a pendulum whose period follows its length.
const ES = { LEN: [159.0, 89.5, 57.2], PV: [50, 200], SWING: 5, RECOIL: 0.7, SPAN: 24 };
ES.period = L => TAU * Math.sqrt(L / 9810);                                      // simple pendulum, g = 9.81 m/s²
BOARDS.push({
  cat: CAT, slug: 'escapement', short: 'Anchor escapement', name: 'Anchor escapement · 30 teeth',
  hint: 'Press RATE to move the bob · the beat follows the length',
  aria: 'Isometric clock escapement on a tall plate: an escape wheel, a rocking anchor with two pallets, and a pendulum. Each swing lets the wheel advance half a tooth. A button moves the bob to change the period.',
  note: '<kbd>R</kbd> or the button slides the bob to 159, 89.5 or 57.2 mm, which sets the period by 2&pi;&radic;(L/g). One sweep of the timeline is 24 seconds of running. Each half swing the wheel recoils a little, gives impulse through the pallet, and drops half a tooth onto the other one.',
  keys: { r: 'rate' }, controls: [timeline({ period: ES.SPAN, label: 'Run', format: v => (v * ES.SPAN).toFixed(1) + ' s' })],
  scene() {
    const s = Scene(), [px, pz] = ES.PV, wz = pz - 31.11;
    base(s, 100, 48);
    // back plate; the beat scale is drawn where the rod tip is seen against it
    let sc = ''; for (let d = -6; d <= 6; d++) { const a = rad(d), r0 = d % 2 ? 175.5 : 174; sc += `M${n3(33 - r0 * Math.sin(a))} ${n3(29 + r0 * Math.cos(a))}L${n3(33 - 178 * Math.sin(a))} ${n3(29 + 178 * Math.cos(a))}`; }
    s.box(4, 4, 6, 92, 5, 210, { r: 2, front: `<path class="detail" d="${sc}"/>` + screw(5, 5) + screw(87, 5) + screw(5, 205) + screw(87, 205) +
      T(46, 9, 'ANCHOR ESCAPEMENT', { size: 2.6, anchor: 'middle' }) + '<rect class="detail" x="3" y="3" width="86" height="204" rx="1.5"/>' + T(8, 205.5, '−6°', { size: 1.8 }) + T(56, 205.5, '+6°', { size: 1.8 }) });
    // escape wheel: teeth lean the way it turns
    let wp = ''; for (let k = 0; k < 30; k++) { const a = k * 12; wp += (k ? 'L' : 'M') + pol(17.5, rad(a - 7.5)) + 'L' + pol(22, rad(a)) + 'L' + pol(17.5, rad(a + 0.8)); }
    s.cylY(px, wz, 9, 2, 6, { cls: 'mt' });
    rotY(s, 'ew', px, wz, 15, 2.5, 22, wp + 'Z', { cls: 'mt', top: '<circle class="detail" r="14.5"/><circle class="detail" r="4.2"/>' + spokes(6, 4.2, 14.5) });
    s.cylY(px, wz, 17.5, 1.6, 1.5, { cls: 'mt deco', cap: '<circle class="dot" r=".5"/>' });
    // anchor and pendulum share one arbor, so they carry the same id and turn together
    s.cylY(px, pz, 9, 1.8, 9, { cls: 'mt' });
    s.raw([28, 18, 180, 72, 20.5, 205], stack(3, f => upY(px, 18 + 2.5 * f, pz),
      turning('anc', 'M-2.5 -2.5L-19.4 14.4L-17.6 17.2L-14.4 16.7L-13.5 13.5L0 3.5L13.5 13.5L14.4 16.7L17.6 17.2L19.4 14.4L2.5 -2.5A3.6 3.6 0 0 0 -2.5 -2.5Z', '<circle class="detail" r="2.2"/>')), { cls: 'mt deco' });
    s.raw([20, 22, 20, 80, 25, 200],
      `<g transform="${upY(px, 22, pz)}"><g data-id="anc"><rect class="padf" x="-.8" y="3" width="1.6" height="173"/><path class="padf" d="M-1.6 174L0 178L1.6 174Z"/></g></g>` +
      stack(3, f => upY(px, 22 + 3 * f, pz), (cls, last, i) => `<g data-id="anc"><g data-id="bob${i}" transform="translate(0 159)"><circle class="${cls}" r="13"/>` +
        (last ? '<circle class="detail" r="9.5"/><rect class="padf" x="-2.4" y="13" width="4.8" height="2.2" rx=".5"/><path class="lead" d="M-13 0H13"/>' : '') + '</g></g>'), { cls: 'mt deco' });
    s.cylY(px, pz, 25, 2.2, 1.5, { cls: 'mt deco', cap: '<path class="lead" d="M-1.4 0H1.4"/>' });
    btn(s, 'rate', 72, 32, 6, 18, 10, 'RATE', 2.8);
    s.text(8, 41, 6, 'PENDULUM', { size: 2.4 }); s.text(8, 45, 6, '159.0 MM', { size: 2.4, id: 'elen' });
    return s.html();
  },
  run(ui) {
    const st = { t: 0, len: 0 };
    return { ...phaseOf(st),
      press(k, down) { if (down && k === 'rate') st.len = (st.len + 1) % ES.LEN.length; },
      save: () => ({ len: st.len }),
      load(o) { if (o && Number.isInteger(o.len)) st.len = clamp(o.len, 0, ES.LEN.length - 1); },
      tick() {
        const L = ES.LEN[st.len], T0 = ES.period(L), n = Math.round(ES.SPAN / T0);   // whole swings per sweep, so the loop closes
        const h = 2 * n * st.t, j = Math.min(Math.floor(h), 2 * n - 1), q = clamp(h - j, 0, 1);
        const th = -ES.SWING * Math.cos(Math.PI * q) * (j % 2 ? -1 : 1);
        const w = 6 * j + (q < 0.35 ? -ES.RECOIL * (0.35 - q) / 0.35 : q > 0.65 ? 6 - ES.RECOIL * (q - 0.65) / 0.35 : 6 * ease((q - 0.35) / 0.3));
        ui.turn('anc', th); ui.turn('ew', 7.5 + w);
        for (let i = 0; i <= 3; i++) ui.attr('bob' + i, 'transform', `translate(0 ${L})`);
        ui.txt('elen', L.toFixed(1) + ' MM'); ui.kcls('rate', 'sel', st.len > 0);
        const entry = (j % 2 === 0) === (q < 0.5), state = q < 0.35 || q > 0.65 ? `locked on ${entry ? 'entry' : 'exit'} pallet` : `impulse from ${j % 2 ? 'exit' : 'entry'} pallet`;
        return `${L.toFixed(1)} mm · period ${T0.toFixed(2)} s · ${Math.round(120 / T0)} beats/min · anchor ${sg(th)}° · wheel ${mod(w, 360).toFixed(1)}° · ${state}`;
      } };
  },
});

// ================= 3. Compound gear train =================
BOARDS.push({
  cat: CAT, slug: 'gear-train', short: 'Gear train', name: 'Compound gear train · 12 : 36 and 12 : 30',
  hint: 'Press DIR to reverse · SPEED doubles the input',
  aria: 'Isometric gear train on a base plate: a 12 tooth pinion drives a 36 tooth gear, whose 12 tooth pinion on the same shaft drives a 30 tooth output. Buttons reverse the drive and change its speed.',
  note: '<kbd>D</kbd> reverses, <kbd>S</kbd> switches between 15 and 30 rpm at the input. Module 2 throughout, so centres are 48 and 42 mm apart. Each mesh reverses the direction and divides the speed by its tooth ratio: 3 &times; 2.5 = 7.5 turns of the input for one of the output.',
  keys: { d: 'dir', s: 'spd' }, controls: [timeline({ period: 60, label: 'Run' })],
  scene() {
    const s = Scene(), cap = '<path class="lead" d="M-2 0H2"/>';
    base(s, 160, 104, { top: '<path class="detail" d="M24 84V78M72 84V78M106 84V78"/>' });
    [24, 72, 114].forEach(x => s.cyl(x, 44, 6, 7, 4, { cls: 'mt' }));
    s.cyl(24, 44, 10, 3.2, 2, { cls: 'mt' }); s.cyl(72, 44, 10, 3.2, 2, { cls: 'mt' }); s.cyl(114, 44, 10, 3.2, 9, { cls: 'mt' });
    rotZ(s, 'ga', 24, 44, 12, 6, 12, gearPath(12, 12), { cls: 'mt', top: '<circle class="detail" r="6"/><path class="lead" d="M3.6 0H8.5"/>' });
    rotZ(s, 'gb', 72, 44, 12, 6, 36, gearPath(36, 36), { cls: 'mt', top: '<circle class="detail" r="30"/><circle class="detail" r="15"/>' + holes(6, 22.5, 5, TAU / 12) + '<path class="lead" d="M26 0H31.5"/>' });
    rotZ(s, 'gb', 72, 44, 18, 8, 12, gearPath(12, 12), { cls: 'mt', top: '<circle class="detail" r="6"/><path class="lead" d="M3.6 0H8.5"/>' });
    rotZ(s, 'gc', 114, 44, 19, 6, 30, gearPath(30, 30), { cls: 'mt', top: '<circle class="detail" r="24.5"/><circle class="detail" r="9"/>' + holes(5, 16.5, 4.6) + '<path class="lead" d="M21 0H26"/>' });
    s.cyl(24, 44, 18, 3, 3, { cls: 'mt deco', top: cap }); s.cyl(72, 44, 26, 3, 3, { cls: 'mt deco', top: cap }); s.cyl(114, 44, 25, 3, 3, { cls: 'mt deco', top: cap });
    s.text(24, 90, 6, 'IN 12T', { size: 2.6, anchor: 'middle' }); s.text(72, 90, 6, '36T + 12T', { size: 2.6, anchor: 'middle' }); s.text(106, 90, 6, 'OUT 30T', { size: 2.6, anchor: 'middle' });
    s.text(10, 98, 6, 'MODULE 2 · RATIO 7.5 : 1', { size: 2.2 });
    btn(s, 'dir', 122, 88, 6, 14, 10, 'DIR'); btn(s, 'spd', 141, 88, 6, 14, 10, 'SPEED', 2);
    return s.html();
  },
  run(ui) {
    const st = { t: 0, dir: 1, fast: false };
    return { ...phaseOf(st),
      press(k, down) { if (!down) return; if (k === 'dir') st.dir = -st.dir; if (k === 'spd') st.fast = !st.fast; },
      save: () => ({ dir: st.dir, fast: st.fast }),
      load(o) { if (o && (o.dir === 1 || o.dir === -1)) st.dir = o.dir; if (o && typeof o.fast === 'boolean') st.fast = o.fast; },
      tick() {
        const turns = st.fast ? 30 : 15, a = st.dir * 360 * turns * st.t;         // one sweep is 60 s, so turns per sweep is rpm
        const b = 175 - a / 3, c = 174 - 0.4 * b;                                  // each mesh: a tooth meets a gap on the line of centres
        ui.turn('ga', a); ui.turn('gb', b); ui.turn('gc', c);
        ui.kcls('dir', 'sel', st.dir < 0); ui.kcls('spd', 'sel', st.fast);
        const cw = st.dir > 0 ? 'cw' : 'ccw', ccw = st.dir > 0 ? 'ccw' : 'cw';
        return `in ${turns} rpm ${cw} · mid ${(turns / 3).toFixed(1)} rpm ${ccw} · out ${(turns / 7.5).toFixed(1)} rpm ${cw} · 7.5:1 · out at ${mod(a / 7.5, 360).toFixed(1)}°`;
      } };
  },
});

// ================= 4. Rack and pinion =================
BOARDS.push({
  cat: CAT, slug: 'rack-pinion', short: 'Rack and pinion', name: 'Rack and pinion · 16 teeth, module 2',
  hint: 'Press STROKE to change the travel',
  aria: 'Isometric rack and pinion: a 16 tooth pinion on a bracket turns back and forth and slides a toothed rack along a bed with a millimetre scale. A button changes the stroke.',
  note: '<kbd>S</kbd> or the button steps the stroke through &plusmn;10, &plusmn;20 and &plusmn;30 mm. The pitch circle is 32 mm across, so one turn of the pinion moves the rack 100.5 mm, or 0.279 mm per degree. The index on the rack reads against the scale on the base.',
  keys: { s: 'stroke' }, controls: [timeline({ period: 6, label: 'Cycle' })],
  scene() {
    const s = Scene(), p = Math.PI * 2;                                          // tooth pitch = pi * module
    let sc = '', nums = ''; for (let k = -6; k <= 6; k++) { sc += `M${110 + k * 5} 49V${k % 2 ? 51.5 : 53}`; if (k % 2 === 0) nums += T(110 + k * 5, 57, String(k * 5), { size: 2.2, anchor: 'middle' }); }
    base(s, 220, 72, { top: `<path class="detail" d="${sc}"/>` + nums + T(150, 57, 'MM', { size: 2.2 }) });
    s.box(6, 26, 6, 208, 20, 4, { cls: 'dk', r: 1, top: '<path class="detail" d="M3 2H205M3 18H205"/>' });
    s.box(6, 30, 10, 4, 12, 7, { cls: 'mt', r: 0.5 }); s.box(210, 30, 10, 4, 12, 7, { cls: 'mt', r: 0.5 });
    // rack: teeth drawn on its front face and stacked back along y; gaps sit under the pinion's teeth at mid travel
    let rp = 'M0 10V2.5'; for (let k = -11; k <= 10; k++) { const c = 70 + (k + 0.5) * p; rp += `L${n3(c - 2.48)} 2.5L${n3(c - 0.84)} -2L${n3(c + 0.84)} -2L${n3(c + 2.48)} 2.5`; }
    rp += 'L140 2.5V10Z';
    s.raw([10, 30, 10, 210, 42, 22], stack(8, f => upY(40, 30 + 12 * f, 20), turning(null, rp, '<path class="lead" d="M70 9.5V5.5M68.6 7.4L70 9.5L71.4 7.4"/><path class="detail" d="M3 6H62M78 6H137"/>')), { cls: 'mt deco', id: 'rack' });
    // bracket, shaft, pinion and hand knob
    s.box(98, 12, 6, 24, 12, 52, { r: 2, front: '<circle class="detail" cx="12" cy="22" r="7"/><circle class="detail" cx="12" cy="22" r="4"/>' + screw(4, 48, 1.4) + screw(20, 48, 1.4) + screw(4, 5, 1.4) + screw(20, 5, 1.4) });
    s.cylY(110, 36, 24, 3.5, 6, { cls: 'mt' });
    rotY(s, 'pin', 110, 36, 30, 12, 16, gearPath(16, 16), { cls: 'mt deco', top: '<circle class="detail" r="10.5"/><path class="lead" d="M0 -9V-13.5"/>' });
    s.cylY(110, 36, 42, 3.5, 5, { cls: 'mt deco' });
    rotY(s, 'pin', 110, 36, 47, 3, 9, ring(9), { cls: 'dk deco', top: '<circle class="detail" r="6.5"/><circle class="padf" cx="0" cy="-6" r="1.6"/><circle class="dot" r=".8"/>' });
    btn(s, 'stroke', 186, 54, 6, 20, 11, 'STROKE');
    s.text(12, 66, 6, 'RACK · PITCH 6.283', { size: 2.2 });
    return s.html();
  },
  run(ui) {
    const st = { t: 0, amp: 2 }, AMP = [10, 20, 30];
    return { ...phaseOf(st),
      press(k, down) { if (down && k === 'stroke') st.amp = (st.amp + 1) % 3; },
      save: () => ({ amp: st.amp }),
      load(o) { if (o && Number.isInteger(o.amp)) st.amp = clamp(o.amp, 0, 2); },
      tick() {
        const x = AMP[st.amp] * Math.sin(TAU * st.t), th = -deg(x / 16);          // rack travel = pitch radius * angle; the bottom of the pinion moves against its turn
        ui.move('rack', x, 0, 0); ui.turn('pin', th);
        return `pinion ${sg(th)}° · rack ${sg(x, 2)} mm · stroke ±${AMP[st.amp]} mm · 100.5 mm/rev`;
      } };
  },
});

// ================= 5. Worm gear =================
const WM = { P: 6.2832, Q: 7.07, LEN: 60 };
// the crests of the thread as slanted strokes across the visible half of the worm, cut off at its ends
WM.thread = (shift, starts, off) => {
  const { P, Q, LEN } = WM, half = P * starts / 2, s0 = mod(shift + off * P, P); let d = '';
  for (let k = Math.floor(-half / P) - 1; k * P <= LEN; k++) {
    const ya = k * P + s0, yb = ya + half; if (yb <= 0 || ya >= LEN) continue;
    const x0 = ya < 0 ? -Q + (-ya / half) * 2 * Q : -Q, x1 = yb > LEN ? -Q + ((LEN - ya) / half) * 2 * Q : Q;
    d += `M${n3(x0)} ${n3(Math.max(ya, 0))}L${n3(x1)} ${n3(Math.min(yb, LEN))}`;
  }
  return d;
};
BOARDS.push({
  cat: CAT, slug: 'worm-gear', short: 'Worm gear', name: 'Worm and wheel · 30 teeth',
  hint: 'Press STARTS for a one or two start worm · DIR reverses',
  aria: 'Isometric worm drive: a motor turns a worm that lies across the top of a 30 tooth wheel, turning it slowly. Buttons switch between a single and a double start worm and reverse the motor.',
  note: '<kbd>S</kbd> swaps the worm between one and two starts, <kbd>D</kbd> reverses it. Each turn of the worm carries the wheel on by one tooth per start: 30:1 or 15:1. The lead angle is atan(lead / &pi;d) on a 16 mm pitch diameter; below the friction angle for &mu; = 0.15 (8.5&deg;) the wheel cannot drive the worm back.',
  keys: { s: 'starts', d: 'dir' }, controls: [timeline({ period: 8, label: 'Run' })],
  scene() {
    const s = Scene();
    base(s, 132, 78);
    s.box(10, 14, 6, 116, 6, 94, { r: 2, front: screw(5, 5) + screw(111, 5) + screw(5, 89) + screw(111, 89) + '<rect class="detail" x="3" y="3" width="110" height="88" rx="1.5"/>' });
    s.cylY(60, 44, 20, 4, 10, { cls: 'mt' });
    rotY(s, 'wh', 60, 44, 30, 10, 30, gearPath(30, 30), { cls: 'mt deco', b: [30, 30, 14, 90, 40, 72],
      top: '<circle class="detail" r="24.5"/><circle class="detail" r="9"/>' + holes(6, 17, 4.6, TAU / 12) + spokes(6, 9, 24.5) });
    s.cylY(60, 44, 40, 4, 4, { cls: 'mt deco', cap: '<circle class="dot" r=".9"/>' });
    // worm across the top of the wheel, carried in two blocks off the back plate
    s.box(20, 20, 68, 10, 27, 28, { r: 1, front: screw(5, 5, 1.3) + screw(5, 23, 1.3), side: '<circle class="detail" cx="12" cy="14" r="7"/>' });
    s.cylX(35, 82, 30, 10, 60, { cls: 'mt deco', b: 0, wall: `<path class="lead" data-id="thr" d="${WM.thread(0, 1, 0)}"/><path class="detail" data-id="thr2" d="${WM.thread(0, 1, 0.5)}"/>` });
    s.box(90, 20, 68, 10, 27, 28, { r: 1, front: screw(5, 5, 1.3) + screw(5, 23, 1.3) });
    s.cylX(35, 82, 100, 12, 24, { cls: 'dk deco', cap: '<circle class="detail" r="8.5"/><circle class="dot" r="1.2"/>' + screw(-8, -6, 1.1) + screw(8, 6, 1.1),
      wall: '<path class="detail" d="M-6 3V21M-3 3V21M0 3V21M3 3V21M6 3V21"/>' });
    btn(s, 'starts', 82, 60, 6, 18, 11, 'STARTS'); btn(s, 'dir', 106, 60, 6, 14, 11, 'DIR');
    s.text(10, 66, 6, 'WORM · 1 START', { size: 2.4, id: 'wlab' }); s.text(10, 71, 6, 'WHEEL · 30T · MODULE 2', { size: 2.4 });
    return s.html();
  },
  run(ui) {
    const st = { t: 0, starts: 1, dir: 1 }, REV = 5;                             // worm turns per sweep
    return { ...phaseOf(st),
      press(k, down) { if (!down) return; if (k === 'starts') st.starts = 3 - st.starts; if (k === 'dir') st.dir = -st.dir; },
      save: () => ({ starts: st.starts, dir: st.dir }),
      load(o) { if (o && (o.starts === 1 || o.starts === 2)) st.starts = o.starts; if (o && (o.dir === 1 || o.dir === -1)) st.dir = o.dir; },
      tick() {
        const rev = st.dir * REV * st.t, lead = WM.P * st.starts, wheel = rev * st.starts * 12;   // 12° of wheel per tooth
        ui.attr('thr', 'd', WM.thread(rev * lead, st.starts, 0)); ui.attr('thr2', 'd', WM.thread(rev * lead, st.starts, 0.5));
        ui.turn('wh', wheel); ui.txt('wlab', `WORM · ${st.starts} START${st.starts > 1 ? 'S' : ''}`);
        ui.kcls('starts', 'sel', st.starts === 2); ui.kcls('dir', 'sel', st.dir < 0);
        const la = deg(Math.atan(lead / (Math.PI * 16))), rpm = REV * 60 / 8, locks = la < deg(Math.atan(0.15));
        return `worm ${rpm.toFixed(1)} rpm · wheel ${(rpm * st.starts / 30).toFixed(2)} rpm · ${30 / st.starts}:1 · lead ${la.toFixed(1)}° · ${locks ? 'self-locking' : 'can back-drive'} · wheel at ${mod(wheel, 360).toFixed(1)}°`;
      } };
  },
});

// ================= 6. Crank and piston =================
const PS = { R: 15, L: 60, CX: 42, CZ: 44 };
BOARDS.push({
  cat: CAT, slug: 'crank-slider', short: 'Crank and piston', name: 'Crank-slider · 30 mm stroke, 60 mm rod',
  hint: 'Press RPM to rescale the speed · scrub to place the crank',
  aria: 'Isometric half-section of a single cylinder: a crank disc turns, a connecting rod swings, and the piston slides in the cut-open cylinder. A button chooses the engine speed used for the piston speed in the readout.',
  note: '<kbd>R</kbd> steps the nominal speed through 300, 600, 1200 and 2400 rpm. The drawing turns slowly so the motion can be read; the readout gives the piston&rsquo;s distance below top dead centre, the rod angle and the piston speed at the chosen rpm. Note the piston is quicker near the top of the stroke than near the bottom.',
  keys: { r: 'rpm' }, controls: [timeline({ period: 5, label: 'Crank', format: v => Math.round(v * 360) + '°' })],
  scene() {
    const s = Scene(), { R, L, CX, CZ } = PS;
    base(s, 170, 64, { top: '<path class="detail" d="M87 42V54M117 42V54M87 48H117"/>' + T(87, 59, 'BDC', { size: 2.2, anchor: 'middle' }) + T(117, 59, 'TDC', { size: 2.2, anchor: 'middle' }) + T(102, 46.5, '30', { size: 2, anchor: 'middle' }) });
    // main bearing pedestal and crank disc
    s.box(30, 12, 6, 24, 14, 50, { r: 2, front: '<circle class="detail" cx="12" cy="12" r="8"/><circle class="detail" cx="12" cy="12" r="4.5"/>' + screw(4, 45, 1.4) + screw(20, 45, 1.4) });
    s.cylY(CX, CZ, 26, 4, 4, { cls: 'mt' });
    rotY(s, 'crk', CX, CZ, 30, 6, 21, ring(21), { cls: 'mt', top: '<circle class="detail" r="6"/><circle class="padf" cx="15" cy="0" r="3.4"/><path class="detail" d="M-9 -16.5A18.8 18.8 0 0 0 -9 16.5Z"/>' + holes(2, 12, 2.6, TAU / 4) });
    // cylinder, cut on its axis: back wall, floor and roof of the bore, head with fins and a plug
    s.box(100, 14, 6, 36, 24, 20, { r: 1, front: screw(5, 15, 1.4) + screw(31, 15, 1.4) });
    s.box(96, 14, 26, 43, 12, 36, { r: 1 });
    s.box(96, 26, 26, 43, 12, 6, { front: '<path class="detail" d="M4 5l4 -4M12 5l4 -4M20 5l4 -4M28 5l4 -4M36 5l4 -4"/>' });
    s.raw([79, 26, 32, 133, 38, 56], boxSvg(109, 26, 32, 24, 12, 24, 1, { front: '<path class="detail" d="M21.5 0V24M19.5 0V24M17.5 0V24"/><circle class="detail" cx="8" cy="12" r="3.4"/><path class="detail" d="M1 3V21"/>' }), { cls: 'mt deco', id: 'pis' });
    s.box(96, 26, 56, 43, 12, 6, { front: '<path class="detail" d="M4 5l4 -4M12 5l4 -4M20 5l4 -4M28 5l4 -4M36 5l4 -4"/>', top: '<path class="detail" d="M6 2V10M12 2V10M18 2V10M24 2V10M30 2V10M36 2V10"/>' });
    s.box(139, 14, 22, 8, 24, 44, { cls: 'dk', r: 1, side: '<path class="detail" d="M2 6H22M2 12H22M2 18H22M2 26H22M2 32H22M2 38H22"/>', front: screw(4, 5, 1.3) + screw(4, 39, 1.3) });
    s.cylX(26, CZ, 147, 3, 8, { cls: 'mt', cap: '<circle class="dot" r=".9"/>' });
    // connecting rod: the part is carried by the crank pin, and turned about it so the small end stays on the bore axis
    s.raw([27, 38, 26, 135, 40, 62], stack(2, f => upY(CX + R, 38 + 2 * f, CZ), turning('rodang', `M0 -6A6 6 0 0 0 0 6L${L} 4A4 4 0 0 0 ${L} -4Z`,
      `<circle class="padf" r="3.4"/><circle class="padf" cx="${L}" r="2.4"/><path class="detail" d="M9 -2.6L${L - 6} -1.6M9 2.6L${L - 6} 1.6"/>`)), { cls: 'mt deco', id: 'rod' });
    btn(s, 'rpm', 146, 50, 6, 16, 10, 'RPM');
    s.text(10, 58, 6, 'CRANK 15 · ROD 60', { size: 2.2 });
    return s.html();
  },
  run(ui) {
    const st = { t: 0, rpm: 1 }, RPM = [300, 600, 1200, 2400], { R, L } = PS;
    return { ...phaseOf(st),
      press(k, down) { if (down && k === 'rpm') st.rpm = (st.rpm + 1) % RPM.length; },
      save: () => ({ rpm: st.rpm }),
      load(o) { if (o && Number.isInteger(o.rpm)) st.rpm = clamp(o.rpm, 0, RPM.length - 1); },
      tick() {
        const a = TAU * st.t, sn = Math.sin(a), cs = Math.cos(a), w = Math.sqrt(L * L - R * R * sn * sn);
        const xp = R * cs + w, phi = Math.asin(-R * sn / L);                       // wrist pin from the crank centre; rod angle
        ui.turn('crk', deg(a)); ui.move('rod', R * cs - R, 0, -R * sn); ui.turn('rodang', deg(phi)); ui.move('pis', xp - (R + L), 0, 0);
        const v = (-R * sn - R * R * sn * cs / w) * RPM[st.rpm] * TAU / 60 / 1000; // dx/dangle times angular speed, in m/s
        return `crank ${Math.round(st.t * 360) % 360}° · piston ${(R + L - xp).toFixed(2)} mm below tdc · rod ${sg(deg(phi))}° · ${sg(v, 2)} m/s at ${RPM[st.rpm]} rpm`;
      } };
  },
});

// ================= 7. Cam and follower =================
const CM = { RB: 18, H: 12, NAMES: ['harmonic', 'cycloidal', 'eccentric'] };
CM.lift = (kind, a) => {                                                          // follower lift in mm at cam angle a (degrees)
  a = mod(a, 360); const H = CM.H;
  if (kind === 2) { const r = rad(a); return -6 * Math.cos(r) + Math.sqrt(576 - 36 * Math.sin(r) ** 2) - 18; }   // a 48 mm disc turning 6 mm off centre
  const rise = x => (kind === 0 ? (1 - Math.cos(Math.PI * x)) / 2 : x - Math.sin(TAU * x) / TAU);
  return a < 120 ? H * rise(a / 120) : a < 180 ? H : a < 300 ? H * rise((300 - a) / 120) : 0;
};
CM.path = kind => { let d = ''; for (let q = 0; q < 360; q += 3) d += (q ? 'L' : 'M') + pol(CM.RB + CM.lift(kind, 270 - q), rad(q)); return d + 'Z'; };   // the point under the follower is the one at the top
CM.graph = kind => { let d = ''; for (let a = 0; a <= 360; a += 4) d += (a ? 'L' : 'M') + n3(a * 0.2) + ' ' + n3(14 - CM.lift(kind, a)); return d; };
BOARDS.push({
  cat: CAT, slug: 'cam-follower', short: 'Cam and follower', name: 'Plate cam with knife-edge follower · 12 mm lift',
  hint: 'Press PROFILE to change the cam · the graph follows',
  aria: 'Isometric cam mechanism on a back plate: a turning plate cam lifts a spring-loaded follower rod through a guide, with a lift scale beside it and a displacement graph on the base. A button changes the cam profile.',
  note: '<kbd>P</kbd> or the button swaps the cam between a harmonic rise, a cycloidal rise and a plain eccentric disc. The cam&rsquo;s outline is its base circle of 18 mm plus the lift at each angle, so the follower&rsquo;s height is read straight off the top of the cam. The graph on the base is the same curve unrolled, at 1 mm per mm.',
  keys: { p: 'prof' }, controls: [timeline({ period: 5, label: 'Cam', format: v => Math.round(v * 360) + '°' })],
  scene() {
    const s = Scene();
    base(s, 124, 72);
    let sc = ''; for (let l = 0; l <= 12; l += 2) sc += `M46 ${19 - l}H${l % 6 ? 49 : 51}`;
    s.box(16, 8, 6, 88, 6, 134, { r: 2, front: `<path class="detail" d="${sc}"/>` + T(52.5, 19.8, '0', { size: 2.2 }) + T(52.5, 13.8, '6', { size: 2.2 }) + T(52.5, 7.8, '12', { size: 2.2 }) + T(62, 13.8, 'MM', { size: 2 }) +
      screw(5, 5) + screw(83, 5) + screw(5, 129) + screw(83, 129) + '<rect class="detail" x="3" y="3" width="82" height="128" rx="1.5"/>' });
    s.cylY(60, 46, 14, 4, 8, { cls: 'mt' });
    // cam: each layer's outline has its own id so the profile can be swapped
    s.raw([30, 22, 16, 90, 30, 64], stack(8, f => upY(60, 22 + 8 * f, 46), (cls, last, i) => `<g data-id="cam"><path class="${cls}" data-id="cp${i}" d="${CM.path(0)}"/>` +
      (last ? '<circle class="detail" r="8"/><path class="lead" d="M0 -9V-15"/>' + holes(3, 12, 2, TAU / 8) : '') + '</g>'), { cls: 'mt deco' });
    s.cylY(60, 46, 30, 4, 4, { cls: 'mt deco', cap: '<rect class="slot" x="-.8" y="-4" width="1.6" height="2.4"/>' });
    // follower: knife edge, rod, spring collar; then the guide; then the rod above it with a pointer back to the scale
    s.box(59, 24, 64, 2, 4, 3, { cls: 'mt deco', id: 'fol' });
    s.box(57, 23, 67, 6, 6, 23, { cls: 'mt deco', id: 'fol' });
    s.box(53, 20, 72, 14, 12, 3, { cls: 'dk deco', id: 'fol', r: 1 });
    s.raw([53, 29, 75, 67, 29.2, 90], `<g transform="${FRONT(53, 29.02, 90)}"><path class="lead" data-id="spr" d="${coil(2, 12, 0, 15, 8)}"/></g>`, { cls: 'deco' });
    s.box(49, 14, 90, 22, 19, 12, { r: 1, front: screw(3.5, 6, 1.3) + screw(18.5, 6, 1.3), top: '<rect class="detail" x="6" y="7" width="10" height="10" rx="1"/>' });
    s.box(57, 23, 102, 6, 6, 20, { cls: 'mt deco', id: 'fol' });
    s.box(59, 14.5, 119, 2, 8.5, 2, { cls: 'dk deco', id: 'fol' });
    // displacement diagram, unrolled on the base
    s.flat(12, 44, 6, 72, 20, '<rect class="detail" x="0" y="0" width="72" height="16"/><path class="detail" d="M24 0V16M36 0V16M60 0V16M0 14H72M0 2H72"/>' +
      `<path class="lead" data-id="gr" d="${CM.graph(0)}"/><g data-id="cur"><path class="lead" d="M0 -1V17"/><circle class="dot" data-id="curdot" cx="0" cy="14" r=".9"/></g>` +
      T(0, 19.6, '0°', { size: 2, anchor: 'middle' }) + T(36, 19.6, '180°', { size: 2, anchor: 'middle' }) + T(72, 19.6, '360°', { size: 2, anchor: 'middle' }), { cls: 'deco' });
    s.text(12, 42, 6, 'LIFT · MM', { size: 2 });
    btn(s, 'prof', 94, 52, 6, 20, 11, 'PROFILE', 2.2);
    return s.html();
  },
  run(ui) {
    const st = { t: 0, kind: 0 };
    return { ...phaseOf(st),
      press(k, down) { if (down && k === 'prof') st.kind = (st.kind + 1) % 3; },
      save: () => ({ kind: st.kind }),
      load(o) { if (o && Number.isInteger(o.kind)) st.kind = clamp(o.kind, 0, 2); },
      tick() {
        const a = 360 * st.t, l = CM.lift(st.kind, a), slope = CM.lift(st.kind, a + 0.5) - CM.lift(st.kind, a - 0.5), path = CM.path(st.kind);
        for (let i = 0; i <= 8; i++) ui.attr('cp' + i, 'd', path);
        ui.attr('gr', 'd', CM.graph(st.kind));
        ui.turn('cam', a); ui.move('fol', 0, 0, l); ui.attr('spr', 'd', coil(2, 12, 0, 15 - l, 8));
        ui.attr('cur', 'transform', `translate(${n3(a * 0.2)} 0)`); ui.attr('curdot', 'cy', n3(14 - l));
        ui.kcls('prof', 'sel', st.kind > 0);
        return `cam ${Math.round(a) % 360}° · lift ${l.toFixed(2)} mm · ${Math.abs(slope) < 0.002 ? 'dwell' : slope > 0 ? 'rise' : 'fall'} · ${sg(slope, 3)} mm/deg · ${CM.NAMES[st.kind]}`;
      } };
  },
});

// ================= 8. Geneva drive =================
const GV = { A: 50, R: 50 / Math.SQRT2, W: 3.4, LOCK: 24, D: [50, 52], O: [100, 52] };
GV.wheel = (() => {                                                               // four slots at 45° + 90k, four hollows that ride the locking disc
  const { A, R, W } = GV, sx = Math.sqrt(R * R - W * W), ri = A - R, hol = GV.LOCK + 0.4, dl = Math.acos((A * A + R * R - hol * hol) / (2 * A) / R);
  const rot = (x, y, a) => `${n3(x * Math.cos(a) - y * Math.sin(a))} ${n3(x * Math.sin(a) + y * Math.cos(a))}`;
  let d = '';
  for (let k = 0; k < 4; k++) { const f = rad(45 + 90 * k), g = f + Math.PI / 2;
    d += (k ? 'L' : 'M') + rot(sx, W, f) + `A${n3(R)} ${n3(R)} 0 0 1 ${pol(R, f + Math.PI / 4 - dl)}A${hol} ${hol} 0 0 0 ${pol(R, f + Math.PI / 4 + dl)}A${n3(R)} ${n3(R)} 0 0 1 ${rot(sx, -W, g)}` +
      `L${rot(ri, -W, g)}A${W} ${W} 0 0 0 ${rot(ri, W, g)}`; }
  return d + 'Z';
})();
GV.lock = (() => { const { A, LOCK } = GV, rn = GV.R + 0.85, x = (A * A + LOCK * LOCK - rn * rn) / (2 * A), y = Math.sqrt(LOCK * LOCK - x * x);   // disc with a bite that lets the wheel's points pass
  return `M${n3(x)} ${n3(-y)}A${LOCK} ${LOCK} 0 1 0 ${n3(x)} ${n3(y)}A${n3(rn)} ${n3(rn)} 0 0 1 ${n3(x)} ${n3(-y)}Z`; })();
GV.pin = `M${n3(GV.R + 3)} 0A3 3 0 1 0 ${n3(GV.R - 3)} 0A3 3 0 1 0 ${n3(GV.R + 3)} 0Z`;
BOARDS.push({
  cat: CAT, slug: 'geneva', short: 'Geneva drive', name: 'Geneva drive · 4 slots',
  hint: 'Press DIR to reverse · watch the pin enter a slot',
  aria: 'Isometric Geneva drive: a steadily turning crank disc with one pin and a locking disc moves a four slot wheel a quarter turn per revolution, then holds it still. A button reverses the crank.',
  note: '<kbd>D</kbd> reverses the crank. Centres are 50 mm apart, so the pin and the slots both work at 35.36 mm. The pin is in a slot for 90&deg; of each turn and the wheel moves 90&deg; in that time; for the other 270&deg; the hollow in the wheel rides the locking disc and it cannot move: 75% dwell.',
  keys: { d: 'dir' }, controls: [timeline({ period: 12, label: 'Run' })],
  scene() {
    const s = Scene(), [dx, dy] = GV.D, [ox, oy] = GV.O;
    base(s, 156, 112);
    s.cyl(dx, dy, 6, 8, 4, { cls: 'mt' }); s.cyl(ox, oy, 6, 8, 7, { cls: 'mt' });
    rotZ(s, 'drv', dx, dy, 10, 3, 42, ring(42), { cls: 'mt', top: '<circle class="detail" r="39"/>' + holes(3, 31, 3.2, Math.PI) });
    rotZ(s, 'drv', dx, dy, 13, 3, 24, GV.lock + GV.pin, { cls: 'mt', b: [dx - 24, dy - 38, 13, ox - GV.R, dy + 38, 16], top: '<circle class="detail" r="10"/>' });
    rotZ(s, 'gw', ox, oy, 13, 3, GV.R, GV.wheel, { cls: 'mt deco', top: '<circle class="detail" r="10.5"/>' +
      [0, 1, 2, 3].map(k => T(n3(21 * Math.cos(rad(90 * k))), n3(21 * Math.sin(rad(90 * k)) + 1.6), String(k + 1), { size: 4.4, anchor: 'middle' })).join('') });
    rotZ(s, 'drv', dx, dy, 16, 2.5, 6, GV.pin, { cls: 'mt deco', b: [dx - 6, dy - 6, 16, dx + 6, dy + 6, 18.5] });
    s.cyl(dx, dy, 16, 6, 5, { cls: 'mt deco', top: '<path class="lead" d="M-3.5 0H3.5"/>' });
    s.cyl(ox, oy, 16, 7, 5, { cls: 'mt deco', top: '<path class="lead" d="M-4 0H4"/>' });
    s.text(50, 104, 6, 'CRANK · 1 PIN', { size: 2.6, anchor: 'middle' }); s.text(100, 104, 6, 'WHEEL · 4 SLOTS', { size: 2.6, anchor: 'middle' });
    btn(s, 'dir', 132, 94, 6, 15, 10, 'DIR');
    return s.html();
  },
  run(ui) {
    const st = { t: 0, dir: 1 }, { A, R } = GV, TURNS = 4;
    return { ...phaseOf(st),
      press(k, down) { if (down && k === 'dir') st.dir = -st.dir; },
      save: () => ({ dir: st.dir }),
      load(o) { if (o && (o.dir === 1 || o.dir === -1)) st.dir = o.dir; },
      tick() {
        const a = 180 + 360 * TURNS * (st.dir > 0 ? st.t : 1 - st.t);              // pin angle from the line of centres
        const u = mod(a + 180, 360) - 180, k = Math.floor((a + 180) / 360) - 1, inSlot = Math.abs(u) < 45;
        let w = -90 * k;                                                           // the slot points at the pin while it is engaged
        if (inSlot) w += mod(deg(Math.atan2(R * Math.sin(rad(u)), R * Math.cos(rad(u)) - A)), 360) - 225; else if (u >= 45) w -= 90;
        ui.turn('drv', a); ui.turn('gw', w); ui.kcls('dir', 'sel', st.dir < 0);
        return `crank ${mod(a - 180, 360).toFixed(0)}° ${st.dir > 0 ? 'cw' : 'ccw'} · wheel ${mod(-w, 360).toFixed(1)}° · ${inSlot ? 'indexing · pin in slot' : 'dwell · locked'} · station ${mod(Math.round(-w / 90 - (inSlot ? 0.5 : 0)), 4) + 1}/4 · 75% dwell`;
      } };
  },
});

// ================= 9. Ratchet and pawl =================
const RT = { O: [56, 56], TIP: 30, ROOT: 25, N: 12 };
// a pawl whose point seats at angle a on the root circle; its pivot trails 28° behind on a 40 mm circle so the body clears the teeth
RT.pawl = a => { const tip = [RT.ROOT * Math.cos(a), RT.ROOT * Math.sin(a)], pv = [40 * Math.cos(a - rad(28)), 40 * Math.sin(a - rad(28))], v = [tip[0] - pv[0], tip[1] - pv[1]];
  return { pv, ang: deg(Math.atan2(v[1], v[0])), len: Math.hypot(v[0], v[1]) }; };
RT.HOLD = RT.pawl(Math.PI); RT.DRIVE = RT.pawl(rad(30));
RT.shape = L => `M0 -4A4 4 0 0 0 0 4L${n3(L - 0.6)} 1.1L${n3(L)} 0L${n3(L - 0.6)} -1.1Z`;
RT.ride = x => { const f = mod(x, 1); return f > 0.9995 ? 0 : f; };              // how far up a tooth's ramp a pawl point sits, 0 = seated
BOARDS.push({
  cat: CAT, slug: 'ratchet', short: 'Ratchet and pawl', name: 'Ratchet and pawl · 12 teeth, lever feed',
  hint: 'Press RELEASE to lift the holding pawl',
  aria: 'Isometric ratchet: a hand lever with a driving pawl pushes a twelve tooth wheel one tooth per stroke while a second pawl stops it running back. A button lifts the holding pawl.',
  note: '<kbd>R</kbd> or the button lifts the holding pawl. With it down, each forward stroke of the lever carries the wheel 30&deg; and the pawl drops behind the next tooth, so the return stroke leaves the wheel where it is while the driving pawl clicks back over one tooth. With it lifted, the loaded wheel simply follows the lever back: no net advance.',
  keys: { r: 'rel' }, controls: [timeline({ period: 24, label: 'Strokes', format: v => (v * 12).toFixed(1) })],
  scene() {
    const s = Scene(), [ox, oy] = RT.O, H = RT.HOLD, Dp = RT.DRIVE;
    base(s, 150, 140);
    s.cyl(ox, oy, 6, 9, 6, { cls: 'mt' });
    const hx = ox + H.pv[0], hy = oy + H.pv[1];
    s.cyl(hx, hy, 6, 5, 6, { cls: 'mt' });
    s.raw([hx - 5, oy - 2, 12, ox - RT.ROOT, hy + 5, 18], stack(6, f => TOP(hx, hy, 12 + 6 * f), (cls, last) => `<g transform="rotate(${n3(H.ang)})"><g data-id="hp"><path class="${cls}" d="${RT.shape(H.len)}"/>${last ? '<circle class="dot" r="1.1"/>' : ''}</g></g>`), { cls: 'dk deco' });
    let wp = ''; for (let k = 0; k < RT.N; k++) wp += (k ? 'L' : 'M') + pol(RT.TIP, rad(30 * k)) + 'L' + pol(RT.ROOT, rad(30 * (k + 1)));
    rotZ(s, 'rw', ox, oy, 12, 6, RT.TIP, wp + 'Z', { cls: 'mt deco', b: [ox - RT.ROOT, oy - RT.ROOT, 12, ox + RT.ROOT, oy + RT.ROOT, 18],
      top: '<circle class="detail" r="20"/><circle class="detail" r="10"/>' + holes(4, 15, 2.6, TAU / 8) + '<circle class="dot" cx="22.5" cy="-2.6" r="1"/>' });
    // driving pawl hangs from the lever, so it sits inside the lever's turning group
    const inLever = body => (cls, last) => `<g data-id="lev">${body(cls, last)}</g>`;
    s.raw([ox, oy, 18, ox + 45, oy + 45, 18.5], stack(6, f => TOP(ox, oy, 12 + 6 * f), inLever((cls, last) =>
      `<g transform="translate(${n3(Dp.pv[0])} ${n3(Dp.pv[1])}) rotate(${n3(Dp.ang)})"><g data-id="dp"><path class="${cls}" d="${RT.shape(Dp.len)}"/>${last ? '<circle class="dot" r="1.1"/>' : ''}</g></g>`)), { cls: 'dk deco' });
    s.raw([ox - 9, oy - 9, 19, 142, 136, 22], stack(3, f => TOP(ox, oy, 19 + 3 * f), inLever((cls, last) =>
      `<path class="${cls}" d="M0 -9A9 9 0 0 0 0 9L44 6L62 4V3.5H84A3.5 3.5 0 0 0 84 -3.5H62V-4L44 -6Z"/>` +
      (last ? `<circle class="detail" r="5.5"/><circle class="padf" cx="${n3(Dp.pv[0])}" cy="${n3(Dp.pv[1])}" r="2.2"/><path class="detail" d="M66 -3.5V3.5M70 -3.5V3.5M74 -3.5V3.5M78 -3.5V3.5M82 -3.5V3.5M14 -5.5L42 -3.5M14 5.5L42 3.5"/>` : ''))), { cls: 'mt deco' });
    s.cyl(ox, oy, 22, 4, 3, { cls: 'mt deco', top: '<path class="lead" d="M-2.5 0H2.5"/>' });
    s.cyl(hx, hy, 18, 2.2, 1.5, { cls: 'mt deco' });
    btn(s, 'rel', 116, 14, 6, 22, 12, 'RELEASE', 2.2);
    s.text(8, 126, 6, 'RATCHET · 12T · 30° PER STROKE', { size: 2.4 }); s.text(8, 132, 6, 'HOLDING PAWL AT LEFT · DRIVING PAWL ON LEVER', { size: 1.9 });
    return s.html();
  },
  run(ui) {
    const st = { t: 0, rel: false, off: 0, hold: 0 }, STROKES = 12;
    const where = () => { const x = STROKES * st.t, n = Math.min(Math.floor(x), STROKES - 1), q = clamp(x - n, 0, 1);
      return { n, fwd: q < 0.5, lam: -4 + 34 * (1 - Math.cos(TAU * q)) / 2 }; };
    return { ...phaseOf(st),
      press(k, down) { if (!down || k !== 'rel') return; const p = where();
        if (!st.rel) { st.rel = true; st.hold = mod(p.n + st.off, 12); }          // the wheel is left hanging on the driving pawl
        else { st.rel = false; st.off = mod(st.hold - p.n - (p.fwd ? 0 : 1), 12); } },   // the pawl drops in; counting carries on from the tooth it catches
      save: () => ({ rel: st.rel, off: st.off, hold: st.hold }),
      load(o) { if (!o) return; if (typeof o.rel === 'boolean') st.rel = o.rel; if (Number.isInteger(o.off)) st.off = clamp(o.off, 0, 11); if (Number.isInteger(o.hold)) st.hold = clamp(o.hold, 0, 11); },
      tick() {
        const p = where(), push = clamp(p.lam, 0, 30);
        const w = st.rel ? 30 * st.hold + push : 30 * (p.n + st.off) + (p.fwd ? push : 30);
        const lh = 5 * RT.ride(w / 30), ld = 5 * RT.ride((w - p.lam) / 30);        // how high each pawl point has ridden up its tooth
        ui.turn('rw', w); ui.turn('lev', 30 + p.lam);
        ui.turn('hp', st.rel ? -24 : -deg(lh / (0.88 * RT.HOLD.len))); ui.turn('dp', -deg(ld / (0.88 * RT.DRIVE.len)));
        ui.kcls('rel', 'sel', st.rel);
        const tooth = mod(Math.floor(w / 30 + 1e-6), 12) + 1;
        const state = st.rel ? 'pawl lifted · wheel follows the lever' : p.fwd ? (p.lam < 0 ? 'taking up' : 'driving') : `returning · held · drive pawl up ${ld.toFixed(1)} mm`;
        return `lever ${sg(p.lam)}° · wheel ${mod(w, 360).toFixed(1)}° · tooth ${tooth}/12 · ${state}`;
      } };
  },
});
})();
