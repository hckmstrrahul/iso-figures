'use strict';
/* Ten boards, drawn in millimetres at their real outline sizes. Each entry builds its scene from the
   parts library and returns a small firmware: press(key, down, now) changes state, tick(now) paints it
   and returns the readout line. All markup here is static text written in this file. */
category('electronics', 'Electronics');
const Z = 1.6;                                                      // standard board thickness
const isNum = n => /^\d+$/.test(n);
const TRAVEL = [0, 0, 7.5, 4.5];                                    // room on the right for a plug that pulls out

// ─────────────────────────────── 1 · ESP32 DevKit (30-pin) + OLED ───────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'esp32', short: 'ESP32', name: 'ESP32 DevKit · 0.96" OLED',
  hint: 'Press the buttons, pads and plug · it runs',
  aria: 'Isometric 30-pin ESP32 development board wired to a small OLED module. EN resets, BOOT changes program, the numbered pads toggle, the USB plug cuts power.',
  note: '<kbd>R</kbd> or EN resets. <kbd>B</kbd> or BOOT steps the program: blink, clock, gpio. Click any numbered pad to drive that pin high or low; D2 is wired to the on-board lamp. <kbd>P</kbd> or the plug cuts power. Hold <kbd>B</kbd> and tap <kbd>R</kbd> for download mode. The display is a separate I2C module on pins 21 and 22, as it would be on a bench.',
  keys: { r: 'en', b: 'boot', p: 'usb' }, pad: TRAVEL,
  NEAR: ['EN', 'VP', 'VN', '34', '35', '32', '33', '25', '26', '27', '14', '12', '13', 'GND', 'VIN'],
  FAR: ['23', '22', 'TX', 'RX', '21', '19', '18', '5', '17', '16', '4', '2', '15', 'GND', '3V3'],
  scene() {
    const s = Scene(), px = i => 7.97 + i * 2.54;
    legRow(s, 6.7, 25.53, 15);
    s.box(0, 0, 0, 51.5, 28.2, Z, { r: 1, top: hole(2.3, 2.6, 1.2) + hole(2.3, 25.6, 1.2) + hole(49.2, 2.6, 1.2) + hole(49.2, 25.6, 1.2) });
    this.FAR.forEach((n, i) => padPin(s, n, px(i), 1.4, 4.5, Z, { id: 'pin:' + n, k: isNum(n) ? 'pin:' + n : null }));
    this.NEAR.forEach((n, i) => padPin(s, n, px(i), 26.8, 24.6, Z, { id: 'pin:' + n, k: isNum(n) ? 'pin:' + n : null }));
    // radio module: its own little board, a meandered trace antenna, and the shield can
    s.box(0.6, 5.1, Z, 25.5, 18, 0.8, { r: 0.3, top: '<path class="trace" d="M1 16.6V1.4h1.5v12.2h1.5V1.4h1.5v12.2h1.2"/>' });
    s.box(7.6, 6.2, Z + 0.8, 17.6, 15.8, 2.4, { cls: 'mt', r: 0.5, top: '<rect class="detail" x=".8" y=".8" width="16" height="14.2" rx=".4"/>' +
      '<circle class="dot" cx="3" cy="5" r=".45"/><path class="trace" d="M3 3.3a1.7 1.7 0 0 1 1.7 1.7M3 2a3 3 0 0 1 3 3"/>' + T(2.2, 10.4, 'ESP32', { size: 2.6 }) + T(2.2, 12.8, 'WROOM · 2.4GHz · 4MB', { size: 0.95 }) });
    s.chip(35.2, 11.6, Z, 5, 5, 0.9, 'CP2102', { size: 0.85, leads: 'xy' });
    s.chip(28.6, 18.4, Z, 6.5, 3.5, 1.6, '1117', { size: 1.1 }); s.box(30.3, 21.9, Z, 3, 1.2, 0.5, { cls: 'smd' });
    s.box(36.6, 19.2, Z, 3.4, 2.8, 1.7, { cls: 'smd', r: 0.2 });
    smds(s, Z, [[27.6, 12.2, 1.6, 0.8], [27.6, 13.8, 1.6, 0.8], [27.6, 15.4, 1.6, 0.8], [31, 13, 0.8, 1.6], [32.6, 13, 0.8, 1.6], [41.6, 9, 1.6, 0.8], [41.6, 18.6, 1.6, 0.8], [41.2, 11.4, 1.4, 2.9, 1], [41.2, 14.8, 1.4, 2.9, 1], [33, 9, 1.6, 0.8]]);
    led(s, 'pwr', 28.2, 6.6, Z, 'PWR', { side: 'right' }); led(s, 'io2', 28.2, 9.2, Z, 'D2', { side: 'right' });
    tact(s, 'boot', 44, 5.2, Z, 4, 3); s.text(43.4, 7.4, Z, 'BOOT', { anchor: 'end', size: 1.1 });
    tact(s, 'en', 44, 20, Z, 4, 3); s.text(43.4, 22.2, Z, 'EN', { anchor: 'end', size: 1.1 });
    s.box(45.6, 10.35, Z, 6.6, 7.5, 2.7, { cls: 'mt', r: 0.4, side: microUsbFace(7.5, 2.7) });
    plugX(s, 'usb', 52.2, 8.85, Z - 2.1, 11, 10.5, 6.9, 14);
    // 0.96 inch I2C display module behind the board, four leads across to 22, 21, GND and 3V3
    const MX = 14, MY = -33.6;
    s.box(MX, MY, 0, 27.3, 27.3, 1.2, { r: 1, top: hole(2.2, 2.2, 1) + hole(25.1, 2.2, 1) + hole(2.2, 25.1, 1) + hole(25.1, 25.1, 1) +
      [0, 1, 2, 3].map(i => `<circle class="padf" cx="${9.84 + i * 2.54}" cy="25.4" r=".8"/>` + T(9.84 + i * 2.54, 23.9, ['SDA', 'SCL', 'VCC', 'GND'][i], { anchor: 'middle', size: 0.85 })).join('') });
    s.box(MX + 0.3, MY + 3.3, 1.2, 26.7, 19.3, 1.4, { cls: 'dk', r: 0.3, top: `<clipPath id="esp-glass"><rect x="2.5" y="4.2" width="21.7" height="10.9"/></clipPath>
      <rect class="face glass" x="2.5" y="4.2" width="21.7" height="10.9" rx=".3"/><g clip-path="url(#esp-glass)">` +
      T(3.4, 6.7, '', { cls: 'ot', id: 'l0', size: 1.9 }) + T(23.3, 6.7, '', { cls: 'ot', id: 'lr', size: 1.9, anchor: 'end' }) +
      '<line class="orule" data-id="rule" x1="3.4" y1="7.4" x2="23.3" y2="7.4"/>' +
      T(3.4, 9.5, '', { cls: 'ot', id: 'l1', size: 1.9 }) + T(3.4, 11.9, '', { cls: 'ot', id: 'l2', size: 1.9 }) + T(3.4, 14.3, '', { cls: 'ot', id: 'l3', size: 1.9 }) +
      T(3.4, 12.3, '', { cls: 'ot', id: 'big', size: 3.7 }) + '</g><path class="detail" d="M8 17.2h10.7"/>' });
    [[0, 4], [1, 1], [2, 14], [3, 13]].forEach(([m, b]) => wire(s, [MX + 9.84 + m * 2.54, MY + 25.4, 1.2], [px(b), 1.4, Z], 4.5));
    return s.html();
  },
  run(ui) {
    const MODES = ['blink', 'clock', 'gpio'], names = [...this.FAR, ...this.NEAR], IO = names.filter(isNum).length;
    const LOG = { run: ['rst:0x1 POWERON', 'boot:0x13 SPI', 'load:0x3fff0030', 'entry 0x400805e4'],
                  dl:  ['rst:0x1 POWERON', 'boot:0x3 DOWNLOAD', 'waiting for', 'download...'] };
    const st = { power: true, phase: 'boot', dl: false, t0: performance.now(), modeAt: 0, mode: 0, pins: new Set(), bootHeld: false };
    const reset = now => { if (st.power) { Object.assign(st, { phase: 'boot', dl: st.bootHeld, t0: now, mode: 0 }); st.pins.clear(); } };
    const cut = (str, n) => str.length > n ? str.slice(0, n - 1) + '…' : str;
    return {
      save: () => ({ m: st.mode, p: [...st.pins] }),
      load(o) { if ([0, 1, 2].includes(o.m)) st.mode = o.m; if (Array.isArray(o.p)) { st.pins.clear(); o.p.slice(0, 30).forEach(p => { if (typeof p === 'string' && isNum(p) && names.includes(p)) st.pins.add(p); }); } },
      press(k, down, now) {
        if (k === 'boot') { st.bootHeld = down; if (down && st.phase === 'run') { st.mode = (st.mode + 1) % 3; st.modeAt = now; st.pins.delete('2'); } }
        else if (!down) return;
        else if (k === 'en') reset(now);
        else if (k === 'usb') { st.power = !st.power; if (st.power) reset(now); else { st.phase = 'off'; st.pins.clear(); } }
        else if (st.phase === 'run') { const p = k.slice(4); st.pins.has(p) ? st.pins.delete(p) : st.pins.add(p); }
      },
      tick(now) {
        if (st.phase === 'boot' && now - st.t0 >= 1500) Object.assign(st, { phase: st.dl ? 'dl' : 'run', t0: now, modeAt: now });
        const run = st.phase === 'run', mode = MODES[st.mode];
        if (run && mode === 'blink') Math.floor((now - st.modeAt) / 500) % 2 === 0 ? st.pins.add('2') : st.pins.delete('2');
        const io2 = run && st.pins.has('2'), up = run ? Math.floor((now - st.t0) / 1000) : 0;
        const high = [...st.pins].sort((a, b) => a - b);
        let lines = [], right = '', big = '', out = 'off · usb unplugged';
        if (st.phase === 'boot') { lines = LOG[st.dl ? 'dl' : 'run'].slice(0, Math.floor((now - st.t0) / 300) + 1); out = st.dl ? 'reset · boot held' : 'booting'; }
        else if (st.phase === 'dl') { lines = LOG.dl; out = 'download mode · waiting'; }
        else if (run) {
          right = two(Math.floor(up / 60)) + ':' + two(up % 60);
          if (mode === 'blink') lines = ['BLINK', 'io2  ' + (io2 ? 'HIGH' : 'LOW'), 'period 1000ms', 'count ' + (Math.floor((now - st.modeAt) / 1000) + 1)];
          else if (mode === 'clock') { const d = new Date(); big = d.toLocaleTimeString('en-GB');
            lines = ['CLOCK', '', '', d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).replace(',', '').toLowerCase()]; }
          else lines = ['GPIO', 'io2  ' + (io2 ? 'HIGH' : 'LOW'), cut('high: ' + (high.join(' ') || 'none'), 17), `${high.length} of ${IO} pins`];
          out = `${mode} · io2 ${io2 ? 'high' : 'low'} · ${high.length} high · up ${up}s`;
        }
        for (let i = 0; i < 4; i++) ui.txt('l' + i, lines[i] || '');
        ui.txt('big', big); ui.txt('lr', right); ui.id('rule').style.display = run ? '' : 'none';
        names.forEach(n => { if (isNum(n)) ui.kcls('pin:' + n, 'hi', run && st.pins.has(n)); });
        ['3V3', 'VIN', 'EN'].forEach(n => ui.cls('pin:' + n, 'hi', st.power));
        ui.cls('pwr', 'on', st.power); ui.cls('io2', 'on', io2); ui.kcls('usb', 'out', !st.power);
        return out;
      },
    };
  },
});

