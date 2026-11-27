'use strict';
/* Ten instruments, played through the Sound module in iso.js: every sound is synthesised, no samples. */

category('music', 'Musical devices', { sound: true });

const bell = (f, t, g = 0.3) => { Sound.tone({ f, t, d: 1.6, g }); Sound.tone({ f: f * 2.76, t, d: 0.6, g: g * 0.35 }); Sound.tone({ f: f * 5.4, t, d: 0.25, g: g * 0.15 }); };
const DRUM = {
  kick: t => Sound.tone({ f: 150, to: 45, sweep: 0.12, d: 0.35, g: 0.9, t }),
  snare: t => { Sound.noise({ type: 'bandpass', f: 1800, d: 0.18, g: 0.5, t }); Sound.tone({ f: 190, to: 120, d: 0.1, g: 0.35, t }); },
  hat: t => Sound.noise({ f: 7000, d: 0.05, g: 0.22, t }),
  clap: t => [0, 0.012, 0.026].forEach(dt => Sound.noise({ type: 'bandpass', f: 1200, q: 1.2, d: 0.09, g: 0.35, t: (t || Sound.now()) + dt })),
  tom1: t => Sound.tone({ f: 190, to: 95, sweep: 0.2, d: 0.4, g: 0.6, t }),
  tom2: t => Sound.tone({ f: 150, to: 75, sweep: 0.2, d: 0.45, g: 0.6, t }),
  floor: t => Sound.tone({ f: 105, to: 52, sweep: 0.25, d: 0.6, g: 0.7, t }),
  crash: t => Sound.noise({ f: 5000, d: 1.5, g: 0.3, t }),
  ride: t => { Sound.noise({ type: 'bandpass', f: 6500, q: 2, d: 0.7, g: 0.16, t }); Sound.tone({ f: 3100, d: 0.25, g: 0.05, t }); },
};
// counts presses and names the last one, for the readout of the struck and plucked instruments
const struck = (label, verb) => { const st = { n: 0, last: null }; return { st, hit(m) { st.n++; st.last = m; },
  line: idle => st.last == null ? idle : `${noteName(st.last)} · ${hz(st.last).toFixed(1)} hz · ${st.n} ${verb}${st.n === 1 ? '' : 's'}` }; };

// ---- detailing helpers: none of these take part in playing ----
const ticks = (cx, cy, r0, r1, n = 9) => { let d = ''; for (let i = 0; i < n; i++) { const a = (-210 + i * 240 / (n - 1)) * Math.PI / 180;
  d += `M${n3(cx + r0 * Math.cos(a))} ${n3(cy + r0 * Math.sin(a))}L${n3(cx + r1 * Math.cos(a))} ${n3(cy + r1 * Math.sin(a))}`; } return `<path class="lead" d="${d}"/>`; };
const screws = pts => pts.map(([x, y]) => `<circle class="padf" cx="${x}" cy="${y}" r="1.5"/><path class="lead" d="M${x - 1} ${y}h2"/>`).join('');
// tension lugs spaced round the visible half of a drum shell, closer together toward the edges as they turn away
const lugWall = (r, h, n = 5) => { const q = r / Math.SQRT2; let o = '';
  for (let i = 0; i < n; i++) { const x = n3(q * Math.sin((-66 + i * 132 / (n - 1)) * Math.PI / 180)); o += `<path class="lead" d="M${x} 1.2V${n3(h - 1.2)}"/><rect class="padf" x="${n3(x - 1.1)}" y="${n3(h / 2 - 2.2)}" width="2.2" height="4.4" rx=".5"/>`; }
  return o; };
const feet = (s, pts, r = 5, h = 3) => pts.forEach(([x, y]) => s.cyl(x, y, -h, r, h, { cls: 'dk' }));

// ─────────────────────────────── 1 · desk synthesizer ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'synth', short: 'Synth', name: 'Desk synthesizer', glide: true,
  hint: 'Hold the keys · the scope draws the sound',
  aria: 'Isometric two-octave synthesizer with an oscilloscope, four waveform buttons and two knobs. Keys play notes for as long as they are held and the scope shows the live waveform.',
  note: 'Hold a key, or drag across them. From your keyboard the home row plays the white keys from C4 (<kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>G</kbd> <kbd>H</kbd> <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd>) and <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> the black ones. The four buttons choose saw, square, triangle or sine; the CUTOFF and RELEASE knobs step through four settings each. The screen is a real oscilloscope on the output.',
  keys: { a: 'n60', w: 'n61', s: 'n62', e: 'n63', d: 'n64', f: 'n65', t: 'n66', g: 'n67', y: 'n68', h: 'n69', u: 'n70', j: 'n71', k: 'n72', o: 'n73', l: 'n74' },
  WHITE: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84], WAVES: ['saw', 'sqr', 'tri', 'sin'],
  scene() {
    const s = Scene(), W = this.WHITE;
    s.box(0, 0, 0, 300, 152, 16, { r: 4 });
    let grille = ''; for (let x = 0; x < 9; x++) grille += `M${6 + x * 4} 6V44`;
    s.box(0, 0, 16, 300, 60, 12, { r: 3, top: T(110, 9, 'WAVE', { size: 3.2 }) + T(206, 9, 'CUTOFF', { size: 3.2 }) + T(246, 9, 'RELEASE', { size: 3.2 }) + `<g transform="translate(252 6)"></g>` });
    s.box(12, 9, 28, 86, 42, 2, { cls: 'dk', r: 2, top: `<rect class="face glass" x="3" y="3" width="80" height="36" rx="2"/><path class="detail" d="M3 21H83M23 3V39M43 3V39M63 3V39"/><polyline class="scope" data-id="scope" points="3,21 83,21"/>` });
    const glyph = ['M4 10L14 4V10', 'M4 10V4H9V10H14V4', 'M4 10L9 4L14 10', 'M4 7C6 2 8 2 9 7S12 12 14 7'];
    this.WAVES.forEach((w, i) => { s.box(108 + i * 22, 14, 28, 18, 14, 4, { k: 'w:' + w, cls: 'mt', r: 2, top: `<path class="trace" d="${glyph[i]}"/>` }); s.box(114 + i * 22, 32, 28, 6, 3, 1.2, { cls: 'led', id: 'wl:' + w, r: 0.6 }); });
    [['cut', 220], ['rel', 262]].forEach(([k, x]) => s.cyl(x, 32, 28, 11, 10, { k, cls: 'mt', top: `<g data-id="${k}"><path class="edge" d="M0 -2V-9"/></g>` }));
    W.forEach((m, i) => s.box(8 + i * 19, 64, 16, 18.2, 84, 8, { k: 'n' + m, cls: 'wk', r: 1.5 }));
    W.forEach((m, i) => { if (W[i + 1] - m === 2) s.box(8 + (i + 1) * 19 - 6, 64, 24, 12, 52, 6, { k: 'n' + (m + 1), cls: 'bk', r: 1.5 }); });
    // makeover: wooden end cheeks, panel screws and legends, knob scales, speaker slots, a badge and sockets on the front edge
    s.box(-9, -3, 0, 9, 158, 31, { cls: 'wood', r: 2.5 }); s.box(300, -3, 0, 9, 158, 31, { cls: 'wood', r: 2.5 });
    s.flat(0, 0, 28, 300, 60, screws([[5, 5], [295, 5], [5, 55], [295, 55]]) + ticks(220, 32, 13.5, 16.5) + ticks(262, 32, 13.5, 16.5) +
      '<path class="detail" d="M281 14V50M285 14V50M289 14V50M102 6V54M200 6V54M276 6V54"/>' + T(14, 56.5, 'SCOPE · OUTPUT', { size: 2.4 }) + T(108, 44, 'SAW   SQR   TRI   SIN', { size: 2.4 }) + T(206, 53, 'LOW        HIGH', { size: 2.2 }), { cls: 'deco' });
    s.raw([0, 152, 0, 300, 152, 16], `<g transform="${FRONT(0, 152, 16)}">` + T(10, 10.5, 'ISO · MONO 15', { size: 4.6 }) + '<path class="detail" d="M8 13.4H292"/><circle class="slot" cx="262" cy="7" r="3"/><circle class="slot" cx="278" cy="7" r="3"/>' + T(250, 8.4, 'OUT', { size: 2.4, anchor: 'end' }) + `</g>`, { cls: 'deco' });
    s.box(8, 60.6, 24, 284, 3, 1.4, { cls: 'dk', r: 0.5 });                                       // felt strip behind the keys
    return s.html();
  },
  run(ui) {
    const TYPES = { saw: 'sawtooth', sqr: 'square', tri: 'triangle', sin: 'sine' }, CUT = [500, 1200, 2800, 7000], REL = [0.08, 0.3, 0.8, 1.6];
    const st = { wave: 'saw', cut: 2, rel: 1 }, voices = new Map(), data = new Uint8Array(2048);
    const off = k => { const v = voices.get(k); if (!v) return; voices.delete(k); const c = Sound.get(), t = c.currentTime;
      v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0.0001, t, REL[st.rel] / 4); v.osc.stop(t + REL[st.rel] * 1.5 + 0.1); };
    return {
      save: () => ({ w: st.wave, c: st.cut, r: st.rel }),
      load(o) { if (Object.keys(TYPES).includes(o.w)) st.wave = o.w; if ([0, 1, 2, 3].includes(o.c)) st.cut = o.c; if ([0, 1, 2, 3].includes(o.r)) st.rel = o.r; },
      press(k, down) {
        if (k[0] === 'n') { if (!down) return off(k); const c = Sound.get(); if (!c || voices.has(k)) return;
          const osc = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
          osc.type = TYPES[st.wave]; osc.frequency.value = hz(+k.slice(1)); f.type = 'lowpass'; f.frequency.value = CUT[st.cut]; f.Q.value = 4;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.012);
          osc.connect(f); f.connect(g); g.connect(Sound.out()); osc.start(); voices.set(k, { osc, g }); return; }
        if (!down) return;
        if (k === 'cut') st.cut = (st.cut + 1) % 4; else if (k === 'rel') st.rel = (st.rel + 1) % 4; else st.wave = k.slice(2);
        voices.forEach(v => { v.osc.type = TYPES[st.wave]; });
      },
      stop() { [...voices.keys()].forEach(off); },
      frame() {                                                     // start the trace at a rising zero crossing so it holds still
        const an = Sound.analyser(); if (!an) return; an.getByteTimeDomainData(data);
        let z = 0; for (let i = 1; i < 1000; i++) if (data[i - 1] < 128 && data[i] >= 128) { z = i; break; }
        let pts = ''; for (let i = 0; i < 81; i++) pts += `${3 + i},${n3(21 - (data[z + i * 8] - 128) / 128 * 34)} `;
        ui.attr('scope', 'points', pts);
      },
      tick() {
        this.WAVES.forEach(w => { ui.kcls('w:' + w, 'sel', w === st.wave); ui.cls('wl:' + w, 'on', w === st.wave); });
        ui.attr('cut', 'transform', `rotate(${-120 + st.cut * 80})`); ui.attr('rel', 'transform', `rotate(${-120 + st.rel * 80})`);
        const held = [...voices.keys()].map(k => +k.slice(1)).sort((a, b) => a - b).map(noteName).join(' ');
        return `${st.wave} · ${held || 'no keys'} · cutoff ${CUT[st.cut]} hz · release ${REL[st.rel]}s`;
      }, WAVES: this.WAVES,
    };
  },
});

