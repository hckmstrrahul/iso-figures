'use strict';
/* Nine office machines that produce something when operated: typed lines, a total, a dialled number, a printed tape.
   Lengths are millimetres at believable real sizes, drawn from memory rather than from maker's drawings.
   Every sound is synthesised through the Sound module in iso.js. */
(() => {
category('desk', 'Desk machines', { sound: true });

// ---- sound: each call is safe when the browser has no audio, and nothing sounds from tick() before a first press ----
let woke = false;
const ctx = () => { try { const c = Sound.get(); if (c) woke = true; return c; } catch (e) { return null; } };
const tone = o => { try { if (ctx()) Sound.tone(o); } catch (e) { /* silent machine */ } };
const noise = o => { try { if (ctx()) Sound.noise(o); } catch (e) { /* silent machine */ } };
const later = dt => { const c = ctx(); return (c ? c.currentTime : 0) + dt; };
const clack = (g = 0.3) => { noise({ type: 'bandpass', f: 2400, q: 1.2, d: 0.035, g }); tone({ f: 160, to: 70, d: 0.05, g: g * 0.8, type: 'triangle' }); };
const click = (g = 0.16) => noise({ type: 'bandpass', f: 3600, q: 2, d: 0.018, g });
const thunk = (g = 0.5) => { tone({ f: 110, to: 45, d: 0.14, g }); noise({ type: 'lowpass', f: 500, d: 0.09, g: g * 0.6 }); };
const ding = (f = 2093, g = 0.22) => { tone({ f, d: 1.4, g }); tone({ f: f * 2.76, d: 0.5, g: g * 0.3 }); };
const beep = (f = 1000, d = 0.1, g = 0.14) => tone({ f, d, g, type: 'square' });
const ratchet = (n, gap = 0.03, f = 3200, g = 0.2, t0 = 0) => { const t = later(t0); for (let i = 0; i < n; i++) noise({ t: t + i * gap + 0.001, type: 'bandpass', f, q: 3, d: 0.014, g }); };

// ---- drawing helpers ----
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ease = p => p * p * (3 - 2 * p);
const NBSP = '\u00a0';                                               // SVG text collapses runs of ordinary spaces
// a key cap with its legend; the legend stays when labels are hidden
const cap = (s, k, x, y, z, w, d, h, label, o = {}) => { const fs = o.size || 3.2;
  return s.box(x, y, z, w, d, h, { k, cls: o.cls || 'mt', r: o.r == null ? 1.5 : o.r,
    top: (label ? T(w / 2, d / 2 + fs * 0.36, esc(label), { anchor: 'middle', size: fs, cls: 'mark' }) : '') + (o.top || '') }); };
const hl = (x, y, w, h, n, cls = 'detail') => { let d = ''; for (let i = 0; i < n; i++) d += `M${n3(x)} ${n3(y + h * (i + 0.5) / n)}h${n3(w)}`; return `<path class="${cls}" d="${d}"/>`; };
const vl = (x, y, w, h, n, cls = 'detail') => { let d = ''; for (let i = 0; i < n; i++) d += `M${n3(x + w * (i + 0.5) / n)} ${n3(y)}v${n3(h)}`; return `<path class="${cls}" d="${d}"/>`; };
const rays = (cx, cy, r0, r1, n, a0 = 0, a1 = 360, cls = 'detail') => { let d = '';
  for (let i = 0; i < n; i++) { const a = (a0 + (a1 - a0) * (i + 0.5) / n) * Math.PI / 180, c = Math.cos(a), q = Math.sin(a);
    d += `M${n3(cx + r0 * c)} ${n3(cy + r0 * q)}L${n3(cx + r1 * c)} ${n3(cy + r1 * q)}`; }
  return `<path class="${cls}" d="${d}"/>`; };
const circ = (cx, cy, r) => `M${n3(cx + r)} ${n3(cy)}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0Z`;
const screws = pts => pts.map(([x, y]) => `<circle class="padf" cx="${x}" cy="${y}" r="1.6"/><path class="lead" d="M${x - 1.1} ${y}h2.2"/>`).join('');
const feet = (s, pts, r = 7, h = 3) => pts.forEach(([x, y]) => s.cyl(x, y, -h, r, h, { cls: 'dk deco' }));
// a lead lying on the desk: start, then pairs of (bend, point). It never takes a tap.
const cord = (s, pts, o = {}) => { const f = p => P(...p).map(n3).join(' '); let d = `M${f(pts[0])}`;
  for (let i = 1; i + 1 < pts.length; i += 2) d += `Q${f(pts[i])} ${f(pts[i + 1])}`;
  const lo = i => Math.min(...pts.map(p => p[i])), hi = i => Math.max(...pts.map(p => p[i]));
  s.raw([lo(0), lo(1), lo(2), hi(0), hi(1), hi(2)], `<path class="wire" d="${d}"/>`, { cls: 'deco', id: o.id }); };
// a curly lead: the same start/bend/point list as cord(), wound into a helix round its centre line. It never takes a tap.
const coil = (s, pts, o = {}) => { const r = o.r || 2.4, pitch = o.pitch || 2.6, line = [pts[0]];
  for (let i = 1; i + 1 < pts.length; i += 2) for (let j = 1; j <= 24; j++) { const t = j / 24, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    line.push([0, 1, 2].map(k => a * pts[i - 1][k] + b * pts[i][k] + c * pts[i + 1][k])); }
  const sub = (p, q) => p.map((v, k) => v - q[k]), len = v => Math.hypot(...v) || 1, unit = v => v.map(x => x / len(v));
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  let d = '', run = 0;
  for (let i = 1; i < line.length; i++) { const seg = sub(line[i], line[i - 1]), L = len(seg), tg = unit(seg);
    let n1 = cross(tg, [0, 0, 1]); if (len(n1) < 0.2) n1 = cross(tg, [1, 0, 0]); n1 = unit(n1); const n2 = cross(tg, n1);
    const steps = Math.max(1, Math.ceil(L / 0.45));
    for (let j = i === 1 ? 0 : 1; j <= steps; j++) { const f = j / steps, th = (run + L * f) / pitch * 2 * Math.PI, cs = Math.cos(th) * r, sn = Math.sin(th) * r;
      const p = line[i - 1].map((v, k) => v + seg[k] * f + n1[k] * cs + n2[k] * sn);
      d += (d ? 'L' : 'M') + P(...p).map(n3).join(' '); }
    run += L; }
  const lo = k => Math.min(...pts.map(p => p[k])) - r, hi = k => Math.max(...pts.map(p => p[k])) + r;
  s.raw([lo(0), lo(1), lo(2), hi(0), hi(1), hi(2)], `<path class="wire" d="${d}"/>`, { cls: 'deco', id: o.id }); };
// a flat polygon through 3D points, for faces that are neither level nor upright
const poly = (pts, cls = 'face') => `<path class="${cls}" d="M${pts.map(p => P(...p).map(n3).join(' ')).join('L')}Z"/>`;
const digitKeys = (pre, more) => { const m = { o: pre + 0 }; for (let i = 1; i <= 9; i++) m[i] = pre + i; return Object.assign(m, more); };
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'], MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const hms = sec => `${two(Math.floor(sec / 3600))}:${two(Math.floor(sec / 60) % 60)}:${two(sec % 60)}`;

// ─────────────────────────────── 1 · typewriter ───────────────────────────────
// The print point stays put at the middle of the machine; the carriage carries the paper past it, one pitch per letter.
const TW = { COLS: 36, ROWS: 8, PITCH: 3.9, HOME: 75, KEYS: ['1234567890', 'qwertyuiop', 'asdfghjkl;', 'zxcvbnm,.?'], X0: [44, 52, 58, 68], TOP: [54, 45, 36, 27] };
const PRINTABLE = /^[\x20-\x7e\u00a1-\ud7ff\ue000-\ufffd]$/;        // one visible character; no control codes, no half surrogates
BOARDS.push({
  cat: 'desk', slug: 'typewriter', short: 'Typewriter', name: 'Portable typewriter', typing: true, pad: [24, 12, 24, 12],
  hint: 'Click the machine, then type · Enter returns the carriage',
  aria: 'Isometric manual typewriter with four rows of round keys, a space bar, a carriage with platen and a sheet of paper. Typed letters appear on the paper while the carriage steps along; a bell rings near the right margin and Enter returns the carriage.',
  note: 'Click the figure and type on your own keyboard, or press the round keys. Each letter steps the carriage one pitch to the left; six columns before the margin the bell rings, and at the margin the keys lock until you return the carriage with <kbd>Enter</kbd> or the lever on its left end. <kbd>Backspace</kbd> takes a letter back, SHIFT locks capitals for the drawn keys, and SHEET winds in fresh paper. The page holds 36 columns and shows the last eight lines.',
  scene() {
    const s = Scene(), W = 320;
    feet(s, [[26, 26], [294, 26], [26, 274], [294, 274]], 9, 4);
    s.box(0, 0, 0, W, 300, 22, { r: 8, front: T(160, 14, 'PORTABLE · PICA · 36 COLUMNS', { anchor: 'middle', size: 4.2 }), side: hl(20, 5, 260, 12, 3) });
    // housing with the type basket: a fan of type bars in a half-round well, and the ribbon running between two spools
    s.box(0, 20, 22, W, 130, 50, { r: 4,
      top: '<path class="slot" d="M100 128A60 60 0 0 1 220 128Z"/>' + rays(160, 128, 16, 55, 26, 180, 360, 'lead') + '<path class="detail" d="M124 128A36 36 0 0 1 196 128"/>' + screws([[10, 122], [310, 122]]),
      front: T(160, 13, 'DESK TYPEWRITER', { anchor: 'middle', size: 6 }), side: hl(14, 10, 100, 30, 5) });
    [70, 250].forEach(x => s.cyl(x, 105, 72, 22, 6, { cls: 'dk deco', top: '<circle class="detail" r="17"/><circle class="padf" r="6"/>' + rays(0, 0, 7, 16, 3, 0, 360, 'lead') }));
    s.box(150, 65.5, 82, 20, 1.5, 28, { cls: 'mt deco' });                                          // type guide at the print point
    // the segment: a raised half ring with a slot for every type bar, and the ribbon threaded from spool to spool past the guide
    s.extrude(99, 87, 72, 122, 61, 3, 'M0 61A61 61 0 0 1 122 61H117A56 56 0 0 0 5 61Z', { cls: 'mt deco', top: rays(61, 61, 56.5, 60.5, 26, 180, 360, 'lead') });
    s.raw([86, 72, 78, 234, 97, 78], topSvg(0, 0, 78, '<path class="slot" d="M86 90L150 74H170L234 90L230 96L170 80H150L90 96Z"/><path class="detail" d="M88 93L150 77H170L232 93"/>'), { cls: 'deco' });
    // carriage: rail with its scale, platen and knobs, the sheet, and the return lever. All of it travels.
    const knurl = rays(0, 0, 11, 16.5, 24, 0, 360, 'lead') + '<circle class="detail" r="6"/>';
    let scale = vl(12, 2, 316, 5, 54, 'lead');
    for (let i = 0; i <= 50; i += 5) scale += T(12 + 316 * (i + 0.5) / 54, 9.4, String(i), { anchor: 'middle', size: 2.2 });
    s.box(-10, 28, 72, 340, 44, 10, { id: 'car', cls: 'mt', r: 2, front: scale, top: '<path class="detail" d="M4 36H336"/>' });
    [30, 268].forEach(x => s.box(x, 64, 82, 6, 7, 5, { id: 'car', cls: 'mt deco', r: 1, top: '<path class="lead" d="M3 1V6"/>' }));   // margin stops
    s.box(-4, 34, 82, 12, 8, 3, { id: 'car', cls: 'mt deco', r: 1, top: T(3, 6, '1', { size: 2.4, anchor: 'middle' }) + T(9, 6, '2', { size: 2.4, anchor: 'middle' }) });   // line-space selector
    // paper table behind the sheet with its edge guide, and the paper bail with two rollers holding the sheet to the platen
    s.box(30, 28, 99, 260, 4, 60, { id: 'car', cls: 'mt deco', r: 3, front: hl(6, 8, 248, 44, 4) });
    s.box(47, 32, 99, 7, 2.4, 44, { id: 'car', cls: 'mt deco', r: 1 });
    s.cylX(50, 99, -14, 17, 19, { id: 'car', cls: 'mt', cap: knurl });
    s.cylX(50, 99, 5, 14, 310, { id: 'car', cls: 'dk' });
    s.cylX(50, 99, 315, 17, 19, { id: 'car', cls: 'mt', cap: knurl });
    s.cylX(61, 111, 20, 1.2, 280, { id: 'car', cls: 'mt deco' });
    [100, 208].forEach(x => s.cylX(61, 111, x, 3, 12, { id: 'car', cls: 'dk deco', wall: '<path class="detail" d="M0 2V10"/>' }));
    let lines = '<path class="detail" d="M24 6V124"/>';
    for (let i = 0; i < TW.ROWS; i++) lines += T(30, 117 - i * 11, '', { cls: 'ot', id: 'ln' + i, size: 6.5 });
    s.box(55, 34, 99, 210, 0.6, 130, { id: 'car', cls: 'lt', front: lines });
    s.raw([-24, 58, 84, -14, 114, 88], `<g data-id="car">${boxSvg(-24, 58, 84, 10, 56, 4, 2, { top: '<rect class="hit" x="-6" y="-4" width="22" height="64"/><circle class="detail" cx="5" cy="50" r="3"/><circle class="detail" cx="5" cy="6" r="2"/>' + hl(2, 30, 6, 14, 4) })}</g>`, { k: 'ret', cls: 'mt' });
    // key bank: four stepped tiers, round caps, a few wide keys and the space bar
    TW.KEYS.forEach((row, r) => { const zt = TW.TOP[r], y = 168 + r * 24;
      s.box(20, y, 22, 280, 24, zt - 22, { r: 1.5, front: vl(8, 1, 264, Math.min(7, zt - 24), 40) });
      [...row].forEach((ch, i) => s.cyl(TW.X0[r] + i * 21, y + 12, zt, 7.6, 5, { k: 'c' + ch.charCodeAt(0), cls: 'mt',
        top: '<circle class="detail" r="6"/>' + T(0, 1.7, esc(ch.toUpperCase()), { anchor: 'middle', size: 4.8, cls: 'mark' }) })); });
    cap(s, 'bs', 246, 172, 54, 50, 16, 5, 'BACK', { size: 4 });
    cap(s, 'sheet', 262, 220, 36, 34, 16, 5, 'SHEET', { size: 3.6 });
    cap(s, 'shf', 24, 244, 27, 32, 16, 5, 'SHIFT', { size: 3.6 });
    cap(s, 'sp', 80, 270, 22, 160, 18, 5, '', { r: 3 });
    return s.html();
  },
  run(ui) {
    const { COLS, ROWS, PITCH, HOME } = TW, drawn = new Set(TW.KEYS.join('').split('').map(c => 'c' + c.charCodeAt(0)));
    const st = { lines: [''], row: 1, n: 0, shift: false, note: '', from: HOME, to: HOME, at: -1e9, dur: 100, fk: null, fu: 0 };
    const cur = () => st.lines[st.lines.length - 1];
    const pos = now => { const p = clamp((now - st.at) / st.dur, 0, 1); return st.from + (st.to - st.from) * ease(p); };
    const slide = dur => { const now = performance.now(); st.from = pos(now); st.to = HOME - cur().length * PITCH; st.at = now; st.dur = dur; };
    const type = ch => { const l = cur();
      if (l.length >= COLS) { thunk(0.25); st.note = 'margin · return the carriage'; return; }
      st.lines[st.lines.length - 1] = l + ch; st.n++; st.note = ''; clack();
      if (l.length + 1 === COLS - 6) { ding(); st.note = 'bell'; }
      slide(90); };
    const back = () => { const l = cur(); if (!l.length) return; st.lines[st.lines.length - 1] = l.slice(0, -1); st.n = Math.max(0, st.n - 1); st.note = ''; click(0.25); slide(90); };
    const ret = () => { st.lines.push(''); if (st.lines.length > ROWS) st.lines.shift(); st.row++; st.note = 'return'; ratchet(14, 0.02, 2600, 0.14); tone({ f: 120, to: 50, d: 0.14, g: 0.4, t: later(0.3) }); slide(330); };
    const sheet = () => { st.lines = ['']; st.row = 1; st.n = 0; st.note = 'fresh sheet'; ratchet(20, 0.025, 1800, 0.12); slide(330); };
    const flash = k => { if (st.fk && st.fk !== k) ui.kcls(st.fk, 'down', false); st.fk = k; st.fu = performance.now() + 110; };   // a typed letter dips its drawn key
    const paint = now => { const dx = pos(now); ui.move('car', dx, 0, 0);
      if (st.fk) { const on = now < st.fu; ui.kcls(st.fk, 'down', on); if (!on) st.fk = null; } };
    const clean = v => [...v].filter(ch => PRINTABLE.test(ch)).slice(0, COLS).join('');
    return {
      key(k) {
        if (k === 'Enter') ret();
        else if (k === 'Backspace') back();
        else if (typeof k === 'string' && k.length === 1 && PRINTABLE.test(k)) { type(k); const id = k === ' ' ? 'sp' : 'c' + k.toLowerCase().charCodeAt(0); if (id === 'sp' || drawn.has(id)) flash(id); }
        else return false;
        return true;
      },
      press(k, down) {
        if (!down) return;
        if (k === 'ret') ret(); else if (k === 'bs') back(); else if (k === 'sheet') sheet(); else if (k === 'sp') type(' ');
        else if (k === 'shf') { st.shift = !st.shift; click(); }
        else if (drawn.has(k)) { const ch = String.fromCharCode(+k.slice(1)); type(st.shift ? ch.toUpperCase() : ch); }
      },
      save: () => ({ l: st.lines, r: st.row, n: st.n, s: st.shift }),
      load(o) {
        if (Array.isArray(o.l)) { const l = o.l.filter(v => typeof v === 'string').slice(-ROWS).map(clean); st.lines = l.length ? l : ['']; }
        if (Number.isInteger(o.r)) st.row = clamp(o.r, 1, 99999);
        if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 999999);
        if (typeof o.s === 'boolean') st.shift = o.s;
        st.from = st.to = HOME - cur().length * PITCH; st.at = -1e9; st.note = '';
      },
      frame() { paint(performance.now()); },
      tick() {
        paint(performance.now()); ui.kcls('shf', 'sel', st.shift);
        for (let i = 0; i < ROWS; i++) ui.txt('ln' + i, (st.lines[st.lines.length - 1 - i] || '').replace(/ /g, NBSP));
        return `line ${st.row} · col ${cur().length}/${COLS} · ${st.n} char${st.n === 1 ? '' : 's'}${st.shift ? ' · caps' : ''}${st.note ? ' · ' + st.note : ''}`;
      },
    };
  },
});

// ─────────────────────────────── 2 · cash register ───────────────────────────────
// The till is drawn pulled out and pushed back by the firmware, so the plate is framed with room for it.
const TILL = { TRAVEL: 150, SLICE: 25, MAX: 9999999 };
const money = c => (c / 100).toFixed(2);
BOARDS.push({
  cat: 'desk', slug: 'register', short: 'Register', name: 'Cash register',
  hint: 'Key a price · ITEM · TOTAL opens the drawer',
  aria: 'Isometric cash register with a number pad, six function keys, an amount display, a receipt and a cash drawer. Keyed prices are entered as items, the total is shown, and the drawer slides open with a bell.',
  note: 'Prices are keyed in cents, so <kbd>1</kbd> <kbd>2</kbd> <kbd>5</kbd> <kbd>O</kbd> is 12.50 (the letter <kbd>O</kbd> stands in for zero). <kbd>I</kbd> or <kbd>Enter</kbd> enters the item and prints it on the receipt, <kbd>Q</kbd> turns the keyed number into a quantity for the next item, <kbd>V</kbd> voids the last item, <kbd>C</kbd> clears the entry, <kbd>T</kbd> totals the sale and throws the drawer open, and <kbd>N</kbd> is no sale. Push the drawer front to shut it.',
  keys: digitKeys('d', { enter: 'item', i: 'item', t: 'total', c: 'clr', v: 'void', q: 'qty', n: 'ns' }),
  scene() {
    const s = Scene(), { TRAVEL, SLICE } = TILL;
    feet(s, [[30, 30], [370, 30], [30, 390], [370, 390]], 10, 4);
    cord(s, [[200, 0, 20], [200, -40, 0], [150, -70, 0], [90, -100, 0], [40, -90, 0]]);
    s.box(0, 0, 0, 400, 420, 100, { r: 4, front: '<rect class="slot" x="8" y="8" width="384" height="84" rx="3"/>',
      side: '<rect class="detail" x="14" y="12" width="392" height="76" rx="3"/>' + hl(40, 30, 120, 40, 5) + '<circle class="padf" cx="380" cy="50" r="6"/><path class="lead" d="M380 46v8"/>' });
    // the till in slices, far to near; each appears once it has cleared the case
    for (let i = 0; i < TRAVEL / SLICE; i++) { let top = '';
      for (let c = 0; c < 5; c++) { const x = c * 73.6; top += (c ? `<path class="lead" d="M${n3(x)} 0v${SLICE}"/>` : '') +
        (i >= 4 ? `<circle class="padf" cx="${n3(x + 36.8)}" cy="12.5" r="9"/><circle class="detail" cx="${n3(x + 36.8)}" cy="12.5" r="5"/>` : `<rect class="detail" x="${n3(x + 9)}" y="3" width="56" height="19" rx="1"/>`); }
      s.box(16, 420 + i * SLICE, 14, 368, SLICE, 58, { id: 'tr' + i, cls: 'dk', top }); }
    s.raw([10, 420 + TRAVEL, 10, 390, 426 + TRAVEL, 92], `<g data-id="drw">${boxSvg(10, 420 + TRAVEL, 10, 380, 6, 82, 2,
      { front: '<rect class="detail" x="8" y="8" width="364" height="66" rx="3"/><rect class="slot" x="150" y="30" width="80" height="14" rx="7"/><circle class="padf" cx="330" cy="38" r="5"/><path class="lead" d="M330 35v6"/>' })}</g>`, { k: 'drw' });
    // key deck, and behind it the tower with the display and the receipt printer
    s.box(20, 180, 100, 360, 220, 30, { r: 3, top: '<rect class="detail" x="18" y="12" width="132" height="174" rx="3"/><rect class="detail" x="170" y="12" width="164" height="174" rx="3"/>',
      front: T(180, 19, 'ELECTRONIC CASH REGISTER', { anchor: 'middle', size: 7 }), side: hl(20, 8, 180, 14, 3) });
    s.box(20, 20, 100, 360, 160, 110, { r: 4,
      front: '<rect class="glass" x="120" y="10" width="224" height="58" rx="3"/>' + T(336, 55, '', { cls: 'ot', id: 'disp', size: 34, anchor: 'end' }) + T(16, 24, 'AMOUNT', { size: 6 }) + T(16, 46, '', { cls: 'ot', id: 'mode', size: 8 }) + '<path class="detail" d="M12 30h96"/>',
      top: '<rect class="slot" x="36" y="34" width="100" height="8" rx="2"/>' + T(40, 60, 'RECEIPT', { size: 5 }) + T(300, 104, 'REG · X · Z', { anchor: 'middle', size: 4.5 }) + hl(170, 20, 90, 30, 5) + screws([[10, 150], [350, 150]]),
      side: hl(30, 20, 100, 50, 8) });
    let slip = '<path class="detail" d="M6 62h80"/>';
    for (let i = 0; i < 4; i++) slip += T(86, 56 - i * 13, '', { cls: 'ot', id: 'rc' + i, size: 8, anchor: 'end' });
    s.box(60, 57, 210, 92, 0.6, 62, { cls: 'lt deco', front: slip });
    s.cyl(320, 100, 210, 12, 5, { cls: 'mt deco', top: '<rect class="slot" x="-1.2" y="-7" width="2.4" height="14" rx="1"/>' });
    [[7, 8, 9], [4, 5, 6], [1, 2, 3]].forEach((row, r) => row.forEach((n, c) => cap(s, 'd' + n, 44 + c * 42, 198 + r * 42, 130, 36, 36, 9, String(n), { size: 11 })));
    cap(s, 'd0', 44, 324, 130, 78, 36, 9, '0', { size: 11 }); cap(s, 'dd', 128, 324, 130, 36, 36, 9, '00', { size: 9 });
    cap(s, 'clr', 196, 198, 130, 72, 36, 9, 'CLR', { size: 7 }); cap(s, 'void', 276, 198, 130, 72, 36, 9, 'VOID', { size: 7 });
    cap(s, 'qty', 196, 240, 130, 72, 36, 9, 'QTY ×', { size: 7 }); cap(s, 'ns', 276, 240, 130, 72, 36, 9, 'NO SALE', { size: 5.6 });
    cap(s, 'item', 196, 282, 130, 152, 36, 9, 'ITEM', { size: 9 }); cap(s, 'total', 196, 324, 130, 152, 36, 9, 'TOTAL', { size: 9, cls: 'lt' });
    return s.html();
  },
  run(ui) {
    const { TRAVEL, SLICE, MAX } = TILL;
    const st = { entry: 0, qty: 1, items: [], done: false, open: false, from: 0, at: -1e9, note: '' };
    const sum = () => st.items.reduce((a, b) => a + b, 0);
    const travel = now => { const to = st.open ? TRAVEL : 0; return st.from + (to - st.from) * ease(clamp((now - st.at) / 260, 0, 1)); };
    const drawer = (open, now) => { if (st.open === open) return; st.from = travel(now); st.open = open; st.at = now; if (open) { ding(1568, 0.3); thunk(0.35); } else thunk(0.45); };
    const fresh = now => { if (!st.done) return; st.items = []; st.done = false; st.qty = 1; st.entry = 0; drawer(false, now); };
    const refuse = why => { st.note = why; beep(220, 0.18); };
    const enter = () => { const amt = st.entry * st.qty;
      if (!st.entry) return refuse('key a price first'), false;
      if (st.items.length >= 20 || amt > MAX || sum() + amt > MAX) return refuse('too much for one sale'), false;
      st.items.push(amt); st.entry = 0; st.qty = 1; beep(1200, 0.06); ratchet(5, 0.014, 1800, 0.1); return true; };
    const paint = now => { const p = travel(now);
      ui.move('drw', 0, p - TRAVEL, 0);
      for (let i = 0; i < TRAVEL / SLICE; i++) { ui.move('tr' + i, 0, p - TRAVEL, 0); ui.attr('tr' + i, 'visibility', i * SLICE >= TRAVEL - p - 0.01 ? 'visible' : 'hidden'); } };
    return {
      press(k, down, now) {
        if (!down) return;
        st.note = '';
        if (/^d\d$/.test(k) || k === 'dd') { fresh(now); const v = k === 'dd' ? st.entry * 100 : st.entry * 10 + +k[1]; if (v <= MAX) st.entry = v; click(0.25); }
        else if (k === 'clr') { fresh(now); st.entry = 0; st.qty = 1; click(0.25); }
        else if (k === 'qty') { fresh(now); if (st.entry >= 1 && st.entry <= 99) { st.qty = st.entry; st.entry = 0; click(0.25); } else refuse('quantity is 1 to 99'); }
        else if (k === 'item') { fresh(now); enter(); }
        else if (k === 'void') { if (!st.done && st.items.length) { st.items.pop(); beep(500, 0.12); } else refuse('nothing to void'); }
        else if (k === 'total') { if (st.done) return refuse('sale is closed');
          if (st.entry && !enter()) return;
          if (!st.items.length) return refuse('no items');
          st.done = true; ratchet(9, 0.014, 1800, 0.1); drawer(true, now); }
        else if (k === 'ns') drawer(!st.open, now);
        else if (k === 'drw') drawer(!st.open, now);
      },
      save: () => ({ e: st.entry, q: st.qty, i: st.items, d: st.done, o: st.open }),
      load(o) {
        if (Number.isInteger(o.e)) st.entry = clamp(o.e, 0, MAX);
        if (Number.isInteger(o.q)) st.qty = clamp(o.q, 1, 99);
        if (Array.isArray(o.i)) { st.items = []; let t = 0; for (const v of o.i.slice(0, 20)) if (Number.isInteger(v) && v >= 1 && v <= MAX && t + v <= MAX) { st.items.push(v); t += v; } }
        if (typeof o.d === 'boolean') st.done = o.d && st.items.length > 0;
        if (typeof o.o === 'boolean') st.open = o.o;
        st.from = st.open ? TRAVEL : 0; st.at = -1e9; st.note = '';
      },
      frame() { paint(performance.now()); },
      tick(now) {
        paint(now);
        const total = sum(), shown = money(st.entry ? st.entry : total), n = st.items.length;
        const mode = st.done ? 'total' : st.entry ? (st.qty > 1 ? `${st.qty} x` : 'entry') : st.qty > 1 ? `${st.qty} x` : n ? 'subtotal' : 'ready';
        ui.txt('disp', shown); ui.txt('mode', mode.toUpperCase());
        const rows = st.items.map(money); if (st.done) rows.push('TL' + NBSP + money(total));
        for (let i = 0; i < 4; i++) ui.txt('rc' + i, rows[rows.length - 1 - i] || '');
        ui.kcls('total', 'sel', st.done);
        return `${mode} · ${shown} · ${n} item${n === 1 ? '' : 's'} · drawer ${st.open ? 'open' : 'shut'}${st.note ? ' · ' + st.note : ''}`;
      },
    };
  },
});

// ─────────────────────────────── 3 · rotary telephone ───────────────────────────────
// Finger wheel angles are in the dial's own plane, clockwise from the right: the stop sits at 30°, hole 1 at -30°, each next hole 30° further round.
const DIAL = { CX: 110, CY: 152, R: 30, holeAt: n => -30 * n * Math.PI / 180, sweep: n => 30 * n + 18 };
BOARDS.push({
  cat: 'desk', slug: 'rotary', short: 'Rotary phone', name: 'Rotary telephone', pad: [0, 44, 0, 0],
  hint: 'Click a finger hole · the wheel winds and clicks back',
  aria: 'Isometric rotary dial telephone with a handset on its cradle and a notepad beside it. Clicking a finger hole winds the dial round to the stop, it returns with one click per pulse, and the digit is added to the number on the pad.',
  note: 'Click a finger hole, or press <kbd>1</kbd> to <kbd>9</kbd> and the letter <kbd>O</kbd> for zero: the wheel is drawn round to the finger stop, then runs back sending one pulse per count, ten for zero. The number builds up on the pad. Lift the handset (<kbd>H</kbd>) for a dial tone; seven digits with the handset up start the ringing tone, and putting it down ends the call and clears the number. Tapping the pad (<kbd>C</kbd>) tears the sheet off.',
  keys: digitKeys('h', { h: 'hs', c: 'pad' }),
  scene() {
    const s = Scene(), { CX, CY, R } = DIAL;
    feet(s, [[26, 26], [194, 26], [26, 204], [194, 204]], 7, 3);
    cord(s, [[110, 0, 12], [110, -30, 0], [70, -60, 0], [20, -70, 0], [-30, -50, 0]]);
    // handset lead, a curly cord drawn once for each position of the handset
    coil(s, [[6, 50, 52], [-38, 70, 20], [-30, 130, 2], [-22, 175, 2], [0, 195, 12]], { id: 'cd0' });
    coil(s, [[6, 50, 98], [-44, 60, 50], [-32, 130, 2], [-22, 175, 2], [0, 195, 12]], { id: 'cd1' });
    // body: a dark base plate, then a shell whose front and right shoulders slope down from the flat deck that carries the dial
    const BH = 40, LOW = 14, B0 = 5, SX = 200, SL = 200, XM = 216, YM = 226;
    s.box(0, 0, 0, 220, 230, B0, { cls: 'dk', r: 12, front: hl(20, 1.5, 180, 2, 1), side: hl(20, 1.5, 190, 2, 1) });
    const slope = plane([0, SL, BH], [1, 0, 0], [0, 1, -(BH - LOW) / (YM - SL)]);
    s.raw([0, 0, B0, XM, YM, BH],
      poly([[XM, 0, LOW], [XM, YM, LOW], [XM, YM, B0], [XM, 0, B0]]) + poly([[0, YM, LOW], [XM, YM, LOW], [XM, YM, B0], [0, YM, B0]]) +
      `<g transform="${SIDE(XM, YM, LOW)}">${hl(14, 2, 200, 5, 2)}</g><g transform="${FRONT(0, YM, LOW)}">${hl(14, 2, 188, 5, 2)}</g>` +
      poly([[SX, 0, BH], [SX, SL, BH], [XM, YM, LOW], [XM, 0, LOW]]) + poly([[0, SL, BH], [SX, SL, BH], [XM, YM, LOW], [0, YM, LOW]]) +
      `<g transform="${slope}">${T(104, 16, 'EXCHANGE · 555 0142', { anchor: 'middle', size: 5 })}<path class="detail" d="M60 21h88"/></g>` +
      poly([[0, 0, BH], [SX, 0, BH], [SX, SL, BH], [0, SL, BH]], 'face top') +
      topSvg(0, 0, BH, `<circle class="detail" cx="${CX}" cy="${CY}" r="48"/>` + hl(20, 96, 30, 20, 4) + hl(166, 96, 28, 20, 4) + screws([[12, 12], [188, 12], [12, 188], [188, 188]])));
    // cradle: a raised hump with two prongs and the hook-switch plungers between them
    s.extrude(50, 12, BH, 120, 64, 14, 'M16 0H104A16 16 0 0 1 120 16V48A16 16 0 0 1 104 64H16A16 16 0 0 1 0 48V16A16 16 0 0 1 16 0Z',
      { top: '<path class="detail" d="M10 52H110"/>' + screws([[60, 8]]) });
    [56, 146].forEach(x => s.box(x, 24, 54, 18, 40, 22, { cls: 'deco', r: 4, top: '<rect class="slot" x="3" y="10" width="12" height="20" rx="5"/>', front: hl(3, 4, 12, 14, 3) }));
    [100, 120].forEach(x => s.cyl(x, 44, 54, 4, 5, { cls: 'mt deco' }));
    // handset: mouthpiece and earpiece cups, each on a short neck, joined by a waisted grip. All of it lifts.
    const cupWall = (r, h, n) => { const q = n3(r / Math.SQRT2); let d = ''; for (let i = 1; i <= n; i++) d += `M${-q} ${n3(h * i / (n + 1))}H${q}`; return `<path class="detail" d="${d}"/>`; };
    s.raw([2, 22, 44, 218, 66, 92], '<g data-id="hs">' +
      cylSvg(24, 44, 44, 21, 22, '', cupWall(21, 22, 3)) + cylSvg(24, 44, 66, 13, 13) +
      cylSvg(196, 44, 46, 19, 21, '', cupWall(19, 21, 2)) + cylSvg(196, 44, 67, 12, 12) +
      extrudeSvg(14, 34, 78, 14, 'M10 0C60 0 70 4 96 4C122 4 132 0 182 0A10 10 0 0 1 182 20C132 20 122 16 96 16C70 16 60 20 10 20A10 10 0 0 1 10 0Z',
        '<path class="detail" d="M24 10H168"/><circle class="detail" cx="10" cy="10" r="5"/><circle class="detail" cx="182" cy="10" r="5"/>') + '</g>', { k: 'hs', cls: 'dk' });
    // dial: the number plate shows through the holes of the finger wheel, which is the only thing that turns
    const LET = ['', '', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PRS', 'TUV', 'WXY', 'OPER'];
    let plate = '', ring = '', holes = '';
    for (let n = 1; n <= 10; n++) { const a = DIAL.holeAt(n), x = R * Math.cos(a), y = R * Math.sin(a), c = Math.cos(a), q = Math.sin(a);
      plate += T(x, y + 3, String(n % 10), { anchor: 'middle', size: 5, cls: 'mark' }) + (LET[n] ? T(x, y - 1.6, LET[n], { anchor: 'middle', size: n === 10 ? 1.7 : 2.1, cls: 'mark' }) : '');
      ring += T(43.2 * c, 43.2 * q + 1.2, String(n % 10), { anchor: 'middle', size: 3.3, cls: 'mark' });
      holes += circ(x, y, 6.4);
      s.raw([CX + x - 6.6, CY + y - 6.6, 45.2, CX + x + 6.6, CY + y + 6.6, 45.2], topSvg(CX + x, CY + y, 45.2, '<circle class="hit" r="6.8"/>'), { k: 'h' + n % 10 }); }
    s.cyl(CX, CY, 40, 46, 5, { top: '<circle class="detail" r="45.2"/><circle class="detail" r="41"/>' + ring + plate +
      `<g data-id="wheel"><path class="padf" fill-rule="evenodd" d="${circ(0, 0, 40)}${holes}"/><circle class="face" r="17"/><circle class="detail" r="14"/>${T(0, -2, 'CITY', { anchor: 'middle', size: 3.4 })}${T(0, 4, '0142', { anchor: 'middle', size: 4 })}</g>` });
    s.band(CX, CY, 40, 46.5);
    // finger stop: a raised metal hook at 30°, standing over the wheel
    { const c = Math.cos(Math.PI / 6), q = Math.sin(Math.PI / 6), at = (r, w) => [CX + r * c - w * q, CY + r * q + w * c];
      const pts = [at(47, -2), at(47, 2), at(33, 2), at(30.5, 0), at(33, -2)], x0 = Math.min(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1]));
      s.extrude(x0, y0, 45, Math.max(...pts.map(p => p[0])) - x0, Math.max(...pts.map(p => p[1])) - y0, 3,
        'M' + pts.map(([x, y]) => `${n3(x - x0)} ${n3(y - y0)}`).join('L') + 'Z', { cls: 'mt deco' }); }
    // the pad where the dialled number is written down
    let rule = ''; for (let i = 0; i < 6; i++) rule += `M8 ${24 + i * 14}h74`;
    s.box(245, 120, 0, 90, 110, 5, { cls: 'lt', k: 'pad', r: 1, side: hl(4, 0, 102, 5, 4),
      top: '<rect class="padf" x="0" y="0" width="90" height="9"/>' + `<path class="detail" d="${rule}"/>` + T(8, 20, 'DIALLED', { size: 4 }) +
        T(45, 49, '', { cls: 'ot', id: 'num', size: 9.5, anchor: 'middle' }) + T(8, 104, '', { cls: 'ot', id: 'stat', size: 4.6 }) });
    return s.html();
  },
  run(ui) {
    const st = { num: '', off: false, hat: -1e9, dial: null, ringAt: 0, n: 0, note: '' };
    let hum = null;                                                  // dial tone: two steady oscillators while the line is open and nothing is dialled
    const humOff = () => { if (!hum) return; try { hum.os.forEach(o => o.stop()); hum.g.disconnect(); } catch (e) { /* already gone */ } hum = null; };
    const humOn = () => { if (hum) return; const c = ctx(), out = c && Sound.out(); if (!out) return;
      try { const g = c.createGain(); g.gain.value = 0.05; const os = [350, 440].map(f => { const o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); return o; }); g.connect(out); hum = { g, os }; } catch (e) { hum = null; } };
    const angle = now => { const d = st.dial; if (!d) return 0;
      const sw = DIAL.sweep(d.n), wind = sw / 360 * 1000, back = d.n * 100 + 60, e = Math.max(0, now - d.at);
      if (e >= wind + back) {                                        // the wheel is home: the digit counts now
        if (st.num.length < 12) { st.num += d.n % 10; st.n++; } else st.note = 'pad is full';
        if (st.off && st.num.length === 7) st.ringAt = now + 900;
        st.dial = null; return 0; }
      return e < wind ? sw * e / wind : sw * (1 - (e - wind) / back); };
    const paint = now => { ui.turn('wheel', angle(now), 0, 0);
      const p = ease(clamp((now - st.hat) / 180, 0, 1)); ui.move('hs', 0, 0, 46 * (st.off ? p : 1 - p)); };
    const status = () => !st.off ? 'on hook' : st.num.length >= 7 ? 'ringing' : st.num || st.dial ? 'dialling' : 'dial tone';
    return {
      press(k, down, now) {
        if (!down) return;
        st.note = '';
        if (k === 'hs') { st.off = !st.off; st.hat = now; click(0.3);
          if (st.off) { if (!st.num && !st.dial) humOn(); if (st.num.length >= 7) st.ringAt = now + 900; }
          else { humOff(); thunk(0.25); st.num = ''; st.ringAt = 0; } }
        else if (k === 'pad') { st.num = ''; st.ringAt = 0; noise({ type: 'highpass', f: 2500, d: 0.16, g: 0.2 }); }
        else if (/^h\d$/.test(k)) {
          if (st.dial) { st.note = 'wheel is turning'; return; }
          const n = +k[1] || 10, wind = DIAL.sweep(n) / 360;
          st.dial = { n, at: now }; humOff();
          ratchet(Math.round(DIAL.sweep(n) / 20), wind / Math.round(DIAL.sweep(n) / 20), 5200, 0.05);     // faint ratchet on the way round
          ratchet(n, 0.1, 2200, 0.3, wind + 0.05);                                                         // one loud click per pulse on the way back
        }
      },
      save: () => ({ n: st.num, o: st.off }),
      load(o) {
        if (typeof o.n === 'string' && /^\d{0,12}$/.test(o.n)) st.num = o.n;
        if (typeof o.o === 'boolean') st.off = o.o;
        st.dial = null; st.hat = -1e9; st.ringAt = st.off && st.num.length >= 7 ? 1 : 0; st.note = '';
      },
      stop() { humOff(); },
      frame() { paint(performance.now()); },
      tick(now) {
        paint(now);
        const tone1 = st.off && !st.num && !st.dial;
        if (tone1 && !hum && woke) humOn(); else if (!tone1 && hum) humOff();
        if (st.off && st.num.length >= 7 && st.ringAt && now >= st.ringAt && !st.dial) {   // ringing tone, timed from a stored moment
          if (woke) { tone({ f: 440, a: 0.03, d: 1.6, g: 0.07 }); tone({ f: 480, a: 0.03, d: 1.6, g: 0.07 }); }
          st.ringAt = now + 5000; }
        ui.attr('cd0', 'visibility', st.off ? 'hidden' : 'visible'); ui.attr('cd1', 'visibility', st.off ? 'visible' : 'hidden');
        const shown = st.num.length > 3 && st.num.length <= 7 ? st.num.slice(0, 3) + NBSP + st.num.slice(3) : st.num;
        ui.txt('num', shown); ui.txt('stat', status().toUpperCase());
        return `${status()} · ${st.num || 'no number'} · ${st.n} digit${st.n === 1 ? '' : 's'} dialled${st.note ? ' · ' + st.note : ''}`;
      },
    };
  },
});

