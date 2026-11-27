'use strict';
/* Ten household appliances. Each runs a small physical model behind its readout: a boiler against its losses,
   a thermostat with hysteresis, a countdown held as a deadline, a load cell that settles.
   Lengths are millimetres at believable sizes, placed from memory rather than from drawings.
   Sound is synthesised through the Sound module and kept modest: clicks, hums and a bell. */
(() => {
category('home', 'Home & kitchen', { sound: true });

// ---- detailing helpers: none of these take part in operating a figure ----
const rad = a => a * Math.PI / 180;
// a point on a dial: angles are degrees clockwise from straight up, as a pointer turned by rotate() reads them
const polar = (cx, cy, r, a) => [n3(cx + r * Math.sin(rad(a))), n3(cy - r * Math.cos(rad(a)))];
const dialTicks = (cx, cy, r0, r1, n, a0 = -120, a1 = 120, cls = 'lead') => { let d = '';
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / (n - 1), p = polar(cx, cy, r0, a), q = polar(cx, cy, r1, a); d += `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`; }
  return `<path class="${cls}" d="${d}"/>`; };
const dialNums = (cx, cy, r, labels, a0 = -120, a1 = 120, size = 3) => labels.map((str, i) => { const p = polar(cx, cy, r, a0 + (a1 - a0) * i / (labels.length - 1));
  return T(p[0], p[1] + size * 0.35, str, { size, anchor: 'middle' }); }).join('');
const pointer = (id, r) => `<circle class="detail" r="${n3(r * 0.72)}"/><g data-id="${id}"><path class="edge" d="M0 ${n3(-r * 0.2)}V${n3(-r * 0.92)}"/></g>`;
const rows = (x, y, w, n, gap, cls = 'detail') => { let d = ''; for (let i = 0; i < n; i++) d += `M${x} ${n3(y + i * gap)}H${x + w}`; return `<path class="${cls}" d="${d}"/>`; };
const cols = (x, y, h, n, gap, cls = 'detail') => { let d = ''; for (let i = 0; i < n; i++) d += `M${n3(x + i * gap)} ${y}V${y + h}`; return `<path class="${cls}" d="${d}"/>`; };
const lamp = (id, x, y, w = 8, h = 4) => `<rect class="jled" data-id="${id}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${n3(Math.min(w, h) / 4)}"/>`;
// screw heads on a face, slotted
const screws = (pts, r = 2.6) => pts.map(([x, y]) => `<circle class="padf" cx="${x}" cy="${y}" r="${r}"/><path class="detail" d="M${n3(x - r * 0.7)} ${n3(y - r * 0.3)}L${n3(x + r * 0.7)} ${n3(y + r * 0.3)}"/>`).join('');
const feet = (s, pts, r = 6, h = 4) => pts.forEach(([x, y]) => s.cyl(x, y, -h, r, h, { cls: 'dk' }));
// a mains lead lying on the table, ending in a plug; its points come from the kernel, never typed as screen coordinates
function cord(s, pts) {
  const f = p => P(...p).map(n3).join(' '); let d = `M${f(pts[0])}`;
  for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], m = i === pts.length - 2 ? b : a.map((v, j) => (v + b[j]) / 2); d += `Q${f(a)} ${f(m)}`; }
  const lo = [0, 1, 2].map(j => Math.min(...pts.map(p => p[j]))), hi = [0, 1, 2].map(j => Math.max(...pts.map(p => p[j])));
  s.raw([...lo, ...hi], `<path class="wire" d="${d}"/>`, { cls: 'deco' });
  const e = pts[pts.length - 1];
  s.box(e[0], e[1] - 7, 0, 20, 14, 11, { cls: 'dk deco', r: 2 });
  s.box(e[0] + 20, e[1] - 4.5, 4, 9, 1.6, 3.5, { cls: 'mt deco' }); s.box(e[0] + 20, e[1] + 2.9, 4, 9, 1.6, 3.5, { cls: 'mt deco' });
}
// a part that both travels and takes presses: the outer group is moved by the firmware, the inner one sinks when held
const mover = (s, id, k, cls, b, svg) => s.raw(b, `<g class="press ${cls}" data-k="${k}">${svg}</g>`, { id });

// ---- sound: short synthesised events, plus two sources that must be fed from tick() and fade by themselves if it stops ----
const bg = fn => { if (Sound.out()) fn(); };                         // for sounds a timer makes: never start audio outside a press
const click = (g = 0.22) => Sound.noise({ type: 'bandpass', f: 2600, d: 0.03, g });
const clunk = () => { Sound.noise({ type: 'lowpass', f: 600, d: 0.07, g: 0.45 }); Sound.tone({ f: 130, to: 60, d: 0.09, g: 0.25 }); };
const thud = () => Sound.noise({ type: 'lowpass', f: 320, d: 0.1, g: 0.35 });
const beep = (f = 1900, t) => Sound.tone({ f, d: 0.09, g: 0.1, type: 'square', t });
const ding = () => { Sound.tone({ f: 1568, d: 1.3, g: 0.22 }); Sound.tone({ f: 1568 * 2.76, d: 0.4, g: 0.07 }); };
const beeps = () => { const t = Sound.now(); for (let i = 0; i < 3; i++) Sound.tone({ f: 1900, d: 0.16, g: 0.1, type: 'square', t: t + 0.02 + i * 0.36 }); };
function Hum(type = 'sawtooth', cutoff = 600) {                      // a motor or transformer: one filtered oscillator held open by set()
  let n = null;
  return {
    set(f, g) {
      if (!Sound.out()) return; const c = Sound.get(); if (!c) return;
      if (!n) { const osc = c.createOscillator(), lp = c.createBiquadFilter(), gain = c.createGain(); osc.type = type; osc.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cutoff; gain.gain.value = 0.0001;
        osc.connect(lp); lp.connect(gain); gain.connect(Sound.out()); osc.start(); n = { osc, gain }; }
      const t = c.currentTime; n.osc.frequency.setTargetAtTime(Math.max(20, f), t, 0.05);
      n.gain.gain.cancelScheduledValues(t); n.gain.gain.setTargetAtTime(Math.max(0.0001, g), t, 0.04); n.gain.gain.setTargetAtTime(0.0001, t + 0.35, 0.08);
    },
    stop() { if (!n) return; const c = Sound.get(), m = n; n = null; if (!c) return;
      try { m.gain.gain.cancelScheduledValues(c.currentTime); m.gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.03); m.osc.stop(c.currentTime + 0.3); } catch (err) { /* already stopped */ } },
  };
}
const Rumble = () => { let next = 0;                                 // water, steam, static: overlapping bursts of filtered noise
  return o => { if (!Sound.out() || !(o.g > 0.002)) return; const t = Sound.now(); if (t < next) return; const d = o.d || 0.25; next = t + d * 0.55; Sound.noise({ type: o.type || 'lowpass', f: o.f, d, g: o.g, a: 0.05 }); }; };

// ---- time ----
// seconds since the last call, clamped so a figure that was off screen does not leap
const step = (st, now) => { const dt = st.t == null ? 0 : clamp((now - st.t) / 1000, 0, 0.25); st.t = now; return dt; };
// a countdown kept as a deadline while it runs and as milliseconds left while it waits, so it stays right when nobody is looking
const remain = (st, now) => { if (st.run) { if (st.end == null) st.end = now + st.left; st.left = Math.max(0, st.end - now); } else st.end = null; return st.left; };
const clock = ms => { const sec = Math.ceil(ms / 1000); return `${Math.floor(sec / 60)}:${two(sec % 60)}`; };
const num = v => typeof v === 'number' && isFinite(v);

// ─────────────────────────────── 1 · espresso machine ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'espresso', short: 'Espresso', name: 'Espresso machine',
  hint: 'Power on · wait for ready · pull a shot',
  aria: 'Isometric espresso machine with a boiler, a group head over a cup, a pressure gauge, three buttons and a steam knob. Switching it on heats the boiler; pulling a shot builds pump pressure and fills the cup.',
  note: '<kbd>P</kbd> switches the boiler on; it heats to about 93 °C and its thermostat then holds it there, the HEAT lamp showing each time the element cuts in. Once READY is lit, <kbd>B</kbd> pulls a shot: three seconds of pre-infusion at 3 bar, then 9 bar, with coffee flowing in proportion to pressure until the dose is in the cup. <kbd>D</kbd> chooses a single (30 ml) or double (60 ml). <kbd>S</kbd> or the knob on the side opens the steam wand, which costs the boiler heat. Heating is quicker than life; the shot runs in real time.',
  keys: { p: 'pwr', b: 'brew', d: 'dose', s: 'steam' },
  scene() {
    const s = Scene();
    feet(s, [[22, 22], [218, 22], [22, 258], [218, 258]], 9, 6);
    // base, with the drip tray grille at the front
    s.box(0, 0, 0, 240, 280, 45, { r: 6, top: '<rect class="slot" x="18" y="158" width="204" height="112" rx="4"/>' + rows(24, 166, 192, 11, 9.6, 'lead'),
      front: T(120, 30, 'DRIP TRAY', { size: 7, anchor: 'middle' }) + '<path class="detail" d="M14 12H226"/>', side: '<path class="detail" d="M10 12H270"/>' });
    // boiler housing: cup warmer on top, steam knob, sight glass and vents on the side
    s.box(0, 0, 45, 240, 150, 285, { r: 6, top: '<rect class="detail" x="12" y="76" width="216" height="66" rx="4"/>' + cols(24, 82, 54, 13, 16),
      front: '<rect class="detail" x="20" y="95" width="200" height="178" rx="4"/>',
      side: '<rect class="slot" x="104" y="36" width="9" height="104" rx="3"/><path class="lead" d="M108.5 84V136"/>' + rows(116, 46, 5, 6, 18) + T(108, 152, 'WATER', { size: 4.5, anchor: 'middle' }) + rows(66, 196, 70, 8, 8) + dialTicks(40, 40, 19, 23, 5, -90, 90) + T(40, 70, 'STEAM', { size: 5, anchor: 'middle' }) + '<rect class="detail" x="8" y="8" width="134" height="269" rx="5"/>' });
    s.box(20, 8, 330, 200, 60, 6, { cls: 'dk', r: 4, top: '<rect class="slot" x="78" y="22" width="44" height="14" rx="6"/>' + T(100, 52, 'WATER TANK', { size: 5, anchor: 'middle' }) });
    s.cyl(62, 110, 330, 23, 40, { cls: 'lt deco', top: '<circle class="detail" r="19"/>' }); s.cyl(118, 108, 330, 23, 40, { cls: 'lt deco', top: '<circle class="detail" r="19"/>' });
    // head overhanging the tray: gauge, display, lamps and the three buttons on its front
    s.box(30, 150, 250, 180, 60, 80, { r: 4, top: T(90, 36, 'ESPRESSO · 15 BAR PUMP', { size: 6.5, anchor: 'middle' }) + '<rect class="detail" x="6" y="6" width="168" height="48" rx="3"/>',
      front: '<circle class="glass" cx="38" cy="40" r="29"/>' + dialTicks(38, 40, 21, 26, 13) + dialNums(38, 40, 16, ['0', '3', '6', '9', '12']) + T(38, 61, 'bar', { size: 3.4, anchor: 'middle' }) +
        '<g data-id="needle"><path class="trace" d="M38 44V17"/></g><circle class="dot" cx="38" cy="40" r="2"/>' +
        '<rect class="glass" x="74" y="7" width="98" height="24" rx="2"/>' + T(79, 24.5, '', { cls: 'ot', id: 'lcd', size: 7.4 }) +
        lamp('heat', 76, 36, 9, 4) + T(88, 40, 'HEAT', { size: 3.6 }) + lamp('rdy', 124, 36, 9, 4) + T(136, 40, 'READY', { size: 3.6 }) });
    [['pwr', 'PWR'], ['brew', 'SHOT'], ['dose', '1 · 2']].forEach(([k, cap], i) =>
      s.box(104 + i * 33, 210, 260, 28, 4, 24, { k, cls: 'mt', r: 2, front: T(14, 14.5, cap, { cls: 'mark', size: 5.4, anchor: 'middle' }) }));
    // group head, portafilter with its handle toward the viewer, cup on the tray
    s.cyl(120, 180, 232, 30, 18, { cls: 'mt' }); s.cyl(120, 180, 214, 30, 18, { cls: 'dk' }); s.band(120, 180, 223, 30);
    s.box(112, 174, 206, 16, 12, 8, { cls: 'mt' });
    s.box(113, 210, 216, 14, 86, 13, { cls: 'dk', r: 3, top: rows(3, 60, 8, 4, 6) });
    s.cyl(120, 180, 45, 28, 52, { cls: 'lt', top: '<circle class="detail" r="24.5"/><circle class="slot" data-id="coffee" r="0.01"/>' });
    s.box(148, 174, 58, 9, 12, 26, { cls: 'lt', r: 2 });
    s.box(119, 179, 97, 2, 2, 109, { cls: 'dk deco', id: 'stream' });
    // steam wand on its pivot, with a puff at the tip, and the knob that opens it
    s.box(210, 176, 262, 16, 8, 8, { cls: 'mt' }); s.cyl(222, 180, 120, 3, 142, { cls: 'mt' }); s.cyl(222, 180, 113, 4.5, 7, { cls: 'dk' });
    s.raw([227, 180, 58, 262, 180, 113], `<g transform="${FRONT(227, 180, 113)}" data-id="puff"><path class="air" d="M2 4C10 10 4 18 12 26M10 2C20 10 14 22 24 32M4 30C12 36 8 44 16 52"/></g>`, { cls: 'deco' });
    s.cylX(110, 290, 240, 15, 12, { k: 'steam', cls: 'dk', cap: pointer('steamk', 15) });
    cord(s, [[240, 30, 12], [275, 40, 0], [300, 95, 0], [345, 80, 0]]);
    return s.html();
  },
  run(ui) {
    const DOSE = [30, 60];
    const st = { on: false, T: 22, heat: false, brew: false, done: false, deny: false, sec: 0, ml: 0, bar: 0, dose: 0, steam: false, t: null };
    const pump = Hum('sawtooth', 480), hiss = Rumble();
    return {
      press(k, down) {
        if (!down) return; click(); st.deny = false;
        if (k === 'pwr') { st.on = !st.on; if (!st.on) { st.brew = false; st.steam = false; } }
        else if (k === 'dose') { if (!st.brew) st.dose = 1 - st.dose; }
        else if (k === 'steam') st.steam = st.on && !st.steam;
        else if (st.brew) { st.brew = false; st.done = true; }
        else if (st.on && st.T >= 88) { st.brew = true; st.done = false; st.sec = 0; st.ml = 0; }
        else st.deny = true;
      },
      stop() { pump.stop(); },
      save: () => ({ on: st.on, T: Math.round(st.T), dose: st.dose, ml: Math.round(st.ml), sec: +st.sec.toFixed(1) }),
      load(o) {
        if (typeof o.on === 'boolean') st.on = o.on; if (num(o.T)) st.T = clamp(o.T, 15, 130); if (o.dose === 0 || o.dose === 1) st.dose = o.dose;
        if (num(o.ml)) st.ml = clamp(o.ml, 0, DOSE[st.dose]); if (num(o.sec)) st.sec = clamp(o.sec, 0, 99); st.done = st.ml > 0; st.brew = false;
      },
      tick(now) {
        const dt = step(st, now);
        // boiler: the element against losses to the room, with a thermostat that cuts in at 92 and out at 94
        if (!st.on) st.heat = false; else if (st.T < 92) st.heat = true; else if (st.T > 94) st.heat = false;
        const steaming = st.steam && st.T > 60;
        st.T = clamp(st.T + ((st.heat ? 6.5 : 0) - (st.T - 22) * 0.012 - (st.brew ? 0.8 : 0) - (steaming ? 2.2 : 0)) * dt, 15, 130);
        // pump: three seconds of gentle pre-infusion, then nine bar; the puck passes coffee in proportion to the pressure on it
        const goal = st.brew ? (st.sec < 3 ? 3 : 9) : 0;
        st.bar += (goal - st.bar) * (1 - Math.exp(-dt / (st.brew ? 0.7 : 0.35)));
        if (st.brew) { st.sec += dt; if (st.sec > 3) st.ml += st.bar / 9 * (st.dose ? 3 : 1.5) * dt;
          if (st.ml >= DOSE[st.dose]) { st.ml = DOSE[st.dose]; st.brew = false; st.done = true; bg(clunk); } }
        if (st.brew) pump.set(50 + st.bar * 2.5, 0.06); else pump.stop();
        if (steaming) hiss({ type: 'highpass', f: 4500, g: 0.07, d: 0.3 });
        const ready = st.on && st.T >= 88;
        ui.cls('heat', 'on', st.heat); ui.cls('rdy', 'on', ready);
        ui.kcls('pwr', 'sel', st.on); ui.kcls('brew', 'sel', st.brew); ui.kcls('dose', 'sel', st.dose === 1); ui.kcls('steam', 'sel', st.steam);
        ui.turn('needle', -120 + clamp(st.bar, 0, 12) * 20, 38, 40); ui.turn('steamk', st.steam ? 90 : 0);
        ui.attr('stream', 'visibility', st.brew && st.sec > 3 ? 'visible' : 'hidden'); ui.attr('puff', 'visibility', steaming ? 'visible' : 'hidden');
        ui.attr('coffee', 'r', n3(0.01 + 23 * Math.sqrt(st.ml / 60)));
        ui.txt('lcd', st.on ? `${Math.round(st.T)}°C ${st.sec.toFixed(1)}s ${Math.round(st.ml)}ml` : '');
        const temp = `${st.T.toFixed(1)} °c`, tail = st.steam ? ' · steam open' : '';
        if (!st.on) return `off · boiler ${temp}`;
        if (st.brew) return `${st.sec < 3 ? 'pre-infusion' : 'brewing'} · ${st.bar.toFixed(1)} bar · ${st.sec.toFixed(1)} s · ${Math.round(st.ml)} of ${DOSE[st.dose]} ml${tail}`;
        if (st.done) return `shot done · ${st.sec.toFixed(1)} s · ${Math.round(st.ml)} ml · boiler ${temp}${tail}`;
        return `${ready ? 'ready' : 'heating'} · ${temp} · ${st.dose ? 'double' : 'single'}${st.deny ? ' · not hot enough yet' : ''}${tail}`;
      },
    };
  },
});