// ─────────────────────────────── 2 · drum machine ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'beatbox', short: 'Drum machine', name: 'Eight-step drum machine',
  hint: 'Press play · toggle the pads',
  aria: 'Isometric drum machine with four rows of eight step pads, a play button and a tempo knob. Lit pads sound when the running step reaches them.',
  note: '<kbd>P</kbd> or the play button starts and stops the loop. Each pad switches one hit on or off: rows are kick, snare, hi-hat and clap, columns are the eight steps, and the lamp above a column shows where the loop is. <kbd>T</kbd> or the knob steps the tempo. Timing is scheduled on the audio clock, so it stays steady even if the page is busy.',
  keys: { p: 'play', t: 'bpm' },
  ROWS: ['kick', 'snare', 'hat', 'clap'],
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 272, 172, 20, { r: 5, top: T(46, 14, 'RHYTHM · 8', { size: 4.4 }) + this.ROWS.map((r, i) => T(8, 66 + i * 27, r.toUpperCase(), { size: 3 })).join('') + T(240, 100, 'TEMPO', { size: 2.8 }) + T(243, 46, 'PLAY', { size: 2.8 }) });
    s.box(150, 5, 20, 84, 22, 2, { cls: 'dk', r: 2, top: `<rect class="face glass" x="2.5" y="2.5" width="79" height="17" rx="1.5"/>` + T(8, 15.5, '', { cls: 'ot', id: 'lcd', size: 4.2 }) });
    for (let c = 0; c < 8; c++) { s.box(52 + c * 24, 38, 20, 8, 5, 2, { cls: 'led', id: 'st' + c, r: 1 });
      for (let r = 0; r < 4; r++) s.box(46 + c * 24, 52 + r * 27, 20, 20, 22, 4, { k: `p${r}${c}`, cls: 'pad', r: 2, top: '<rect class="detail" x="2.4" y="2.4" width="15.2" height="17.2" rx="1.4"/>' }); }
    s.box(240, 50, 20, 24, 24, 5, { k: 'play', cls: 'mt', r: 3, top: '<path class="trace" d="M8 6L18 12L8 18Z"/>' });
    s.cyl(252, 122, 20, 11, 10, { k: 'bpm', cls: 'mt', top: '<g data-id="bpm"><path class="edge" d="M0 -2V-9"/></g>' });
    // makeover: feet, panel screws, step numbers with beat marks, a tempo scale, cooling slots and sockets on the side
    feet(s, [[16, 16], [256, 16], [16, 156], [256, 156]], 7, 3);
    s.flat(0, 0, 20, 272, 172, screws([[6, 6], [266, 6], [6, 166], [266, 166]]) + ticks(252, 122, 13.5, 16.5) +
      [0, 1, 2, 3, 4, 5, 6, 7].map(c => T(56 + c * 24, 35.4, String(c + 1), { size: 2.8, anchor: 'middle' }) + (c % 2 ? '' : `<path class="lead" d="M${47 + c * 24} 47.6H${65 + c * 24}"/>`)).join('') +
      '<path class="detail" d="M240 6V26M245 6V26M250 6V26M255 6V26M260 6V26M40 160H236"/>' + T(46, 26, 'STEP SEQUENCER', { size: 2.4 }) + T(40, 166.5, 'KICK · SNARE · HAT · CLAP', { size: 2.2 }), { cls: 'deco' });
    s.raw([272, 0, 0, 272, 172, 20], `<g transform="${SIDE(272, 172, 20)}"><circle class="slot" cx="26" cy="10" r="3.4"/><circle class="slot" cx="44" cy="10" r="3.4"/><rect class="slot" x="62" y="7" width="12" height="6" rx="1"/>` +
      T(26, 18, 'OUT', { size: 2.2, anchor: 'middle' }) + T(44, 18, 'SYNC', { size: 2.2, anchor: 'middle' }) + T(68, 18, 'USB', { size: 2.2, anchor: 'middle' }) + `</g>`, { cls: 'deco' });
    return s.html();
  },
  run(ui) {
    const BPM = [90, 108, 124, 140], ROWS = this.ROWS;
    const st = { on: false, bpm: 1, i: 0, next: 0, q: [], grid: ['x...x...', '..x...x.', 'x.xxx.xx', '......x.'].map(r => [...r].map(ch => ch === 'x')) };
    return {
      save: () => ({ b: st.bpm, g: st.grid.map(r => r.map(x => (x ? 'x' : '.')).join('')) }),
      load(o) { if ([0, 1, 2, 3].includes(o.b)) st.bpm = o.b; if (Array.isArray(o.g) && o.g.length === 4 && o.g.every(r => typeof r === 'string' && /^[x.]{8}$/.test(r))) st.grid = o.g.map(r => [...r].map(ch => ch === 'x')); },
      press(k, down) {
        if (!down) return; const c = Sound.get();
        if (k === 'play') { st.on = !st.on; st.i = 0; st.q = []; st.next = c ? c.currentTime + 0.06 : 0; }
        else if (k === 'bpm') st.bpm = (st.bpm + 1) % 4;
        else { const r = +k[1], col = +k[2]; st.grid[r][col] = !st.grid[r][col]; if (st.grid[r][col] && !st.on) DRUM[ROWS[r]](); }
      },
      stop() { st.on = false; },
      tick() {
        const c = st.on && Sound.get(), dur = 60 / BPM[st.bpm] / 2;
        if (c) { if (st.next < c.currentTime - 0.3) st.next = c.currentTime + 0.05;        // woke from a background tab: do not burst
          while (st.next < c.currentTime + 0.16) { const col = st.i % 8; ROWS.forEach((r, ri) => { if (st.grid[ri][col]) DRUM[r](st.next); }); st.q.push([st.next, col]); st.next += dur; st.i++; }
          while (st.q.length > 1 && st.q[1][0] <= c.currentTime) st.q.shift(); }
        const cur = c && st.q.length && st.q[0][0] <= c.currentTime ? st.q[0][1] : -1;
        let hits = 0;
        for (let col = 0; col < 8; col++) { ui.cls('st' + col, 'on', col === cur); for (let r = 0; r < 4; r++) { ui.kcls(`p${r}${col}`, 'lit', st.grid[r][col]); if (st.grid[r][col]) hits++; } }
        ui.kcls('play', 'sel', st.on); ui.attr('bpm', 'transform', `rotate(${-120 + st.bpm * 80})`); ui.txt('lcd', `${BPM[st.bpm]} BPM ${st.on ? '▶' : '■'}`);
        return (st.on ? `playing · ${BPM[st.bpm]} bpm · step ${cur + 1 || 1} of 8` : `stopped · ${BPM[st.bpm]} bpm`) + ` · ${hits} hits`;
      },
    };
  },
});