// ───────────────────────────── 2 · Raspberry Pi 5 + Active Cooler ─────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'pi5', short: 'Pi 5', name: 'Raspberry Pi 5 · active cooler',
  hint: 'Press power, then load the cpu · the fan answers',
  aria: 'Isometric Raspberry Pi 5 with an active cooler. The power button boots it, pressing the cooler steps CPU load, and the fan speeds up as temperature rises.',
  note: '<kbd>P</kbd> or the power button on the left edge boots and shuts down. <kbd>L</kbd> or a press on the cooler steps CPU load: idle, 50%, 100%. Temperature follows a simple thermal model, and the fan steps in at 50, 60, 67.5 and 75 °C the way the stock fan curve does.',
  keys: { p: 'pwr', l: 'load' },
  scene() {
    const s = Scene();
    s.box(-2.4, 22.5, -1.4, 13, 11, 1, { cls: 'mt', r: 0.5 });                                   // microSD card in its slot underneath
    s.box(0, 0, 0, 85, 56, Z, { r: 3, top: hole(3.5, 3.5) + hole(61.5, 3.5) + hole(3.5, 52.5) + hole(61.5, 52.5) + T(57.5, 19.6, 'Raspberry Pi 5', { size: 1.1 }) });
    maleHeader(s, 7.1, 0.96, Z, 20, 2);
    fpc(s, 4.2, 19.5, Z, 14.5, 'y');                                                              // PCIe
    s.box(0.2, 38.6, Z, 3.4, 4.4, 1.8, { cls: 'mt btn', r: 0.3, k: 'pwr', pre: topSvg(-1.2, 37.2, Z + 1.8, '<rect class="hit" width="7" height="7.2"/>') });
    s.text(4.4, 41.6, Z, 'PWR', { size: 1.1 });
    led(s, 'act', 0.8, 45.2, Z, 'STAT', { side: 'right' });
    // cooler: finned aluminium plate, blower in a dark frame, two spring pins, lead to the fan header
    let fins = ''; for (let x = 1.2; x <= 17.4; x += 1.5) fins += `M${n3(x)} 1.5V32`;
    s.box(9, 9, Z + 1.2, 46, 33.5, 6.8, { cls: 'mt', r: 1.2, k: 'load', top: `<path class="trace" d="${fins}"/>` });
    s.box(28.5, 11.5, Z + 8, 25, 25, 2, { cls: 'dk', r: 1.5, k: 'load', top: fanSvg(12.5, 12.5, 11, 'fan') });
    s.cyl(11.4, 39.8, Z + 8, 1.5, 1.2, { cls: 'lt' }); s.cyl(52.6, 39.8, Z + 8, 1.5, 1.2, { cls: 'lt' });
    s.box(56.2, 6.6, Z, 4.2, 3.2, 2.6, { cls: 'lt', r: 0.2 });
    wire(s, [53, 13, Z + 9.5], [58.3, 8.2, Z + 2.6], 2);
    s.chip(57.8, 21.5, Z, 9, 9, 1, 'RP1', { size: 1.5 });
    maleHeader(s, 58.4, 37.6, Z, 2, 2);                                                           // PoE
    fpc(s, 46.4, 43.2, Z, 12.2, 'y'); fpc(s, 51.6, 43.2, Z, 12.2, 'y');                           // two camera / display ports
    smds(s, Z, [[57, 12.5, 1.6, 0.8], [60, 12.5, 1.6, 0.8], [63, 12.5, 1.6, 0.8], [57, 15, 2, 1.25], [61, 15, 2, 1.25], [57.5, 32.5, 1.6, 0.8], [61, 32.5, 1.6, 0.8], [64.5, 32.5, 1.6, 0.8],
      [10, 44.4, 2.5, 2.5, 1.4], [14, 44.4, 2.5, 2.5, 1.4], [18.5, 44.6, 1.6, 0.8], [18.5, 46.2, 1.6, 0.8], [30, 44.6, 2, 1.25], [34, 44.6, 2, 1.25], [38.5, 44.6, 1.6, 0.8], [41.5, 44.6, 1.6, 0.8], [6, 12, 1.6, 0.8], [6, 14, 1.6, 0.8]]);
    s.box(6.7, 49.6, Z, 9, 7.4, 3.2, { cls: 'mt', r: 1.2, front: usbCFace(9, 3.2) });
    s.box(17.4, 51.6, Z, 3.4, 3.4, 2.4, { cls: 'lt', r: 0.2 });                                   // RTC battery
    s.box(22.55, 49.5, Z, 6.5, 7.5, 3, { cls: 'mt', r: 0.4, front: microHdmiFace(6.5, 3) });
    s.box(30.6, 52, Z, 3.8, 3.2, 2.4, { cls: 'lt', r: 0.2 });                                     // debug UART
    s.box(35.95, 49.5, Z, 6.5, 7.5, 3, { cls: 'mt', r: 0.4, front: microHdmiFace(6.5, 3) });
    s.box(69.6, 2.4, Z, 17.8, 13.2, 15.6, { cls: 'mt', r: 0.5, side: usbAFace(13.2, 15.6, 2) });
    s.box(69.6, 20.4, Z, 17.8, 13.2, 15.6, { cls: 'mt', r: 0.5, side: usbAFace(13.2, 15.6, 2) });
    s.box(66.5, 37.75, Z, 21, 16, 13.5, { cls: 'mt', r: 0.5, side: rj45Face(16, 13.5) });
    plugY(s, null, 5.2, 57, Z - 1.6, 12, 11, 6.4, 13, 'mt');
    return s.html();
  },
  run(ui) {
    const st = { on: false, bootAt: 0, load: 0, T: 31, lvl: 0, last: performance.now() };
    const THR = [50, 60, 67.5, 75], DUTY = [0, 0.3, 0.5, 0.7, 1], spin = ui.spin('fan');
    return {
      save: () => ({ on: st.on, ld: st.load }),
      load(o) { if (typeof o.on === 'boolean') { st.on = o.on; st.bootAt = performance.now() - 3000; } if ([0, 1, 2].includes(o.ld)) st.load = st.on ? o.ld : 0; },
      press(k, down, now) {
        if (!down) return;
        if (k === 'pwr') { st.on = !st.on; st.bootAt = now; if (!st.on) st.load = 0; }
        else if (k === 'load' && st.on) st.load = (st.load + 1) % 3;
      },
      tick(now) {
        const dt = Math.min((now - st.last) / 1000, 0.25); st.last = now;
        const L = st.load / 2, booting = st.on && now - st.bootAt < 2000;
        if (st.on) {                                                // stock curve: step up at each threshold, back down 5 degrees under it
          const up = THR.filter(t => st.T >= t).length;
          if (up > st.lvl) st.lvl = up; else while (st.lvl > 0 && st.T < THR[st.lvl - 1] - 5) st.lvl--;
        } else st.lvl = 0;
        const fan = DUTY[st.lvl], steady = st.on ? 40 + L * 46 - fan * (6 + L * 20) : 28;
        st.T += (steady - st.T) * dt / 3;
        spin(fan ? 0.3 + fan * 1.3 : 0);
        ui.cls('act', 'on', st.on && (booting ? Math.floor(now / 90) % 2 === 0 : now % 1000 < 70 + L * 430));
        if (!st.on) return `off · ${st.T.toFixed(1)}°c`;
        return (booting ? 'booting' : `on · load ${L * 100}%`) + ` · ${st.T.toFixed(1)}°c · fan ${fan * 100}%`;
      },
    };
  },
});