// ─────────────────────────────── 2 · room thermostat ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'thermostat', short: 'Thermostat', name: 'Room thermostat',
  hint: 'Drag round the dial · the burner follows',
  aria: 'Isometric round wall thermostat with a set-point dial, a thermometer needle and a heating lamp, above a small plate with three buttons. The room temperature drifts toward the set point as the burner switches on and off.',
  note: 'Press or drag anywhere round the dial to turn it to that temperature, or step it half a degree with <kbd>W</kbd> (warmer) and <kbd>C</kbd> (cooler). The room loses heat to a 9 °C day outside and gains it while the burner runs; the switch has 0.3 °C of hysteresis either side of the set point, so the HEAT lamp cycles and the thermometer needle saws gently round it. <kbd>M</kbd> switches the heating off altogether and the room cools. A room really takes hours; this one takes seconds.',
  keys: { w: 'up', c: 'dn', m: 'mode' },
  scene() {
    const s = Scene();
    // a piece of panelled, plastered wall down to the skirting, the cable trunking that feeds the thermostat,
    // its backplate with two fixing screws and a small room thermometer, and the sub-base with three buttons
    const rnd = rng(11); let plaster = '';
    for (let i = 0; i < 46; i++) { const x = n3(4 + rnd() * 168), y = n3(4 + rnd() * 236); plaster += `M${x} ${y}h${n3(2 + rnd() * 5)}`; }
    s.box(0, 0, -110, 180, 6, 260, { front: cols(30, 0, 260, 5, 30) + `<path class="detail" d="${plaster}"/>` + T(6, 244, 'WALL', { size: 3 }) });
    s.box(0, 6, -110, 180, 4, 14, { cls: 'dk', front: rows(0, 4, 180, 1, 0) });
    s.box(86, 6, 134, 8, 4, 16, { front: rows(0, 4, 8, 1, 0) });
    s.box(22, 6, 22, 136, 2, 116, { r: 6, front: screws([[7, 58], [129, 58]]) +
      `<circle class="glass" cx="122" cy="100" r="9"/>${dialTicks(122, 100, 6.2, 8.2, 5)}<g transform="translate(122 100)"><g data-id="room"><path class="trace" d="M0 1.5V-7"/></g></g><circle class="dot" cx="122" cy="100" r="1"/>` +
      T(122, 114, 'ROOM', { size: 2.6, anchor: 'middle' }) });
    s.box(48, 6, 2, 84, 8, 21, { cls: 'dk', r: 2 });
    // a panel radiator below on the same circuit: convector fins on top, a thermostatic valve whose lamp shows the heating calling
    s.box(24, 12, -92, 132, 20, 64, { cls: 'deco', r: 3, top: '<rect class="slot" x="4" y="4" width="124" height="12" rx="2"/>' + cols(8, 4, 12, 30, 4, 'lead'),
      front: cols(6, 6, 52, 21, 6), side: rows(3, 6, 14, 2, 52) });
    s.cyl(170, 22, -96, 3, 16, { cls: 'mt deco' }); s.box(156, 19, -84, 14, 6, 6, { cls: 'mt deco' });
    s.cyl(170, 22, -80, 7, 26, { cls: 'dk deco', top: lamp('valve', -4, -2, 8, 4), wall: rows(-4, 6, 8, 4, 4) });
    [['dn', '▼', 52, 20], ['mode', 'HEAT', 77, 26], ['up', '▲', 108, 20]].forEach(([k, cap, x, w]) =>
      s.box(x, 14, 5, w, 3, 15, { k, cls: 'mt', r: 1.5, front: T(w / 2, 9.6, cap, { cls: 'mark', size: 4.4, anchor: 'middle' }) }));
    // fixed scale ring, the dial that turns over it, and a still centre carrying the thermometer and lamp
    s.cylY(90, 80, 6, 54, 6, { cls: 'dk', cap: dialTicks(0, 0, 40, 42.5, 41, -120, 120, 'detail') + dialTicks(0, 0, 40, 44.5, 21) + dialNums(0, 0, 49, ['10', '15', '20', '25', '30'], -120, 120, 4.4) + T(0, 51, '°C', { size: 3.6, anchor: 'middle' }) });
    s.cylY(90, 80, 12, 38, 6, { k: 'dial', cls: 'mt', cap: '<rect class="hit" x="-38" y="-38" width="76" height="76"/><circle class="detail" r="31"/>' +
      `<g data-id="ptr">${dialTicks(0, 0, 32.5, 36.5, 36, 5, 355, 'detail')}<path class="trace" d="M0 -37.5L-3.4 -30H3.4Z"/></g>` });
    s.cylY(90, 80, 18, 25, 3, { cls: 'lt deco', cap: dialTicks(0, 0, 18, 22, 11) + dialNums(0, 0, 13.5, ['10', '20', '30'], -120, 120, 3.2) +
      '<g data-id="room"><path class="trace" d="M0 4V-20"/></g><circle class="dot" r="1.6"/>' + lamp('heat', -5, 9, 10, 4) + T(0, 20, 'HEAT', { size: 2.8, anchor: 'middle' }) });
    return s.html();
  },
  run(ui) {
    const OUT = 9;                                                   // the day outside, which the room always drifts toward
    const st = { set: 21, room: 17.5, mode: 1, burn: false, duty: 0, n: 0, t: null }, flame = Hum('sine', 300);
    const setTo = v => { v = clamp(Math.round(v * 2) / 2, 10, 30); if (v !== st.set) { st.set = v; click(0.1); } };
    return {
      press(k, down) { if (!down) return; if (k === 'up') setTo(st.set + 0.5); else if (k === 'dn') setTo(st.set - 0.5); else if (k === 'mode') { st.mode = 1 - st.mode; click(); } },
      // where on the dial the pointer is, turned into the temperature printed at that angle
      move(k, p) { if (k !== 'dial' || !p) return; const dx = p[0] - 0.5, dy = p[1] - 0.5; if (Math.hypot(dx, dy) < 0.16) return;
        setTo(10 + (clamp(Math.atan2(dx, -dy) * 180 / Math.PI, -120, 120) + 120) / 12); },
      stop() { flame.stop(); },
      save: () => ({ set: st.set, room: +st.room.toFixed(1), mode: st.mode, n: st.n }),
      load(o) { if (num(o.set)) st.set = clamp(Math.round(o.set * 2) / 2, 10, 30); if (num(o.room)) st.room = clamp(o.room, OUT, 40);
        if (o.mode === 0 || o.mode === 1) st.mode = o.mode; if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 99999); },
      tick(now) {
        const dt = step(st, now), was = st.burn;
        // a snap switch with a little hysteresis, so the burner does not chatter about the set point
        if (!st.mode) st.burn = false; else if (st.room < st.set - 0.3) st.burn = true; else if (st.room > st.set + 0.3) st.burn = false;
        if (st.burn !== was) { if (st.burn) st.n = Math.min(st.n + 1, 99999); bg(() => click(0.3)); }
        st.room += ((st.burn ? 0.9 : 0) - (st.room - OUT) * 0.035) * dt;
        st.duty += ((st.burn ? 1 : 0) - st.duty) * (1 - Math.exp(-dt / 12));
        if (st.burn) flame.set(62, 0.035); else flame.stop();
        ui.turn('ptr', -120 + (st.set - 10) * 12); ui.turn('room', -120 + (clamp(st.room, 10, 30) - 10) * 12);
        ui.cls('heat', 'on', st.burn); ui.cls('valve', 'on', st.burn); ui.kcls('mode', 'sel', st.mode === 1);
        return `${st.mode ? 'heating on' : 'heating off'} · set ${st.set.toFixed(1)} °c · room ${st.room.toFixed(1)} °c · burner ${st.burn ? 'on' : 'off'} · duty ${Math.round(st.duty * 100)}% · ${st.n} start${st.n === 1 ? '' : 's'}`;
      },
    };
  },
});