// ─────────────────────────────── 3 · kalimba ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'kalimba', short: 'Kalimba', name: 'Kalimba · 17 tines', glide: true,
  hint: 'Pluck a tine · drag across to strum',
  aria: 'Isometric kalimba: a wooden sound box with seventeen metal tines, longest in the middle. Each tine plays a note; the scale climbs outward from the centre, alternating sides.',
  note: 'Click a tine to pluck it, or drag across several. The tuning is the usual C major one: the long centre tine is C4 and the scale climbs outward, alternating left and right, which is why neighbouring tines are a third apart and a sweep sounds like a chord.',
  PITCH: (() => { const order = [8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15, 0, 16], scale = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 86, 88], p = []; order.forEach((ix, n) => { p[ix] = scale[n]; }); return p; })(),
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 130, 184, 32, { r: 9, top: '<circle class="slot" cx="65" cy="128" r="17"/><circle class="detail" cx="65" cy="128" r="20.5"/>' });
    s.box(8, 28, 32, 114, 7, 4, { cls: 'mt', r: 1 }); s.box(8, 47, 32, 114, 3.4, 7, { cls: 'mt', r: 1.7 });
    s.box(8, 38, 37.4, 114, 3, 3, { cls: 'mt', r: 1.5 });
    this.PITCH.forEach((m, i) => { const L = 96 - Math.abs(i - 8) * 5.4;
      s.box(10.2 + i * 6.5, 30, 39.2, 4.7, L, 1.1, { k: 't' + i, cls: 'mt tine', r: 1.2, top: T(2.35, L - 3, NOTE[m % 12].toUpperCase(), { size: 2.6, anchor: 'middle' }) }); });
    // makeover: wood grain, an inlaid border, bridge screws, two vibrato holes on the near edge, a maker's mark, and the tuning hammer
    s.flat(0, 0, 32, 130, 184, '<rect class="detail" x="5" y="5" width="120" height="174" rx="6"/>' +
      '<path class="grain" d="M14 14C18 60 11 118 16 172M24 12C29 70 21 126 26 174M106 12C101 66 110 122 104 174M116 16C112 62 120 120 115 170M36 150C40 160 38 168 40 176M92 150C89 160 92 168 90 176"/>' +
      screws([[14, 31.5], [50, 31.5], [80, 31.5], [116, 31.5]]) + T(65, 168, 'KALIMBA · 17 · C', { size: 3, anchor: 'middle' }), { cls: 'deco' });
    s.raw([0, 184, 0, 130, 184, 32], `<g transform="${FRONT(0, 184, 32)}"><circle class="slot" cx="45" cy="15" r="3.4"/><circle class="slot" cx="85" cy="15" r="3.4"/><path class="detail" d="M10 27H120"/></g>`, { cls: 'deco' });
    s.box(150, 120, 0, 3.2, 44, 3.2, { cls: 'smd', r: 1.6 }); s.box(144.6, 116, 0, 14, 6, 6, { cls: 'mt', r: 1.2 });
    return s.html();
  },
  run(ui) {
    const P = this.PITCH, log = struck('tine', 'pluck');
    return {
      save: () => ({}), load() {},
      press(k, down) { if (!down) return; const m = P[+k.slice(1)], f = hz(m); log.hit(m);
        Sound.tone({ f, d: 1.5, g: 0.42 }); Sound.tone({ f: f * 2, d: 0.5, g: 0.07 }); Sound.noise({ type: 'bandpass', f: 2500, d: 0.02, g: 0.06 }); },
      tick: () => log.line('pluck a tine'),
    };
  },
});

// ─────────────────────────────── 4 · glockenspiel ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'glock', short: 'Glockenspiel', name: 'Glockenspiel · 13 bars', glide: true,
  hint: 'Strike a bar · drag for a glissando',
  aria: 'Isometric glockenspiel: thirteen steel bars of decreasing length on two rails, with a pair of mallets. Each bar rings a note of the C major scale.',
  note: 'Click a bar to strike it, or drag along the row for a glissando. The bars run up the C major scale from C5; shorter bars ring higher. The first eleven are also on <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>G</kbd> <kbd>H</kbd> <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd> <kbd>;</kbd> <kbd>\'</kbd>. The tone is three decaying sine partials at the ratios a struck bar actually has.',
  keys: Object.fromEntries([...'asdfghjkl;\''].map((ch, i) => [ch, 'b' + i])),
  PITCH: [72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89, 91, 93],
  scene() {
    const s = Scene();
    s.box(4, 44, 0, 258, 5, 12, { cls: 'dk', r: 1 }); s.box(4, 82, 0, 258, 5, 12, { cls: 'dk', r: 1 });
    s.box(0, 38, 0, 6, 55, 9, { cls: 'dk', r: 1 }); s.box(260, 38, 0, 6, 55, 9, { cls: 'dk', r: 1 });
    this.PITCH.forEach((m, i) => { const L = 112 - i * 4.6, y = (131 - L) / 2;
      s.box(12 + i * 19, y, 12, 15.4, L, 3.6, { k: 'b' + i, cls: 'mt', r: 1.5, top: `<rect class="detail" x="1.6" y="2" width="12.2" height="${n3(L - 4)}" rx="1"/><circle class="dot" cx="7.7" cy="${n3(46.5 - y)}" r=".9"/><circle class="dot" cx="7.7" cy="${n3(84.5 - y)}" r=".9"/>` + T(7.7, L - 5, NOTE[m % 12].toUpperCase(), { size: 4, anchor: 'middle' }) }); });
    [146, 158].forEach((y, i) => { s.box(40 + i * 26, y, 0, 150, 3, 3, { cls: 'smd', r: 1.5 }); s.cyl(196 + i * 26, y + 1.5, 0, 7, 9, { cls: 'dk' }); });
    // makeover: cross braces and feet for the frame, felt along the rails, a range plate, and cord-wrapped mallet grips
    s.box(58, 49, 1.5, 4, 33, 6, { cls: 'dk', r: 0.5 }); s.box(204, 49, 1.5, 4, 33, 6, { cls: 'dk', r: 0.5 });
    feet(s, [[8, 46.5], [258, 46.5], [8, 84.5], [258, 84.5]], 3.4, 2.4);
    s.raw([4, 87, 0, 262, 87, 12], `<g transform="${FRONT(4, 87, 12)}"><path class="detail" d="M2 2.2H256"/>` + T(8, 9.6, 'C5 — A6 · DIATONIC', { size: 3 }) + `</g>`, { cls: 'deco' });
    [146, 158].forEach((y, i) => { s.box(40 + i * 26, y - 0.5, 0, 34, 4, 4, { cls: 'dk', r: 2 }); s.cyl(196 + i * 26, y + 1.5, 9, 5.2, 1.2, { cls: 'mt' }); });
    return s.html();
  },
  run(ui) {
    const P = this.PITCH, log = struck('bar', 'strike');
    return {
      save: () => ({}), load() {},
      press(k, down) { if (!down) return; const m = P[+k.slice(1)]; log.hit(m); bell(hz(m)); }, tick: () => log.line('strike a bar') };
  },
});