// ─────────────────────────────────────── 3 · Arduino Uno R3 ───────────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'uno', short: 'Uno', name: 'Arduino Uno R3',
  hint: 'Press the digital sockets · it writes the ports',
  aria: 'Isometric Arduino Uno. Digital sockets 0 to 13 toggle high and low, socket 13 drives the L lamp, and the reset button clears them.',
  note: 'Click a digital socket, 0 to 13, on the near header to drive it high or low. The readout shows the two port registers they really live in: PORTD is pins 0–7, PORTB is pins 8–13. Pin 13 is wired to the L lamp. <kbd>R</kbd> or RESET clears everything and the bootloader flashes L.',
  keys: { r: 'rst' },
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 68.6, 53.4, Z, { r: 1.5, top: hole(54.6, 2.54, 1.6) + hole(53.36, 50.8, 1.6) + hole(2.56, 7.62, 1.6) + hole(2.56, 35.56, 1.6) +
      T(10, 44.5, 'UNO', { size: 4.2 }) + T(4.2, 47.9, 'DIGITAL (PWM~)', { size: 1.1 }) + T(4.2, 6.3, 'ANALOG IN', { size: 1.1 }) + T(26, 6.3, 'POWER', { size: 1.1 }) });
    socket(s, 3.83, 1.27, Z, 6, 1, { names: ['A5', 'A4', 'A3', 'A2', 'A1', 'A0'] });
    socket(s, 21.61, 1.27, Z, 8, 1, { names: ['VIN', 'GND', 'GND', '5V', '3V3', 'RST', 'REF', 'NC'], size: 0.95 });
    s.box(3.2, 8.7, Z, 36.4, 9, 2.6, { cls: 'dk', r: 0.3 });                                      // DIP socket and the microcontroller in it
    s.chip(3.9, 9.9, Z + 2.6, 35, 6.6, 3.3, 'ATMEGA328P-PU', { size: 1.7 });
    s.box(26, 20, Z, 3.4, 1.4, 1, { cls: 'smd', r: 0.3 });
    s.cyl(43.8, 8, Z, 3.15, 5.6, { cls: 'mt' }); s.cyl(51, 8, Z, 3.15, 5.6, { cls: 'mt' });      // 47 µF cans
    s.chip(49.4, 17.2, Z, 6.5, 3.5, 1.6, '', {}); s.box(51.1, 20.7, Z, 3, 1.3, 0.5, { cls: 'smd' });
    s.box(44.6, 13.6, Z, 4.2, 2.6, 2.2, { cls: 'smd', r: 0.2 });                                  // diode
    maleHeader(s, 1.3, 24.1, Z, 2, 3);                                                            // ICSP
    s.chip(29.6, 27.6, Z, 5, 4, 1.5, '', { leads: 'x', pitch: 1.27 });
    s.box(45.6, 26.4, Z, 11.2, 4.6, 3.5, { cls: 'mt', r: 2.2 });                                  // 16 MHz crystal
    s.chip(39.4, 33, Z, 7, 7, 1.2, '16U2', { size: 1.2, leads: 'xy' });
    led(s, 'rx', 36.2, 35.6, Z, 'RX'); led(s, 'tx', 36.2, 38.2, Z, 'TX'); led(s, 'l', 36.2, 43.6, Z, 'L'); led(s, 'on', 10.4, 39.2, Z, 'ON', { side: 'right' });
    smds(s, Z, [[22, 30.4, 3.2, 1.6, 0.6], [22, 33.2, 3.2, 1.6, 0.6], [16, 30.4, 1.6, 0.8], [16, 32.4, 1.6, 0.8], [26.4, 40.2, 1.6, 0.8], [26.4, 42.2, 1.6, 0.8], [48.4, 34, 1.6, 0.8], [48.4, 36, 1.6, 0.8], [48.4, 38, 1.6, 0.8], [41.6, 20.4, 2, 1.25], [36.4, 22, 1.6, 0.8]]);
    maleHeader(s, 46.5, 41.4, Z, 2, 3);                                                           // second ICSP, for the USB chip
    s.box(53.2, 45, Z, 4.2, 3.2, 1.1, { cls: 'smd', r: 0.2 });                                    // polyfuse
    s.box(59, 32, Z, 16, 12, 11, { cls: 'mt', r: 0.5, side: usbBFace(12, 11) });
    s.box(56.6, 3.3, Z, 13.8, 9, 11, { cls: 'dk', r: 0.5, side: jackFace(9, 11) });
    tact(s, 'rst', 60.3, 46.4, Z, 4.6, 4.6, { h: 2 }); s.text(59.6, 49.6, Z, 'RESET', { anchor: 'end', size: 1.1 });
    const dk = n => isNum(n) ? 'd' + n : null;
    socket(s, 3.83, 49.53, Z, 8, 1, { names: ['0', '1', '2', '3', '4', '5', '6', '7'], k: dk });
    socket(s, 25.67, 49.53, Z, 10, 1, { names: ['8', '9', '10', '11', '12', '13', 'GND', 'REF', 'SDA', 'SCL'], k: dk, size: 0.95 });
    return s.html();
  },
  run(ui) {
    const st = { pins: new Set(), bootAt: performance.now(), txAt: -1e9 };
    return {
      save: () => ({ p: [...st.pins] }),
      load(o) { if (Array.isArray(o.p)) { st.pins.clear(); o.p.slice(0, 14).forEach(n => { if (Number.isInteger(n) && n >= 0 && n <= 13) st.pins.add(n); }); } },
      press(k, down, now) {
        if (!down) return;
        if (k === 'rst') { st.pins.clear(); st.bootAt = now; return; }
        if (now - st.bootAt < 700) return;
        const n = +k.slice(1); st.pins.has(n) ? st.pins.delete(n) : st.pins.add(n); st.txAt = now;
      },
      tick(now) {
        const boot = now - st.bootAt < 700, L = boot ? Math.floor((now - st.bootAt) / 100) % 2 === 0 : st.pins.has(13);
        let d = 0, b = 0; st.pins.forEach(n => { n < 8 ? d |= 1 << n : b |= 1 << (n - 8); });
        for (let n = 0; n < 14; n++) ui.kcls('d' + n, 'hi', st.pins.has(n));
        ui.cls('l', 'on', L); ui.cls('on', 'on', true); ui.cls('tx', 'on', now - st.txAt < 120); ui.cls('rx', 'on', false);
        return boot ? 'reset · bootloader' : `portb ${bits(b, 6)} · portd ${bits(d, 8)} · lamp ${L ? 'on' : 'off'}`;
      },
    };
  },
});