// ─────────────────────────────── 3 · sewing machine ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'sewing', short: 'Sewing machine', name: 'Sewing machine',
  hint: 'Tap the handwheel · hold the pedal',
  aria: 'Isometric sewing machine with a handwheel, needle bar, take-up lever, stitch length dial, reverse lever, zigzag button and a foot pedal. Turning the wheel drives the needle and lays stitches along the cloth.',
  note: '<kbd>W</kbd> or the handwheel turns the machine through one stitch; hold <kbd>P</kbd> or the pedal to run the motor, which coasts to needle-up when released. One turn of the wheel is one stroke of the needle bar and one swing of the take-up lever, and the feed moves the cloth one stitch length, set by <kbd>L</kbd> or the dial (1 to 4 mm). Hold <kbd>R</kbd> to feed backwards over the seam, and <kbd>Z</kbd> switches between straight and zigzag. The counter shows stitches made. The seam is redrawn at the current length, and the motor is slowed so the motion can be followed.',
  keys: { w: 'wheel', p: 'pedal', l: 'len', r: 'rev', z: 'zz' },
  scene() {
    const s = Scene();
    feet(s, [[20, 20], [380, 20], [20, 160], [380, 160]], 8, 5);
    // bed, with a seam guide and the bobbin cover
    s.box(0, 0, 0, 400, 180, 60, { r: 6, top: '<rect class="detail" x="116" y="62" width="60" height="62" rx="5"/><circle class="detail" cx="146" cy="93" r="20"/>' + cols(190, 150, 12, 11, 10, 'lead') + T(190, 146, 'cm', { size: 4 }),
      front: T(20, 26, 'ISO · STITCH 12', { size: 11 }) + '<path class="detail" d="M12 38H388M12 52H388"/>' + T(380, 26, 'STRAIGHT · ZIGZAG', { size: 6, anchor: 'end' }), side: '<path class="detail" d="M10 38H170M10 52H170"/>' });
    // cloth under the foot; the seam is written into it by the firmware
    s.box(6, 45, 60, 104, 105, 1.5, { cls: 'lt', top: rows(0, 15, 104, 6, 15) + '<path class="lead" data-id="seam" d=""/>' });
    s.box(22, 80, 61.5, 16, 26, 3, { cls: 'mt', r: 1, top: '<rect class="slot" x="5" y="8" width="6" height="8" rx="1"/>' });
    s.box(38, 90, 64.5, 4, 4, 75.5, { cls: 'mt' });
    // needle bar: drawn longer than its sorting box, so the part that slides up inside the head stays hidden by it
    s.raw([25, 87, 88, 35, 97, 140], boxSvg(29, 91, 88, 2, 2, 18, 0) + boxSvg(25, 87, 106, 10, 10, 6, 1) + boxSvg(26, 88, 112, 8, 8, 58, 0), { id: 'bar', cls: 'mt' });
    // head, arm and pillar
    s.box(0, 30, 140, 60, 120, 120, { r: 4, front: '<rect class="slot" x="40" y="8" width="6" height="52" rx="3"/><path class="detail" d="M4 66H56"/>' + dialTicks(22, 80, 12.5, 15.5, 9) + T(22, 104, 'TENSION', { size: 3.4, anchor: 'middle' }),
      top: '<rect class="detail" x="6" y="6" width="48" height="108" rx="4"/>' });
    s.cylY(22, 180, 150, 10, 5, { cls: 'mt', cap: pointer('tens', 10) });
    s.box(39.5, 150, 215, 7, 7, 4, { id: 'takeup', cls: 'mt' });
    s.box(60, 30, 200, 240, 120, 60, { front: T(14, 26, 'DOMESTIC', { size: 10 }) + '<path class="detail" d="M10 36H230M10 50H230"/>' + T(187, 50, 'STITCH', { size: 4, anchor: 'middle' }),
      top: '<rect class="detail" x="10" y="14" width="150" height="92" rx="6"/>' });
    s.box(300, 30, 60, 100, 120, 200, { r: 4,
      front: '<rect class="glass" x="14" y="12" width="72" height="24" rx="2"/>' + T(80, 30.5, '', { cls: 'ot', id: 'cnt', size: 9, anchor: 'end' }) + T(50, 46, 'STITCHES', { size: 3.6, anchor: 'middle' }) +
        dialTicks(50, 110, 23, 27, 6) + dialNums(50, 110, 32.5, ['1', '1.5', '2', '2.5', '3', '4'], -120, 120, 4) + T(50, 152, 'LENGTH mm', { size: 3.8, anchor: 'middle' }),
      side: '<rect class="slot" x="20" y="150" width="26" height="15" rx="3"/><rect class="padf" x="62" y="150" width="18" height="15" rx="2"/>' + T(71, 174, 'POWER', { size: 3.6, anchor: 'middle' }) + rows(20, 182, 80, 3, 5),
      top: '<rect class="detail" x="6" y="6" width="88" height="108" rx="4"/>' });
    s.cylY(350, 150, 150, 20, 10, { k: 'len', cls: 'mt', cap: pointer('lenp', 20) });
    s.box(336, 150, 72, 28, 6, 14, { k: 'rev', cls: 'dk', r: 2, front: T(14, 9.6, 'REV', { cls: 'mark', size: 4.6, anchor: 'middle' }) });
    s.box(230, 150, 218, 34, 5, 18, { k: 'zz', cls: 'mt', r: 2, front: '<path class="trace" d="M5 13L10 5L15 13L20 5L25 13L29 6"/>' });
    // handwheel on the end of the top shaft
    s.cylX(90, 205, 400, 40, 16, { k: 'wheel', cls: 'mt', cap: '<circle class="detail" r="33"/><g data-id="wheel"><path class="edge" d="M0 -9V-31M-8 4.5L-27 15.5M8 4.5L27 15.5"/><circle class="dot" cx="0" cy="-35.5" r="2"/></g><circle class="edge" r="9"/>' });
    // spool on its pin, thread running to a guide on the head, bobbin winder, carrying handle
    s.cyl(250, 60, 260, 16, 2, { cls: 'mt' }); s.cyl(250, 60, 262, 14, 34, { cls: 'lt', wall: rows(-9, 4, 18, 8, 3.6) }); s.cyl(250, 60, 296, 2, 7, { cls: 'mt' });
    s.cyl(40, 100, 260, 2, 8, { cls: 'mt' }); wire(s, [236, 60, 284], [42, 100, 268], 4);
    s.cyl(350, 60, 260, 7, 9, { cls: 'mt', top: '<circle class="dot" r="1.6"/>' });
    s.box(110, 104, 260, 110, 14, 6, { cls: 'dk', r: 3 });
    // foot pedal on its lead, and the mains lead
    s.box(430, 150, 0, 82, 112, 15, { k: 'pedal', cls: 'dk', r: 5, top: rows(10, 16, 62, 9, 10) });
    s.raw([400, 100, 0, 472, 150, 30], `<path class="wire" d="M${P(471, 150, 6).map(n3).join(' ')}Q${P(471, 108, 0).map(n3).join(' ')} ${P(436, 104, 0).map(n3).join(' ')}T${P(400, 102, 28).map(n3).join(' ')}"/>`, { cls: 'deco' });
    cord(s, [[400, 44, 22], [440, 34, 0], [480, 62, 0], [524, 44, 0]]);
    return s.html();
  },
  run(ui) {
    const LEN = [1, 1.5, 2, 2.5, 3, 4], NX = 24, NY = 47;            // where the needle meets the cloth, in the cloth's own millimetres
    const st = { len: 3, zz: false, rev: false, pedal: false, ang: 0, goal: 0, w: 0, n: 0, pos: 0, ext: 0, t: null }, motor = Hum('sawtooth', 420);
    // one stitch: the feed dogs carry the cloth one stitch length, backwards while the reverse lever is held
    const stitch = () => { st.n = Math.min(st.n + 1, 99999); st.pos = clamp(st.pos + (st.rev ? -1 : 1) * LEN[st.len], 0, 9999); st.ext = Math.max(st.ext, st.pos);
      bg(() => Sound.noise({ type: 'lowpass', f: 900, d: 0.03, g: 0.22 })); };
    const advance = now => {
      const dt = step(st, now);
      if (st.pedal) { st.w += (4 - st.w) * (1 - Math.exp(-dt / 0.5)); st.goal = (Math.floor(st.ang / 360) + 1) * 360; }   // motor runs up to speed
      else if (st.ang < st.goal) st.w = Math.max(1.2, st.w - 6 * dt);                                                     // then coasts to the next needle-up position
      else { st.w = 0; st.ang = st.goal; }
      const before = st.ang; st.ang += st.w * 360 * dt; if (!st.pedal) st.ang = Math.min(st.ang, st.goal);
      for (let r = Math.floor((before + 180) / 360); r < Math.floor((st.ang + 180) / 360); r++) stitch();                  // the needle is in the cloth at half a turn
      if (st.w === 0 && st.ang >= 36000) { st.ang -= 36000; st.goal -= 36000; }
    };
    const paint = () => {
      const a = rad(st.ang), down = (1 - Math.cos(a)) / 2, L = LEN[st.len];
      ui.turn('wheel', -(st.ang % 360)); ui.move('bar', 0, 0, -28 * down); ui.move('takeup', 0, 0, 26 * (1 + Math.cos(a + 1.2)) / 2);
      ui.turn('lenp', -120 + st.len * 48); ui.kcls('zz', 'sel', st.zz); ui.kcls('rev', 'sel', st.rev); ui.kcls('pedal', 'sel', st.pedal);
      // the sewn seam lies behind the needle; whatever was backed over lies in front of it
      const back = Math.min(st.pos, 44), fore = Math.min(st.ext - st.pos, 50); let d = '';
      for (let y = -back, i = 0; y < fore - 0.01; y += L, i++) { const y1 = Math.min(y + L, fore), sw = st.zz ? (i % 2 ? 2.5 : -2.5) : 0;
        d += st.zz ? `M${NX - sw} ${n3(NY + y)}L${NX + sw} ${n3(NY + y1)}` : `M${NX} ${n3(NY + y + 0.35)}V${n3(NY + y1 - 0.35)}`; }
      ui.attr('seam', 'd', d); ui.txt('cnt', String(st.n).padStart(5, '0'));
    };
    return {
      press(k, down) {
        if (k === 'pedal') { st.pedal = down; return; } if (k === 'rev') { st.rev = down; return; }
        if (!down) return; click(0.14);
        if (k === 'wheel') st.goal = Math.max(st.goal, st.ang) + 360; else if (k === 'len') st.len = (st.len + 1) % LEN.length; else if (k === 'zz') st.zz = !st.zz;
      },
      stop() { st.pedal = false; st.rev = false; motor.stop(); },
      frame() { advance(performance.now()); paint(); },
      save: () => ({ len: st.len, zz: st.zz, n: st.n, pos: +st.pos.toFixed(1), ext: +st.ext.toFixed(1) }),
      load(o) { if (Number.isInteger(o.len)) st.len = clamp(o.len, 0, LEN.length - 1); if (typeof o.zz === 'boolean') st.zz = o.zz; if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 99999);
        if (num(o.ext)) st.ext = clamp(o.ext, 0, 9999); if (num(o.pos)) st.pos = clamp(o.pos, 0, st.ext); },
      tick(now) {
        advance(now); paint();
        if (st.w > 0.05) motor.set(60 + st.w * 28, 0.045); else motor.stop();
        return `${st.zz ? 'zigzag' : 'straight'} · ${LEN[st.len]} mm · ${st.n} stitch${st.n === 1 ? '' : 'es'} · seam ${st.ext.toFixed(1)} mm · ${Math.round(st.w * 60)} spm${st.rev ? ' · reverse' : ''}`;
      },
    };
  },
});