// ─────────────────────────────── 4 · printing calculator ───────────────────────────────
const CALC = { SYM: { add: '+', sub: '−', mul: '×', div: '÷' }, ROWS: 7,
  fmt: v => { if (!isFinite(v)) return 'error'; let t = String(+v.toPrecision(10)); if (t.length > 13) t = v.toExponential(6); return t; } };
BOARDS.push({
  cat: 'desk', slug: 'addcalc', short: 'Print calc', name: 'Printing calculator',
  hint: 'Key a sum · every line lands on the tape',
  aria: 'Isometric desktop printing calculator with a number pad, operator keys, a display and a paper roll. Each number entered with an operator is printed as a line on the paper tape, and equals prints the result.',
  note: 'Digits are <kbd>1</kbd> to <kbd>9</kbd> with the letter <kbd>O</kbd> for zero, and <kbd>.</kbd> for the point. The operators are <kbd>P</kbd> plus, <kbd>M</kbd> minus, <kbd>X</kbd> times and <kbd>/</kbd> divide; <kbd>Enter</kbd> is equals, <kbd>%</kbd> takes a percentage, <kbd>C</kbd> clears everything, <kbd>E</kbd> clears the entry and <kbd>F</kbd> feeds the paper. Each entry prints with its operator, results print with a star, and dividing by zero prints an error.',
  keys: digitKeys('d', { '.': 'dot', p: 'add', m: 'sub', x: 'mul', '*': 'mul', '/': 'div', enter: 'eq', '%': 'pct', c: 'c', e: 'ce', f: 'feed' }),
  scene() {
    const s = Scene();
    feet(s, [[20, 20], [180, 20], [20, 260], [180, 260]], 7, 3);
    cord(s, [[150, 0, 12], [150, -30, 0], [110, -55, 0], [60, -70, 0], [10, -55, 0]]);
    s.box(0, 0, 0, 200, 280, 30, { r: 6, front: T(100, 19, '12 DIGIT · PRINT', { anchor: 'middle', size: 5 }), side: hl(20, 6, 150, 18, 3) + '<rect class="slot" x="230" y="9" width="16" height="9" rx="1.5"/>',
      top: '<rect class="detail" x="16" y="136" width="168" height="138" rx="4"/>' });
    // printer: roll on its arms, the tape rising past a tear bar
    s.box(0, 0, 30, 200, 90, 35, { r: 4, top: '<rect class="slot" x="56" y="58" width="88" height="6" rx="1.5"/>' + hl(8, 10, 34, 40, 6) + hl(158, 10, 34, 40, 6) + screws([[8, 82], [192, 82]]),
      front: hl(20, 8, 160, 18, 3), side: hl(14, 8, 62, 20, 4) });
    s.box(50, 22, 65, 6, 16, 26, { cls: 'deco', r: 1 });
    s.cylX(30, 87, 58, 22, 84, { cls: 'lt deco', cap: '<circle class="detail" r="15"/><circle class="detail" r="9"/><circle class="slot" r="5"/>' });
    s.box(144, 22, 65, 6, 16, 26, { cls: 'deco', r: 1 });
    let tape = '';
    for (let i = 0; i < CALC.ROWS; i++) tape += T(74, 84 - i * 11, '', { cls: 'ot', id: 'tp' + i, size: 7, anchor: 'end' });
    s.box(60, 62, 65, 80, 0.5, 92, { cls: 'lt deco', front: tape });
    s.box(54, 64, 65, 92, 5, 5, { cls: 'mt deco', top: vl(2, 0, 88, 5, 30, 'lead') });
    // display step and the key field
    s.box(0, 90, 30, 200, 40, 20, { r: 3, top: '<rect class="glass" x="8" y="7" width="146" height="26" rx="2"/>' + T(149, 27, '', { cls: 'ot', id: 'disp', size: 13.5, anchor: 'end' }) + T(12, 16, '', { cls: 'ot', id: 'opi', size: 6 }),
      front: hl(10, 5, 180, 10, 2) });
    cap(s, 'feed', 160, 98, 50, 32, 24, 4, 'FEED', { size: 4.2 });
    const K = [[['c', 'C'], ['ce', 'CE'], ['pct', '%'], ['div', '÷']], [['d7', '7'], ['d8', '8'], ['d9', '9'], ['mul', '×']], [['d4', '4'], ['d5', '5'], ['d6', '6'], ['sub', '−']], [['d1', '1'], ['d2', '2'], ['d3', '3'], ['add', '+']]];
    K.forEach((row, r) => row.forEach(([k, lab], c) => cap(s, k, 23 + c * 40, 142 + r * 26, 30, 34, 21, 8, lab, { size: k[0] === 'd' && k.length === 2 ? 8 : 6.5, cls: c === 3 || r === 0 ? 'lt' : 'mt' })));
    cap(s, 'd0', 23, 246, 30, 74, 21, 8, '0', { size: 8 }); cap(s, 'dot', 103, 246, 30, 34, 21, 8, '.', { size: 8 }); cap(s, 'eq', 143, 246, 30, 34, 21, 8, '=', { size: 8, cls: 'lt' });
    return s.html();
  },
  run(ui) {
    const { SYM, ROWS, fmt } = CALC, OPS = Object.values(SYM);
    const st = { acc: 0, op: null, entry: '', tape: [], err: false, n: 0 };
    const reset = () => { st.acc = 0; st.op = null; st.entry = ''; st.err = false; };
    const print = line => { st.tape.push(line); if (st.tape.length > ROWS) st.tape.shift(); st.n++; ratchet(7, 0.012, 1700, 0.13); noise({ type: 'lowpass', f: 900, d: 0.1, g: 0.12 }); };
    const apply = (a, op, b) => op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : b === 0 ? NaN : a / b;
    const fail = () => { st.acc = 0; st.op = null; st.entry = ''; st.err = true; print('error'); beep(200, 0.25); };
    const sound = () => isFinite(st.acc) && Math.abs(st.acc) < 1e100 || (fail(), false);
    const digit = d => { if (st.err) reset(); if (st.entry.replace(/[-.]/g, '').length >= 12) return; st.entry = st.entry === '0' ? d : st.entry + d; };
    const oper = sym => { if (st.err) reset();
      if (st.entry !== '') { const v = parseFloat(st.entry); st.acc = st.op ? apply(st.acc, st.op, v) : v; st.entry = ''; print(`${fmt(v)} ${sym}`); if (!sound()) return; }
      else if (!st.op) print(`${fmt(st.acc)} ${sym}`);
      st.op = sym; };
    const equals = () => { if (st.err) return reset();
      if (st.entry !== '') { const v = parseFloat(st.entry); if (st.op) { print(`${fmt(v)} =`); st.acc = apply(st.acc, st.op, v); } else st.acc = v; }
      else if (st.op) { print(`${fmt(st.acc)} =`); st.acc = apply(st.acc, st.op, st.acc); }
      st.op = null; st.entry = ''; if (sound()) print(`${fmt(st.acc)} *`); };
    const percent = () => { if (st.err || st.entry === '') return; let v = parseFloat(st.entry); v = st.op === '+' || st.op === '−' ? st.acc * v / 100 : v / 100;
      if (!isFinite(v) || Math.abs(v) >= 1e12) return fail();
      print(`${st.entry} %`); st.entry = v.toFixed(8).replace(/\.?0+$/, '') || '0'; };
    return {
      press(k, down) {
        if (!down) return;
        click(0.22);
        if (/^d\d$/.test(k)) digit(k[1]);
        else if (k === 'dot') { if (st.err) reset(); if (!st.entry.includes('.')) st.entry = (st.entry || '0') + '.'; }
        else if (SYM[k]) oper(SYM[k]);
        else if (k === 'eq') equals();
        else if (k === 'pct') percent();
        else if (k === 'c') { reset(); print('0 c'); }
        else if (k === 'ce') st.entry = '';
        else if (k === 'feed') print('');
      },
      save: () => ({ a: st.acc, o: st.op, e: st.entry, t: st.tape, n: st.n }),
      load(o) {
        if (typeof o.a === 'number' && isFinite(o.a)) st.acc = clamp(o.a, -1e99, 1e99);
        if (o.o === null || OPS.includes(o.o)) st.op = o.o;
        if (typeof o.e === 'string' && o.e.length <= 22 && /^(-?\d{1,13}(\.\d{0,8})?)?$/.test(o.e)) st.entry = o.e;
        if (Array.isArray(o.t)) st.tape = o.t.filter(v => typeof v === 'string' && v.length <= 18 && /^[0-9.e+\-−×÷=*c% ]*$|^error$/.test(v)).slice(-ROWS);
        if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 99999);
        st.err = false;
      },
      tick() {
        const shown = st.err ? 'error' : st.entry !== '' ? st.entry : fmt(st.acc);
        ui.txt('disp', shown.toUpperCase()); ui.txt('opi', st.op || '');
        for (let i = 0; i < ROWS; i++) ui.txt('tp' + i, (st.tape[st.tape.length - 1 - i] || '').replace(/ /g, NBSP));
        return `${shown} · ${st.op ? 'op ' + st.op : 'ready'} · ${st.n} line${st.n === 1 ? '' : 's'} printed`;
      },
    };
  },
});