// ───────────────────────────────── 4 · Jetson Orin Nano dev kit ─────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'jetson', short: 'Orin Nano', name: 'Jetson Orin Nano Super',
  hint: 'Press the heatsink · it changes power mode',
  aria: 'Isometric Jetson Orin Nano developer kit: carrier board, compute module under a finned heatsink and fan, and a row of rear ports. Pressing the heatsink steps the power mode; the DC plug cuts power.',
  note: '<kbd>M</kbd> or a press on the heatsink steps the power mode: 7 W, 15 W, 25 W, MAXN. The module heats up with the wattage and the fan ramps in proportionally above 45 °C. <kbd>P</kbd> or the DC plug cuts power.',
  keys: { m: 'mode', p: 'dc' }, pad: TRAVEL,
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 79, 100, Z, { r: 2.5, top: hole(3.5, 3.5) + hole(3.5, 96.5) + hole(66.5, 6.5) + T(15, 91.6, '40-PIN EXPANSION', { size: 1.2 }) + T(18, 7.6, 'CAM0', { size: 1.2 }) + T(38, 7.6, 'CAM1', { size: 1.2 }) });
    fpc(s, 18, 2, Z, 14.5); fpc(s, 38, 2, Z, 14.5);                                               // two camera ports
    maleHeader(s, 2, 60, Z, 6, 2, { dir: 'y' });                                                  // button header
    s.box(2.4, 40, Z, 3.4, 6.4, 3, { cls: 'lt', r: 0.2 });                                        // fan header
    s.cyl(11.5, 18.5, Z, 2, 3.2, { cls: 'mt' }); s.cyl(11.5, 81.5, Z, 2, 3.2, { cls: 'mt' });   // module standoffs
    s.box(54, 15, Z, 4.6, 70, 5.2, { cls: 'dk', r: 0.3 });                                        // SO-DIMM socket
    s.box(9, 15.2, Z + 3.2, 45.4, 69.6, 1.2, { r: 0.5 });                                         // compute module
    let fins = ''; for (let y = 1.4; y <= 64.8; y += 1.6) fins += `M1 ${n3(y)}H40`;
    s.box(11, 17, Z + 4.4, 41, 66, 14.5, { cls: 'mt', r: 1, k: 'mode', top: `<path class="trace" d="${fins}"/>` });
    s.box(12.5, 31, Z + 18.9, 38, 38, 3, { cls: 'dk', r: 2.5, k: 'mode', top: fanSvg(19, 19, 17, 'fan') });
    wire(s, [14, 42, Z + 19], [4, 43, Z + 3], 3);
    smds(s, Z, [[3, 12, 2, 1.25], [3, 15, 2, 1.25], [3, 20, 1.6, 0.8], [3, 22, 1.6, 0.8], [3, 28, 3, 3, 1.6], [3, 50, 1.6, 0.8], [3, 52.5, 1.6, 0.8], [3, 80, 2, 1.25], [3, 84, 2, 1.25], [60.5, 87, 1.6, 0.8], [60.5, 90, 1.6, 0.8]]);
    s.box(72.5, 3.5, Z, 7.5, 9, 3.2, { cls: 'mt', r: 1.2, side: usbCFace(9, 3.2) });
    led(s, 'pwr', 68.4, 13.6, Z, 'PWR');
    s.box(59.5, 15.5, Z, 21, 16, 13.5, { cls: 'mt', r: 0.5, side: rj45Face(16, 13.5) });
    s.box(62.4, 34, Z, 18, 13.2, 15.6, { cls: 'mt', r: 0.5, side: usbAFace(13.2, 15.6, 2) });
    s.box(62.4, 49.5, Z, 18, 13.2, 15.6, { cls: 'mt', r: 0.5, side: usbAFace(13.2, 15.6, 2) });
    s.box(64, 65.5, Z, 16, 18, 5.6, { cls: 'mt', r: 0.5, side: dpFace(18, 5.6) });
    s.box(66, 86, Z, 14.5, 9, 11, { cls: 'dk', r: 0.5, side: jackFace(9, 11) });
    maleHeader(s, 13, 93.5, Z, 20, 2);
    plugX(s, 'dc', 80.5, 86.6, Z + 1.6, 10, 7.8, 7.8, 14);
    return s.html();
  },
  run(ui) {
    const MODES = ['7w', '15w', '25w', 'maxn'], WATT = [7, 15, 25, 40], spin = ui.spin('fan');
    const st = { on: true, mode: 1, T: 34, last: performance.now() };
    return {
      save: () => ({ on: st.on, m: st.mode }),
      load(o) { if (typeof o.on === 'boolean') st.on = o.on; if ([0, 1, 2, 3].includes(o.m)) st.mode = o.m; },
      press(k, down) { if (!down) return; if (k === 'dc') st.on = !st.on; else if (st.on) st.mode = (st.mode + 1) % 4; },
      tick(now) {
        const dt = Math.min((now - st.last) / 1000, 0.25); st.last = now;
        const fan = st.on ? clamp((st.T - 45) * 4, 0, 100) : 0;
        st.T += ((st.on ? 32 + WATT[st.mode] * 1.5 - fan * 0.2 : 26) - st.T) * dt / 3;
        spin(fan > 1 ? 0.3 + fan / 100 * 1.3 : 0);
        ui.cls('pwr', 'on', st.on); ui.kcls('dc', 'out', !st.on);
        return st.on ? `on · ${MODES[st.mode]} mode · ${st.T.toFixed(1)}°c · fan ${Math.round(fan)}%` : `off · dc unplugged · ${st.T.toFixed(1)}°c`;
      },
    };
  },
});