// ─────────────────────────────── 4 · pop-up toaster ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'toaster', short: 'Toaster', name: 'Pop-up toaster', pad: [0, 26, 0, 0],
  hint: 'Set the browning · press the lever down',
  aria: 'Isometric two-slice toaster with a lever, a browning dial and a stop button on its end. Pressing the lever lowers the bread and starts a timer; when it ends the carriage springs up and the toast is browner.',
  note: '<kbd>L</kbd> or the lever lowers the carriage and starts the timer; <kbd>B</kbd> or the dial steps the browning from 1 to 6, which sets how long it runs. The elements take a moment to glow, so browning starts slowly and then climbs steadily. When the time is up the carriage springs back with a bounce; <kbd>C</kbd> or STOP pops it early. Toast it again and it goes on getting darker, to burnt. <kbd>F</kbd> or a tap on the bread swaps in fresh slices. A real toaster takes a couple of minutes; this one takes seconds.',
  keys: { l: 'lever', b: 'dial', c: 'cancel', f: 'bread' },
  scene() {
    const s = Scene(), Z = 12, H = 173;
    feet(s, [[20, 20], [220, 20], [20, 150], [220, 150]], 8, 4);
    s.box(0, 0, 0, 240, 170, Z, { cls: 'dk', r: 4, front: rows(10, 6, 220, 1, 0), side: rows(10, 6, 150, 1, 0) });
    // the shell is built as slabs either side of the two slots, so bread sinking into a slot is hidden by what stands in front of it.
    // A seam runs round the shell under the top and above the base; the far slab carries the side vents
    const seam = d => `<path class="detail" d="M0 8H${d}M0 167H${d}"/>`;
    let vents = ''; for (let i = 0; i < 6; i++) vents += slot(8, 40 + i * 10, 20, 4, 2);
    s.box(4, 4, Z, 232, 36, H, { cls: 'mt', top: '<path class="detail" d="M8 8H224"/>', side: seam(36) + vents });
    s.box(4, 68, Z, 232, 34, H, { cls: 'mt', side: seam(34) + '<rect class="slot" x="14" y="18" width="6" height="86" rx="3"/>' + rows(22, 30, 5, 6, 14) });
    let grille = ''; for (let i = 0; i < 18; i++) grille += slot(30 + i * 10, 112, 4, 18, 2);
    s.box(4, 130, Z, 232, 36, H, { cls: 'mt', top: '<path class="detail" d="M8 28H224"/>',
      front: '<path class="detail" d="M0 8H232"/><rect class="detail" x="12" y="12" width="208" height="128" rx="8"/>' + rows(24, 24, 184, 3, 4, 'lead') + grille +
        T(116, 82, 'TWO SLICE · 850 W', { size: 7, anchor: 'middle' }) + T(116, 152, 'CRUMB TRAY', { size: 4.6, anchor: 'middle' }),
      side: seam(36) + lamp('lit', 14, 30, 8, 4) + T(18, 44, 'ON', { size: 3.6, anchor: 'middle' }) });
    // the crumb tray, pulled a little out of the base, and its handle
    s.box(50, 166, Z + 1, 140, 3.5, 14, { cls: 'dk deco', r: 2, front: rows(8, 4, 124, 1, 0) });
    s.box(108, 169.5, Z + 4, 24, 3.5, 7, { cls: 'mt deco', r: 2 });
    [40, 102].forEach((y, i) => {
      s.box(4, y, Z, 41, 28, H, { cls: 'mt' }); s.box(195, y, Z, 41, 28, H, { cls: 'mt', side: seam(28) });
      s.raw([45, y, 150, 195, y, 185], `<g transform="${FRONT(45, y, 185)}"><rect class="slot" width="150" height="35"/><path class="detail" fill="none" data-id="glow${i}" d="M6 7H144M6 14H144M6 21H144M6 28H144"/></g>`, { cls: 'deco' });
      // bread in the body tone, with its crust drawn as an edge line; the firmware draws the browning over it
      mover(s, 'bread', 'bread', '', [55, y + 7, 125, 185, y + 21, 235], boxSvg(55, y + 7, 125, 130, 14, 110, 3,
        { front: `<rect class="lead" x="4" y="4" width="122" height="102" rx="10"/><path class="lead" data-id="toast${i}" d=""/>`, top: '<path class="lead" d="M5 7H125"/>' }));
      // a raised chrome guard round each slot opening
      s.box(40, y - 3, Z + H, 160, 3, 2.5, { cls: 'mt deco', r: 1 }); s.box(40, y + 28, Z + H, 160, 3, 2.5, { cls: 'mt deco', r: 1 });
      s.box(40, y, Z + H, 5, 28, 2.5, { cls: 'mt deco' }); s.box(195, y, Z + H, 5, 28, 2.5, { cls: 'mt deco' });
    });
    // on the end: the lever (a stem through the slot and a shaped knob) and the browning dial with its scale, then stop, reheat and defrost
    mover(s, 'lever', 'lever', 'dk', [236, 72, 148, 256, 98, 162], boxSvg(236, 82, 152, 6, 6, 6, 1) +
      boxSvg(242, 72, 148, 14, 26, 14, 4, { top: '<path class="detail" d="M4 7H10M4 11H10M4 15H10M4 19H10"/>', side: '<path class="detail" d="M4 4H22"/>' }));
    s.raw([236, 60, 20, 236, 110, 70], `<g transform="${SIDE(236, 110, 70)}">${dialTicks(25, 25, 16, 19, 6)}<circle class="detail" cx="25" cy="25" r="15.2"/>${dialNums(25, 25, 22.6, ['1', '2', '3', '4', '5', '6'], -120, 120, 3.4)}${T(25, 49, 'BROWNING', { size: 3, anchor: 'middle' })}</g>`, { cls: 'deco' });
    s.cylX(85, 45, 236, 14, 8, { k: 'dial', cls: 'dk', cap: dialTicks(0, 0, 11.6, 13.4, 24, 0, 345, 'detail') + pointer('brownp', 14) });
    s.box(236, 138, 118, 4, 20, 14, { k: 'cancel', cls: 'dk', r: 2, side: T(10, 9.4, 'STOP', { cls: 'mark', size: 4, anchor: 'middle' }) });
    [['REHEAT', 100], ['DEFROST', 82]].forEach(([cap, z]) =>
      s.box(236, 138, z, 4, 20, 12, { cls: 'dk deco', r: 2, side: T(10, 8, cap, { cls: 'mark', size: 3, anchor: 'middle' }) }));
    cord(s, [[12, 170, 6], [-4, 204, 0], [-50, 216, 0], [-82, 252, 0]]);
    return s.html();
  },
  run(ui) {
    const DROP = 55, TAU = 1.5;                                      // carriage travel; seconds for the elements to come up to heat
    const st = { lv: 3, base: 0, run: false, left: 0, end: null, total: 0, t0: -1e9, pop: -1e9, n: 0 };
    const dur = () => (2.5 + 1.5 * st.lv) * 1000;
    const gain = e => 9 * (e - TAU * (1 - Math.exp(-e / TAU)));      // browning after e seconds: the integral of the element warming up
    const brown = () => clamp(st.base + (st.run ? gain((st.total - st.left) / 1000) : 0), 0, 100);
    const shade = b => b < 5 ? 'bread' : b < 30 ? 'light' : b < 60 ? 'golden' : b < 85 ? 'dark' : 'burnt';
    const eject = now => { remain(st, now); st.base = brown(); st.run = false; st.left = 0; st.end = null; st.pop = now; st.n = Math.min(st.n + 1, 9999);
      bg(() => { Sound.noise({ type: 'bandpass', f: 1400, d: 0.06, g: 0.45 }); Sound.tone({ f: 320, to: 900, d: 0.12, g: 0.16 }); }); };
    const paint = now => {
      const x = (now - st.pop) / 1000, drop = st.run ? DROP * clamp((now - st.t0) / 140, 0, 1) : x >= 0 && x < 1.2 ? DROP * Math.exp(-x * 8) * Math.cos(x * 21) : 0;
      ui.move('bread', 0, 0, -drop); ui.move('lever', 0, 0, -clamp(drop, 0, DROP));
      const b = brown(), n = Math.round(b / 100 * 28); let d = '';
      for (let i = 0; i < n; i++) d += `M${n3(8 + (i + 0.5) * 114 / n)} 9V101`;
      [0, 1].forEach(i => { ui.attr('toast' + i, 'd', d); ui.attr('glow' + i, 'class', st.run ? 'orule' : 'detail'); });
      ui.cls('lit', 'on', st.run); ui.kcls('lever', 'sel', st.run); ui.turn('brownp', -120 + (st.lv - 1) * 48);
      return b;
    };
    return {
      press(k, down, now) {
        if (!down) return;
        if (k === 'dial') { st.lv = st.lv % 6 + 1; click(0.14); }
        else if (k === 'lever') { if (st.run) eject(now); else { st.run = true; st.total = dur(); st.left = st.total; st.end = null; st.t0 = now; clunk(); } }
        else if (k === 'cancel') { if (st.run) eject(now); else click(); }
        else if (k === 'bread' && !st.run) { st.base = 0; st.n = 0; thud(); }
      },
      frame() { paint(performance.now()); },
      save: () => ({ lv: st.lv, base: Math.round(st.base), n: st.n, run: st.run, left: Math.round(st.left), total: st.total }),
      load(o) {
        if (Number.isInteger(o.lv)) st.lv = clamp(o.lv, 1, 6); if (num(o.base)) st.base = clamp(o.base, 0, 100); if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 9999);
        st.run = o.run === true && num(o.left) && num(o.total); st.end = null;
        if (st.run) { st.total = clamp(o.total, 4000, 11500); st.left = clamp(o.left, 0, st.total); } else st.left = 0;
      },
      tick(now) {
        if (st.run && remain(st, now) <= 0) eject(now);
        const b = Math.round(paint(now));
        return st.run ? `toasting · level ${st.lv} · ${(st.left / 1000).toFixed(1)} s left · ${b}% ${shade(b)}` : `${st.n ? 'popped' : 'ready'} · level ${st.lv} · ${b}% ${shade(b)}`;
      },
    };
  },
});

// ─────────────────────────────── 5 · electric kettle ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'kettle', short: 'Kettle', name: 'Electric kettle',
  hint: 'Switch on · it clicks off at the boil',
  aria: 'Isometric electric kettle on its base with a water gauge, a switch on the handle, a lid knob and a spout beside a cup. Switched on, the water heats at a rate set by how much there is, boils, and the switch clicks off.',
  note: '<kbd>S</kbd> or the rocker on the handle switches the 2.2 kW element on. How fast the water heats depends on how much there is: a cupful boils in a moment, a full 1.7 litres takes seven times as long. At the boil, steam reaches the switch and it clicks off by itself. <kbd>F</kbd> or the lid knob adds a quarter litre of cold water, which pulls the temperature down; <kbd>P</kbd> or the spout pours a cup. With under 0.2 l inside the dry-boil cut-out refuses to switch on. Time runs fifteen times fast.',
  keys: { s: 'sw', f: 'fill', p: 'pour' },
  scene() {
    const s = Scene(), cx = 100, cy = 100;
    // handle, spout, steam and the poured stream lie in the upright plane that faces the viewer, so the kettle reads in clean profile.
    // They are added first: where the sort cannot tell them from the body, the body is drawn over them.
    const flat = svg => `<g transform="${plane([cx, cy, 208], [1, -1, 0], [0, 0, -1])}">${svg}</g>`;
    s.raw([cx + 50, cy - 80, 58, cx + 80, cy - 50, 194], flat('<path class="face" fill-rule="evenodd" d="M50 14H70Q80 14 80 26V138Q80 150 70 150H50ZM50 30H65Q69 30 69 35V129Q69 134 65 134H50Z"/>'), { cls: 'dk' });
    // the lid release button on top of the grip, and the on/off rocker at the foot of the handle, sitting on its lower bar
    s.raw([cx + 58, cy - 72, 194, cx + 72, cy - 58, 201], flat('<rect class="face top" x="58" y="7" width="14" height="7" rx="2"/>'), { cls: 'mt deco' });
    s.raw([cx + 50, cy - 70, 74, cx + 70, cy - 50, 84], flat('<rect class="face top" x="50" y="124" width="20" height="10" rx="2.5"/>' + lamp('lamp', 55, 127, 10, 4)), { k: 'sw', cls: 'mt' });
    s.raw([cx + 82, cy - 88, 64, cx + 88, cy - 82, 80], flat(T(84, 129, 'I', { cls: 'mark', size: 4 }) + T(84, 137, 'O', { cls: 'mark', size: 4 })), { cls: 'deco' });
    s.raw([cx - 73, cy + 50, 166, cx - 50, cy + 73, 208], flat('<path class="face" d="M-50 3L-73 0L-70 9L-50 42Z"/>'), { k: 'pour', cls: 'mt' });
    s.raw([cx - 84, cy + 54, 208, cx - 54, cy + 84, 264], flat('<g data-id="steam"><path class="air" d="M-70 -6C-64 -14 -76 -22 -70 -30S-64 -46 -70 -54M-62 -4C-56 -12 -68 -20 -62 -28S-56 -40 -62 -48"/></g>'), { cls: 'deco' });
    s.raw([cx - 112, cy + 73, 62, cx - 73, cy + 112, 208], flat('<g data-id="stream"><path class="string" d="M-73 1Q-99 12 -100 146"/></g>'), { cls: 'deco' });
    // power base, body with a water gauge on its wall, lid and knob
    // feet under the power base, whose top shows the 360° connector ring round the kettle's foot
    feet(s, [[cx - 50, cy - 50], [cx + 50, cy - 50], [cx - 50, cy + 50], [cx + 50, cy + 50]], 7, 4);
    s.cyl(cx, cy, 0, 80, 18, { cls: 'dk', wall: '<path class="detail" d="M-52 9H52"/>', top: '<circle class="lead" r="76"/><circle class="detail" r="74"/>' });
    // gauge: litres on the right with MIN and MAX, cups (a quarter litre each) on the left; a limescale mesh at the spout's root
    const lv = l => n3(174 - l / 1.7 * 148);
    let marks = '', cupm = '', labs = T(14, 27.4, 'MAX', { size: 3.4 }) + T(14, lv(0.5) + 1.2, 'MIN', { size: 3.4 }) + T(14, lv(1) + 1.2, '1.0', { size: 3.4 }) + T(14, lv(1.5) + 1.2, '1.5', { size: 3.4 });
    [0.5, 1, 1.5].forEach(l => { marks += `M6 ${lv(l)}H12`; });
    for (let c = 1; c <= 6; c++) { cupm += `M-12 ${lv(c / 4)}H-6`; labs += T(-14, lv(c / 4) + 1.2, String(c), { size: 3.2, anchor: 'end' }); }
    s.cyl(cx, cy, 18, 72, 190, { cls: 'mt', wall: '<rect class="slot" x="-5" y="24" width="10" height="152" rx="3"/><rect class="padf" data-id="lvl" x="-3.6" y="174" width="7.2" height="0"/>' +
      `<path class="lead" d="${marks}M-12 26H12"/><path class="detail" d="${cupm}"/>` + labs + T(-14, 20, 'CUPS', { size: 2.8, anchor: 'end' }) +
      '<rect class="padf" x="-47" y="8" width="9" height="26" rx="2"/><path class="detail" d="M-47 13H-38M-47 18H-38M-47 23H-38M-47 28H-38M-42.5 8V34"/>' +
      '<path class="detail" d="M-46 12H46M-46 182H46"/>' });
    s.band(cx, cy, 30, 72); s.band(cx, cy, 200, 72);
    s.cyl(cx, cy, 208, 62, 8, { cls: 'dk', top: '<circle class="detail" r="54"/>' });
    s.cyl(cx, cy, 216, 13, 10, { k: 'fill', cls: 'dk', top: '<path class="trace" d="M-6 0H6M0 -6V6"/>' });
    // the lid hinge, a lug on the rim at the handle side
    s.raw([cx + 42, cy - 54, 204, cx + 54, cy - 42, 214], flat('<rect class="face" x="42" y="-6" width="12" height="10" rx="2"/><path class="detail" d="M44 -1H52"/><circle class="dot" cx="48" cy="-1" r="1"/>'), { cls: 'mt deco' });
    // a cup under the spout
    s.cyl(cx - 100, cy + 100, 0, 30, 62, { cls: 'lt', top: '<circle class="detail" r="26.5"/><circle class="slot" data-id="tea" r="0.01"/>' });
    cord(s, [[cx + 80, cy, 6], [cx + 112, cy + 12, 0], [cx + 140, cy + 64, 0], [cx + 186, cy + 52, 0]]);
    return s.html();
  },
  run(ui) {
    const MAX = 1.7, K = 7.9;                                        // kelvin per second into one litre: 2.2 kW, run fifteen times fast
    const st = { on: false, T: 20, L: 1, boil: 0, done: false, cups: 0, pourAt: -1e9, why: '', t: null }, rumble = Rumble();
    return {
      press(k, down, now) {
        if (!down) return; st.why = '';
        if (k === 'sw') { click(0.3); if (st.on) st.on = false; else if (st.L < 0.2) st.why = ' · too little water'; else { st.on = true; st.boil = 0; st.done = false; } }
        else if (k === 'fill') { const add = Math.min(0.25, MAX - st.L); if (add > 0.001) { st.T = (st.T * st.L + 15 * add) / (st.L + add); st.L += add; st.done = false; thud(); } else st.why = ' · full'; }
        else if (st.L > 0.2499) { st.L = Math.max(0, st.L - 0.25); st.cups = Math.min(st.cups + 1, 999); st.pourAt = now; thud(); }
        else st.why = ' · empty';
      },
      stop() { /* the rumble is fed from tick() and dies away by itself */ },
      save: () => ({ on: st.on, T: Math.round(st.T), L: +st.L.toFixed(2), cups: st.cups }),
      load(o) { if (num(o.L)) st.L = clamp(Math.round(o.L * 4) / 4, 0, MAX); if (num(o.T)) st.T = clamp(o.T, 5, 100); if (Number.isInteger(o.cups)) st.cups = clamp(o.cups, 0, 999);
        if (typeof o.on === 'boolean') st.on = o.on && st.L >= 0.2; st.boil = 0; },
      tick(now) {
        const dt = step(st, now);
        if (st.on && st.L < 0.2) { st.on = false; st.why = ' · dry cut-out'; bg(() => click(0.3)); }
        if (st.on) { st.T = Math.min(100, st.T + K / st.L * dt);
          // steam down the tube bends the switch's bimetal disc a moment after the boil begins
          if (st.T >= 100) { st.boil += dt; if (st.boil > 1.5) { st.on = false; st.done = true; bg(clunk); } } }
        st.T -= (st.T - 20) / 240 * dt;
        if (st.on && st.T > 40) rumble({ f: 180 + st.T * 6, g: 0.02 + (st.T - 40) / 60 * 0.1, d: 0.3 });
        const h = st.L / MAX * 148;
        ui.attr('lvl', 'y', n3(174 - h)); ui.attr('lvl', 'height', n3(h)); ui.cls('lamp', 'on', st.on); ui.kcls('sw', 'sel', st.on);
        ui.attr('steam', 'visibility', st.T > 92 && st.L > 0 ? 'visible' : 'hidden'); ui.attr('stream', 'visibility', now - st.pourAt < 700 && now >= st.pourAt ? 'visible' : 'hidden');
        ui.attr('tea', 'r', st.cups ? 25 : 0.01);
        const tail = `${st.L.toFixed(2)} l · ${Math.round(st.T)} °c`, cups = st.cups ? ` · ${st.cups} cup${st.cups === 1 ? '' : 's'} poured` : '';
        if (st.on) return (st.T >= 100 ? `boiling · ${tail}` : `heating · ${tail} · ${((100 - st.T) * st.L / K).toFixed(1)} s to boil`) + cups;
        return `${st.done ? 'boiled · clicked off' : 'off'} · ${tail}${cups}${st.why}`;
      },
    };
  },
});