// ─────────────────────────────── 5 · steel tongue drum ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'tongue', short: 'Tongue drum', name: 'Steel tongue drum', glide: true,
  hint: 'Tap a tongue · it rings',
  aria: 'Isometric steel tongue drum: a round steel shell with eight tongues cut around the top and one in the centre. Each tongue rings a note of a pentatonic scale.',
  note: 'Tap a tongue, or drag around the ring. The nine notes are an A minor pentatonic scale, so any order sounds settled; the centre tongue is the lowest. The larger a tongue, the lower it rings, and each one sustains for a couple of seconds.',
  PITCH: [60, 72, 64, 76, 67, 74, 62, 69, 57],
  scene() {
    const s = Scene();
    [30, 150, 270].forEach(a => s.cyl(n3(58 * Math.cos(a * Math.PI / 180)), n3(58 * Math.sin(a * Math.PI / 180)), 0, 7, 8, { cls: 'dk' }));
    s.cyl(0, 0, 8, 86, 54, { cls: 'mt', top: '<circle class="detail" r="80"/>' });
    this.PITCH.forEach((m, i) => { const big = 1.25 - (m - 57) / 19 * 0.5, w = n3(12 * big), len = n3(34 * big);
      const shape = i === 8 ? `<circle class="padf" r="15"/><circle class="hit" r="17"/>` + T(0, 2, 'A', { size: 5, anchor: 'middle' })
        : `<g transform="rotate(${i * 45})"><path class="padf" d="M${-w} -72V${n3(-72 + len)}A${w} ${w} 0 0 0 ${w} ${n3(-72 + len)}V-72"/><rect class="hit" x="${-w - 2}" y="-76" width="${2 * w + 4}" height="${n3(len + w + 6)}"/><g transform="translate(0 ${n3(-72 + len * 0.52)}) rotate(${-i * 45})">${T(0, 1.6, NOTE[m % 12].toUpperCase(), { size: 4.6, anchor: 'middle' })}</g></g>`;
      const a = (i * 45 - 90) * Math.PI / 180, cx = i === 8 ? 0 : 52 * Math.cos(a), cy = i === 8 ? 0 : 52 * Math.sin(a);
      s.raw([cx - 14, cy - 14, 62, cx + 14, cy + 14, 62], topSvg(0, 0, 62, shape), { k: 'g' + i, cls: 'tongue' }); });
    // makeover: the weld seam and a rolled rim round the shell, a ring of punched dots between the tongues, and a pair of mallets
    s.band(0, 0, 33, 86); s.band(0, 0, 36, 86); s.band(0, 0, 60, 86); s.band(0, 0, 10.5, 86);
    let ring = ''; for (let i = 0; i < 8; i++) { const a = (i * 45 - 67.5) * Math.PI / 180; ring += `<circle class="dot" cx="${n3(76 * Math.cos(a))}" cy="${n3(76 * Math.sin(a))}" r="1.1"/>`; }
    s.raw([-84, -84, 62, 84, 84, 62], topSvg(0, 0, 62, ring + '<circle class="detail" r="24"/>'), { cls: 'deco' });
    [0, 1].forEach(i => { s.box(104 + i * 12, 20, 0, 3, 78, 3, { cls: 'smd', r: 1.5 }); s.cyl(105.5 + i * 12, 104, 0, 6.4, 8, { cls: 'dk' }); s.band(105.5 + i * 12, 104, 4, 6.4, 'dk'); });
    return s.html();
  },
  run(ui) {
    const P = this.PITCH, log = struck('tongue', 'tap');
    return {
      save: () => ({}), load() {},
      press(k, down) { if (!down) return; const m = P[+k.slice(1)], f = hz(m); log.hit(m);
      Sound.tone({ f, d: 2.6, g: 0.4, a: 0.006 }); Sound.tone({ f: f * 2, d: 1.2, g: 0.09 }); Sound.tone({ f: f * 3, d: 0.5, g: 0.035 }); },
      tick: () => log.line('tap a tongue') };
  },
});

// ─────────────────────────────── 6 · drum kit ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'kit', short: 'Drum kit', name: 'Five-piece drum kit',
  hint: 'Hit a drum or cymbal',
  aria: 'Isometric five-piece drum kit: kick drum, snare, two rack toms, floor tom, hi-hat, crash and ride cymbals on stands. Each one sounds when struck.',
  note: 'Click any drum or cymbal. From the keyboard: <kbd>X</kbd> kick, <kbd>S</kbd> snare, <kbd>H</kbd> hi-hat, <kbd>T</kbd> and <kbd>Y</kbd> the rack toms, <kbd>F</kbd> floor tom, <kbd>C</kbd> crash, <kbd>R</kbd> ride. Drums are pitch-swept sine tones and the cymbals are filtered noise, which is close to how the first drum machines did it.',
  keys: { x: 'kick', s: 'snare', h: 'hat', t: 'tom1', y: 'tom2', f: 'floor', c: 'crash', r: 'ride' },
  scene() {
    const s = Scene(), stand = (x, y, h) => { s.cyl(x, y, 0, 9, 1.4, { cls: 'mt' }); s.cyl(x, y, 1.4, 1.3, h - 1.4, { cls: 'mt' }); };
    const rings = r => `<circle class="detail" r="${n3(r * 0.72)}"/><circle class="detail" r="${n3(r * 0.36)}"/><circle class="dot" r="1.6"/>`;
    stand(48, 40, 90); s.cyl(48, 40, 90, 24, 1.2, { k: 'crash', cls: 'mt', top: rings(24) });
    stand(164, 44, 82); s.cyl(164, 44, 82, 28, 1.2, { k: 'ride', cls: 'mt', top: rings(28) });
    stand(22, 96, 58); s.cyl(22, 96, 58, 17, 1.1, { k: 'hat', cls: 'mt' }); s.cyl(22, 96, 60.6, 17, 1.1, { k: 'hat', cls: 'mt', top: rings(17) });
    let lugs = ''; for (let a = 0; a < 8; a++) lugs += `<circle class="dot" cx="${n3(25.5 * Math.cos(a * Math.PI / 4))}" cy="${n3(25.5 * Math.sin(a * Math.PI / 4))}" r="1.1"/>`;
    s.cylY(100, 31, 56, 30, 44, { k: 'kick', cls: 'drum', cap: `<circle class="detail" r="23"/><circle class="detail" r="28"/><circle class="slot" cx="9" cy="9" r="6"/>` + T(-3, -9, 'ISO', { size: 7, anchor: 'middle' }) + T(-3, -3, 'FIVE PIECE', { size: 2.6, anchor: 'middle' }) + lugs });
    s.cyl(84, 76, 61, 1.5, 6, { cls: 'mt' }); s.cyl(118, 76, 61, 1.5, 6, { cls: 'mt' });
    s.cyl(82, 70, 67, 15, 13, { k: 'tom1', cls: 'drum', top: '<circle class="detail" r="12.6"/>', wall: lugWall(15, 13, 5) });
    s.cyl(120, 70, 67, 16.5, 14, { k: 'tom2', cls: 'drum', top: '<circle class="detail" r="14"/>', wall: lugWall(16.5, 14, 5) });
    stand(52, 116, 40); s.cyl(52, 116, 40, 19, 13, { k: 'snare', cls: 'drum', top: '<circle class="detail" r="16.4"/>', wall: lugWall(19, 13, 7) + '<path class="lead" d="M-3 0V13M3 0V13"/>' });
    [[140, 96], [166, 100], [152, 124]].forEach(([x, y]) => s.cyl(x, y, 0, 1.2, 16, { cls: 'mt' }));
    s.cyl(152, 108, 14, 22, 36, { k: 'floor', cls: 'drum', top: '<circle class="detail" r="19"/>', wall: lugWall(22, 36, 6) });
    s.box(94, 101, 0, 12, 30, 3, { cls: 'mt', r: 1.5 }); s.cyl(100, 104, 3, 2.2, 14, { cls: 'mt' });
    // makeover: a rug, a throne, hoops and bells, wing nuts, tripod feet, kick spurs, the pedal's beater, and sticks left on the floor tom
    s.box(-14, 6, -1.6, 214, 142, 1.6, { cls: 'rug', r: 7, top: '<rect class="detail" x="5" y="5" width="204" height="132" rx="4"/><rect class="detail" x="9" y="9" width="196" height="124" rx="2.5"/>' });
    [[48, 40], [164, 44], [22, 96], [52, 116]].forEach(([x, y]) => s.flat(x - 16, y - 16, 0, 32, 32, '<path class="lead" d="M16 16L30 16M16 16L9 28.1M16 16L9 3.9"/>', { cls: 'deco' }));
    s.cyl(100, 22, 0, 1.6, 30, { cls: 'mt' }); s.flat(84, 6, 0, 32, 32, '<path class="lead" d="M16 16L30 16M16 16L9 28.1M16 16L9 3.9"/>', { cls: 'deco' });
    s.cyl(100, 22, 30, 15, 6, { cls: 'dk', top: '<circle class="detail" r="11.5"/>' }); s.band(100, 22, 32, 15, 'dk');
    [['crash', 48, 40, 91.2, 5.5], ['ride', 164, 44, 83.2, 7], ['hat', 22, 96, 61.7, 4.5]].forEach(([k, x, y, z, r]) => { s.cyl(x, y, z, r, 1.8, { k, cls: 'mt' }); s.cyl(x, y, z + 1.8, 1.3, 3, { cls: 'mt deco' }); });
    [[82, 70, 67, 15, 13], [120, 70, 67, 16.5, 14], [52, 116, 40, 19, 13], [152, 108, 14, 22, 36]].forEach(([x, y, z, r, h]) => { s.band(x, y, z + 1.3, r, 'drum'); s.band(x, y, z + h - 1.3, r, 'drum'); });
    s.box(68, 92, 0, 3, 12, 3, { cls: 'mt', r: 1.5 }); s.box(129, 92, 0, 3, 12, 3, { cls: 'mt', r: 1.5 });
    s.cyl(100, 103.5, 17, 3, 5, { cls: 'lt' });
    s.box(137, 101, 50, 34, 1.7, 1.7, { cls: 'smd deco', r: 0.8 }); s.box(141, 107, 50, 34, 1.7, 1.7, { cls: 'smd deco', r: 0.8 });
    return s.html();
  },
  run(ui) {
    const NAMES = { kick: 'kick', snare: 'snare', hat: 'hi-hat', tom1: 'high tom', tom2: 'mid tom', floor: 'floor tom', crash: 'crash', ride: 'ride' }, st = { n: 0, last: null };
    return {
      save: () => ({}), load() {},
      press(k, down) { if (!down) return; Sound.get(); DRUM[k](); st.n++; st.last = k; },
      tick: () => st.last ? `${NAMES[st.last]} · ${st.n} hit${st.n === 1 ? '' : 's'}` : 'sticks ready' };
  },
});