// ─────────────────────────────────── 5 · Raspberry Pi Pico 2 W ───────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'pico2w', short: 'Pico 2 W', name: 'Raspberry Pi Pico 2 W',
  hint: 'Press bootsel · the lamp changes tempo',
  aria: 'Isometric Raspberry Pi Pico 2 W, a bare board with castellated edges. BOOTSEL steps the blink rate of the on-board lamp and the USB plug cuts power.',
  note: '<kbd>B</kbd> or BOOTSEL steps the blink rate: 1, 2, 4 Hz. <kbd>P</kbd> or the plug cuts power. Hold <kbd>B</kbd> while plugging back in with <kbd>P</kbd> and it comes up as a USB drive instead of running, which is how these boards take new firmware.',
  keys: { b: 'bootsel', p: 'usb' }, pad: TRAVEL,
  scene() {
    const s = Scene();
    let edge = ''; for (let i = 0; i < 20; i++) { const x = n3(1.37 + i * 2.54);
      edge += `<rect class="padf" x="${n3(x - 0.8)}" y="0" width="1.6" height="2.5"/><circle class="thru" cx="${x}" cy="1.61" r=".5"/><rect class="padf" x="${n3(x - 0.8)}" y="18.5" width="1.6" height="2.5"/><circle class="thru" cx="${x}" cy="19.39" r=".5"/>`; }
    s.box(0, 0, 0, 51, 21, 1, { r: 0.6, top: edge + hole(2, 4.8, 1.05) + hole(2, 16.2, 1.05) + hole(49, 4.8, 1.05) + hole(49, 16.2, 1.05) +
      '<path class="trace" d="M4.2 6.2v8.6h1.7v-6.4h1.4v6.4"/>' + [8, 10.5, 13].map(y => `<circle class="padf" cx="18.6" cy="${y}" r=".75"/><circle class="thru" cx="18.6" cy="${y}" r=".35"/>`).join('') +
      T(17.4, 16.4, 'DEBUG', { size: 0.95 }) + T(30.4, 17.3, 'Pico 2 W', { size: 1.3 }) });
    const B = 1;
    s.box(8.4, 6.3, B, 9, 8.4, 1.6, { cls: 'mt', r: 0.4, top: '<rect class="detail" x=".6" y=".6" width="7.8" height="7.2" rx=".3"/>' });
    s.chip(21.5, 7, B, 7, 7, 0.9, 'RP2350', { size: 1.05, leads: 'xy', pitch: 0.7 });
    s.box(30.4, 6.4, B, 2.6, 2, 0.7, { cls: 'mt', r: 0.2 });                                      // crystal
    s.chip(30.6, 11.4, B, 3.2, 2.2, 0.6, '', {});                                                 // flash
    tact(s, 'bootsel', 34.6, 3.6, B, 4.6, 3.4, { cap: 'lt' }); s.text(36.9, 9.2, B, 'BOOTSEL', { anchor: 'middle', size: 1 });
    s.chip(37.6, 13.6, B, 2.2, 2.2, 0.9, '', {}); s.box(41, 13.4, B, 2.6, 2.4, 1.3, { cls: 'dk', r: 0.4 });
    smds(s, B, [[21.5, 4.6, 1, 0.5], [24, 4.6, 1, 0.5], [26.5, 4.6, 1, 0.5], [21.5, 15, 1, 0.5], [24, 15, 1, 0.5], [26.5, 15, 1, 0.5], [34.4, 11.6, 1, 0.5], [34.4, 13, 1, 0.5], [40.6, 9.6, 1.6, 0.8], [43.4, 10.4, 0.8, 1.6]]);
    led(s, 'led', 44.4, 2.7, B, 'LED', { size: 0.95 });
    s.box(46.7, 6.75, B, 5.6, 7.5, 2.7, { cls: 'mt', r: 0.4, side: microUsbFace(7.5, 2.7) });
    plugX(s, 'usb', 52.3, 5.25, B - 2.1, 11, 10.5, 6.9, 14);
    return s.html();
  },
  run(ui) {
    const RATES = [1, 2, 4];
    const st = { power: true, drive: false, held: false, rate: 0, t0: performance.now() };
    return {
      save: () => ({ on: st.power, r: st.rate }),
      load(o) { if (typeof o.on === 'boolean') { st.power = o.on; st.drive = false; } if ([0, 1, 2].includes(o.r)) st.rate = o.r; },
      press(k, down, now) {
        if (k === 'bootsel') { st.held = down; if (down && st.power && !st.drive) { st.rate = (st.rate + 1) % 3; st.t0 = now; } }
        else if (down) { st.power = !st.power; st.drive = st.power && st.held; st.rate = 0; st.t0 = now; }
      },
      tick(now) {
        const run = st.power && !st.drive, hz = RATES[st.rate], n = Math.floor((now - st.t0) * hz * 2 / 1000);
        const on = run && n % 2 === 0;
        ui.cls('led', 'on', on); ui.kcls('usb', 'out', !st.power);
        if (!st.power) return st.held ? 'off · bootsel held' : 'off · usb unplugged';
        return st.drive ? 'bootsel · rp2350 drive mounted' : `blink · ${hz} hz · led ${on ? 'on' : 'off'} · ${Math.floor(n / 2) + 1} blinks`;
      },
    };
  },
});

// ─────────────────────────────────────── 6 · Arduino Nano ───────────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'nano', short: 'Nano', name: 'Arduino Nano · ATmega328P',
  hint: 'Press an analog pad · it reads the voltage',
  aria: 'Isometric Arduino Nano. Each analog pad A0 to A7 on the near row steps through four voltages and the readout shows the ten-bit reading.',
  note: 'Click an analog pad, A0 to A7 on the near row, to step the voltage on it: 0, 1.65, 3.3, 5 V. The readout is what analogRead returns on a 5 V, 10-bit converter. The L lamp lights when the last pad you touched reads above 512. <kbd>R</kbd> or the reset button clears the pads, <kbd>P</kbd> or the plug cuts power.',
  keys: { r: 'rst', p: 'usb' }, pad: [7.5, 4.5, 0, 0],
  FAR: ['D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2', 'GND', 'RST', 'RX0', 'TX1'],
  NEAR: ['D13', '3V3', 'REF', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', '5V', 'RST', 'GND', 'VIN'],
  scene() {                                                         // USB end points away, so the analog row faces the viewer
    const s = Scene(), px = i => 3.82 + i * 2.54;
    legRow(s, 2.55, 15.35, 15);
    s.box(0, 0, 0, 43.2, 18, Z, { r: 0.8, top: hole(1.4, 1.4, 0.8) + hole(1.4, 16.6, 0.8) + hole(41.8, 1.4, 0.8) + hole(41.8, 16.6, 0.8) });
    this.FAR.forEach((n, i) => padPin(s, n, px(i), 1.38, 4.3, Z, { size: 1 }));
    this.NEAR.forEach((n, i) => { const an = /^A\d$/.test(n); padPin(s, n, px(i), 16.62, 14.4, Z, { size: 1, k: an ? n.toLowerCase() : null, cls: an ? 'apad' : '' }); });
    s.box(-1.5, 5.15, Z, 9.2, 7.7, 3.9, { cls: 'mt', r: 0.4 });                                  // mini-USB
    smds(s, Z, [[10.4, 5.6, 3.2, 1.6, 1.6], [10.4, 10.8, 3.2, 1.6, 1.6], [11, 8.2, 2, 1.6, 0.6], [24, 6.1, 1, 0.5], [24, 11.3, 1, 0.5], [30.2, 5.9, 1, 0.5], [30.2, 11.5, 1, 0.5]]);
    s.diamond(19.6, 9, Z, 7, 1, 'MEGA328P', { size: 0.95 });
    ['l', 'on', 'rx', 'tx'].forEach((id, i) => led(s, id, 26.4, 5.45 + i * 2.1, Z, ['L', 'PWR', 'RX', 'TX'][i], { size: 0.9, side: 'right' }));
    tact(s, 'rst', 32.6, 7.4, Z, 3.6, 3.2, { cap: 'lt' });
    maleHeader(s, 37.42, 5.19, Z, 2, 3);                                                          // ICSP
    plugW(s, 'usb', -1.5, 4.2, Z - 1.6, 11, 9.6, 7, 14);
    return s.html();
  },
  run(ui) {
    const VOLT = [0, 1.65, 3.3, 5], PADS = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'];
    const st = { power: true, lv: {}, last: 'a0', bootAt: performance.now() };
    return {
      save: () => ({ lv: PADS.map(p => st.lv[p] || 0), last: st.last }),
      load(o) { if (Array.isArray(o.lv)) PADS.forEach((p, i) => { if ([0, 1, 2, 3].includes(o.lv[i])) st.lv[p] = o.lv[i]; }); if (PADS.includes(o.last)) st.last = o.last; },
      press(k, down, now) {
        if (!down) return;
        if (k === 'usb') { st.power = !st.power; st.lv = {}; st.bootAt = now; }
        else if (!st.power) return;
        else if (k === 'rst') { st.lv = {}; st.last = 'a0'; st.bootAt = now; }
        else { st.lv[k] = ((st.lv[k] || 0) + 1) % 4; st.last = k; }
      },
      tick(now) {
        const boot = st.power && now - st.bootAt < 600, run = st.power && !boot;
        const v = VOLT[st.lv[st.last] || 0], read = Math.round(v / 5 * 1023), L = run && read > 512;
        PADS.forEach(p => [1, 2, 3].forEach(n => ui.kcls(p, 'lv' + n, st.power && (st.lv[p] || 0) === n)));
        ui.cls('on', 'on', st.power); ui.cls('l', 'on', boot ? Math.floor((now - st.bootAt) / 100) % 2 === 0 : L);
        ui.cls('tx', 'on', run && Math.floor(now / 100) % 2 === 0); ui.cls('rx', 'on', false); ui.kcls('usb', 'out', !st.power);
        if (!st.power) return 'off · usb unplugged';
        return boot ? 'reset · bootloader' : `${st.last} = ${read} · ${v.toFixed(2)} v · lamp ${L ? 'on' : 'off'}`;
      },
    };
  },
});