// ─────────────────────────────── 5 · flip clock ───────────────────────────────
BOARDS.push({
  cat: 'desk', slug: 'flipclock', short: 'Flip clock', name: 'Flip clock',
  hint: 'It keeps your time · press 12/24 or DATE',
  aria: 'Isometric flip clock with two pairs of flap digits showing the real time, and two buttons on top. One button steps between twelve and twenty-four hour time, the other shows the date.',
  note: 'The flaps show the time on your own clock and drop with a clack each minute. <kbd>M</kbd> or the 12/24 button steps between twenty-four and twelve hour time, with am or pm under the window; <kbd>D</kbd> or DATE turns the flaps to day and month, with the weekday under the window.',
  keys: { m: 'mode', d: 'date' },
  scene() {
    const s = Scene();
    feet(s, [[18, 18], [162, 18]], 6, 3);
    [14, 140].forEach(x => s.box(x, 64, -3, 26, 30, 3, { cls: 'dk deco', r: 2 }));                     // rubber bar feet, standing a little proud of the front
    cord(s, [[40, 0, 14], [40, -24, 0], [10, -44, 0], [-30, -50, 0], [-70, -34, 0]]);
    // each flap: the drum of spare flaps showing beneath it, the split where the top half falls, and a hinge pin at either end
    const flap = x => `<path class="detail" d="M${x + 2} 73.6h66M${x + 4} 75.6h62"/><rect class="padf" x="${x}" y="18" width="70" height="54" rx="3"/>`;
    const split = x => `<rect class="slot" x="${x}" y="44.4" width="70" height="1.2"/><circle class="padf" cx="${x - 1.6}" cy="45" r="1.5"/><circle class="padf" cx="${x + 71.6}" cy="45" r="1.5"/>`;
    s.box(0, 0, 0, 180, 90, 96, { r: 8,
      front: '<rect class="slot" x="10" y="12" width="160" height="66" rx="4"/>' + flap(16) + flap(94) +
        T(51, 60, '', { cls: 'ot', id: 'hh', size: 42, anchor: 'middle' }) + T(129, 60, '', { cls: 'ot', id: 'mm', size: 42, anchor: 'middle' }) +
        split(16) + split(94) + '<circle class="dot" cx="90" cy="36" r="1.6"/><circle class="dot" cx="90" cy="54" r="1.6"/>' +
        '<rect class="detail" x="11" y="83" width="24" height="9" rx="1.5"/><rect class="detail" x="131" y="83" width="38" height="9" rx="1.5"/>' +
        T(14, 90, '', { cls: 'ot', id: 'ap', size: 5.5 }) + T(166, 90, '', { cls: 'ot', id: 'md', size: 5.5, anchor: 'end' }),
      top: [0, 1, 2, 3, 4].map(i => slot(22, 9 + i * 3.2, 136, 1.4, 0.7)).join('') + '<rect class="detail" x="16" y="28" width="148" height="34" rx="4"/>' + T(90, 78, 'SYNCHRONOUS · 50/60 HZ', { anchor: 'middle', size: 4 }) + screws([[8, 8], [172, 8]]),
      side: [0, 1, 2, 3, 4, 5, 6].map(i => slot(14 + i * 9.6, 12, 3, 22, 1.5)).join('') + T(45, 78, 'SET', { anchor: 'middle', size: 4.5 }) });
    s.cylX(45, 42, 180, 10, 6, { cls: 'mt deco', cap: rays(0, 0, 6, 9.5, 18, 0, 360, 'lead') });   // time-set knob on the side
    cap(s, 'mode', 24, 34, 96, 56, 22, 5, '12/24', { size: 6 });
    cap(s, 'date', 100, 34, 96, 56, 22, 5, 'DATE', { size: 6 });
    return s.html();
  },
  run(ui) {
    const st = { h24: true, date: false, last: '' };
    return {
      press(k, down) { if (!down) return; ctx(); if (k === 'mode') { st.h24 = !st.h24; st.date = false; } else if (k === 'date') st.date = !st.date; },
      save: () => ({ h: st.h24 ? 24 : 12, d: st.date }),
      load(o) { if (o.h === 12 || o.h === 24) st.h24 = o.h === 24; if (typeof o.d === 'boolean') st.date = o.d; },
      tick() {
        const d = new Date(), H = d.getHours(), M = d.getMinutes(), S = d.getSeconds(), h = st.h24 ? H : H % 12 || 12;
        const left = st.date ? two(d.getDate()) : st.h24 ? two(h) : String(h), right = st.date ? two(d.getMonth() + 1) : two(M);
        const ap = st.date ? DAYS[d.getDay()] : st.h24 ? '' : H < 12 ? 'am' : 'pm', md = st.date ? 'day · month' : st.h24 ? '24 h' : '12 h';
        if (left + right !== st.last) { if (st.last && woke) clack(0.16); st.last = left + right; }     // a flap has dropped
        ui.txt('hh', left); ui.txt('mm', right); ui.txt('ap', ap.toUpperCase()); ui.txt('md', md.toUpperCase());
        ui.kcls('date', 'sel', st.date);
        return st.date ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · date · ${two(H)}:${two(M)}:${two(S)}` : `${st.h24 ? two(h) : h}:${two(M)}:${two(S)}${ap ? ' ' + ap : ''} · ${md}`;
      },
    };
  },
});

// ─────────────────────────────── 6 · desk fan ───────────────────────────────
const FAN = { CZ: 190, TPS: [0, 1.1, 2.1, 3.3], RPM: [0, 900, 1150, 1400], NAME: ['off', 'low', 'medium', 'high'] };
BOARDS.push({
  cat: 'desk', slug: 'fan', short: 'Desk fan', name: 'Desk fan',
  hint: 'Press a speed key · the ribbons show the draught',
  aria: 'Isometric desk fan with a wire guard, three blades, a motor on a stem and four speed keys on the base. Pressing a key runs the blades up to that speed with a rising hum, and ribbons tied to the guard lift in the draught.',
  note: '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> choose low, medium and high; the letter <kbd>O</kbd> switches off. The blades take a moment to run up and to coast down, the hum follows them, and the three ribbons tied under the guard lift further the harder it blows.',
  keys: { o: 's0', 1: 's1', 2: 's2', 3: 's3' },
  scene() {
    const s = Scene(), { CZ } = FAN;
    feet(s, [[24, 24], [176, 24], [24, 136], [176, 136]], 8, 3);
    cord(s, [[100, 0, 12], [100, -30, 0], [60, -60, 0], [10, -70, 0], [-40, -50, 0]]);
    s.box(0, 0, 0, 200, 160, 30, { r: 12, top: '<circle class="detail" cx="100" cy="55" r="32"/><rect class="detail" x="18" y="108" width="164" height="46" rx="5"/>' + screws([[14, 14], [186, 14]]),
      front: T(100, 19, 'DESK FAN · 250 MM', { anchor: 'middle', size: 5 }), side: hl(20, 8, 120, 14, 3) });
    s.cyl(100, 55, 30, 22, 6, { cls: 'deco' });
    s.cyl(100, 55, 36, 12, 116, { cls: 'deco', wall: '<path class="detail" d="M-3 4V112M3 4V112"/>' });
    s.cylY(100, CZ, 25, 38, 63, { cls: 'deco' });                                                   // motor
    // the guard is wire, so the motor and blades show through it: back ring, blades, hub, front ring
    const pl = y => plane([100, y, CZ], [1, 0, 0], [0, 0, -1]);
    const blade = '<path class="blade" d="M0 -14C34 -26 52 -74 22 -106C-10 -102 -26 -58 -12 -18Z"/>';
    s.raw([-20, 88, 70, 220, 119, 310],
      `<g transform="${pl(88)}"><circle class="edge" r="120"/>${rays(0, 0, 38, 120, 16)}</g>` +
      `<g transform="${pl(98)}"><circle class="detail" r="120"/></g>` +
      `<g transform="${pl(104)}"><g class="spin" data-id="blades"><circle r="108" fill="none"/>${blade}<g transform="rotate(120)">${blade}</g><g transform="rotate(240)">${blade}</g></g></g>` +
      cylYSvg(100, CZ, 98, 15, 12) +
      `<g transform="${pl(109)}"><circle class="detail" r="120"/></g>` +
      `<g transform="${pl(119)}"><circle class="edge" r="120"/><circle class="lead" r="96"/><circle class="lead" r="72"/><circle class="lead" r="48"/>${rays(0, 0, 24, 120, 28, 0, 360, 'lead')}<circle class="face" r="24"/><circle class="detail" r="17"/>${T(0, 3, '250', { anchor: 'middle', size: 8 })}</g>`,
      { cls: 'deco' });
    // ribbons tied under the guard, each hinged at its knot
    [[55, 80], [100, 71], [145, 80]].forEach(([x, z]) => s.raw([x - 1, 119.5, 38, x + 1, 160, 82],
      `<g transform="${plane([x, 119.6, z], [0, -1, 0], [0, 0, -1])}"><g data-id="rib"><path class="wire" d="M0 0q3 5.5 0 11t0 11t0 10"/></g></g>`, { cls: 'deco' }));
    ['OFF', '1', '2', '3'].forEach((lab, i) => cap(s, 's' + i, 26 + i * 38, 116, 30, 34, 30, 7, lab, { size: i ? 9 : 6 }));
    return s.html();
  },
  run(ui) {
    const { TPS, RPM, NAME } = FAN, spin = ui.spin('blades');
    const st = { speed: 0, from: 0, at: -1e9 };
    const level = now => { const p = 1 - Math.exp(-Math.max(0, now - st.at) / 650); return st.from + (st.speed - st.from) * p; };   // 0..3, running up or coasting down
    let hum = null;                                                  // the rush of air: looped noise through a low-pass that opens with speed
    const humOff = () => { if (!hum) return; try { hum.src.stop(); hum.g.disconnect(); } catch (e) { /* already gone */ } hum = null; };
    const humSet = lv => { if (lv < 0.03) return humOff();
      const c = ctx(), out = c && Sound.out(); if (!out) return;
      try {
        if (!hum) { const buf = c.createBuffer(1, c.sampleRate, c.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
          const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true; f.type = 'lowpass'; g.gain.value = 0.0001;
          src.connect(f); f.connect(g); g.connect(out); src.start(); hum = { src, f, g }; }
        hum.f.frequency.setTargetAtTime(260 + lv * 300, c.currentTime, 0.1); hum.g.gain.setTargetAtTime(0.02 + lv * 0.035, c.currentTime, 0.1);
      } catch (e) { hum = null; } };
    const interp = (a, lv) => { const i = Math.min(2, Math.floor(lv)); return a[i] + (a[i + 1] - a[i]) * (lv - i); };
    const sway = now => { const lv = level(now); ui.turn('rib', lv * 21 + Math.sin(now / 70) * 2.2 * lv + Math.sin(now / 31) * 1.1 * lv, 0, 0); };
    return {
      press(k, down, now) { if (!down || !/^s[0-3]$/.test(k)) return; const v = +k[1]; if (v === st.speed) return; st.from = level(now); st.speed = v; st.at = now; clack(0.25); },
      save: () => ({ s: st.speed }),
      load(o) { if ([0, 1, 2, 3].includes(o.s)) { st.speed = st.from = o.s; st.at = -1e9; } },
      stop() { humOff(); },
      frame() { sway(performance.now()); },
      tick(now) {
        const lv = level(now), rpm = Math.round(interp(RPM, lv) / 10) * 10;
        spin(interp(TPS, lv)); sway(now);
        if (woke) humSet(lv);
        for (let i = 0; i < 4; i++) ui.kcls('s' + i, 'sel', st.speed === i);
        return `${NAME[st.speed]} · ${rpm} rpm · ${rpm < 20 ? 'still air' : 'ribbons at ' + Math.round(lv * 21) + '°'}`;
      },
    };
  },
});

// ─────────────────────────────── 7 · memo recorder ───────────────────────────────
// The tape is 600 counts long. What has been recorded is kept as sixty stretches of ten counts each.
const TAPE = { LEN: 600, RATE: { stop: 0, play: 3, rec: 3, ff: 24, rew: -24 }, ICON: {
  rew: '<path class="dot" d="M19 9v12l-8-6zM29 9v12l-8-6z"/>', play: '<path class="dot" d="M15 8v14l12-7z"/>', ff: '<path class="dot" d="M11 9v12l8-6zM21 9v12l8-6z"/>',
  stop: '<rect class="dot" x="14" y="9" width="12" height="12"/>', rec: '<circle class="dot" cx="20" cy="15" r="6"/>' } };
BOARDS.push({
  cat: 'desk', slug: 'memo', short: 'Memo recorder', name: 'Memo recorder',
  hint: 'REC lays down a memo · rewind and PLAY to hear it',
  aria: 'Isometric desktop cassette memo recorder with five transport keys, a cassette window with two reels, a three digit tape counter with a reset button, a speaker and two lamps. The keys record, play, wind and stop the tape while the counter runs.',
  note: '<kbd>E</kbd> records, <kbd>S</kbd> stops, <kbd>R</kbd> rewinds, <kbd>P</kbd> plays and <kbd>F</kbd> winds forward; <kbd>Z</kbd> or the round button zeroes the counter. Recording marks the tape as it passes; playing over a marked stretch warbles through the speaker and blank tape stays quiet. The reels turn with the tape, the packs of tape grow and shrink, and the tape stops by itself at either end.',
  keys: { r: 'rew', p: 'play', f: 'ff', s: 'stop', e: 'rec', z: 'zero' },
  scene() {
    const s = Scene();
    feet(s, [[20, 20], [220, 20], [20, 140], [220, 140]], 7, 3);
    cord(s, [[60, 0, 14], [60, -26, 0], [30, -50, 0], [-10, -58, 0], [-50, -40, 0]]);
    const reel = (id, cx) => `<circle class="lead" data-id="pk${id}" cx="${cx}" cy="47" r="14"/><g data-id="r${id}"><circle class="padf" cx="${cx}" cy="47" r="6.5"/>${rays(cx, 47, 2.6, 6.5, 6, 0, 360, 'lead')}</g>`;
    let grille = ''; for (let j = 0; j < 7; j++) for (let i = 0; i < 10; i++) grille += `<circle class="slot" cx="${152 + i * 8}" cy="${50 + j * 8}" r="1.5"/>`;
    s.box(0, 0, 0, 240, 160, 45, { r: 6,
      top: '<rect class="detail" x="10" y="8" width="132" height="82" rx="6"/><rect class="slot" x="20" y="18" width="112" height="62" rx="3"/><rect class="padf" x="27" y="20" width="98" height="5" rx="1"/>' + reel(1, 54) + reel(2, 98) +
        '<rect class="padf" x="70" y="72" width="12" height="6" rx="1"/><path class="lead" d="M34 74H118"/>' +
        '<rect class="slot" x="150" y="12" width="46" height="20" rx="2"/>' + T(173, 27.6, '000', { cls: 'ot', id: 'cnt', size: 11, anchor: 'middle' }) + T(150, 40, 'COUNTER', { size: 3.2 }) + T(212, 37, 'RESET', { size: 3.2, anchor: 'middle' }) +
        grille + T(36, 98, 'REC', { size: 3.4 }) + T(74, 98, 'MEMO', { size: 3.4 }) + hl(106, 92, 26, 7, 3, 'lead') + T(103, 98, 'MIC', { size: 3.4, anchor: 'end' }),
      front: T(120, 28, 'MEMO RECORDER', { anchor: 'middle', size: 6 }) + hl(14, 6, 212, 10, 2),
      side: '<circle class="slot" cx="40" cy="22" r="4"/><circle class="slot" cx="62" cy="22" r="4"/>' + T(40, 36, 'MIC', { size: 3.4, anchor: 'middle' }) + T(62, 36, 'EAR', { size: 3.4, anchor: 'middle' }) + '<rect class="padf" x="96" y="16" width="30" height="8" rx="2"/>' + vl(98, 16, 26, 8, 10, 'lead') + T(111, 36, 'VOLUME', { size: 3.4, anchor: 'middle' }) });
    s.box(22, 93, 45, 9, 5, 2.5, { cls: 'led', id: 'lamp', r: 1 });
    s.box(60, 93, 45, 9, 5, 2.5, { cls: 'led', id: 'msg', r: 1 });
    s.cyl(212, 22, 45, 6.5, 3, { k: 'zero', cls: 'mt', pre: topSvg(203, 13, 48, '<rect class="hit" width="18" height="18"/>') });
    [['rew', 'REW'], ['play', 'PLAY'], ['ff', 'FF'], ['stop', 'STOP'], ['rec', 'REC']].forEach(([k, lab], i) =>
      s.box(12 + i * 44, 112, 45, 40, 40, 9, { k, cls: k === 'rec' ? 'lt' : 'mt', r: 2, top: TAPE.ICON[k] + T(20, 34, lab, { anchor: 'middle', size: 3.8, cls: 'mark' }), front: vl(4, 2, 32, 5, 8) }));
    return s.html();
  },
  run(ui) {
    const { LEN, RATE } = TAPE;
    const st = { mode: 'stop', p0: 0, at: 0, bins: new Array(60).fill(0), zero: 0, lastC: -1 };
    const pos = now => clamp(st.p0 + RATE[st.mode] * Math.max(0, now - st.at) / 1000, 0, LEN);
    const mark = p => { if (st.mode !== 'rec') return; for (let b = Math.floor(st.p0 / 10); b <= Math.floor(Math.min(p, LEN - 1) / 10); b++) st.bins[b] = 1; };   // everything passed since recording began
    const go = (mode, now) => { const p = pos(now); mark(p); st.p0 = p; st.at = now; st.mode = mode; st.lastC = -1; };
    const memos = () => st.bins.reduce((n, b, i) => n + (b && !st.bins[i - 1] ? 1 : 0), 0);
    const reels = now => { const a = -pos(now) * 50 % 360; ui.turn('r1', a, 54, 47); ui.turn('r2', a, 98, 47); };
    return {
      press(k, down, now) {
        if (!down) return;
        if (k === 'zero') { st.zero = Math.round(pos(now)); click(0.25); return; }
        if (!(k in RATE) || k === st.mode) return;
        const p = pos(now);
        if ((RATE[k] > 0 && p >= LEN) || (RATE[k] < 0 && p <= 0)) { thunk(0.3); go('stop', now); return; }   // nothing left to wind that way
        clack(0.3); if (k === 'rec') beep(1000, 0.25, 0.1); else if (k === 'ff' || k === 'rew') noise({ type: 'bandpass', f: 1200, q: 2, d: 0.5, g: 0.06 });
        go(k, now);
      },
      save: () => ({ p: Math.round(pos(performance.now())), b: st.bins.join(''), z: st.zero }),
      load(o) {
        st.mode = 'stop'; st.at = 0; st.lastC = -1;
        if (Number.isInteger(o.p)) st.p0 = clamp(o.p, 0, LEN);
        if (typeof o.b === 'string' && /^[01]{60}$/.test(o.b)) st.bins = o.b.split('').map(Number);
        if (Number.isInteger(o.z)) st.zero = clamp(o.z, 0, LEN);
      },
      frame() { if (st.mode !== 'stop') reels(performance.now()); },
      tick(now) {
        const p = pos(now), r = RATE[st.mode]; mark(p);
        if ((r > 0 && p >= LEN) || (r < 0 && p <= 0)) { go('stop', now); if (woke) thunk(0.3); }      // end of the tape: the keys drop out
        const c = Math.floor(p), here = st.bins[Math.min(59, Math.floor(p / 10))];
        if (st.mode === 'play' && c !== st.lastC) { st.lastC = c; if (here && woke) tone({ f: 170 + (c * 37 % 11) * 28, d: 0.16, g: 0.1, type: 'sawtooth' }); }
        const n = memos(), count = String(((c - st.zero) % 1000 + 1000) % 1000).padStart(3, '0');
        reels(now); ui.txt('cnt', count);
        ui.attr('pk1', 'r', n3(20 - 12 * p / LEN)); ui.attr('pk2', 'r', n3(8 + 12 * p / LEN));
        ui.cls('lamp', 'on', st.mode === 'rec' && Math.floor(now / 400) % 2 === 0); ui.cls('msg', 'on', n > 0);
        ['rew', 'play', 'ff', 'stop', 'rec'].forEach(k => ui.kcls(k, 'sel', st.mode === k));
        return `${st.mode} · ${count} · ${n} memo${n === 1 ? '' : 's'} · ${p >= LEN ? 'end of tape' : here ? 'recorded here' : 'blank here'}`;
      },
    };
  },
});

// ─────────────────────────────── 8 · pencil sharpener ───────────────────────────────
// The cutter axle runs along x at y 42, z 58: the pencil goes in from the left, the crank turns on the right.
const SHARP = { R: 32, FULL: 40, DONE: 10 };
BOARDS.push({
  cat: 'desk', slug: 'sharpener', short: 'Sharpener', name: 'Pencil sharpener', pad: [50, 30, 32, 0],
  hint: 'Turn the crank · pull the pencil to see the point',
  aria: 'Isometric desk pencil sharpener with a crank on the right, a pencil pushed in from the left and a shavings drawer with a window on the front. Each turn of the crank grinds the pencil sharper and adds shavings; the pencil can be pulled out to show its point.',
  note: '<kbd>C</kbd> or a press on the crank gives one full turn: the cutters grind, the pencil feeds in a little and the shavings rise behind the drawer window. Ten turns make a point. <kbd>P</kbd> or a press on the pencil pulls it out to show the tip, and again pushes it back; a finished pencil is swapped for a blunt one. <kbd>T</kbd> or the drawer empties the shavings, which jam the cutters at forty turns.',
  keys: { c: 'crank', p: 'pen', t: 'tray' },
  scene() {
    const s = Scene(), { R } = SHARP;
    // the edge of the desk it is clamped to, and the clamp: a C-frame under the overhanging base with a thumbscrew
    s.box(-16, -14, -22, 104, 118, 20, { cls: 'wood deco', top: hl(4, 10, 96, 100, 9), front: hl(4, 3, 96, 14, 3), side: hl(4, 3, 110, 14, 3) });
    feet(s, [[14, 14], [60, 14], [14, 90], [60, 90]], 5, 2);
    s.box(28, 104, -36, 18, 8, 36, { cls: 'mt deco', r: 2, front: screws([[9, 8]]) });
    s.box(28, 76, -42, 18, 36, 6, { cls: 'mt deco', r: 2 });
    s.cyl(37, 90, -26, 6, 4, { cls: 'mt deco' });                                                    // swivel pad against the desk underside
    s.cyl(37, 90, -36, 2.4, 10, { cls: 'mt deco' });
    s.cyl(37, 90, -58, 2.4, 16, { cls: 'mt deco', wall: hl(-1.7, 1, 3.4, 14, 7) });
    s.cyl(37, 90, -64, 10, 6, { cls: 'mt deco', top: rays(0, 0, 6.5, 10, 20, 0, 360, 'lead') + '<circle class="detail" r="3"/>', wall: vl(-7, 0.6, 14, 4.8, 9, 'lead') });
    s.box(0, 0, 0, 74, 112, 14, { r: 5, top: '<rect class="detail" x="6" y="78" width="62" height="28" rx="4"/>' + T(37, 95, 'CLAMP · MAX 40 MM', { anchor: 'middle', size: 3 }),
      front: T(37, 10, 'No. 2', { anchor: 'middle', size: 4 }), side: hl(10, 4, 92, 6, 2) });
    // pencil: eraser, crimped ferrule, a six-sided barrel, then both tips; the firmware shows whichever fits and slides the whole pencil along x
    const tip = (id, wood, lead) => `<g data-id="${id}">` + [[0, 1, 0], [0, 0, -1]].map(v => `<g transform="${plane([10, 42, 58], [1, 0, 0], v)}"><path class="padf" d="${wood}"/><path class="dot" d="${lead}"/></g>`).join('') + '</g>';
    s.raw([-170, 38, 54, 24, 46, 62], '<g data-id="pencil">' +
      `<g class="dk">${cylXSvg(42, 58, -170, 3.4, 9, '', '<path class="detail" d="M-2.4 2V7"/>')}</g>` +
      `<g class="mt">${cylXSvg(42, 58, -162, 3.95, 12, '', '<path class="lead" d="M-2.8 2.5h5.6M-2.8 4h5.6M-2.8 8h5.6M-2.8 9.5h5.6"/>')}</g>` +
      cylXSvg(42, 58, -150, 3.7, 160, '', '<path class="lead" d="M-1.3 0V160M1.3 0V160"/><path class="detail" d="M0 0V160"/>' + T(1.5, 14, 'HB · No. 2 · OFFICE', { size: 1.6, rot: 90 })) +
      tip('tipb', 'M0 -3.7L5 -2.4V2.4L0 3.7Z', 'M5 -1.3h1.2v2.6h-1.2Z') + tip('tips', 'M0 -3.7L14 0L0 3.7Z', 'M10 -1.05L14 0L10 1.05Z') +
      `<g transform="${TOP(-150, 34, 62)}"><rect class="hit" width="150" height="16"/></g></g>`, { k: 'pen' });
    // gear housing: a seam with bolts round its waist, the pencil-size selector on the front, the shavings receptacle below
    let sizes = ''; [6, 7, 8, 9, 10, 11].forEach((v, i) => { const a = (-62 + i * 24.8) * Math.PI / 180, c = Math.cos(a), q = Math.sin(a);
      sizes += `<circle class="dot" cx="${n3(15 + 10 * c)}" cy="${n3(22 + 10 * q)}" r="0.45"/>` + T(15 + 12.6 * c + 0.6, 22 + 12.6 * q + 0.9, String(v), { size: 2.2 }); });
    s.box(10, 12, 14, 54, 60, 72, { r: 6, top: hl(10, 14, 34, 32, 6) + screws([[8, 8], [46, 8], [8, 52], [46, 52]]),
      front: sizes + T(40, 17, 'SHARP', { anchor: 'middle', size: 4.6 }) + T(40, 23, 'SIZE · MM', { anchor: 'middle', size: 2.2 }) +
        '<path class="lead" d="M0 34h54"/>' + screws([[4, 34], [50, 34]]),
      side: screws([[8, 8], [52, 8], [8, 64], [52, 64]]) + '<path class="lead" d="M0 34h60"/>' + T(30, 69, 'HELICAL CUTTER', { anchor: 'middle', size: 2.6 }) });
    s.cylY(25, 64, 72, 8, 3.5, { cls: 'mt deco', cap: '<circle class="detail" r="5.5"/><path class="lead" d="M0 0H7.4"/>' + rays(0, 0, 6, 7.8, 16, 0, 360, 'detail') });
    s.cylX(42, 58, 64, 20, 2.5, { cls: 'mt deco', cap: '<circle class="detail" r="16"/>' + screws([[0, -16.5], [16.5, 0], [0, 16.5], [-16.5, 0]]) });
    s.box(16, 72, 18, 42, 10, 30, { k: 'tray', cls: 'mt', r: 2, top: '<path class="lead" d="M8 3h26"/><path class="detail" d="M8 6h26"/>',
      front: '<rect class="lead" x="2.4" y="2.4" width="37.2" height="21.2" rx="3"/><rect class="slot" x="4" y="4" width="34" height="18" rx="2"/><rect class="padf" data-id="lvl" x="5" y="21" width="32" height="0.01"/>' +
        '<circle class="padf" cx="4" cy="4" r="0.8"/><circle class="padf" cx="38" cy="4" r="0.8"/>' + T(21, 27.6, 'EMPTY', { anchor: 'middle', size: 3, cls: 'mark' }) });
    // crank: hub, arm in the plane of the side face, and the grip that rides round with it, ending in a round knob
    s.cylX(42, 58, 64, 9, 4, { cls: 'mt deco' });
    s.raw([68, 10, 22, 69, 74, 94], `<g transform="${plane([68.5, 42, 58], [0, -1, 0], [0, 0, -1])}"><g data-id="crank"><rect class="face" x="-4.5" y="${-R - 4.5}" width="9" height="${R + 9}" rx="4.5"/><circle class="detail" r="2.6"/></g></g>`, { k: 'crank', cls: 'mt' });
    s.raw([69, 2, 18, 95, 82, 98], `<g data-id="knob">${cylXSvg(42, 58 + R, 69, 4.5, 20, '', vl(-3, 2, 6, 14, 3)) + cylXSvg(42, 58 + R, 88, 7.5, 7, '<circle class="detail" r="4.5"/><circle class="dot" r="1"/>')}</g>`, { k: 'crank', cls: 'dk' });
    return s.html();
  },
  run(ui) {
    const { R, FULL, DONE } = SHARP;
    const st = { sharp: 0, out: false, shav: 0, pencils: 1, turns: 0, at: -1e9, note: '' };
    const paint = now => { const a = 360 * ease(clamp((now - st.at) / 420, 0, 1)), r = a * Math.PI / 180;
      ui.turn('crank', a, 0, 0); ui.move('knob', 0, -R * Math.sin(r), R * Math.cos(r) - R); };
    return {
      press(k, down, now) {
        if (!down) return;
        st.note = '';
        if (k === 'crank') { st.at = now; st.turns++;
          if (st.out) { ratchet(6, 0.06, 3000, 0.05); st.note = 'turning free'; }
          else if (st.shav >= FULL) { thunk(0.3); st.note = 'jammed · empty the drawer'; }
          else { st.sharp = Math.min(99, st.sharp + 1); st.shav++; ratchet(12, 0.032, 1300, 0.17); noise({ type: 'lowpass', f: 700, d: 0.4, g: 0.12 }); } }
        else if (k === 'pen') { st.out = !st.out; click(0.3);
          if (!st.out && st.sharp >= DONE) { st.sharp = 0; st.pencils = Math.min(999, st.pencils + 1); st.note = 'fresh pencil'; } }
        else if (k === 'tray') { st.note = st.shav ? 'drawer emptied' : 'drawer was empty'; st.shav = 0; noise({ type: 'highpass', f: 3000, d: 0.25, g: 0.15 }); }
      },
      save: () => ({ s: st.sharp, o: st.out, v: st.shav, n: st.pencils, t: st.turns }),
      load(o) {
        if (Number.isInteger(o.s)) st.sharp = clamp(o.s, 0, 99);
        if (typeof o.o === 'boolean') st.out = o.o;
        if (Number.isInteger(o.v)) st.shav = clamp(o.v, 0, FULL);
        if (Number.isInteger(o.n)) st.pencils = clamp(o.n, 1, 999);
        if (Number.isInteger(o.t)) st.turns = clamp(o.t, 0, 99999);
        st.at = -1e9; st.note = '';
      },
      frame() { paint(performance.now()); },
      tick(now) {
        paint(now);
        const pct = Math.min(100, st.sharp * 100 / DONE), pointed = pct >= 70, h = n3(16 * st.shav / FULL);
        ui.move('pencil', st.out ? -52 : Math.min(st.sharp, 14) * 1.1, 0, 0);
        ui.attr('tips', 'visibility', pointed ? 'visible' : 'hidden'); ui.attr('tipb', 'visibility', pointed ? 'hidden' : 'visible');
        ui.attr('lvl', 'y', n3(21 - h)); ui.attr('lvl', 'height', Math.max(0.01, h));
        return `pencil ${st.pencils} · ${pct}% sharp · drawer ${st.shav}/${FULL} · ${st.turns} turn${st.turns === 1 ? '' : 's'}${st.out ? ' · pencil out' : ''}${st.note ? ' · ' + st.note : ''}`;
      },
    };
  },
});

// ─────────────────────────────── 9 · time clock ───────────────────────────────
BOARDS.push({
  cat: 'desk', slug: 'timeclock', short: 'Time clock', name: 'Time clock',
  hint: 'Press PUNCH · the card takes the time',
  aria: 'Isometric time recorder with an analogue clock face showing the real time, IN and OUT buttons on the front, a punch bar on top and a time card standing in its slot. Pressing the bar stamps the current time on the next line of the card.',
  note: 'The clock runs on your own time. <kbd>P</kbd> or the bar on top stamps the card with the time and the direction, IN or OUT, which then flips for the next stamp; <kbd>I</kbd> and <kbd>O</kbd> choose it by hand. After an IN and an OUT the readout gives the time worked between them. The card takes six stamps; <kbd>N</kbd> or a press on the card puts in a new one.',
  keys: { i: 'in', o: 'out', p: 'punch', n: 'card' },
  scene() {
    const s = Scene();
    feet(s, [[24, 24], [176, 24], [24, 126], [176, 126]], 8, 3);
    [24, 176].forEach(x => s.box(x - 12, 138, -3, 24, 16, 3, { cls: 'dk deco', r: 2 }));                // front feet, a little proud of the case
    cord(s, [[150, 0, 20], [150, -30, 0], [110, -60, 0], [60, -74, 0], [10, -60, 0]]);
    // card rack standing beside the clock: a tray with three pockets, each holding a card, the back one tallest
    s.box(216, 30, 0, 54, 88, 46, { r: 4, top: '<path class="lead" d="M4 26H50M4 46H50M4 66H50"/>',
      front: T(27, 20, 'CARDS', { anchor: 'middle', size: 5 }) + '<path class="detail" d="M8 26h38"/>' + T(27, 34, 'IN · OUT', { anchor: 'middle', size: 3.6 }), side: hl(8, 8, 72, 30, 4) });
    [[56, 66], [76, 58], [96, 50]].forEach(([y, h], i) => s.box(222, y - 1, 46, 42, 0.8, h, { cls: 'lt deco', r: 1,
      front: T(21, 7, 'TIME CARD', { anchor: 'middle', size: 3.4 }) + T(4, 13, 'No. 0' + (15 + i), { size: 2.4 }) + '<path class="detail" d="M3 9h36M3 17h36M3 23h36M3 29h36M3 35h36M14 9V40"/>' }));
    let nums = ''; [[12, 0], [3, 90], [6, 180], [9, 270]].forEach(([n, a]) => { const r = a * Math.PI / 180; nums += T(100 + 39 * Math.sin(r), 72 - 39 * Math.cos(r) + 3.2, String(n), { anchor: 'middle', size: 9, cls: 'mark' }); });
    s.box(0, 0, 0, 200, 150, 200, { r: 6,
      front: '<circle class="padf" cx="100" cy="72" r="56"/><circle class="detail" cx="100" cy="72" r="52"/>' + rays(100, 72, 47, 51, 60, -3, 357, 'lead') + rays(100, 72, 44, 51, 12, -15, 345, 'edge') + nums +
        '<g data-id="hh"><rect class="dot" x="98" y="44" width="4" height="32" rx="2"/></g><g data-id="mh"><rect class="dot" x="98.8" y="28" width="2.4" height="48" rx="1.2"/></g><g data-id="sh"><path class="lead" d="M100 82V26"/></g><circle class="dot" cx="100" cy="72" r="3"/>' +
        T(100, 144, '', { cls: 'ot', id: 'now', size: 8.5, anchor: 'middle' }) + '<rect class="detail" x="18" y="146" width="164" height="36" rx="4"/>' + T(100, 194, 'TIME RECORDER', { anchor: 'middle', size: 5 }) +
        '<rect class="lead" x="156" y="108" width="34" height="16" rx="2.5"/><rect class="glass" x="158" y="110" width="30" height="12" rx="1.5"/><path class="lead" d="M158 116h30"/><path class="detail" d="M158 113h30M158 119h30"/>' + T(173, 104, 'RIBBON', { anchor: 'middle', size: 3.4 }) +
        screws([[10, 10], [190, 10]]),
      top: '<rect class="slot" x="50" y="69" width="100" height="7" rx="1"/>' + T(100, 99, 'INSERT CARD', { anchor: 'middle', size: 5 }) + hl(16, 10, 30, 40, 6) + hl(154, 10, 30, 40, 6) + screws([[10, 140], [190, 140]]),
      side: hl(20, 30, 110, 60, 8) + '<path class="detail" d="M12 116H138"/>' + screws([[12, 124], [138, 124]]) +
        '<circle class="padf" cx="40" cy="150" r="7"/><circle class="detail" cx="40" cy="150" r="5"/><circle class="slot" cx="40" cy="148.4" r="1.7"/><path class="slot" d="M39.1 149.4h1.8l0.7 4.4h-3.2z"/>' + T(40, 170, 'COVER LOCK', { anchor: 'middle', size: 4 }) });
    cap(s, 'punch', 40, 114, 200, 120, 28, 12, 'PUNCH', { size: 9, r: 3 });
    // card standing in its slot, between a back guide and the front lip
    s.box(48, 62, 200, 104, 7, 14, { cls: 'deco', r: 1 });
    let rows = T(43, 11, 'TIME CARD', { anchor: 'middle', size: 5.4, cls: 'mark' }) + T(8, 19, 'No. 014', { size: 3.4, cls: 'mark' }) + '<path class="detail" d="M5 14h76M26 21V96"/>';
    for (let i = 0; i < 6; i++) rows += `<path class="detail" d="M5 ${33 + i * 12}h76"/>` + T(8, 30.5 + i * 12, '', { cls: 'ot', id: 'st' + i, size: 6.4 });
    s.raw([57, 72, 200, 143, 72.8, 312], `<g data-id="cardg">${boxSvg(57, 72, 200, 86, 0.8, 112, 1.5, { front: rows })}</g>`, { k: 'card', cls: 'lt' });
    s.box(48, 76, 200, 104, 7, 8, { cls: 'mt deco', r: 1 });
    [['in', 26, 'IN'], ['out', 108, 'OUT']].forEach(([k, x, lab]) => s.box(x, 150, 22, 66, 6, 28, { k, cls: 'mt', r: 2, front: T(33, 18, lab, { anchor: 'middle', size: 10, cls: 'mark' }) }));
    return s.html();
  },
  run(ui) {
    const st = { mode: 'in', stamps: [], at: -1e9, cards: 1, note: '' };
    const worked = () => { for (let i = st.stamps.length - 1; i > 0; i--) if (st.stamps[i][0] === 1) { for (let j = i - 1; j >= 0; j--) if (st.stamps[j][0] === 0) return (st.stamps[i][1] - st.stamps[j][1] + 86400) % 86400; return null; } return null; };
    const dip = now => { const p = clamp((now - st.at) / 240, 0, 1); ui.move('cardg', 0, 0, -7 * Math.sin(Math.PI * p)); };
    return {
      press(k, down, now) {
        if (!down) return;
        st.note = '';
        if (k === 'in' || k === 'out') { st.mode = k; click(0.3); }
        else if (k === 'card') { st.stamps = []; st.cards = Math.min(999, st.cards + 1); st.mode = 'in'; st.note = 'new card'; noise({ type: 'highpass', f: 2200, d: 0.2, g: 0.16 }); }
        else if (k === 'punch') {
          if (st.stamps.length >= 6) { st.note = 'card is full'; thunk(0.25); return; }
          const d = new Date(); st.stamps.push([st.mode === 'in' ? 0 : 1, d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()]);
          st.mode = st.mode === 'in' ? 'out' : 'in'; st.at = now; thunk(0.6); ding(1760, 0.14);
        }
      },
      save: () => ({ m: st.mode, s: st.stamps, c: st.cards }),
      load(o) {
        if (o.m === 'in' || o.m === 'out') st.mode = o.m;
        if (Array.isArray(o.s)) st.stamps = o.s.filter(e => Array.isArray(e) && e.length === 2 && (e[0] === 0 || e[0] === 1) && Number.isInteger(e[1]) && e[1] >= 0 && e[1] < 86400).slice(0, 6).map(e => [e[0], e[1]]);
        if (Number.isInteger(o.c)) st.cards = clamp(o.c, 1, 999);
        st.at = -1e9; st.note = '';
      },
      frame() { dip(performance.now()); },
      tick(now) {
        const d = new Date(), H = d.getHours(), M = d.getMinutes(), S = d.getSeconds(), clock = `${two(H)}:${two(M)}:${two(S)}`;
        dip(now);
        ui.turn('hh', (H % 12) * 30 + M * 0.5, 100, 72); ui.turn('mh', M * 6 + S * 0.1, 100, 72); ui.turn('sh', S * 6, 100, 72);
        ui.txt('now', `${DAYS[d.getDay()].toUpperCase()}${NBSP}${clock}`);
        for (let i = 0; i < 6; i++) { const e = st.stamps[i]; ui.txt('st' + i, e ? `${e[0] ? 'OUT' : 'IN' + NBSP}${NBSP}${hms(e[1])}` : ''); }
        ui.kcls('in', 'sel', st.mode === 'in'); ui.kcls('out', 'sel', st.mode === 'out');
        const w = worked(), n = st.stamps.length;
        return `${clock} · next ${st.mode} · ${n}/6 stamp${n === 1 ? '' : 's'}${w == null ? '' : ' · worked ' + hms(w)}${st.note ? ' · ' + st.note : ''}`;
      },
    };
  },
});
})();