// ─────────────────────────────── 6 · washing machine ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'washer', short: 'Washer', name: 'Washing machine',
  hint: 'Choose a programme · press start',
  aria: 'Isometric front-loading washing machine with a porthole door showing the drum, a programme dial, a start button, a spin speed button and a display. Starting it runs fill, wash, drain, rinse, drain and spin in turn.',
  note: '<kbd>P</kbd> or the dial chooses cotton 60, synthetic 40, quick 30 or wool 30; <kbd>R</kbd> steps the spin speed; <kbd>S</kbd> starts and pauses. The cycle runs fill, wash, drain, rinse, drain, spin: water rises in the porthole, the drum tumbles in bursts while the wash water heats toward the programme temperature, then the spin ramps up to speed and back down. The door stays locked and the dial ignored until it ends. The display counts minutes; one of its minutes is a second here, and the drum is drawn slower than a real spin so it does not strobe.',
  keys: { p: 'prog', s: 'start', r: 'spin' },
  scene() {
    const s = Scene(), D = 580;
    // adjustable feet: a pad, a threaded stem and a lock nut at each corner
    [[50, 50], [550, 50], [50, 530], [550, 530]].forEach(([x, y]) => {
      s.cyl(x, y, -14, 24, 5, { cls: 'dk' }); s.cyl(x, y, -9, 9, 9, { cls: 'mt' }); s.cyl(x, y, -7, 15, 4, { cls: 'mt', top: '<circle class="detail" r="11"/>' }); });
    // programme names on the dial scale, each with its wash temperature tucked where there is room
    const names = ['COTTON', 'SYNTH', 'QUICK', 'WOOL'].map((nm, i) => { const p = polar(490, 65, 60, -66 + i * 44), q = [[0, 15], [-28, 4], [28, 4], [0, 15]][i];
      return T(p[0], p[1] + 4, nm, { size: 10.5, anchor: 'middle' }) + T(n3(p[0] + q[0]), n3(p[1] + q[1]), ['60°', '40°', '30°', '30°'][i], { size: 7, anchor: 'middle' }); }).join('');
    let lamps = ''; for (let i = 0; i < 6; i++) lamps += lamp('sg' + i, 229 + i * 26, 100, 16, 8);
    let kick = ''; for (let i = 0; i < 14; i++) kick += slot(30 + i * 20, 14, 8, 26, 3);
    s.box(0, 0, 0, 600, D, 850, { r: 10,
      front: '<path class="lead" d="M0 130H600M0 790H600"/>' +
        '<rect class="glass" x="225" y="32" width="150" height="58" rx="5"/>' + T(300, 76, '', { cls: 'ot', id: 'lcd', size: 34, anchor: 'middle' }) + T(300, 24, 'FILL WASH DRAIN RINSE DRAIN SPIN', { size: 7.6, anchor: 'middle' }) + lamps +
        lamp('lock', 392, 38, 16, 8) + T(414, 46, 'LOCK', { size: 9 }) + dialTicks(490, 65, 44, 50, 4, -66, 66) + dialTicks(490, 65, 44, 47, 13, -66, 66, 'detail') + names +
        '<circle class="detail" cx="300" cy="450" r="206"/>',
      top: '<rect class="detail" x="16" y="16" width="568" height="548" rx="10"/>',
      side: '<path class="detail" d="M0 130H580M0 790H580M14 0V850M566 0V850"/><rect class="detail" x="40" y="180" width="500" height="560" rx="12"/>' });
    // top panel overhanging the cabinet by a lip
    s.box(0, 0, 850, 603, 583, 10, { r: 10, top: '<rect class="detail" x="16" y="16" width="571" height="551" rx="10"/>', front: rows(10, 5, 583, 1, 0), side: rows(10, 5, 563, 1, 0) });
    // detergent drawer, pulled out a little: prewash, main wash and softener compartments
    const flower = '<g transform="translate(140 14)"><circle class="detail" r="1.6"/>' + [0, 72, 144, 216, 288].map(a => { const p = polar(0, 0, 4, a); return `<circle class="detail" cx="${p[0]}" cy="${p[1]}" r="2.2"/>`; }).join('') + '</g>';
    s.box(20, D, 744, 170, 18, 80, { r: 6,
      top: slot(6, 3, 48, 12, 2) + slot(60, 3, 50, 12, 2) + slot(116, 3, 48, 12, 2),
      front: T(30, 18, 'I', { size: 9, anchor: 'middle' }) + T(85, 18, 'II', { size: 9, anchor: 'middle' }) + flower + T(85, 42, 'DETERGENT', { size: 12, anchor: 'middle' }) + '<rect class="slot" x="46" y="54" width="78" height="14" rx="6"/>' });
    // kick plate along the bottom with its vents and the drain filter door
    s.box(12, D, 6, 576, 3, 52, { r: 4, front: kick + '<rect class="detail" x="458" y="8" width="92" height="36" rx="5"/>' + T(504, 32, 'FILTER', { size: 11, anchor: 'middle' }) });
    // porthole door: glass, the drum behind it with its paddles and holes, and the water line
    let drum = '<circle r="132" fill="none"/>';
    [[40, 8], [76, 14], [112, 20]].forEach(([r, n]) => { for (let i = 0; i < n; i++) { const p = polar(0, 0, r, i * 360 / n + r); drum += `<circle class="dot" cx="${p[0]}" cy="${p[1]}" r="4"/>`; } });
    for (let i = 0; i < 3; i++) drum += `<rect class="padf" x="-9" y="-130" width="18" height="62" rx="7" transform="rotate(${i * 120})"/>`;
    // hinge knuckles on the left, drawn before the door so its ring sits over them
    s.box(94, D, 450, 24, 14, 36, { cls: 'dk deco', r: 3 }); s.box(94, D, 314, 24, 14, 36, { cls: 'dk deco', r: 3 });
    // a thick door ring with a stepped bezel, and the rubber gasket seen round the drum mouth through the glass
    s.cylY(300, 400, D, 190, 28, { cls: 'mt', cap: `<circle class="glass" r="140"/><circle class="detail" r="134"/><g class="spin" data-id="drum">${drum}</g><path class="lead" data-id="water" d=""/>` +
      '<circle class="edge" r="140"/><circle class="lead" r="150"/><circle class="detail" r="166"/><circle class="detail" r="182"/>' });
    s.box(490, D, 365, 16, 34, 70, { cls: 'dk', r: 4, side: '<path class="detail" d="M6 10V60"/>' });
    s.cylY(490, 785, D, 40, 26, { k: 'prog', cls: 'mt', cap: pointer('progp', 40) });
    s.box(388, D, 734, 52, 10, 46, { k: 'start', cls: 'mt', r: 4, front: '<path class="trace" d="M12 12L26 23L12 34ZM34 12V34M41 12V34"/>' });
    s.box(540, D, 734, 50, 10, 46, { k: 'spin', cls: 'mt', r: 4, front: T(25, 28, 'RPM', { cls: 'mark', size: 12, anchor: 'middle' }) });
    cord(s, [[600, 60, 40], [650, 70, 0], [690, 150, 0], [750, 130, 0]]);
    return s.html();
  },
  run(ui) {
    const PROG = [['cotton 60', 60, 1], ['synthetic 40', 40, 0.75], ['quick 30', 30, 0.4], ['wool 30', 30, 0.6]], RPM = [800, 1200, 1400];
    const STAGE = [['fill', 4], ['wash', 20], ['drain', 3], ['rinse', 9], ['drain', 3], ['spin', 8]];   // seconds here, minutes on a real machine
    const st = { prog: 0, rpm: 1, active: false, run: false, done: false, left: 0, end: null, total: 0, spin: 0, why: '', t: null };
    const total = () => STAGE.reduce((a, g) => a + g[1], 0) * PROG[st.prog][2] * 1000;
    const stage = () => { let e = (st.total - st.left) / 1000 / PROG[st.prog][2];
      for (let i = 0; i < STAGE.length - 1; i++) { if (e < STAGE[i][1]) return [i, e]; e -= STAGE[i][1]; } return [STAGE.length - 1, Math.min(e, STAGE[STAGE.length - 1][1])]; };
    const setDrum = ui.spin('drum'), motor = Hum('sawtooth', 380), water = Rumble();
    return {
      press(k, down, now) {
        if (!down) return; st.why = '';
        if (k === 'start') { clunk(); remain(st, now);
          if (!st.active) { st.active = true; st.done = false; st.total = total(); st.left = st.total; st.run = true; st.end = null; } else { st.run = !st.run; st.end = null; } }
        else if (st.active) { st.why = ' · locked until the cycle ends'; beep(700); }
        else { click(); st.done = false; if (k === 'prog') st.prog = (st.prog + 1) % PROG.length; else st.rpm = (st.rpm + 1) % RPM.length; }
      },
      stop() { motor.stop(); },
      save: () => ({ prog: st.prog, rpm: st.rpm, active: st.active, run: st.run, left: Math.round(st.left) }),
      load(o) {
        if (Number.isInteger(o.prog)) st.prog = clamp(o.prog, 0, PROG.length - 1); if (Number.isInteger(o.rpm)) st.rpm = clamp(o.rpm, 0, RPM.length - 1);
        st.active = o.active === true && num(o.left) && o.left > 0; st.run = st.active && o.run === true; st.end = null; st.total = total(); st.left = st.active ? clamp(o.left, 0, st.total) : 0;
      },
      tick(now) {
        const dt = step(st, now);
        if (st.active && st.run && remain(st, now) <= 0) { st.active = false; st.run = false; st.done = true; bg(beeps); }
        const [i, e] = st.active ? stage() : [-1, 0], name = i < 0 ? '' : STAGE[i][0], p = i < 0 ? 0 : e / STAGE[i][1], top = RPM[st.rpm];
        const tumble = e % 3 < 2.2 ? 50 : 0;                         // the drum turns in bursts so the load falls back through the water
        const level = name === 'fill' ? p : name === 'wash' ? 1 : name === 'rinse' ? 0.8 * Math.min(1, p * 5) : name === 'drain' ? (i === 2 ? 1 : 0.8) * (1 - p) : 0;
        const goal = !st.run ? 0 : name === 'wash' || name === 'rinse' ? tumble : name === 'spin' ? top * Math.min(1, p * 3, (1 - p) * 8) : 0;
        st.spin += (goal - st.spin) * (1 - Math.exp(-dt / 0.5));
        const temp = name === 'wash' ? 15 + (PROG[st.prog][1] - 15) * (1 - Math.exp(-e / 6)) : 0;
        setDrum(st.spin < 100 ? st.spin / 60 : 0.9 + st.spin / 600);
        if (st.spin > 5) motor.set(40 + st.spin * 0.11, 0.025 + st.spin / 1400 * 0.05); else motor.stop();
        if (st.run && (name === 'fill' || name === 'drain' || (name === 'rinse' && p < 0.2))) water({ type: 'bandpass', f: name === 'drain' ? 500 : 1300, g: 0.05, d: 0.3 });
        let d = ''; if (level > 0.01) for (let y = 132 - level * 92, n = 0; y < 130 && n < 4; y += 14, n++) { const half = n3(Math.sqrt(132 * 132 - y * y)); d += `M${-half} ${n3(y)}H${half}`; }
        ui.attr('water', 'd', d);
        for (let j = 0; j < 6; j++) ui.cls('sg' + j, 'on', j === i);
        ui.cls('lock', 'on', st.active); ui.kcls('start', 'sel', st.run); ui.turn('progp', -66 + st.prog * 44);
        const mins = Math.ceil((st.active ? st.left : total()) / 1000);
        ui.txt('lcd', st.done ? 'End' : `${Math.floor(mins / 60)}:${two(mins % 60)}`);
        const head = `${PROG[st.prog][0]} · ${top} spin`;
        if (st.done) return `${head} · done · door unlocked`;
        if (!st.active) return `${head} · ready · ${mins} min${st.why}`;
        return `${head} · ${st.run ? name : 'paused in ' + name}${temp ? ` · ${Math.round(temp)} °c` : ''} · ${Math.round(st.spin)} rpm · ${mins} min left${st.why}`;
      },
    };
  },
});