// ─────────────────────────────────────── 7 · Orange Pi 5 ───────────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'opi5', short: 'Orange Pi 5', name: 'Orange Pi 5',
  hint: 'Press a port · a cable goes in',
  aria: 'Isometric Orange Pi 5. Pressing a port plugs or unplugs a cable, the power button boots the board, and the lamp shows a heartbeat while it runs.',
  note: 'Click a port to plug a cable in, click again to pull it: <kbd>H</kbd> HDMI, <kbd>E</kbd> Ethernet, <kbd>U</kbd> and <kbd>I</kbd> the two USB ports. <kbd>P</kbd> or the power button boots and shuts down; while it runs the lamp beats in the two-pulse heartbeat Linux boards use, and the Ethernet lamp flickers once there is a link.',
  keys: { p: 'pwr', h: 'hdmi', e: 'eth', u: 'usb1', i: 'usb2' }, pad: [0, 0, 22, 16],
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 100, 62, Z, { r: 2.5, top: hole(3.5, 3.5) + hole(3.5, 58.5) + hole(77.5, 3) + '<rect class="detail" x="12" y="18" width="11.5" height="13"/>' + T(12.4, 33, 'eMMC', { size: 1.1 }) + T(8.4, 8.6, '26-PIN', { size: 1.1 }) });
    maleHeader(s, 8, 1, Z, 13, 2);
    fpc(s, 45, 1.2, Z, 14.5); fpc(s, 1.2, 20, Z, 14.5, 'y');
    maleHeader(s, 63, 1.4, Z, 3, 1);                                                              // debug UART
    s.chip(71, 8.6, Z, 6, 6, 0.9, 'PHY', { size: 1, leads: 'xy' });
    s.chip(28, 15.6, Z, 5.2, 5.4, 1.6, 'SPI', { size: 1, leads: 'x', pitch: 1.27 });
    s.chip(41, 20, Z, 17, 17, 1.2, 'RK3588S', { size: 2.2 });
    s.chip(62, 20, Z, 12.4, 14, 1, 'LPDDR4X', { size: 1.3 });
    s.chip(27, 30, Z, 7, 7, 0.9, 'RK806', { size: 1, leads: 'xy' });
    [18.5, 24.5, 30.5, 36.5].forEach(x => s.box(x, 40.5, Z, 4, 4, 2, { cls: 'dk', r: 0.6 }));     // buck inductors
    s.box(60.5, 39.6, Z, 3.2, 2.5, 0.8, { cls: 'mt', r: 0.2 }); s.box(66, 43.6, Z, 4, 3.4, 3, { cls: 'lt', r: 0.2 }); s.box(9.6, 43.6, Z, 4, 3.4, 3, { cls: 'lt', r: 0.2 });
    smds(s, Z, [[36, 22, 1.6, 0.8], [36, 24, 1.6, 0.8], [36, 26, 1.6, 0.8], [43, 39, 2, 1.25], [47, 39, 2, 1.25], [51, 39, 2, 1.25], [55, 39, 2, 1.25], [59.6, 16.8, 1.6, 0.8], [62.6, 16.8, 1.6, 0.8], [66, 36, 1.6, 0.8], [69, 36, 1.6, 0.8], [18.6, 46, 2, 1.25], [24.6, 46, 2, 1.25], [30.6, 46, 2, 1.25], [36.6, 46, 2, 1.25], [78, 22, 1.6, 0.8], [78, 24.4, 1.6, 0.8], [78, 40, 1.6, 0.8]]);
    s.box(81, 3, Z, 21, 16, 13.5, { cls: 'mt', r: 0.5, k: 'eth', side: rj45Face(16, 13.5, 'ethled') });
    s.box(84, 22, Z, 18.5, 13.2, 15.6, { cls: 'mt', r: 0.5, k: 'usb1', side: usbAFace(13.2, 15.6, 2) });
    s.box(88, 38, Z, 14.5, 13.2, 7, { cls: 'mt', r: 0.5, k: 'usb2', side: usbAFace(13.2, 7, 1) });
    s.box(5, 55.5, Z, 9, 7.5, 3.2, { cls: 'mt', r: 1.2, front: usbCFace(9, 3.2) });
    s.box(20, 51.4, Z, 15, 11.8, 6, { cls: 'mt', r: 0.5, k: 'hdmi', front: hdmiFace(15, 6) });
    s.box(41, 55.5, Z, 9, 7.5, 3.2, { cls: 'mt', r: 1.2, front: usbCFace(9, 3.2) });
    s.box(56, 49.6, Z, 6.6, 13.8, 5, { cls: 'dk', r: 0.5, front: jackFace(6.6, 5, 1.8) });
    tact(s, null, 66.6, 56.4, Z, 3.4, 3); s.text(68.3, 55.4, Z, 'MASK', { anchor: 'middle', size: 0.95 });
    tact(s, 'pwr', 73, 56.2, Z, 4, 3.4, { cap: 'lt' }); s.text(75, 55.2, Z, 'PWR', { anchor: 'middle', size: 0.95 });
    led(s, 'led', 80.4, 57.6, Z, '', {}); s.text(81.4, 56.6, Z, 'LED', { anchor: 'middle', size: 0.95 });
    plugY(s, null, 3.5, 63, Z - 1.6, 12, 11, 6.4, 12, 'mt');
    plugX(s, 'eth', 102, 5.2, Z + 3.4, 14, 11.6, 8.6, 12, 'cable mt');
    plugX(s, 'usb1', 102.5, 20.6, Z + 8.4, 13, 16, 7, 12, 'cable mt');
    plugX(s, 'usb2', 102.5, 36.6, Z, 13, 16, 7, 12, 'cable mt');
    plugY(s, 'hdmi', 17.5, 63.2, Z - 1.6, 20, 12, 9.4, 12, 'cable mt');
    return s.html();
  },
  run(ui) {
    const PORTS = ['hdmi', 'eth', 'usb1', 'usb2'];
    const st = { on: false, bootAt: 0, links: new Set() };
    return {
      save: () => ({ on: st.on, l: [...st.links] }),
      load(o) { if (typeof o.on === 'boolean') { st.on = o.on; st.bootAt = performance.now() - 2000; } if (Array.isArray(o.l)) { st.links.clear(); o.l.slice(0, 4).forEach(p => { if (PORTS.includes(p)) st.links.add(p); }); } },
      press(k, down, now) {
        if (!down) return;
        if (k === 'pwr') { st.on = !st.on; st.bootAt = now; }
        else st.links.has(k) ? st.links.delete(k) : st.links.add(k);
      },
      tick(now) {
        const boot = st.on && now - st.bootAt < 1500, run = st.on && !boot, t = (now - st.bootAt) % 1200;
        PORTS.forEach(p => ui.kcls(p, 'in', st.links.has(p)));
        ui.cls('led', 'on', st.on && (boot || t < 110 || (t > 220 && t < 330)));
        ui.cls('ethled', 'on', run && st.links.has('eth') && Math.floor(now / 130) % 3 !== 0);
        const list = PORTS.filter(p => st.links.has(p)).join(' + ') || 'nothing plugged';
        return !st.on ? `off · ${st.links.size} cable${st.links.size === 1 ? '' : 's'} in` : boot ? 'booting' : `on · ${list}`;
      },
    };
  },
});