// ─────────────────────────────── 7 · acoustic guitar ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'guitar', short: 'Guitar', name: 'Acoustic guitar', glide: true,
  hint: 'Drag across the strings · it strums',
  aria: 'Isometric acoustic guitar lying flat, with six strings, a fretboard, sound hole, bridge and headstock. Strings can be plucked or strummed and a chord card changes the fingering.',
  note: 'Click a string to pluck it, or drag across all six to strum. <kbd>1</kbd>–<kbd>6</kbd> pluck from the low E upward. <kbd>C</kbd> or the chord card steps the left hand through open strings, E minor, G, C, D and A minor; the dots on the fretboard show the fingering, and a string the chord mutes gives a dull thud. Each note is a plucked-string model (Karplus–Strong), computed when you first play it.',
  keys: { 1: 's0', 2: 's1', 3: 's2', 4: 's3', 5: 's4', 6: 's5', c: 'chord' },
  OPEN: [40, 45, 50, 55, 59, 64],
  CHORDS: [['open', [0, 0, 0, 0, 0, 0]], ['e minor', [0, 2, 2, 0, 0, 0]], ['g', [3, 2, 0, 0, 0, 3]], ['c', [-1, 3, 2, 0, 1, 0]], ['d', [-1, -1, 0, 2, 3, 2]], ['a minor', [-1, 0, 2, 2, 1, 0]]],
  scene() {
    const s = Scene(), L = 346, fret = n => 252 - L * (1 - Math.pow(2, -n / 12)), sy = i => 68.25 + i * 2.7;
    const body = 'M190 48C175 20 150 14 135 30C120 42 110 36 95 22C70 0 10 5 0 75C10 145 70 150 95 128C110 114 120 108 135 120C150 136 175 130 190 102Z';
    s.extrude(0, 0, 0, 190, 150, 38, body, { cls: 'wood', top: '<circle class="slot" cx="120" cy="75" r="19"/><circle class="detail" cx="120" cy="75" r="22.5"/><circle class="detail" cx="120" cy="75" r="24.5"/><path class="detail" d="M108 96C96 108 78 112 70 104C82 100 92 96 100 90"/>' });
    s.box(40, 52, 38, 9, 46, 3, { cls: 'dk', r: 1.5, top: '<path class="lead" d="M5.4 5V41"/>' + [0, 1, 2, 3, 4, 5].map(i => `<circle class="dot" cx="2.4" cy="${n3(sy(i) - 52)}" r=".7"/>`).join('') });
    s.box(188, 62, 28, 204, 26, 10, { cls: 'wood', r: 3 });
    let frets = '', dots = ''; for (let n = 1; n <= 19; n++) frets += `M${n3(fret(n))} 0V25`;
    [3, 5, 7, 9, 15, 17].forEach(n => { dots += `<circle class="dot" cx="${n3((fret(n) + fret(n - 1)) / 2)}" cy="12.5" r="1"/>`; });
    dots += `<circle class="dot" cx="${n3((fret(12) + fret(11)) / 2)}" cy="7.5" r="1"/><circle class="dot" cx="${n3((fret(12) + fret(11)) / 2)}" cy="17.5" r="1"/>`;
    const fingers = this.CHORDS.map(([nm, fr], ci) => `<g class="chd" data-id="ch${ci}">` + fr.map((f, i) => f > 0 ? `<circle class="cdot" cx="${n3((fret(f) + fret(f - 1)) / 2)}" cy="${n3(sy(i) - 62.5)}" r="1.25"/>` : f < 0 ? `<path class="cx" d="M254.5 ${n3(sy(i) - 63.3)}l1.6 1.6m0 -1.6l-1.6 1.6"/>` : '').join('') + `</g>`).join('');
    s.box(140, 62.5, 38, 252, 25, 2, { cls: 'dk', r: 0.5, top: `<path class="lead" d="${frets}"/>` + dots + fingers });
    s.box(392, 58, 28, 46, 34, 8, { cls: 'wood', r: 3, top: [0, 1, 2, 3, 4, 5].map(i => `<path class="string" d="M0 ${n3(sy(i) - 58)}L${10 + (i < 3 ? 2 - i : i - 3) * 14} ${i < 3 ? 6 : 28}"/>`).join('') });
    [0, 1, 2].forEach(i => { s.cyl(402 + i * 14, 64, 36, 1.7, 4, { cls: 'mt' }); s.cyl(402 + i * 14, 86, 36, 1.7, 4, { cls: 'mt' });
      s.box(399 + i * 14, 51, 30, 6, 5, 4, { cls: 'mt', r: 1.5 }); s.box(399 + i * 14, 94, 30, 6, 5, 4, { cls: 'mt', r: 1.5 }); });
    for (let i = 0; i < 6; i++) s.flat(44.5, sy(i) - 1.35, 41.4, 347.5, 2.7, `<rect class="hit" width="347.5" height="2.7"/><path class="string" style="stroke-width:${n3(2.3 - i * 0.26)}px" d="M0 1.35H347.5"/>`, { k: 's' + i, cls: 'str', id: 's' + i });
    s.box(236, 112, 0, 66, 34, 2, { k: 'chord', cls: 'mt', r: 2, top: T(5, 9, 'CHORD', { size: 3 }) + T(5, 26, '', { cls: 'ot', id: 'chname', size: 8.5 }) });
    // makeover: binding and grain on the top, the nut, a truss-rod cover, side position dots, an end pin, and a pick on the bench
    s.flat(0, 0, 38, 190, 150, `<path class="detail" transform="translate(3.6 3) scale(.962 .96)" d="${body}"/>` +
      '<path class="grain" d="M10 52C50 48 80 56 112 50M8 98C48 102 82 94 110 100M132 40C150 37 170 42 184 52M132 110C150 113 170 108 184 98M14 75C40 73 70 77 96 75"/>', { cls: 'deco' });
    s.box(391, 62.5, 38, 1.7, 25, 2.8, { cls: 'lt deco', r: 0.4 });
    s.flat(394, 69, 36, 9, 12, '<path class="detail" d="M0 3Q4.5 -1 9 3V11Q4.5 13 0 11Z"/><circle class="dot" cx="4.5" cy="3.4" r=".6"/><circle class="dot" cx="4.5" cy="10" r=".6"/>', { cls: 'deco' });
    let side = ''; [3, 5, 7, 9, 12, 15].forEach(n => { side += `<circle class="dot" cx="${n3((fret(n) + fret(n - 1)) / 2 - 48)}" cy="5" r=".7"/>`; });
    s.raw([188, 88, 28, 392, 88, 38], `<g transform="${FRONT(188, 88, 38)}">${side}</g>`, { cls: 'deco' });
    s.flat(206, 152, 0, 11, 13, '<path class="padf" d="M0.5 2.5Q5.5 -1.5 10.5 2.5Q8.5 10.5 5.5 12.5Q2.5 10.5 0.5 2.5Z"/>', { cls: 'deco' });
    return s.html();
  },
  run(ui) {
    const OPEN = this.OPEN, CH = this.CHORDS, st = { ch: 0, n: 0, last: null, ring: [0, 0, 0, 0, 0, 0] };
    return {
      save: () => ({ ch: st.ch }),
      load(o) { if (Number.isInteger(o.ch) && o.ch >= 0 && o.ch < CH.length) st.ch = o.ch; },
      press(k, down, now) {
        if (!down) return;
        if (k === 'chord') { st.ch = (st.ch + 1) % CH.length; return; }
        const i = +k[1], f = CH[st.ch][1][i]; st.ring[i] = now; st.n++;
        if (f < 0) { st.last = null; st.mute = i; Sound.noise({ type: 'lowpass', f: 300, d: 0.04, g: 0.25 }); return; }
        st.mute = -1; st.last = [i, OPEN[i] + f]; Sound.pluck(hz(OPEN[i] + f), { g: 0.55 });
      },
      tick(now) {
        CH.forEach((_, ci) => ui.cls('ch' + ci, 'show', ci === st.ch)); ui.txt('chname', CH[st.ch][0].toUpperCase().replace(' MINOR', 'm'));
        for (let i = 0; i < 6; i++) ui.cls('s' + i, 'ring', now - st.ring[i] < 350);
        const head = `chord ${CH[st.ch][0]}`;
        return st.mute >= 0 ? `${head} · string ${6 - st.mute} muted` : st.last ? `${head} · string ${6 - st.last[0]} · ${noteName(st.last[1])} ${hz(st.last[1]).toFixed(1)} hz` : `${head} · strum it`;
      },
    };
  },
});