// ─────────────────────────────── 7 · microwave oven ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'microwave', short: 'Microwave', name: 'Microwave oven',
  hint: 'Key in a time · press start',
  aria: 'Isometric microwave oven with a windowed door showing a mug on the turntable, a display and a keypad. Entering a time and pressing start counts down, turns the mug and heats it; the magnetron cycles at reduced power.',
  note: 'Type a time on the pad or with <kbd>1</kbd> to <kbd>9</kbd> (the pad also has a zero), as minutes and seconds: 1, 3, 0 is 1:30. <kbd>S</kbd> starts, and adds 30 seconds each time it is pressed again; with nothing entered it starts at 0:30. <kbd>X</kbd> pauses, then clears. <kbd>W</kbd> steps the power through 100, 70, 50 and 30 per cent: an oven does that by switching the magnetron on and off, which you can see in the waves and the readout. The 250 ml mug gains about half a degree a second at full power and turns once every ten seconds. <kbd>D</kbd> opens the door, which stops the oven, and puts in a cold mug.',
  keys: { 1: 'd1', 2: 'd2', 3: 'd3', 4: 'd4', 5: 'd5', 6: 'd6', 7: 'd7', 8: 'd8', 9: 'd9', s: 'go', x: 'x', w: 'pw', d: 'door' },
  scene() {
    const s = Scene();
    feet(s, [[30, 30], [450, 30], [30, 330], [450, 330]], 12, 8);
    let vents = ''; for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) vents += `<rect class="slot" x="${206 + c * 14}" y="${40 + r * 14}" width="9" height="5" rx="2"/>`;
    s.box(0, 0, 0, 480, 360, 280, { r: 6,
      front: '<rect class="detail" x="8" y="8" width="326" height="264" rx="6"/><rect class="glass" x="34" y="40" width="276" height="196" rx="8"/>' + cols(46, 44, 188, 22, 12) + rows(38, 52, 268, 15, 12) +
        '<rect class="padf" x="72" y="208" width="200" height="6" rx="3"/><path class="lead" d="M112 220H232"/>' +
        '<g data-id="waves"><path class="orule" fill="none" d="M70 62q14 -10 28 0t28 0t28 0t28 0t28 0t28 0M70 78q14 -10 28 0t28 0t28 0t28 0t28 0t28 0M70 94q14 -10 28 0t28 0t28 0t28 0t28 0t28 0"/></g>' +
        '<path class="lead" d="M340 0V280"/><rect class="glass" x="355" y="14" width="108" height="42" rx="3"/>' + T(457, 46, '', { cls: 'ot', id: 'lcd', size: 22, anchor: 'end' }) + lamp('mag', 357, 59, 8, 3.5) + T(368, 63, 'HEATING', { size: 4 }),
      side: vents + '<rect class="detail" x="30" y="206" width="96" height="50" rx="3"/>' + T(38, 226, '800 W', { size: 9 }) + T(38, 244, '2450 MHz', { size: 8 }) + '<rect class="detail" x="8" y="8" width="344" height="264" rx="6"/>',
      top: rows(60, 30, 360, 5, 9) + '<rect class="detail" x="8" y="8" width="464" height="344" rx="6"/>' });
    // the mug, seen through the mesh, riding round on the turntable
    s.raw([150, 360, 72, 204, 360, 156], `<g transform="${FRONT(150, 360, 132)}"><rect class="face" width="44" height="60" rx="4"/><path class="edge" d="M44 14h6q8 0 8 8v14q0 8 -8 8h-6"/><path class="detail" d="M4 8H40"/>` +
      '<g data-id="vap"><path class="air" d="M12 -6q7 -7 0 -14M30 -6q7 -7 0 -14"/></g></g>', { id: 'mug', cls: 'lt deco' });
    // keypad: digits, power and stop on a grid, then start and the door release
    const pad = [['d1', '1'], ['d2', '2'], ['d3', '3'], ['d4', '4'], ['d5', '5'], ['d6', '6'], ['d7', '7'], ['d8', '8'], ['d9', '9'], ['pw', 'PWR'], ['d0', '0'], ['x', 'STOP']];
    pad.forEach(([k, cap], i) => s.box(355 + (i % 3) * 38, 360, 188 - Math.floor(i / 3) * 31, 32, 4, 26, { k, cls: 'mt', r: 2, front: T(16, cap.length > 1 ? 16 : 18, cap, { cls: 'mark', size: cap.length > 1 ? 6.6 : 12, anchor: 'middle' }) }));
    s.box(355, 360, 60, 108, 4, 30, { k: 'go', cls: 'mt', r: 2, front: T(54, 19, 'START · +30 s', { cls: 'mark', size: 8.4, anchor: 'middle' }) });
    s.box(355, 360, 18, 108, 5, 34, { k: 'door', cls: 'dk', r: 3, front: T(54, 21, 'DOOR', { cls: 'mark', size: 9.6, anchor: 'middle' }) });
    cord(s, [[480, 40, 30], [520, 50, 0], [560, 112, 0], [612, 96, 0]]);
    return s.html();
  },
  run(ui) {
    const PW = [1, 0.7, 0.5, 0.3], PERIOD = 6, RATE = 0.46;          // magnetron duty cycle in seconds; kelvin per second into a 250 ml mug at 800 W
    const st = { buf: '', run: false, done: false, left: 0, left0: 0, end: null, pw: 0, temp: 20, ang: 0 }, hum = Hum('sawtooth', 300);
    // everything about this run follows from how long it has been going, so it stays right when the plate is off screen
    const gone = () => st.run ? (st.left0 - st.left) / 1000 : 0;
    const heated = e => Math.floor(e / PERIOD) * PERIOD * PW[st.pw] + Math.min(e % PERIOD, PERIOD * PW[st.pw]);
    const temp = () => Math.min(100, st.temp + RATE * heated(gone())), ang = () => (st.ang + gone() * 36) % 360;
    const commit = now => { remain(st, now); st.temp = temp(); st.ang = ang(); st.left0 = st.left; };
    return {
      press(k, down, now) {
        if (!down) return;
        if (k.length === 2 && k[0] === 'd') { beep(); if (!st.run) { st.buf = (st.buf + k[1]).replace(/^0+/, '').slice(-4); const b = st.buf.padStart(4, '0'); st.left = Math.min(+b.slice(0, 2) * 60 + +b.slice(2), 5999) * 1000; st.done = false; } }
        else if (k === 'pw') { commit(now); st.pw = (st.pw + 1) % PW.length; beep(); }
        else if (k === 'go') { beep(2300); remain(st, now); st.done = false;
          if (st.run) { const add = Math.min(30000, 5999000 - st.left); st.left += add; st.left0 += add; st.end = null; }
          else { if (st.left <= 0) st.left = 30000; st.left0 = st.left; st.run = true; st.end = null; st.buf = ''; } }
        else if (k === 'x') { beep(1400); if (st.run) { commit(now); st.run = false; } else { st.left = 0; st.buf = ''; } st.done = false; }
        else { commit(now); st.run = false; st.temp = 20; st.done = false; clunk(); }
      },
      stop() { hum.stop(); },
      save: () => ({ left: Math.round(st.left), run: st.run, pw: st.pw, temp: Math.round(temp()), buf: st.buf }),
      load(o) {
        if (Number.isInteger(o.pw)) st.pw = clamp(o.pw, 0, PW.length - 1); if (num(o.temp)) st.temp = clamp(o.temp, 0, 100);
        if (num(o.left)) st.left = clamp(o.left, 0, 5999000); st.buf = typeof o.buf === 'string' && /^\d{0,4}$/.test(o.buf) ? o.buf : '';
        st.run = o.run === true && st.left > 0; st.left0 = st.left; st.end = null; st.done = false;
      },
      tick(now) {
        remain(st, now);
        if (st.run && st.left <= 0) { commit(now); st.run = false; st.done = true; bg(beeps); }
        const e = gone(), mag = st.run && e % PERIOD < PERIOD * PW[st.pw], t = temp();
        if (st.run) hum.set(100, mag ? 0.055 : 0.02); else hum.stop();
        ui.move('mug', 50 * Math.sin(rad(ang())), 0, 0);
        ui.attr('waves', 'visibility', mag ? 'visible' : 'hidden'); ui.attr('vap', 'visibility', t > 60 ? 'visible' : 'hidden');
        ui.cls('mag', 'on', mag); ui.kcls('go', 'sel', st.run); ui.kcls('pw', 'sel', st.pw > 0);
        ui.txt('lcd', st.done ? 'End' : clock(st.left));
        const tail = `${PW[st.pw] * 100}% power · mug ${Math.round(t)} °c`;
        if (st.run) return `cooking · ${clock(st.left)} left · magnetron ${mag ? 'on' : 'resting'} · ${tail}`;
        return `${st.done ? 'done' : st.left > 0 ? (st.buf ? 'set ' : 'paused at ') + clock(st.left) : 'idle'} · ${tail}`;
      },
    };
  },
});