// ───────────────────────────────────── 8 · BeagleBone Black ─────────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'bbb', short: 'BeagleBone', name: 'BeagleBone Black Rev C',
  hint: 'Press boot · the four user lamps change program',
  aria: 'Isometric BeagleBone Black with its two 46-way expansion headers. The BOOT button steps what the four user lamps show, RESET reboots, and POWER switches it off.',
  note: '<kbd>B</kbd> or BOOT steps the program on the four USR lamps: heartbeat, chase, and a 4-bit counter that ticks twice a second. <kbd>R</kbd> or RESET reboots with all four lit, as the real board does. <kbd>P</kbd> or POWER switches it off.',
  keys: { b: 'boot', r: 'rst', p: 'pwr' },
  scene() {
    const s = Scene();
    s.box(74, 8.6, -1.5, 13, 11, 1, { cls: 'mt', r: 0.5 });                                       // microSD card underneath
    s.box(80, 43.6, -3.2, 7.4, 6.6, 3.2, { cls: 'mt', r: 0.4, side: microHdmiFace(6.6, 3.2) });   // micro-HDMI underneath
    s.box(0, 0, 0, 86.36, 54.61, Z, { r: 6, top: hole(14.61, 3.18, 1.6) + hole(14.61, 51.43, 1.6) + hole(80.65, 6.35, 1.6) + hole(80.65, 48.26, 1.6) + T(38, 11.4, 'P9', { size: 1.4 }) + T(20, 46.2, 'P8', { size: 1.4 }) });
    socket(s, 18.4, 1.9, Z, 23, 2);                                                               // P9
    s.box(-2, 5.5, Z, 14, 9, 11, { cls: 'dk', r: 0.5 });                                          // 5 V barrel jack
    for (let i = 0; i < 4; i++) led(s, 'usr' + i, 20, 8.8 + i * 2.5, Z, '', {});
    s.text(22.8, 10, Z, 'USR0', { size: 0.95 }); s.text(22.8, 17.5, Z, 'USR3', { size: 0.95 });
    tact(s, 'rst', 31, 9.4, Z, 3.6, 3.2); s.text(32.8, 15, Z, 'RESET', { anchor: 'middle', size: 1 });
    maleHeader(s, 46, 9.4, Z, 6, 1);                                                              // serial debug
    s.box(-2.5, 21, Z, 21.2, 16, 13.5, { cls: 'mt', r: 0.5 });                                    // Ethernet
    s.chip(24, 21, Z, 9, 13, 1, 'DDR3', { size: 1.3 });
    s.chip(40, 20, Z, 15, 15, 1.3, 'AM3358', { size: 1.9 });
    s.chip(59, 18.4, Z, 11.5, 13, 1, 'eMMC', { size: 1.3 });
    s.chip(21, 38, Z, 5, 5, 0.9, 'PHY', { size: 0.9, leads: 'xy' });
    s.chip(29, 37.6, Z, 6, 6, 0.9, 'PMIC', { size: 0.95, leads: 'xy' });
    s.chip(60, 34.4, Z, 9, 9, 1, 'HDMI', { size: 1.1, leads: 'xy' });
    s.box(38, 38, Z, 3.2, 2.5, 0.8, { cls: 'mt', r: 0.2 }); s.box(52.4, 38, Z, 3.2, 2.5, 0.8, { cls: 'mt', r: 0.2 });
    smds(s, Z, [[35.4, 21, 1.6, 0.8], [35.4, 23, 1.6, 0.8], [35.4, 25, 1.6, 0.8], [56.4, 21, 1.6, 0.8], [56.4, 23.2, 1.6, 0.8], [43, 37.6, 2, 1.25], [46.4, 37.6, 2, 1.25], [22, 16.6, 2.6, 2.6, 1.6], [36.4, 43.4, 2, 1.25], [40, 43.4, 2, 1.25], [56, 43.4, 1.6, 0.8], [72.4, 20, 1.6, 0.8], [72.4, 22.4, 1.6, 0.8], [72.4, 33, 2, 1.25]]);
    tact(s, 'pwr', 3.4, 39.4, Z, 3.6, 3.2); s.text(8, 42, Z, 'POWER', { size: 1 });
    tact(s, 'boot', 76.4, 40.6, Z, 3.6, 3.2); s.text(75.6, 43.2, Z, 'BOOT', { anchor: 'end', size: 1 });
    s.box(72.4, 26.4, Z, 15, 13.2, 7, { cls: 'mt', r: 0.5, side: usbAFace(13.2, 7, 1) });         // USB host
    socket(s, 18.4, 47.63, Z, 23, 2);                                                             // P8
    return s.html();
  },
  run(ui) {
    const PROGS = ['heartbeat', 'chase', 'counter'];
    const st = { on: true, prog: 0, bootAt: performance.now(), t0: 0 };
    return {
      save: () => ({ on: st.on, pr: st.prog }),
      load(o) { if (typeof o.on === 'boolean') st.on = o.on; if ([0, 1, 2].includes(o.pr)) st.prog = o.pr; },
      press(k, down, now) {
        if (!down) return;
        if (k === 'pwr') { st.on = !st.on; st.bootAt = now; }
        else if (!st.on) return;
        else if (k === 'rst') st.bootAt = now;
        else if (now - st.bootAt >= 1500) { st.prog = (st.prog + 1) % 3; st.t0 = now; }
      },
      tick(now) {
        const boot = st.on && now - st.bootAt < 1500, t = now - Math.max(st.t0, st.bootAt + 1500);
        let v = 0, extra = '';
        if (boot) v = 15;
        else if (st.on && st.prog === 0) { const h = t % 1200; v = h < 110 || (h > 220 && h < 330) ? 1 : 0; }
        else if (st.on && st.prog === 1) { const i = Math.floor(t / 150) % 6; v = 1 << (i < 4 ? i : 6 - i); }
        else if (st.on) { v = Math.floor(t / 500) % 16; extra = ' · ' + v; }
        for (let i = 0; i < 4; i++) ui.cls('usr' + i, 'on', v >> i & 1);
        return !st.on ? 'off' : boot ? 'booting · usr 1111' : `${PROGS[st.prog]} · usr ${bits(v, 4)}${extra}`;
      },
    };
  },
});

// ───────────────────────────────────── 9 · STM32 Nucleo-64 ─────────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'nucleo', short: 'Nucleo', name: 'STM32 Nucleo-F401RE',
  hint: 'Press the user button · LD2 changes tempo',
  aria: 'Isometric STM32 Nucleo-64 board with its snap-off debugger section. The user button steps the blink period of lamp LD2, the reset button restarts it, and the USB plug cuts power.',
  note: '<kbd>U</kbd> or the pale USER button (B1) steps the LD2 blink period: 1000, 500, 200 ms, like the demo these boards ship with. The button pulls PC13 low while held, and the readout shows it. <kbd>R</kbd> or the dark RESET button (B2) starts over. <kbd>P</kbd> or the plug cuts power.',
  keys: { u: 'b1', r: 'b2', p: 'usb' }, pad: TRAVEL,
  scene() {
    const s = Scene();
    s.box(0, 0, 0, 82.5, 70, Z, { r: 1.5, top: hole(3, 18, 1.6) + hole(3, 52, 1.6) + hole(54, 35, 1.6) +
      '<path class="detail" d="M57 0V9M57 14V56M57 61V70M57.8 0V9M57.8 14V56M57.8 61V70"/>' + T(59.4, 68.4, 'ST-LINK/V2-1', { size: 1.1 }) + T(8, 68.6, 'CN10', { size: 1 }) + T(8, 2, 'CN7', { size: 1 }) + T(12, 30, 'NUCLEO-F401RE', { size: 1.3 }) });
    maleHeader(s, 4.2, 2.6, Z, 19, 2);                                                            // CN7 morpho
    socket(s, 6.1, 9.6, Z, 6, 1, { names: ['A5', 'A4', 'A3', 'A2', 'A1', 'A0'] });
    socket(s, 23.88, 9.6, Z, 8, 1, { names: ['VIN', 'GND', 'GND', '5V', '3V3', 'RST', 'IOR', 'NC'], size: 0.95 });
    maleHeader(s, 46.4, 13.4, Z, 3, 1); s.box(46.5, 13.2, Z + 2.5, 5, 2.9, 5.6, { cls: 'dk', r: 0.3 });   // JP5 with its shunt
    s.chip(9.6, 19.6, Z, 6.5, 3.5, 1.6, '', {});
    tact(s, 'b1', 49, 20, Z, 6, 6, { cap: 'lt' }); s.text(48.2, 24, Z, 'B1 USER', { anchor: 'end', size: 1.05 });
    maleHeader(s, 38, 24.4, Z, 2, 1); s.box(38.1, 24.2, Z + 2.5, 5, 2.9, 5.6, { cls: 'dk', r: 0.3 });     // JP6 IDD
    s.diamond(27.6, 37, Z, 10, 1.4, 'STM32F401', { size: 1.05, pitch: 0.9 });
    led(s, 'ld2', 41.4, 33.4, Z, 'LD2'); led(s, 'ld3', 41.4, 37.4, Z, 'LD3');
    s.cyl(17, 44.4, Z, 0.9, 2.6, { cls: 'mt' });                                                  // 32 kHz crystal
    smds(s, Z, [[19.6, 28, 1.6, 0.8], [22.4, 28, 1.6, 0.8], [33.4, 28, 1.6, 0.8], [36.2, 30, 0.8, 1.6], [17.4, 34, 0.8, 1.6], [17.4, 37, 0.8, 1.6], [20, 46, 1.6, 0.8], [33.6, 46, 1.6, 0.8], [36.4, 44.2, 3, 1.7, 1.1], [44, 46.4, 1.6, 0.8], [10, 26, 3.2, 1.6, 1.6], [10, 46, 2, 1.25]]);
    tact(s, 'b2', 49, 42, Z, 6, 6); s.text(48.2, 46, Z, 'B2 RESET', { anchor: 'end', size: 1.05 });
    // snap-off ST-LINK debugger
    maleHeader(s, 66.6, 13.4, Z, 2, 2); s.box(66.7, 13.2, Z + 2.5, 2.4, 5, 5.6, { cls: 'dk', r: 0.3 }); s.box(69.2, 13.2, Z + 2.5, 2.4, 5, 5.6, { cls: 'dk', r: 0.3 });
    led(s, 'ld1', 76.4, 23.4, Z, 'LD1');
    s.box(60.6, 22.4, Z, 3.8, 11, 3.4, { cls: 'mt', r: 1.8 });                                    // 8 MHz crystal
    s.chip(63, 39.4, Z, 7, 7, 1.4, 'F103', { size: 1.2, leads: 'xy' });
    smds(s, Z, [[66, 24, 1.6, 0.8], [66, 26.4, 1.6, 0.8], [72, 44, 1.6, 0.8], [72, 46.4, 1.6, 0.8], [60, 36.4, 2, 1.25], [66.4, 49.4, 3, 1.7, 1.1]]);
    maleHeader(s, 60, 51.4, Z, 6, 1, { dir: 'y' });                                               // SWD
    s.box(73.5, 31.15, Z, 9.2, 7.7, 3.9, { cls: 'mt', r: 0.4, side: miniUsbFace(7.7, 3.9) });
    const names = ['0', '1', '2', '3', '4', '5', '6', '7'];
    socket(s, 6.1, 57.86, Z, 8, 1, { names });
    socket(s, 27.94, 57.86, Z, 10, 1, { names: ['8', '9', '10', '11', '12', '13', 'GND', 'REF', '14', '15'], size: 0.95 });
    maleHeader(s, 4.2, 62.3, Z, 19, 2);                                                           // CN10 morpho
    plugX(s, 'usb', 82.7, 30.2, Z - 1.6, 11, 9.6, 7, 14);
    return s.html();
  },
  run(ui) {
    const PERIOD = [1000, 500, 200];
    const st = { power: true, i: 0, held: false, t0: performance.now(), bootAt: performance.now() };
    return {
      save: () => ({ on: st.power, i: st.i }),
      load(o) { if (typeof o.on === 'boolean') st.power = o.on; if ([0, 1, 2].includes(o.i)) st.i = o.i; },
      press(k, down, now) {
        if (k === 'b1') { st.held = down; if (down && st.power) { st.i = (st.i + 1) % 3; st.t0 = now; } }
        else if (!down) return;
        else if (k === 'usb') { st.power = !st.power; st.i = 0; st.t0 = st.bootAt = now; }
        else if (st.power) { st.i = 0; st.t0 = st.bootAt = now; }
      },
      tick(now) {
        const boot = st.power && now - st.bootAt < 400, p = PERIOD[st.i];
        const on = st.power && !boot && Math.floor((now - st.t0) / (p / 2)) % 2 === 0;
        ui.cls('ld2', 'on', on); ui.cls('ld3', 'on', st.power); ui.kcls('usb', 'out', !st.power);
        ui.cls('ld1', 'on', st.power && (!boot || Math.floor(now / 60) % 2 === 0));
        if (!st.power) return 'off · usb unplugged';
        return boot ? 'reset' : `blink ${p} ms · pc13 ${st.held ? 'low' : 'high'} · ld2 ${on ? 'on' : 'off'}`;
      },
    };
  },
});