// ─────────────────────────────── 8 · turntable ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'deck', short: 'Turntable', name: 'Turntable',
  hint: 'Press start · the record plays',
  aria: 'Isometric record turntable with a platter and record, tonearm, start button, two speed buttons and a pitch slider. Starting it spins the record, swings the arm over and plays a looping groove.',
  note: '<kbd>P</kbd> or START·STOP spins the record and swings the arm across. <kbd>3</kbd> and <kbd>4</kbd> or the two small buttons choose 33 or 45 rpm, and <kbd>F</kbd> or the slider steps the pitch fader: −8%, 0, +8%. As on a real deck, speed changes tempo and pitch together. The platter turns at the true rate, 33⅓ turns a minute.',
  keys: { p: 'start', 3: 'r33', 4: 'r45', f: 'pitch' },
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 300, 232, 26, { r: 7, top: T(14, 190, 'START · STOP', { size: 3 }) + T(60, 190, '33', { size: 3 }) + T(80, 190, '45', { size: 3 }) + T(262, 112, 'PITCH', { size: 3 }) });
    let strobe = ''; for (let a = -84; a <= 84; a += 6) { const x = n3(98 / Math.SQRT2 * Math.sin(a * Math.PI / 180)); strobe += `<path class="lead" d="M${x} 1.6V3.4M${x} 4.6V6"/>`; }
    s.cyl(118, 112, 26, 98, 7, { cls: 'mt', wall: strobe });
    let grooves = ''; [86, 79, 72, 65, 58, 51, 44, 37].forEach(r => { grooves += `<circle class="detail" r="${r}"/>`; });
    s.cyl(118, 112, 33, 92, 1.6, { cls: 'dk', top: `<g class="spin" data-id="rec"><circle r="92" fill="none"/>${grooves}<circle class="padf" r="30"/><path class="lead" d="M-22 0H-8M8 0H22"/>` + T(0, -12, 'SIDE A', { size: 4.4, anchor: 'middle' }) + T(0, 17, '33⅓', { size: 4, anchor: 'middle' }) + `</g><circle class="dot" r="2.2"/>` });
    s.cyl(258, 50, 26, 15, 9, { cls: 'mt' });
    s.raw([175, 22, 44, 275, 175, 44], topSvg(258, 50, 44, `<g class="arm" data-id="arm"><rect class="padf" x="-8.5" y="-40" width="17" height="19" rx="4"/><rect class="padf" x="-2.6" y="-24" width="5.2" height="140" rx="2.6"/><circle class="padf" r="7"/><rect class="padf" x="-7" y="110" width="14" height="24" rx="2"/><path class="lead" d="M-7 126H7"/></g>`));
    s.box(12, 196, 26, 36, 24, 4, { k: 'start', cls: 'mt', r: 2 });
    s.box(58, 198, 26, 16, 18, 3, { k: 'r33', cls: 'mt', r: 2 }); s.box(78, 198, 26, 16, 18, 3, { k: 'r45', cls: 'mt', r: 2 });
    s.box(264, 122, 26, 12, 84, 2, { cls: 'dk', r: 2, top: '<path class="detail" d="M6 8V76"/>' });
    s.box(259, 158, 28, 22, 12, 6, { k: 'pitch', cls: 'mt fader', r: 2, top: '<path class="lead" d="M4 6H18"/>' });
    // makeover: feet, lid hinges, the arm rest and cue lever, an anti-skate dial, a 45 adapter, a pitch scale, panel screws and a pilot lamp
    feet(s, [[24, 24], [276, 24], [24, 208], [276, 208]], 13, 5);
    s.box(40, -5, 12, 26, 6, 15, { cls: 'dk', r: 1.5 }); s.box(234, -5, 12, 26, 6, 15, { cls: 'dk', r: 1.5 });
    s.cyl(272, 118, 26, 3.2, 13, { cls: 'mt' }); s.box(264, 114.5, 39, 12, 7, 3, { cls: 'dk', r: 1.5 });
    s.box(278, 62, 26, 12, 24, 3, { cls: 'mt', r: 1.5 }); s.box(281.5, 66, 29, 5, 14, 6, { cls: 'lt', r: 1.5 });
    s.cyl(284, 30, 26, 7, 3.4, { cls: 'mt', top: ticks(0, 0, 3.4, 5.6, 7) });
    s.cyl(34, 36, 26, 11, 5, { cls: 'mt', top: '<circle class="slot" r="3.8"/><circle class="detail" r="8"/>' });
    let scale = ''; for (let i = 0; i <= 8; i++) scale += `M${i % 4 ? 3 : 0} ${n3(8 + i * 8.5)}H7`;
    s.flat(279, 122, 26, 14, 84, `<path class="lead" d="${scale}"/>` + T(9, 9.6, '+8', { size: 2.4 }) + T(9, 43, '0', { size: 2.4 }) + T(9, 77, '−8', { size: 2.4 }), { cls: 'deco' });
    s.flat(0, 0, 26, 300, 232, screws([[7, 7], [293, 7], [7, 225], [293, 225]]) + '<circle class="detail" cx="118" cy="112" r="103"/>' + T(104, 222, 'QUARTZ · DIRECT DRIVE', { size: 2.8 }), { cls: 'deco' });
    s.box(102, 202, 26, 7, 4, 2, { cls: 'led', id: 'lamp', r: 1 }); s.text(112, 206, 26, 'POWER', { size: 2.6 });
    return s.html();
  },
  run(ui) {
    // four bars: A minor 7, D minor 7, G7, C major 7. One step is an eighth note.
    const BARS = [[45, [57, 60, 64, 67]], [38, [57, 60, 62, 65]], [43, [55, 59, 62, 65]], [36, [55, 59, 60, 64]]], PITCH = [-8, 0, 8];
    const st = { on: false, rpm: 33, pitch: 1, i: 0, next: 0, q: [] }, spin = ui.spin('rec');
    const rate = () => (st.rpm === 45 ? 45 / (100 / 3) : 1) * (1 + PITCH[st.pitch] / 100);
    return {
      save: () => ({ rpm: st.rpm, p: st.pitch }),
      load(o) { if (o.rpm === 33 || o.rpm === 45) st.rpm = o.rpm; if ([0, 1, 2].includes(o.p)) st.pitch = o.p; },
      press(k, down) {
        if (!down) return; const c = Sound.get();
        if (k === 'start') { st.on = !st.on; st.i = 0; st.q = []; st.next = c ? c.currentTime + 0.5 : 0; }
        else if (k === 'pitch') st.pitch = (st.pitch + 1) % 3; else st.rpm = k === 'r33' ? 33 : 45;
      },
      stop() { st.on = false; },
      tick() {
        const r = rate(), c = st.on && Sound.get(), dur = 60 / (84 * r) / 2;
        if (c) { if (st.next < c.currentTime - 0.3) st.next = c.currentTime + 0.05;
          while (st.next < c.currentTime + 0.16) { const step = st.i % 32, bar = BARS[step >> 3], n = step & 7, t = st.next;
            if (n === 0 || n === 3 || n === 6) Sound.tone({ type: 'triangle', f: hz(bar[0]) * r, d: 0.45, g: 0.5, t });
            if (n === 0 || n === 5) bar[1].forEach(m => Sound.tone({ type: 'triangle', f: hz(m) * r, d: 0.9, g: 0.09, a: 0.02, t }));
            if (n === 0 || n === 5) Sound.tone({ f: 120 * r, to: 45, sweep: 0.1, d: 0.25, g: 0.5, t });
            if (n === 4) Sound.noise({ type: 'bandpass', f: 1700 * r, d: 0.12, g: 0.22, t });
            Sound.noise({ f: 8000, d: 0.03, g: n % 2 ? 0.05 : 0.09, t });
            st.q.push([t, step]); st.next += dur; st.i++; }
          while (st.q.length > 1 && st.q[1][0] <= c.currentTime) st.q.shift(); }
        spin(st.on ? r * (100 / 3) / 60 : 0);
        ui.cls('arm', 'play', st.on); ui.cls('lamp', 'on', st.on); ui.kcls('start', 'sel', st.on); ui.kcls('r33', 'sel', st.rpm === 33); ui.kcls('r45', 'sel', st.rpm === 45);
        [0, 1, 2].forEach(p => ui.kcls('pitch', 'p' + p, st.pitch === p));
        const step = c && st.q.length && st.q[0][0] <= c.currentTime ? st.q[0][1] : 0, p = PITCH[st.pitch];
        return (st.on ? 'playing' : 'stopped') + ` · ${st.rpm} rpm · pitch ${p > 0 ? '+' : ''}${p}%` + (st.on ? ` · bar ${(step >> 3) + 1} of 4` : '');
      },
    };
  },
});