// ─────────────────────────────── 8 · blender ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'blender', short: 'Blender', name: 'Jug blender',
  hint: 'Press a speed · hold pulse',
  aria: 'Isometric jug blender: a motor base with five buttons under a tall jar with a lid. Choosing a speed spins the motor up; a vortex forms in the jar and the pieces in it disappear as the contents turn smooth.',
  note: '<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> choose 6000, 12 000 or 18 000 rpm, <kbd>O</kbd> switches off, and holding <kbd>U</kbd> or PULSE runs flat out at 22 000 for as long as it is held. The motor has inertia, so the speed chases the setting rather than jumping. The faster it turns the deeper the vortex and the quicker the pieces are cut down; chunky contents load the motor, so the watts fall as the mix turns smooth. <kbd>F</kbd> or the lid cap drops in fresh fruit, but only once the blades have stopped.',
  keys: { o: 'off', 1: 's1', 2: 's2', 3: 's3', u: 'pulse', f: 'fill' },
  CHUNK: [[-28, 118], [14, 104], [-8, 138], [30, 150], [-34, 162], [4, 172], [22, 124], [-18, 96], [-4, 156], [34, 180]],
  scene() {
    const s = Scene();
    // the jar handle lies in the upright plane that faces the viewer; added first so the jar is drawn over its root
    s.raw([129, 15, 172, 155, 41, 292], `<g transform="${plane([85, 85, 322], [1, -1, 0], [0, 0, -1])}"><path class="face" fill-rule="evenodd" d="M43 30H60Q70 30 70 42V138Q70 150 60 150H43ZM43 46H56Q59 46 59 50V130Q59 134 56 134H43Z"/></g>`, { cls: 'lt' });
    feet(s, [[22, 22], [148, 22], [22, 148], [148, 148]], 9, 5);
    let lamps = ''; for (let i = 0; i < 5; i++) lamps += lamp('l' + i, 17 + i * 31, 45, 12, 4);
    s.box(0, 0, 0, 170, 170, 110, { r: 10, front: T(85, 24, 'BLEND · 600 W', { size: 8, anchor: 'middle' }) + '<path class="detail" d="M10 34H160M10 90H160"/>' + lamps,
      side: rows(24, 60, 122, 5, 7) + '<path class="detail" d="M10 34H160"/>', top: '<circle class="detail" cx="85" cy="85" r="62"/>' });
    [['off', 'OFF'], ['s1', '1'], ['s2', '2'], ['s3', '3'], ['pulse', 'PULSE']].forEach(([k, cap], i) =>
      s.box(10 + i * 31, 170, 30, 26, 4, 26, { k, cls: 'mt', r: 2, front: T(13, cap.length > 1 ? 15.6 : 17.5, cap, { cls: 'mark', size: cap.length > 1 ? 5 : 11, anchor: 'middle' }) }));
    s.cyl(85, 85, 110, 52, 12, { cls: 'dk' });
    // jar: graduations, the liquid surface, the pieces in it and the blade, all redrawn by the firmware
    let chunks = ''; this.CHUNK.forEach(([x, y], i) => { chunks += `<circle class="padf" data-id="ch${i}" cx="${x}" cy="${y}" r="5"/>`; });
    // printed scales on the outside of the jar: millilitres on the right, cups on the left
    let scales = ''; ['1500', '1250', '1000', '750', '500', '250'].forEach((ml, i) => { const y = 50 + i * 20;
      scales += T(28, y + 1.4, ml, { size: 3.6, anchor: 'end' }) + T(-28, y + 1.4, String(6 - i), { size: 3.6 }); });
    scales += rows(-39, 50, 9, 7, 20) + rows(-39, 60, 5, 6, 20) + T(36, 42, 'ml', { size: 3.6, anchor: 'middle' }) + T(-34, 42, 'cups', { size: 3.6, anchor: 'middle' });
    // the blade assembly at the bottom: a bearing housing, the hub nut and the blade the firmware turns
    const blades = '<path class="lead" d="M-30 200L-24 194H24L30 200"/><rect class="slot" x="-12" y="194" width="24" height="6" rx="1"/><rect class="padf" x="-4" y="185" width="8" height="10" rx="1.5"/>';
    s.cyl(85, 85, 122, 62, 200, { cls: 'lt', wall: rows(30, 50, 9, 7, 20) + rows(34, 60, 5, 6, 20) + '<path class="lead" data-id="surf" d=""/>' + chunks + blades + '<path class="trace" data-id="blade" d=""/><path class="detail" d="M-40 196H40"/>' + scales });
    s.band(85, 85, 318, 62, 'lt');
    s.cyl(85, 85, 322, 64, 10, { cls: 'dk', top: dialTicks(0, 0, 58, 62, 36, 0, 350, 'detail') + '<circle class="detail" r="56"/><circle class="lead" r="26"/>', wall: rows(-40, 5, 80, 1, 0) });
    s.cyl(85, 85, 332, 22, 9, { k: 'fill', cls: 'dk', top: '<circle class="detail" r="17"/><path class="trace" d="M-9 0H9M0 -9V9"/>' });
    cord(s, [[170, 30, 12], [202, 40, 0], [236, 96, 0], [282, 80, 0]]);
    return s.html();
  },
  run(ui) {
    const RPM = [0, 6000, 12000, 18000], TOP = 22000, CHUNK = this.CHUNK;
    const st = { sp: 0, pulse: false, rpm: 0, smooth: 0, ang: 0, why: '', t: null }, motor = Hum('sawtooth', 1300);
    return {
      press(k, down) {
        if (k === 'pulse') { st.pulse = down; if (down) click(); return; }
        if (!down) return; click(); st.why = '';
        if (k === 'off') st.sp = 0; else if (k === 'fill') { if (st.rpm < 200) { st.smooth = 0; thud(); } else st.why = ' · lid stays on while it turns'; } else st.sp = clamp(+k[1], 1, 3);
      },
      stop() { st.pulse = false; motor.stop(); },
      save: () => ({ sp: st.sp, smooth: Math.round(st.smooth) }),
      load(o) { if (Number.isInteger(o.sp)) st.sp = clamp(o.sp, 0, 3); if (num(o.smooth)) st.smooth = clamp(o.smooth, 0, 100); },
      tick(now) {
        const dt = step(st, now), goal = st.pulse ? TOP : RPM[st.sp];
        st.rpm += (goal - st.rpm) * (1 - Math.exp(-dt / (goal > st.rpm ? 0.45 : 0.8)));    // inertia: quicker to spin up under power than to coast down
        if (goal === 0 && st.rpm < 30) st.rpm = 0;
        st.smooth = Math.min(100, st.smooth + st.rpm / 18000 * 14 * (1 - st.smooth / 100 * 0.85) * dt);
        st.ang += st.rpm / 60 * dt * 0.7;
        const load = 1 + 0.6 * (1 - st.smooth / 100), watts = st.rpm / TOP * 380 * load, f = st.rpm / TOP;
        if (st.rpm > 100) motor.set(st.rpm / 60 * (1.05 - 0.05 * load), 0.025 + f * 0.045); else motor.stop();
        const dip = 62 * f * f, edge = n3(70 - dip * 0.35);
        ui.attr('surf', 'd', `M-43 ${edge}Q0 ${n3(70 + dip * 1.7)} 43 ${edge}`);
        CHUNK.forEach(([x, y], i) => { ui.attr('ch' + i, 'visibility', st.smooth < 8 + i * 9 ? 'visible' : 'hidden'); ui.attr('ch' + i, 'cy', n3(y + (st.rpm > 0 ? 5 * f * Math.sin(st.ang * 1.3 + i * 2) : 0))); });
        const w = n3(6 + 16 * Math.abs(Math.cos(st.ang)));
        ui.attr('blade', 'd', `M${-w} 190L0 185L${w} 190M0 185V196`);
        for (let i = 0; i < 4; i++) { ui.cls('l' + i, 'on', !st.pulse && st.sp === i); ui.kcls(i ? 's' + i : 'off', 'sel', !st.pulse && st.sp === i && i > 0); }
        ui.cls('l4', 'on', st.pulse);
        return `${st.pulse ? 'pulse' : st.sp ? 'speed ' + st.sp : 'off'} · ${Math.round(st.rpm / 10) * 10} rpm · ${Math.round(watts)} w · ${Math.round(st.smooth)}% smooth${st.why}`;
      },
    };
  },
});

// ─────────────────────────────── 9 · kitchen scale ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'scale', short: 'Scale', name: 'Kitchen scale', pad: [0, 0, 92, 34],
  hint: 'Tare the bowl · add ingredients',
  aria: 'Isometric digital kitchen scale with a bowl on its platform, a display and tare and unit buttons, beside flour, sugar, butter, an egg and a bin. Pressing an ingredient adds its weight to the bowl and the reading settles on the new total.',
  note: 'The 310 g bowl is already on the platform, so start with <kbd>T</kbd> to tare it away. Then <kbd>F</kbd> adds 50 g of flour, <kbd>S</kbd> 25 g of sugar, <kbd>B</kbd> a 125 g half block of butter and <kbd>E</kbd> a 58 g egg. The reading comes from a load cell modelled as a damped spring: it swings past the new weight and settles, and STABLE lights when it has. <kbd>U</kbd> steps through grams, ounces and pounds with ounces. <kbd>W</kbd> or the bowl lifts it off the scale, which shows the tare as a negative weight; <kbd>X</kbd> or the bin empties it. Over 5 kg the display reads EEEE.',
  keys: { f: 'flour', s: 'sugar', b: 'butter', e: 'egg', t: 'tare', u: 'unit', w: 'bowl', x: 'empty' },
  scene() {
    const s = Scene();
    feet(s, [[25, 25], [175, 25], [25, 215], [175, 215]], 8, 3);
    s.box(0, 0, 0, 200, 240, 22, { r: 12, top: '<rect class="glass" x="50" y="194" width="100" height="36" rx="4"/>' + T(134, 222, '', { cls: 'ot', id: 'lcd', size: 17, anchor: 'end' }) + T(137, 222, '', { cls: 'ot', id: 'unit', size: 5 }) +
        lamp('stab', 54, 198, 6, 3) + T(62, 201.4, 'STABLE', { size: 3 }) + lamp('tarel', 86, 198, 6, 3) + T(94, 201.4, 'TARE', { size: 3 }) + T(26, 233, 'TARE', { size: 4, anchor: 'middle' }) + T(174, 233, 'UNIT', { size: 4, anchor: 'middle' }),
      front: T(100, 14.5, 'MAX 5 kg · d = 1 g', { size: 5, anchor: 'middle' }) });
    s.cyl(100, 95, 22, 88, 5, { cls: 'mt', top: '<circle class="detail" r="80"/><circle class="detail" r="58"/>' });
    s.cyl(26, 211, 22, 13, 3, { k: 'tare', cls: 'mt', top: T(0, 2.4, 'T', { cls: 'mark', size: 7, anchor: 'middle' }) });
    s.cyl(174, 211, 22, 13, 3, { k: 'unit', cls: 'mt', top: T(0, 2.4, 'U', { cls: 'mark', size: 7, anchor: 'middle' }) });
    // the bowl travels: on the platform, or lifted off to the table beside the scale
    mover(s, 'bowl', 'bowl', 'lt', [30, 25, 27, 170, 165, 75], cylSvg(100, 95, 27, 70, 48, '<circle class="detail" r="63"/><circle class="padf" data-id="heap" r="0.01"/>', '<path class="detail" d="M-44 6H44"/>'));
    // ingredients along the far side, each one a press, and a bin to empty the bowl into
    s.box(-95, 0, 0, 62, 44, 92, { k: 'flour', cls: 'lt', r: 3, top: T(31, 21, 'FLOUR', { cls: 'mark', size: 8, anchor: 'middle' }) + T(31, 33, '50 g', { cls: 'mark', size: 5.4, anchor: 'middle' }) + '<path class="detail" d="M4 8H58"/>', front: '<path class="detail" d="M6 14H56M6 80H56"/>' });
    s.cyl(-62, 82, 0, 26, 70, { k: 'sugar', cls: 'lt', top: '<circle class="detail" r="21.5"/>' + T(0, 0, 'SUGAR', { cls: 'mark', size: 6.4, anchor: 'middle' }) + T(0, 9, '25 g', { cls: 'mark', size: 5, anchor: 'middle' }) });
    s.box(-95, 122, 0, 64, 34, 26, { k: 'butter', cls: 'lt', r: 2, top: T(32, 16, 'BUTTER', { cls: 'mark', size: 6.6, anchor: 'middle' }) + T(32, 27, '125 g', { cls: 'mark', size: 5, anchor: 'middle' }) });
    s.cyl(-45, 178, 0, 16, 24, { k: 'egg', cls: 'lt', top: T(0, 0, 'EGG', { cls: 'mark', size: 5, anchor: 'middle' }) + T(0, 7.5, '58 g', { cls: 'mark', size: 4.2, anchor: 'middle' }) });
    s.box(-92, 205, 0, 58, 42, 40, { k: 'empty', cls: 'dk', r: 3, top: '<rect class="slot" x="6" y="6" width="46" height="30" rx="3"/>' + T(29, 24, 'EMPTY', { cls: 'mark', size: 6.4, anchor: 'middle' }) });
    return s.html();
  },
  run(ui) {
    const ITEM = { flour: 50, sugar: 25, butter: 125, egg: 58 }, NAMES = Object.keys(ITEM), BOWL = 310, UNIT = ['g', 'oz', 'lb:oz'];
    const st = { n: { flour: 0, sugar: 0, butter: 0, egg: 0 }, on: true, tare: 0, unit: 0, x: BOWL, v: 0, t: null };
    const food = () => NAMES.reduce((a, k) => a + st.n[k] * ITEM[k], 0), load = () => st.on ? BOWL + food() : 0;
    const show = g => { const neg = g < 0 ? '-' : '', a = Math.abs(g);
      if (st.unit === 0) return neg + a; const oz = a / 28.3495; if (st.unit === 1) return neg + oz.toFixed(1);
      const whole = Math.round(oz * 10) / 10; return `${neg}${Math.floor(whole / 16)}:${(whole % 16).toFixed(1).padStart(4, '0')}`; };
    return {
      press(k, down) {
        if (!down) return;
        if (k in ITEM) { st.n[k] = Math.min(st.n[k] + 1, 99); thud(); }
        else if (k === 'tare') { st.tare = Math.round(st.x); beep(); }
        else if (k === 'unit') { st.unit = (st.unit + 1) % UNIT.length; beep(1500); }
        else if (k === 'bowl') { st.on = !st.on; clunk(); }
        else { NAMES.forEach(nm => { st.n[nm] = 0; }); thud(); }
      },
      save: () => ({ n: NAMES.map(k => st.n[k]), on: st.on, tare: st.tare, unit: st.unit }),
      load(o) {
        if (Array.isArray(o.n)) NAMES.forEach((k, i) => { if (Number.isInteger(o.n[i])) st.n[k] = clamp(o.n[i], 0, 99); });
        if (typeof o.on === 'boolean') st.on = o.on; if (Number.isInteger(o.tare)) st.tare = clamp(o.tare, -9999, 9999); if (Number.isInteger(o.unit)) st.unit = clamp(o.unit, 0, UNIT.length - 1);
        st.x = load(); st.v = 0;
      },
      tick(now) {
        // load cell: a damped spring pulled toward the weight on it, stepped finely so it cannot run away
        const dt = step(st, now), w = load(), n = Math.ceil(dt / 0.004), h = n ? dt / n : 0;
        for (let i = 0; i < n; i++) { st.v += (196 * (w - st.x) - 15.4 * st.v) * h; st.x += st.v * h; }
        const stable = Math.abs(w - st.x) < 0.5 && Math.abs(st.v) < 3; if (stable) { st.x = w; st.v = 0; }
        const over = w > 5000, net = Math.round(st.x) - st.tare;
        ui.move('bowl', st.on ? 0 : 190, 0, st.on ? 0 : -27); ui.attr('heap', 'r', n3(Math.min(60, 0.01 + Math.sqrt(food()) * 2.2)));
        ui.txt('lcd', over ? 'EEEE' : show(net)); ui.txt('unit', UNIT[st.unit]); ui.cls('stab', 'on', stable && !over); ui.cls('tarel', 'on', st.tare !== 0); ui.kcls('bowl', 'sel', !st.on);
        if (over) return `overload · ${Math.round(w)} g on a 5 kg scale`;
        return `net ${show(net)} ${UNIT[st.unit]} · gross ${Math.round(st.x)} g · tare ${st.tare} g · ${stable ? 'stable' : 'settling'} · bowl ${st.on ? 'on' : 'off'} · ${food()} g of food`;
      },
    };
  },
});