// ───────────────────────────────────── 10 · Arduino Portenta X8 ─────────────────────────────────────
BOARDS.push({
  cat: 'electronics', slug: 'portenta', short: 'Portenta X8', name: 'Arduino Portenta X8',
  hint: 'Press a processor · it stops or starts',
  aria: 'Isometric Arduino Portenta X8. Pressing either processor halts or restarts it; when both run they exchange messages and the readout counts them.',
  note: 'This board carries two computers. <kbd>M</kbd> or a press on the smaller chip halts and restarts the microcontroller, which comes up at once. <kbd>L</kbd> or the large chip does the same for the Linux side, which takes four seconds to boot. While both run they talk over a bridge and the readout counts the messages. <kbd>P</kbd> or the plug cuts power.',
  keys: { m: 'mcu', l: 'mpu', p: 'usb' }, pad: TRAVEL,
  scene() {
    const s = Scene();
    let edge = ''; for (let i = 0; i < 14; i++) { const x = n3(16.51 + i * 2.54);
      edge += `<rect class="padf" x="${n3(x - 0.8)}" y="0" width="1.6" height="2.4"/><circle class="thru" cx="${x}" cy="1.27" r=".5"/><rect class="padf" x="${n3(x - 0.8)}" y="23" width="1.6" height="2.4"/><circle class="thru" cx="${x}" cy="24.13" r=".5"/>`; }
    s.box(0, 0, 0, 66.04, 25.4, 1.2, { r: 1.2, top: edge + hole(2.6, 2.6, 1.1) + hole(2.6, 22.8, 1.1) + hole(63.4, 2.6, 1.1) + hole(63.4, 22.8, 1.1) + T(47, 22.2, 'Portenta X8', { size: 1.1 }) });
    const B = 1.2;
    s.box(0.5, 8.4, B, 4.2, 8.6, 2.9, { cls: 'lt', r: 0.2 });                                     // ESLOV
    s.box(6.6, 5.6, B, 8.6, 8.6, 1.5, { cls: 'mt', r: 0.4, top: '<rect class="detail" x=".6" y=".6" width="7.4" height="7.4" rx=".3"/>' });
    s.cyl(9, 18.4, B, 1.1, 1.1, { cls: 'mt' }); s.text(11, 19, B, 'ANT', { size: 0.9 });
    s.chip(17.6, 7.2, B, 9.6, 9.6, 1, 'STM32H747', { size: 1, k: 'mcu', id: 'mcu' });
    s.chip(21.6, 17.8, B, 2.6, 2.6, 0.7, '', {});
    s.chip(29.6, 5.2, B, 14, 14, 1.2, 'i.MX 8M Mini', { size: 1.25, k: 'mpu', id: 'mpu' });
    s.chip(45.6, 4, B, 10.2, 8, 1, 'LPDDR4', { size: 1 });
    s.chip(45.6, 13.2, B, 11.5, 8, 1, 'eMMC', { size: 1 });
    smds(s, B, [[16, 4.4, 1, 0.5], [19, 4.4, 1, 0.5], [22, 4.4, 1, 0.5], [25, 4.4, 1, 0.5], [16, 18.6, 1, 0.5], [26.4, 18.4, 1.6, 0.8], [31, 20.4, 2, 1.6, 1.2], [35, 20.4, 2, 1.6, 1.2], [39, 20.6, 1.6, 0.8], [57, 5, 0.8, 1.6], [57, 18.6, 1.6, 0.8]]);
    led(s, 'led', 57.4, 21.2, B, '', {}); s.text(56.8, 22.4, B, 'LED', { anchor: 'end', size: 0.9 });
    s.box(59.5, 8.2, B, 7.4, 9, 3.2, { cls: 'mt', r: 1.2, side: usbCFace(9, 3.2) });
    plugX(s, 'usb', 66.9, 6.4, B - 1.7, 12, 12.6, 6.6, 14);
    return s.html();
  },
  run(ui) {
    const now0 = performance.now();
    const st = { power: true, mcu: true, mpu: true, mpuAt: now0, rpc: 0, last: now0 };
    return {
      save: () => ({ on: st.power, mcu: st.mcu, mpu: st.mpu }),
      load(o) { ['mcu', 'mpu'].forEach(k => { if (typeof o[k] === 'boolean') st[k] = o[k]; }); if (typeof o.on === 'boolean') { st.power = o.on; if (!o.on) st.mcu = st.mpu = false; } },
      press(k, down, now) {
        if (!down) return;
        if (k === 'usb') { st.power = !st.power; st.mcu = st.mpu = st.power; st.mpuAt = now; st.rpc = 0; }
        else if (!st.power) return;
        else if (k === 'mcu') st.mcu = !st.mcu;
        else { st.mpu = !st.mpu; st.mpuAt = now; }
      },
      tick(now) {
        const dt = Math.min((now - st.last) / 1000, 0.25); st.last = now;
        const left = 4 - (now - st.mpuAt) / 1000, up = st.power && st.mpu && left <= 0, mcu = st.power && st.mcu;
        if (up && mcu) st.rpc += dt * 5; else if (!st.power) st.rpc = 0;
        ui.cls('mcu', 'run', mcu); ui.cls('mpu', 'run', up); ui.kcls('usb', 'out', !st.power);
        ui.cls('led', 'on', mcu ? Math.floor(now / 250) % 2 === 0 : up);
        if (!st.power) return 'off · usb unplugged';
        const linux = !st.mpu ? 'linux halted' : up ? 'linux up' : `linux booting ${Math.ceil(left)}s`;
        return `mcu ${mcu ? 'run' : 'halted'} · ${linux} · ` + (up && mcu ? `rpc ${Math.floor(st.rpc)} msgs` : 'rpc idle');
      },
    };
  },
});