// ─────────────────────────────── 9 · theremin ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'theremin', short: 'Theremin', name: 'Theremin', glide: true,
  hint: 'Press and move in the air · it sings',
  aria: 'Isometric theremin: a cabinet with a tall pitch antenna on the right and a loop antenna on the left. Holding and moving the pointer in the space above the cabinet plays a continuous tone: sideways changes pitch, height changes volume.',
  note: 'Press in the gridded space above the cabinet and keep holding while you move. Toward the tall antenna on the right the pitch rises, across three octaves from C3; higher up is louder. Nothing snaps to a note, which is the whole instrument: the readout shows the nearest note and how many cents you are off it.',
  scene() {
    const s = Scene();
    let grille = ''; for (let x = 0; x < 14; x++) grille += `M${100 + x * 5} 14V44`;
    s.box(0, 0, 0, 240, 90, 58, { r: 5, front: `<path class="detail" d="${grille}"/><circle class="padf" cx="38" cy="29" r="9"/><path class="lead" d="M38 29V21"/><circle class="padf" cx="68" cy="29" r="9"/><path class="lead" d="M68 29L74 24"/>` + T(29, 49, 'PITCH', { size: 3.4 }) + T(60, 49, 'TONE', { size: 3.4 }) + T(190, 30, 'ÆTHER', { size: 5 }) });
    s.raw([-84, 26, 30, 0, 64, 30], topSvg(-84, 26, 30, '<path class="padf" fill-rule="evenodd" d="M84 6H22a13 13 0 0 0 0 26H84v-6H22a7 7 0 0 1 0-14H84z"/>'));
    s.cyl(228, 45, 58, 2.4, 160, { cls: 'mt' }); s.cyl(228, 45, 58, 5, 4, { cls: 'mt' });
    let grid = ''; for (let i = 0; i <= 12; i++) grid += `M${n3(i * 205 / 12)} 0V200`; for (let j = 0; j <= 4; j++) grid += `M0 ${j * 32.5}H205`;
    s.raw([10, 45, 70, 215, 45, 200], `<g transform="${FRONT(10, 45, 200)}"><rect class="hit" width="205" height="130"/><path class="air" d="${grid}"/>` +
      T(0, 137, 'C3', { size: 3.4 }) + T(68, 137, 'C4', { size: 3.4, anchor: 'middle' }) + T(137, 137, 'C5', { size: 3.4, anchor: 'middle' }) + T(205, 137, 'C6', { size: 3.4, anchor: 'end' }) +
      `<circle class="hand" data-id="hand" r="4.5" cx="100" cy="65"/></g>`, { k: 'air', cls: 'airp' });
    // makeover: wooden end panels, feet, a volume knob, pilot lamp and output socket on the front, corner screws, and vent slots on top
    s.box(-6, -3, 0, 6, 96, 61, { cls: 'wood', r: 2.5 }); s.box(240, -3, 0, 6, 96, 61, { cls: 'wood', r: 2.5 });
    feet(s, [[14, 14], [226, 14], [14, 76], [226, 76]], 6, 4);
    s.raw([0, 90, 0, 240, 90, 58], `<g transform="${FRONT(0, 90, 58)}">` + screws([[7, 7], [233, 7], [7, 51], [233, 51]]) + ticks(38, 29, 11, 13.5) + ticks(68, 29, 11, 13.5) +
      '<rect class="jled" data-id="lamp" x="176" y="42" width="7" height="3.4" rx="1"/><circle class="slot" cx="214" cy="44" r="4"/><circle class="detail" cx="214" cy="44" r="6"/><path class="detail" d="M94 10V48M172 10V48"/>' +
      T(176, 51, 'ON', { size: 2.6 }) + T(214, 54.6, 'OUT', { size: 2.6, anchor: 'middle' }) + `</g>`, { cls: 'deco' });
    s.flat(0, 0, 58, 240, 90, '<path class="detail" d="M70 62H170M70 68H170M70 74H170M70 80H170"/>' + screws([[8, 8], [8, 82]]) + '<circle class="detail" cx="228" cy="45" r="9"/>', { cls: 'deco' });
    s.band(228, 45, 60, 5); s.band(228, 45, 120, 2.4); s.band(228, 45, 170, 2.4);
    return s.html();
  },
  run(ui) {
    const st = { on: false, u: 0.5, v: 0.5 }; let v = null;
    const freq = () => 130.81 * Math.pow(2, st.u * 3), vol = () => 1 - st.v;
    const voice = () => { const c = Sound.get(); if (!c || v) return v;
      const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o2.type = 'triangle'; g2.gain.value = 0.25; g.gain.value = 0; lfo.frequency.value = 5.5; lg.gain.value = 3;
      lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency); o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(Sound.out());
      o1.start(); o2.start(); lfo.start(); return (v = { o1, o2, g }); };
    const set = () => { if (!v) return; const t = Sound.now(); v.o1.frequency.setTargetAtTime(freq(), t, 0.02); v.o2.frequency.setTargetAtTime(freq(), t, 0.02); v.g.gain.setTargetAtTime(st.on ? vol() * 0.3 : 0, t, 0.04); };
    return {
      save: () => ({}), load() {},
      move(k, p) { if (p) { st.u = p[0]; st.v = p[1]; set(); } },
      press(k, down) { st.on = down; if (down) voice(); set(); },
      stop() { st.on = false; set(); },
      tick() {
        ui.attr('hand', 'cx', n3(st.u * 205)); ui.attr('hand', 'cy', n3(st.v * 130)); ui.cls('hand', 'on', st.on); ui.cls('lamp', 'on', st.on);
        if (!st.on) return 'hands off';
        const f = freq(), m = 69 + 12 * Math.log2(f / 440), near = Math.round(m), cents = Math.round((m - near) * 100);
        return `${noteName(near)} ${cents >= 0 ? '+' : ''}${cents} cents · ${f.toFixed(1)} hz · vol ${Math.round(vol() * 100)}%`;
      },
    };
  },
});