// ─────────────────────────────── 10 · table radio ───────────────────────────────
BOARDS.push({
  cat: 'home', slug: 'radio', short: 'Radio', name: 'Table radio',
  hint: 'Power on · tune along the dial',
  aria: 'Isometric table radio with a speaker grille, a tuning dial with a pointer, a signal meter, volume and tuning knobs, and power and band keys on top. Tuning moves the pointer; near a station the signal rises and its programme is heard.',
  note: '<kbd>P</kbd> switches on; the set takes a second or two to warm up. Press or drag along the dial glass to move the pointer there, or use the tuning knob: its right half tunes up and its left half down, one step per press and a steady scan while held (<kbd>T</kbd> tunes upward and wraps). <kbd>M</kbd> and <kbd>F</kbd> choose medium wave or FM, each remembering where it was left. Close to a station the signal needle rises and its programme replaces the static; a little off and it is weak. <kbd>V</kbd> or the volume knob, halves likewise, sets the level. The stations and their tunes are invented.',
  keys: { p: 'pwr', m: 'mw', f: 'fm', t: 'tune', v: 'vol' },
  BAND: { mw: { lo: 530, hi: 1600, step: 10, bw: 14, unit: 'khz', marks: [600, 800, 1000, 1200, 1400, 1600], at: [[640, 'news'], [890, 'oldies'], [1210, 'talk'], [1460, 'folk']] },
          fm: { lo: 88, hi: 108, step: 0.1, bw: 0.16, unit: 'mhz', marks: [88, 92, 96, 100, 104, 108], at: [[89.3, 'classics'], [94.7, 'jazz'], [98.5, 'pop'], [103.1, 'rock'], [106.4, 'local']] } },
  scene() {
    const s = Scene(), B = this.BAND;
    feet(s, [[22, 22], [298, 22], [22, 108], [298, 108]], 8, 4);
    // one scale per band inside the glass: ticks, numbers, and a dot at every station
    const scale = (b, y) => { let o = `<path class="detail" d="M186 ${y}H296"/>`, d = '';
      for (let i = 0; i <= 20; i++) d += `M${n3(186 + i * 5.5)} ${y}V${y - (i % 4 ? 2.5 : 5)}`;
      b.marks.forEach(m => { o += T(186 + (m - b.lo) / (b.hi - b.lo) * 110, y + 7.5, String(b === B.mw ? m / 100 : m), { size: 4, anchor: 'middle' }); });
      b.at.forEach(([f]) => { o += `<circle class="dot" cx="${n3(186 + (f - b.lo) / (b.hi - b.lo) * 110)}" cy="${y - 8}" r="1.1"/>`; });
      return o + `<path class="lead" d="${d}"/>`; };
    // a perforated metal grille: staggered rows of holes, drawn as one path
    let perf = ''; for (let r = 0; r < 22; r++) for (let c = 0; c < (r % 2 ? 19 : 20); c++) { const x = n3(21 + c * 6.6 + (r % 2 ? 3.3 : 0)), y = n3(26 + r * 6.6);
      perf += `M${n3(x - 1.5)} ${y}a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0`; }
    s.box(0, 0, 0, 320, 130, 190, { cls: 'wood', r: 8,
      front: '<rect class="padf" x="14" y="18" width="140" height="152" rx="10"/><rect class="detail" x="18" y="22" width="132" height="144" rx="7"/>' + `<path class="slot" d="${perf}"/>` + '<rect class="glass" x="166" y="22" width="142" height="70" rx="6"/>' +
        scale(B.fm, 44) + scale(B.mw, 74) + T(170, 44, 'FM', { size: 4 }) + T(170, 74, 'MW', { size: 4 }) + T(170, 50, 'MHz', { size: 2.6 }) + T(170, 80, 'kHz', { size: 2.6 }) + T(170, 84, '×100', { size: 2.4 }) +
        '<rect class="glass" x="166" y="100" width="46" height="30" rx="3"/>' + dialTicks(189, 128, 17, 21, 5, -50, 50) + '<g data-id="sig"><path class="trace" d="M189 128V108"/></g>' + T(189, 138, 'SIGNAL', { size: 3.4, anchor: 'middle' }) +
        '<circle class="jled" data-id="pilot" cx="300" cy="104" r="3.4"/>' + dialTicks(236, 140, 18, 21.5, 11, -135, 135) + dialNums(236, 140, 25, ['0', '5', '10'], -135, 135, 3.2) +
        dialTicks(282, 138, 21, 23.5, 24, 0, 345, 'detail') + T(236, 172, 'VOLUME', { size: 4.4, anchor: 'middle' }) + T(282, 172, 'TUNING', { size: 4.4, anchor: 'middle' }),
      top: '<rect class="detail" x="8" y="8" width="304" height="114" rx="5"/>' + rows(40, 26, 100, 4, 6),
      side: rows(20, 40, 90, 8, 9) + '<rect class="detail" x="26" y="130" width="78" height="40" rx="3"/>' + T(32, 147, 'MW · FM', { size: 6 }) + T(32, 161, '230 V · 12 W', { size: 5 }) });
    // the dial glass takes presses along its length; the pointer inside it is moved by the firmware
    s.raw([186, 130, 104, 296, 130, 164], `<g transform="${FRONT(186, 130, 164)}"><rect class="hit" width="110" height="60"/><g data-id="ptr"><path class="trace" d="M0 2V58"/><path class="lead" d="M-2.4 2H2.4M-2.4 58H2.4"/></g></g>`, { k: 'dial' });
    s.cylY(236, 50, 130, 15, 12, { k: 'vol', cls: 'dk', cap: '<rect class="hit" x="-15" y="-15" width="30" height="30"/>' + pointer('volp', 15) });
    s.cylY(282, 52, 130, 19, 14, { k: 'tune', cls: 'dk', cap: '<rect class="hit" x="-19" y="-19" width="38" height="38"/>' + pointer('tunep', 19) });
    // keys on top, a carrying handle, and the aerial at the far corner where it hides nothing
    [['pwr', 'POWER'], ['mw', 'MW'], ['fm', 'FM']].forEach(([k, cap], i) =>
      s.box(176 + i * 44, 92, 190, 38, 28, 7, { k, cls: 'lt', r: 2, top: T(19, 16.5, cap, { cls: 'mark', size: 6, anchor: 'middle' }) }));
    // the carrying handle folded flat between two pivot lugs
    s.box(30, 63, 190, 10, 16, 10, { cls: 'mt', r: 2, front: '<circle class="dot" cx="5" cy="4" r="1.2"/>' });
    s.box(40, 66, 191, 110, 10, 6, { cls: 'dk', r: 3, top: cols(30, 2, 6, 11, 5) });
    s.box(150, 63, 190, 10, 16, 10, { cls: 'mt', r: 2, front: '<circle class="dot" cx="5" cy="4" r="1.2"/>' });
    s.cyl(18, 16, 190, 6, 4, { cls: 'mt' }); s.cyl(18, 16, 194, 2.4, 150, { cls: 'mt' }); s.cyl(18, 16, 344, 4, 5, { cls: 'mt' });
    cord(s, [[320, 30, 20], [352, 40, 0], [386, 100, 0], [432, 84, 0]]);
    return s.html();
  },
  run(ui) {
    const B = this.BAND, SCALE = [0, 2, 4, 7, 9, 12, 14];
    const st = { on: false, band: 'fm', f: { mw: 890, fm: 94.7 }, vol: 5, warm: 0, held: null, dir: 1, at: 0, u: null, next: 0, i: 0, t: null };
    // every station plays its own sixteen-step phrase, fixed by a seed so it is the same each visit
    const phrase = {}; Object.keys(B).forEach((b, bi) => B[b].at.forEach(([, nm], si) => { const r = rng(bi * 40 + si * 7 + 3);
      phrase[nm] = Array.from({ length: 16 }, () => r() < 0.22 ? null : 55 + si * 2 + SCALE[Math.floor(r() * SCALE.length)]); }));
    const snap = (b, v) => { const q = B[b]; return clamp(+(Math.round(v / q.step) * q.step).toFixed(1), q.lo, q.hi); };
    const nudge = dir => { const q = B[st.band], v = st.f[st.band] + dir * q.step; st.f[st.band] = v > q.hi + q.step / 2 ? q.lo : v < q.lo - q.step / 2 ? q.hi : snap(st.band, v); };
    // how well the nearest station comes in: a bell curve as wide as the receiver's passband
    const tuned = () => { const q = B[st.band]; let best = 0, name = ''; q.at.forEach(([f, nm]) => { const g = Math.exp(-(((st.f[st.band] - f) / q.bw) ** 2)); if (g > best) { best = g; name = nm; } }); return [best, name]; };
    return {
      move(k, p) { if (!p) return; st.u = p[0]; if (k === 'dial') { const q = B[st.band]; st.f[st.band] = snap(st.band, q.lo + p[0] * (q.hi - q.lo)); } },
      press(k, down, now) {
        const dir = st.u != null && st.u < 0.5 ? -1 : 1, key = st.u == null; st.u = null;
        if (!down) { if (k === st.held) st.held = null; return; }
        if (k === 'pwr') { st.on = !st.on; clunk(); }
        else if (k === 'mw' || k === 'fm') { st.band = k; click(); }
        else if (k === 'tune') { st.held = k; st.dir = dir; st.at = now; nudge(dir); click(0.08); }
        else if (k === 'vol') { st.vol = key && st.vol === 10 ? 0 : clamp(st.vol + dir, 0, 10); click(0.08); }
      },
      stop() { st.held = null; st.next = 0; },
      save: () => ({ on: st.on, band: st.band, mw: st.f.mw, fm: st.f.fm, vol: st.vol }),
      load(o) { if (typeof o.on === 'boolean') st.on = o.on; if (o.band === 'mw' || o.band === 'fm') st.band = o.band;
        if (num(o.mw)) st.f.mw = snap('mw', o.mw); if (num(o.fm)) st.f.fm = snap('fm', o.fm); if (Number.isInteger(o.vol)) st.vol = clamp(o.vol, 0, 10); },
      tick(now) {
        const dt = step(st, now), q = B[st.band];
        if (st.held === 'tune' && now - st.at > 350) { const steps = Math.floor((now - st.at - 350) / 70); if (steps > 0) { st.at += steps * 70; for (let i = 0; i < Math.min(steps, 6); i++) nudge(st.dir); } }
        st.warm += ((st.on ? 1 : 0) - st.warm) * (1 - Math.exp(-dt / (st.on ? 0.9 : 0.25)));
        const [sig, name] = tuned(), level = st.vol / 10 * st.warm;
        // the programme is scheduled a little ahead on the audio clock: the station's phrase when it comes in, static when it does not
        const c = st.on && level > 0.02 && Sound.out() ? Sound.get() : null;
        if (c) { if (st.next < c.currentTime - 0.3) st.next = c.currentTime + 0.05;
          while (st.next < c.currentTime + 0.16) { const m = phrase[name] && phrase[name][st.i % 16], g = 0.16 * level * sig, z = 0.07 * level * (1 - sig);
            if (m != null && g > 0.004) Sound.tone({ f: hz(m), t: st.next, d: 0.3, g, type: 'triangle' });
            if (z > 0.004) Sound.noise({ type: 'bandpass', f: 2600, d: 0.2, g: z, t: st.next, a: 0.03 });
            st.next += 0.19; st.i++; } }
        const f = st.f[st.band];
        ui.attr('ptr', 'transform', `translate(${n3((f - q.lo) / (q.hi - q.lo) * 110)} 0)`); ui.turn('tunep', n3((f - q.lo) / q.step * 12 % 360)); ui.turn('volp', -135 + st.vol * 27);
        ui.turn('sig', -50 + 100 * sig * st.warm, 189, 128); ui.cls('pilot', 'on', st.on);
        ui.kcls('pwr', 'sel', st.on); ui.kcls('mw', 'sel', st.band === 'mw'); ui.kcls('fm', 'sel', st.band === 'fm');
        const where = `${st.band} · ${st.band === 'fm' ? f.toFixed(1) : f} ${q.unit}`;
        if (!st.on) return `off · ${where}`;
        return `${where} · ${sig > 0.5 ? name : sig > 0.15 ? name + ', weak' : 'static'} · signal ${Math.round(sig * 100)}% · volume ${st.vol}${st.warm < 0.9 ? ' · warming up' : ''}`;
      },
    };
  },
});
})();