// ─────────────────────────────── 10 · music box ───────────────────────────────
BOARDS.push({
  cat: 'music', slug: 'musicbox', short: 'Music box', name: 'Music box movement', glide: true,
  hint: 'Turn the crank · it plays a lullaby',
  aria: 'Isometric music box movement: a pinned brass cylinder on two bearings, a steel comb of eighteen teeth, and a crank. The crank plays a lullaby and each tooth lights as it sounds; teeth can also be plucked by hand.',
  note: '<kbd>P</kbd> or the crank handle starts and stops the cylinder, which plays Brahms’ Lullaby and lights each tooth of the comb as it is plucked. You can also pluck teeth yourself, or drag along the comb: the long teeth on the left are the low notes.',
  keys: { p: 'crank' },
  TEETH: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 89],
  TUNE: [[64, .5], [64, .5], [67, 1.5], [64, .5], [64, 1], [67, 2], [64, .5], [67, .5], [72, 1], [71, 1.5], [69, .5], [69, 1], [67, 2], [62, .5], [64, .5], [65, 1], [62, 1], [62, .5], [64, .5], [65, 2], [62, .5], [65, .5], [71, .5], [69, .5], [67, 1], [71, 1], [72, 2], [0, 1]],
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 172, 122, 10, { r: 5, top: hole(8, 8, 2) + hole(164, 8, 2) + hole(8, 114, 2) + hole(164, 114, 2) });
    s.box(30, 38, 10, 8, 26, 26, { cls: 'mt', r: 2 }); s.box(124, 38, 10, 8, 26, 26, { cls: 'mt', r: 2 });
    // each pin rides round the barrel: across the visible half on a sine, then out of sight round the back, each at its own phase
    const rand = rng(5), Q = n3(15 / Math.SQRT2); let pins = '<path class="detail" d="M0 3V83"/>';
    for (let i = 0; i < 72; i++) pins += `<g class="pinr" style="--q:${Q};animation-delay:${n3(-rand() * 4)}s"><circle class="dot" cy="${n3(4 + Math.floor(rand() * 18) * 4.6)}" r=".75"/></g>`;
    s.cylX(51, 35, 38, 15, 86, { cls: 'mt', id: 'drum', wall: pins, cap: '<g class="spin" data-id="cyl"><circle r="15" fill="none"/><path class="edge" d="M0 0V-12M0 0H9M0 0L-7 7"/></g><circle class="dot" r="1.6"/>' });
    s.cylX(51, 35, 132, 2.2, 14, { cls: 'mt' });
    s.box(145, 48, 26, 5, 6, 30, { k: 'crank', cls: 'mt', r: 2 }); s.box(150, 46, 49, 15, 10, 8, { k: 'crank', cls: 'lt', r: 3 });
    s.box(40, 88, 10, 86, 22, 7, { cls: 'mt', r: 1.5, top: '<circle class="dot" cx="10" cy="11" r="2"/><circle class="dot" cx="43" cy="11" r="2"/><circle class="dot" cx="76" cy="11" r="2"/>' });
    this.TEETH.forEach((m, i) => { const L = 30 - i * 0.9; s.box(41.6 + i * 4.6, 88 - L, 15.4, 3.7, L, 1, { k: 'm' + i, cls: 'mt', id: 'm' + i, r: 0.6 }); });
    // makeover: a drive gear on the shaft, a spinning air-brake governor, feet, screws, an inlaid border and the tune engraved on the bed
    let teeth = ''; for (let i = 0; i < 16; i++) teeth += `<path class="lead" transform="rotate(${i * 22.5})" d="M0 -9.4V-12"/>`;
    s.cylX(51, 35, 133.5, 12, 3, { cls: 'mt', cap: `<g class="spin" data-id="gear"><circle r="12" fill="none"/>${teeth}<circle class="detail" r="8.6"/><circle class="detail" r="4"/></g>` });
    s.box(12, 96, 10, 16, 9, 5, { cls: 'mt', r: 1 }); s.cyl(20, 100.5, 15, 1.8, 11, { cls: 'mt' });
    s.raw([10, 90, 26, 30, 110, 26], topSvg(20, 100.5, 26, '<g class="spin" data-id="gov"><circle r="10" fill="none"/><rect class="padf" x="-10" y="-2.2" width="20" height="4.4" rx="1.2"/><rect class="padf" x="-2.2" y="-10" width="4.4" height="20" rx="1.2"/></g><circle class="dot" r="1.3"/>'), { cls: 'deco' });
    feet(s, [[12, 12], [160, 12], [12, 110], [160, 110]], 5, 3);
    s.flat(0, 0, 10, 172, 122, '<rect class="detail" x="4" y="4" width="164" height="114" rx="3"/>' + T(86, 118.4, 'J. BRAHMS · WIEGENLIED · OP. 49 No. 4', { size: 2.5, anchor: 'middle' }) + T(86, 22, '18 NOTE MOVEMENT', { size: 2.5, anchor: 'middle' }), { cls: 'deco' });
    s.flat(30, 38, 36, 8, 26, screws([[4, 5], [4, 21]]), { cls: 'deco' }); s.flat(124, 38, 36, 8, 26, screws([[4, 5], [4, 21]]), { cls: 'deco' });
    return s.html();
  },
  run(ui) {
    const TEETH = this.TEETH, TUNE = this.TUNE, st = { on: false, i: 0, next: 0, q: [], manual: {} }, spin = ui.spin('cyl'), gear = ui.spin('gear'), gov = ui.spin('gov');
    const ping = (m, t) => { const f = hz(m) * 2; Sound.tone({ f, t, d: 1.3, g: 0.28 }); Sound.tone({ f: f * 2, t, d: 0.35, g: 0.07 }); Sound.tone({ f: f * 3.01, t, d: 0.12, g: 0.03 }); };
    return {
      save: () => ({}), load() {},
      press(k, down, now) {
        if (!down) return; const c = Sound.get();
        if (k === 'crank') { st.on = !st.on; st.i = 0; st.q = []; st.next = c ? c.currentTime + 0.15 : 0; }
        else { const i = +k.slice(1); ping(TEETH[i]); st.manual[i] = now; }
      },
      stop() { st.on = false; },
      tick(now) {
        const c = st.on && Sound.get(), beat = 60 / 92;
        if (c) { if (st.next < c.currentTime - 0.3) st.next = c.currentTime + 0.05;
          while (st.next < c.currentTime + 0.16) { const [m, len] = TUNE[st.i % TUNE.length]; if (m) ping(m, st.next); st.q.push([st.next, st.i % TUNE.length]); st.next += len * beat; st.i++; }
          while (st.q.length > 1 && st.q[1][0] <= c.currentTime) st.q.shift(); }
        const cur = c && st.q.length && st.q[0][0] <= c.currentTime ? st.q[0] : null;
        const sounding = cur && c.currentTime - cur[0] < 0.22 ? TEETH.indexOf(TUNE[cur[1]][0]) : -1;
        TEETH.forEach((_, i) => ui.cls('m' + i, 'lit', i === sounding || now - (st.manual[i] || -1e9) < 220));
        spin(st.on ? 0.25 : 0); gear(st.on ? 0.25 : 0); gov(st.on ? 2.2 : 0); ui.cls('drum', 'roll', st.on); ui.kcls('crank', 'sel', st.on);
        if (!st.on) return 'wound down · turn the crank';
        const m = cur ? TUNE[cur[1]][0] : 0;
        return `playing · ${m ? 'note ' + noteName(m) : 'rest'} · ${cur ? cur[1] + 1 : 1} of ${TUNE.length}`;
      },
    };
  },
});
