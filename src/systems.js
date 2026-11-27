'use strict';
/* Networks & systems: equipment you operate (a rack, a home network, a disk array) and flow diagrams drawn as
   isometric blocks, where a marker carries a request or packet along its route as the timeline plays.
   Lengths are millimetres. Equipment uses real outline sizes (a rack unit is 482.6 x 44.45, a 3.5 inch disk
   101.6 x 147 x 26.1); positions of ports and lamps on it are from memory, not from a drawing.
   The flow diagrams use one invented scale: blocks 12 high, lanes running across their tops. */
(() => {
category('systems', 'Networks & systems');

// ---- shared pieces for this category ----
const H = 12;                                                        // height of every abstract block, so no block hides another's top
const FRONTMOST = [9000, 9000, 9000, 9001, 9001, 9001];              // sorting box for markers: they travel, so they are drawn after everything
const lampR = (id, x, y, w = 4, h = 2) => `<rect class="jled" data-id="${id}" x="${n3(x)}" y="${n3(y)}" width="${w}" height="${h}"/>`;
const vents = (w, h, n = 3) => { let d = ''; for (let i = 1; i <= n; i++) d += `M3 ${n3(h * i / (n + 1))}H${n3(w - 3)}`; return `<path class="detail" d="${d}"/>`; };
const flatPt = p => P(p[0], p[1], p[2]).map(n3).join(' ');

// an abstract block with its name on top; pressable when given k
function node(s, x, y, w, d, label, o = {}) {
  const fs = o.size || 3.4;
  s.box(x, y, 0, w, d, H, { r: 1.5, cls: o.cls, k: o.k,
    top: `<rect class="detail" x="1.5" y="1.5" width="${n3(w - 3)}" height="${n3(d - 3)}" rx="1"/>` +
      (label ? T(w / 2, o.ly || d / 2 + fs * 0.35, label, { anchor: 'middle', size: fs, cls: o.k ? 'mark' : 'silk' }) : '') + (o.top || ''),
    front: o.front || vents(w, H), side: o.side || vents(d, H, 2) });
}
// a straight run between two points at the same height; ornament, so it never takes a tap
function lane(s, a, b, o = {}) {
  s.raw([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])],
    `<path class="wire" d="M${flatPt(a)}L${flatPt(b)}"/>`, { cls: 'deco ' + (o.cls || ''), id: o.id });
}
// a hanging cord shaped by two control points
function cable(s, a, c1, c2, b, o = {}) {
  const all = [a, c1, c2, b], lo = i => Math.min(...all.map(p => p[i])), hi = i => Math.max(...all.map(p => p[i]));
  s.raw([lo(0), lo(1), lo(2), hi(0), hi(1), hi(2)], `<path class="wire" d="M${flatPt(a)}C${flatPt(c1)} ${flatPt(c2)} ${flatPt(b)}"/>`, { cls: 'deco ' + (o.cls || ''), id: o.id });
}
// the travelling marker: drawn at the origin, placed by ui.move; o.hide lets the firmware switch it off
function marker(s, id, o = {}) { s.raw(FRONTMOST, cylSvg(0, 0, 0, o.r || 2.6, 1.6), { id, cls: 'led on deco' + (o.hide ? ' cable' : '') }); }
const put = (ui, id, p) => ui.move(id, p[0], p[1], p[2]);
const lerp3 = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
// where a marker is along a list of waypoints, each leg taking equal time
function hop(pts, u) {
  const n = pts.length - 1; if (n < 1) return { p: pts[0], i: 0, f: 0, done: true };
  const v = clamp(u, 0, 0.99999) * n, i = Math.floor(v);
  return { p: lerp3(pts[i], pts[i + 1], v - i), i, f: v - i, done: u >= 1 };
}
const step = (t, n) => { const v = clamp(t, 0, 0.99999) * n, i = Math.floor(v); return [i, v - i]; };   // which of n turns the phase is in, and how far through it
const spent = (cost, h) => h.done ? cost.reduce((a, b) => a + b, 0) : cost.slice(0, h.i).reduce((a, b) => a + b, 0) + cost[h.i] * h.f;
const phase = st => ({ get: () => st.t, set(k, v) { st.t = clamp(Number(v) || 0, 0, 1); } });
const flag = v => typeof v === 'boolean';
const mask = (o, key, n) => Number.isInteger(o[key]) && o[key] >= 0 && o[key] < (1 << n) ? o[key] : null;
const toMask = a => a.reduce((m, v, i) => m | (v ? 1 << i : 0), 0);

// =====================================================================================================
// 1. Rack: patch panel over a switch. Pull a plug and that port's link lamp goes out.
// =====================================================================================================
const U = 44.45, PW = 482.6, BW = 440, BX = (PW - BW) / 2, RD = 220, Z0 = 12, UH = U - 0.8;
const zu = n => Z0 + n * U;
const pxj = j => 46 + j * 26;                                        // patch panel port centres across the faceplate
const RPORTS = [0, 1, 3, 4, 6, 8, 10, 12].map((j, i) => ({ k: 'p' + (i + 1), sx: 70 + i * 26, j, n: String(i + 1) })).concat([{ k: 'up', sx: 330, j: 15, n: 'UP' }]);
const SWZ = zu(2) + UH - 31.3, PPZ = zu(4) + UH - 24;                 // heights of the switch and panel port openings

BOARDS.push({
  cat: 'systems', slug: 'rack', short: 'Rack', name: 'Rack · patch panel and switch',
  hint: 'Pull a plug · its link lamp goes out',
  aria: 'Isometric 19 inch rack holding a server, an eight port switch, a cable manager and a patch panel. Nine patch cords run from the panel to the switch. Pressing a plug at the switch pulls or seats it, and the port lamp and the readout follow.',
  note: '<kbd>1</kbd>–<kbd>8</kbd> pull or seat the access cords, <kbd>U</kbd> the uplink. Units are 482.6 mm wide and 44.45 mm high; the port positions are approximate. With the uplink out the hosts still see each other but none reaches the core.',
  keys: { 1: 'p1', 2: 'p2', 3: 'p3', 4: 'p4', 5: 'p5', 6: 'p6', 7: 'p7', 8: 'p8', u: 'up' },
  scene() {
    const s = Scene(), top = Z0 + 5 * U;
    const ears = h => hole(8, 7, 2) + hole(8, h - 7, 2) + hole(PW - 8, 7, 2) + hole(PW - 8, h - 7, 2);
    const unit = (n, u, depth, front, cls) => { const h = u * U - 0.8;
      s.box(BX, RD - depth, zu(n), BW, depth, h, { cls, side: vents(depth, h, 4), top: vents(BW, depth, 5) });
      s.box(0, RD, zu(n), PW, 2, h, { cls: 'mt', front: ears(h) + front }); };
    s.box(0, 0, 0, PW, RD, Z0, { r: 2, front: vents(PW, Z0, 2), side: vents(RD, Z0, 2) });                       // plinth
    [[0, 0], [PW - 20, 0], [0, RD - 20], [PW - 20, RD - 20]].forEach(([x, y]) => { let holes = '';
      for (let z = 8; z < 5 * U; z += U / 3) holes += `<rect class="slot" x="6" y="${n3(z)}" width="8" height="5" rx="1"/>`;
      s.box(x, y, Z0, 20, 20, 5 * U, { cls: 'mt', front: holes, side: holes }); });                                 // four posts with square mounting holes
    let grille = ''; for (let i = 0; i < 12; i++) grille += `<rect class="slot" x="${60 + i * 31}" y="40" width="20" height="90" rx="4"/>`;
    s.box(0, 0, top, PW, RD, 8, { r: 2, top: grille + T(30, RD - 22, 'RACK · 5U · 19 IN', { size: 12 }), front: vents(PW, 8, 1) });

    // 2U server: eight drive bays and a vent field
    let srv = '';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const x = 30 + c * 82, y = 8 + r * 40;
      srv += `<rect class="detail" x="${x}" y="${y}" width="76" height="32" rx="2"/><path class="detail" d="M${x + 6} ${y + 9}h44M${x + 6} ${y + 16}h44M${x + 6} ${y + 23}h44"/><circle class="dot" cx="${x + 66}" cy="${y + 9}" r="2"/>`; }
    for (let i = 0; i < 9; i++) srv += `<path class="detail" d="M366 ${24 + i * 5}H458"/>`;
    srv += lampR('spw', 440, 9, 10, 5) + T(366, 82, 'SERVER 2U', { size: 7 });
    unit(0, 2, 200, srv);

    // 1U switch: eight access ports and an uplink, each with a link lamp
    let sw = T(18, 36, 'SWITCH', { size: 7 }) + lampR('pw', 392, 12, 10, 5) + T(408, 17, 'PWR', { size: 5 }) + '<path class="detail" d="M392 26H462M392 31H462M392 36H462"/>';
    RPORTS.forEach((p, i) => { sw += `<g transform="translate(${p.sx - 8} 20)">${rj45Face(16, 16, 'lk' + i)}</g>` + T(p.sx, 15, p.n, { anchor: 'middle', size: 6 }); });
    unit(2, 1, 180, sw);

    // 1U cable manager: a row of rings over a brush strip
    let mg = slot(30, 32, 422, 6, 2);
    for (let i = 0; i < 6; i++) mg += `<rect class="detail" x="${44 + i * 70}" y="6" width="44" height="22" rx="9"/>`;
    unit(3, 1, 40, mg, 'dk');

    // 1U patch panel: sixteen keystones
    let pp = T(18, 41, 'PATCH PANEL · 16', { size: 5 });
    for (let j = 0; j < 16; j++) pp += slot(pxj(j) - 7, 18, 14, 12, 1) + T(pxj(j), 14, String(j + 1), { anchor: 'middle', size: 5 });
    unit(4, 1, 30, pp);

    RPORTS.forEach((p, i) => {
      const x = p.sx - 6, z = SWZ - 4.5, bx = pxj(p.j);
      s.raw([bx - 6, RD + 2, PPZ - 4.5, bx + 6, RD + 12, PPZ + 4.5], boxSvg(bx - 6, RD + 2, PPZ - 4.5, 12, 10, 9, 1.5), { cls: 'mt deco' });   // far end stays in the panel
      s.raw([x, RD + 2, z, x + 12, RD + 26, z + 9],                                                                                           // the plug you pull
        topSvg(x - 5, RD + 2, z + 9, '<rect class="hit" width="22" height="26"/>') +
        boxSvg(x, RD + 2, z, 12, 16, 9, 1.5, { top: '<path class="detail" d="M3 4H9M3 8H9M3 12H9"/>' }) + boxSvg(x + 3.5, RD + 18, z + 2, 5, 8, 5, 2),
        { k: p.k, id: 'g' + i, cls: 'mt' });
      // two drawings of the cord: seated, and hanging from a plug pulled 12 mm forward
      [0, 12].forEach((out, n) => cable(s, [p.sx, RD + 26 + out, SWZ], [p.sx, RD + 56 + out, SWZ - 6], [bx, RD + 54, PPZ - 44], [bx, RD + 12, PPZ], { cls: 'cable', id: (n ? 'cb' : 'ca') + i }));
    });
    return s.html();
  },
  run(ui) {
    const st = { in: RPORTS.map(() => true), last: '' };
    return {
      press(k, down) { if (!down) return; const i = RPORTS.findIndex(p => p.k === k); if (i < 0) return;
        st.in[i] = !st.in[i]; st.last = `${i === 8 ? 'uplink' : 'port ' + (i + 1)} ${st.in[i] ? 'seated' : 'pulled'}`; },
      save: () => ({ m: toMask(st.in) }),
      load(o) { const m = mask(o, 'm', 9); if (m !== null) st.in = RPORTS.map((p, i) => !!(m >> i & 1)); },
      tick() {
        RPORTS.forEach((p, i) => { const on = st.in[i]; ui.move('g' + i, 0, on ? 0 : 12, 0); ui.cls('ca' + i, 'in', on); ui.cls('cb' + i, 'in', !on); ui.cls('lk' + i, 'on', on); ui.kcls(p.k, 'sel', !on); });
        ui.cls('pw', 'on', true); ui.cls('spw', 'on', true);
        const n = st.in.slice(0, 8).filter(Boolean).length, up = st.in[8];
        return `${st.last ? st.last + ' · ' : ''}${n}/8 linked · uplink ${up ? 'up' : 'down'} · ${up ? n : 0} hosts reach the core${!up && n > 1 ? ` · ${n} still switch locally` : ''}`;
      },
    };
  },
});

// =====================================================================================================
// 2. A request through load balancer, service and database. Press a backend to take it out of rotation.
// =====================================================================================================
const SVC = [{ k: 'a', y: 0, ms: 12 }, { k: 'b', y: 47, ms: 20 }, { k: 'c', y: 94, ms: 35 }];
const NREQ = 6;

BOARDS.push({
  cat: 'systems', slug: 'lbflow', short: 'Load balancer', name: 'Request · balancer, service, database',
  hint: 'Press a backend · routing changes',
  aria: 'Isometric flow diagram: a client, a load balancer, three service backends and a database as blocks joined by lanes. A marker carries each of six requests out and back. Pressing a backend takes it out of rotation and the round robin skips it.',
  note: 'The cycle is six requests, handed out round robin among the backends still in rotation. <kbd>A</kbd> <kbd>B</kbd> <kbd>C</kbd> take a backend out or put it back; the lamp on each shows whether it is in rotation and the figure beside it counts the requests it has served this cycle. Latency is 14 ms of network, balancer and database plus the backend’s own 12, 20 or 35 ms. With none left the balancer answers 503.',
  keys: { a: 'a', b: 'b', c: 'c' },
  controls: [timeline({ period: 18, label: 'Requests' })],
  scene() {
    const s = Scene();
    s.flat(-6, -6, 0, 250, 132, '<rect class="detail" x="0" y="38" width="42" height="56" rx="3"/><rect class="detail" x="60" y="38" width="42" height="56" rx="3"/><rect class="detail" x="125" y="0" width="50" height="132" rx="3"/><rect class="detail" x="198" y="38" width="52" height="56" rx="3"/>');   // one outline per tier
    node(s, 0, 44, 30, 32, 'CLIENT', { top: '<circle class="dot" cx="5" cy="5" r="1.2"/>' });
    node(s, 60, 38, 30, 44, 'LB', { size: 4.4, ly: 20, top: lampR('lbok', 4, 4) + T(15, 34, 'ROUND ROBIN', { anchor: 'middle', size: 2.2 }) });
    SVC.forEach(v => node(s, 125, v.y, 38, 26, 'SVC-' + v.k.toUpperCase(), { k: v.k, ly: 12, top: lampR('h' + v.k, 4, 4) + T(4, 22, v.ms + ' MS', { size: 2.4, cls: 'mark' }) + T(34, 22, '0', { anchor: 'end', size: 3.4, cls: 'ot', id: 'n' + v.k }) }));
    s.cyl(222, 60, 0, 20, H, { top: '<circle class="detail" r="16"/><circle class="detail" r="6"/>' + T(0, 1.6, 'DB', { anchor: 'middle', size: 4.4 }), wall: '<path class="detail" d="M-12 4H12M-12 8H12"/>' });
    lane(s, [30, 60, H], [60, 60, H]);
    SVC.forEach(v => { lane(s, [90, 60, H], [125, v.y + 13, H]); lane(s, [163, v.y + 13, H], [203, 60, H]); });
    marker(s, 'pk');
    return s.html();
  },
  run(ui) {
    const st = { t: 0, out: [false, false, false] };
    const C0 = [15, 60, H], LB = [75, 60, H], DB = [222, 60, H];
    return { ...phase(st),
      press(k, down) { if (!down) return; const i = SVC.findIndex(v => v.k === k); if (i >= 0) st.out[i] = !st.out[i]; },
      save: () => ({ o: toMask(st.out) }),
      load(o) { const m = mask(o, 'o', 3); if (m !== null) st.out = SVC.map((v, i) => !!(m >> i & 1)); },
      tick() {
        const [r, u] = step(st.t, NREQ), live = SVC.filter((v, i) => !st.out[i]), v = live.length ? live[r % live.length] : null;
        const n = { a: 0, b: 0, c: 0 }; if (v) for (let i = 0; i <= r; i++) n[live[i % live.length].k]++;
        const at = v && [144, v.y + 13, H];
        const pts = v ? [C0, LB, at, DB, at, LB, C0] : [C0, LB, C0], cost = v ? [2, 1 + v.ms / 2, 4, 4, 1 + v.ms / 2, 2] : [2, 2];
        const h = hop(pts, u / 0.92), ms = Math.round(spent(cost, h));
        put(ui, 'pk', h.p);
        SVC.forEach((w, i) => { ui.cls('h' + w.k, 'on', !st.out[i]); ui.kcls(w.k, 'sel', w === v); ui.txt('n' + w.k, String(n[w.k])); });
        ui.cls('lbok', 'on', live.length > 0);
        return v ? `req ${r + 1}/${NREQ} → svc-${v.k} · ${live.length} of 3 in rotation · ${ms} of ${v.ms + 14} ms · served a${n.a} b${n.b} c${n.c}`
                 : `req ${r + 1}/${NREQ} · 503 no backend · 0 of 3 in rotation · ${ms} ms`;
      },
    };
  },
});

// =====================================================================================================
// 3. Home network. Each device joins or leaves; the router hands out the lowest free address.
// =====================================================================================================
const DEV = [{ k: 'laptop', wifi: true }, { k: 'phone', wifi: true }, { k: 'speaker', wifi: true }, { k: 'printer', wifi: true }, { k: 'nas', wifi: false }];
const LINE = 300;                                                    // megabits per second from the modem

BOARDS.push({
  cat: 'systems', slug: 'homenet', short: 'Home network', name: 'Home network · modem, router, devices',
  hint: 'Press a device · it joins or leaves',
  aria: 'Isometric desk with a modem, a router with two antennas, a network disk, a laptop, a phone, a speaker and a printer. Pressing a device joins it to the network or takes it off; the router gives it the lowest free address. Pressing the modem or router switches it off.',
  note: '<kbd>L</kbd> laptop, <kbd>P</kbd> phone, <kbd>S</kbd> speaker, <kbd>I</kbd> printer, <kbd>N</kbd> disk, <kbd>R</kbd> router, <kbd>M</kbd> modem. A joining device takes the lowest free host number on 192.168.1.x, shown on it as “.2”, “.3” and so on. The 300 Mbit/s line is divided evenly among whatever is online; with the modem off the devices still reach each other.',
  keys: { l: 'laptop', p: 'phone', s: 'speaker', i: 'printer', n: 'nas', r: 'router', m: 'modem' },
  scene() {
    const s = Scene();
    const arcs = R => `<circle class="dot" cx="1" cy="${R - 1}" r="1.6"/><path class="lead" d="${[0.4, 0.7, 1].map(f => `M0 ${n3(R - R * f)}A${n3(R * f)} ${n3(R * f)} 0 0 1 ${n3(R * f)} ${R}`).join('')}"/>`;
    const wifi = (k, x, y, z, R = 30) => s.flat(x, y, z, R, R, arcs(R), { cls: 'cable deco', id: 'w_' + k });
    s.box(-30, -30, -10, 820, 640, 10, { cls: 'wood', r: 8 });                                                    // desk

    s.box(30, 40, 0, 130, 90, 32, { k: 'modem', r: 4, front: vents(130, 32, 4), side: vents(90, 32, 4),
      top: T(65, 38, 'MODEM', { anchor: 'middle', size: 13, cls: 'mark' }) + lampR('m_pwr', 26, 56, 16, 7) + lampR('m_wan', 72, 56, 16, 7) + T(34, 78, 'PWR', { anchor: 'middle', size: 7 }) + T(80, 78, 'LINE', { anchor: 'middle', size: 7 }) });
    wire(s, [30, 70, 14], [-28, 50, 0], 10);                                                                       // line in from the wall
    wire(s, [160, 95, 12], [230, 110, 12], 8);                                                                     // modem to router

    let rt = T(115, 62, 'ROUTER', { anchor: 'middle', size: 16, cls: 'mark' });
    ['pwr', 'wan', 'wifi', 'lan'].forEach((n, i) => { rt += lampR('r_' + n, 28 + i * 48, 96, 18, 7) + T(37 + i * 48, 122, n.toUpperCase(), { anchor: 'middle', size: 7 }); });
    let jacks = ''; for (let i = 0; i < 3; i++) jacks += `<g transform="translate(${18 + i * 38} 14)">${rj45Face(16, 16)}</g>`;
    s.box(230, 30, 0, 230, 140, 36, { k: 'router', r: 5, top: rt, front: vents(230, 36, 4), side: jacks });
    s.cyl(252, 46, 36, 5, 120, { cls: 'dk deco' }); s.cyl(438, 46, 36, 5, 120, { cls: 'dk deco' });               // antennas, kept to the back
    wire(s, [460, 100, 14], [580, 120, 14], 10);                                                                   // router to disk

    s.box(580, 40, 0, 110, 160, 120, { k: 'nas', r: 4, side: vents(160, 120, 9),
      front: '<rect class="detail" x="10" y="12" width="90" height="42" rx="3"/><rect class="detail" x="10" y="62" width="90" height="42" rx="3"/><path class="lead" d="M20 33H60M20 83H60"/>',
      top: T(55, 44, 'DISK', { anchor: 'middle', size: 14, cls: 'mark' }) + T(55, 84, '', { anchor: 'middle', size: 15, cls: 'ot', id: 'ip_nas' }) + lampR('on_nas', 40, 110, 30, 8) + T(55, 140, 'WIRED', { anchor: 'middle', size: 8 }) });

    let keys = '<rect class="detail" x="20" y="16" width="280" height="110" rx="4"/><rect class="detail" x="110" y="140" width="100" height="62" rx="4"/>';
    for (let r = 1; r < 5; r++) keys += `<path class="detail" d="M20 ${16 + r * 22}H300"/>`;
    for (let c = 1; c < 12; c++) keys += `<path class="detail" d="M${n3(20 + c * 23.33)} 16V126"/>`;
    s.box(30, 340, 0, 320, 220, 16, { k: 'laptop', r: 6, top: keys });
    s.box(30, 340, 16, 320, 8, 200, { k: 'laptop', r: 3,
      front: '<rect class="glass" x="8" y="8" width="304" height="184" rx="3"/>' + T(160, 84, 'LAPTOP', { anchor: 'middle', size: 16, cls: 'mark' }) + T(160, 130, '', { anchor: 'middle', size: 24, cls: 'ot', id: 'ip_laptop' }) });
    wifi('laptop', 296, 494, 16);

    s.box(400, 420, 0, 72, 150, 8, { k: 'phone', r: 8,
      top: '<rect class="glass" x="4" y="4" width="64" height="142" rx="6"/>' + T(36, 40, 'PHONE', { anchor: 'middle', size: 9, cls: 'mark' }) + T(36, 78, '', { anchor: 'middle', size: 15, cls: 'ot', id: 'ip_phone' }) });
    wifi('phone', 421, 524, 8);

    let mesh = ''; for (let z = 16; z < 100; z += 9) mesh += `M-26 ${z}H26`;
    s.cyl(560, 330, 0, 42, 110, { k: 'speaker', wall: `<path class="detail" d="${mesh}"/>`,
      top: '<circle class="detail" r="36"/>' + T(0, -18, 'SPEAKER', { anchor: 'middle', size: 8, cls: 'mark' }) + T(0, 0, '', { anchor: 'middle', size: 14, cls: 'ot', id: 'ip_speaker' }) });
    wifi('speaker', 549, 338, 110, 22);

    s.box(590, 430, 0, 170, 140, 70, { k: 'printer', r: 5, side: vents(140, 70, 5),
      front: slot(20, 22, 130, 8, 2) + '<rect class="detail" x="30" y="40" width="110" height="20" rx="2"/>',
      top: '<rect class="detail" x="30" y="8" width="110" height="48" rx="2"/><path class="detail" d="M40 20H130M40 30H130M40 40H130"/>' + T(70, 84, 'PRINTER', { anchor: 'middle', size: 12, cls: 'mark' }) + T(70, 118, '', { anchor: 'middle', size: 15, cls: 'ot', id: 'ip_printer' }) });
    wifi('printer', 722, 532, 70);
    return s.html();
  },
  run(ui) {
    const st = { modem: true, router: true, host: [2, 3, 0, 0, 4], last: 0 };   // host number per device; 0 means it is off the network
    return {
      press(k, down) { if (!down) return;
        if (k === 'modem' || k === 'router') { st[k] = !st[k]; return; }
        const i = DEV.findIndex(d => d.k === k); if (i < 0) return;
        if (st.host[i]) { st.host[i] = 0; st.last = 0; return; }
        let n = 2; while (st.host.includes(n)) n++;                   // the lowest free lease
        st.host[i] = n; st.last = n; },
      save: () => ({ m: st.modem, r: st.router, h: st.host.slice() }),
      load(o) { if (flag(o.m)) st.modem = o.m; if (flag(o.r)) st.router = o.r;
        if (Array.isArray(o.h) && o.h.length === DEV.length && o.h.every(v => Number.isInteger(v) && (v === 0 || (v >= 2 && v <= 6)))) {
          const used = o.h.filter(Boolean); if (new Set(used).size === used.length) { st.host = o.h.slice(); st.last = 0; } } },
      tick() {
        const up = DEV.map((d, i) => st.router && st.host[i] > 0), n = up.filter(Boolean).length;
        const nw = DEV.filter((d, i) => up[i] && d.wifi).length, wired = n - nw;
        DEV.forEach((d, i) => { ui.txt('ip_' + d.k, up[i] ? '.' + st.host[i] : ''); ui.kcls(d.k, 'sel', up[i]); if (d.wifi) ui.cls('w_' + d.k, 'in', up[i]); });
        ui.cls('on_nas', 'on', up[4]);
        ui.cls('m_pwr', 'on', st.modem); ui.cls('m_wan', 'on', st.modem);
        ui.cls('r_pwr', 'on', st.router); ui.cls('r_wan', 'on', st.router && st.modem); ui.cls('r_wifi', 'on', nw > 0); ui.cls('r_lan', 'on', wired > 0);
        if (!st.router) return `router off · 0/${DEV.length} online · ${st.host.filter(Boolean).length} leases kept`;
        const share = !st.modem ? 'modem off · lan only' : n ? `${LINE} mbit/s ÷ ${n} = ${Math.floor(LINE / n)} each` : `${LINE} mbit/s idle`;
        return `${n}/${DEV.length} online · wifi ${nw} wired ${wired} · ${share}${st.last ? ` · leased 192.168.1.${st.last}` : ''}`;
      },
    };
  },
});

// =====================================================================================================
// 4. A name lookup, message by message. The resolver's cache decides how many servers it must ask.
// =====================================================================================================
const NAMES = [{ n: 'www.example.org', tld: 'ORG', ip: '192.0.2.10' }, { n: 'api.example.net', tld: 'NET', ip: '198.51.100.7' }];
const CACHE = ['cold', 'knows tld', 'knows auth', 'has answer'];

BOARDS.push({
  cat: 'systems', slug: 'dns', short: 'Name lookup', name: 'Name lookup · hop by hop',
  hint: 'Press the resolver · warm its cache',
  aria: 'Isometric flow diagram of a name lookup: a client, a recursive resolver, and root, top level and authoritative name servers. A marker carries each message. Pressing the resolver steps its cache from cold to holding the answer, which shortens the lookup; pressing the client changes the name asked for.',
  note: '<kbd>R</kbd> steps the resolver’s cache: cold (ask root, then the top-level servers, then the authoritative server), knows the top-level servers, knows the authoritative server, has the answer. <kbd>C</kbd> changes the name. Each leg costs its one-way delay: 1 ms to the resolver, 15 to root, 20 to the top level, 12 to the authoritative server. Addresses are from the ranges reserved for documentation.',
  keys: { r: 'cache', c: 'name' },
  controls: [timeline({ period: 10, label: 'Lookup' })],
  scene() {
    const s = Scene();
    node(s, 0, 58, 34, 30, 'CLIENT', { k: 'name', ly: 11, top: T(17, 22, '', { anchor: 'middle', size: 2.3, cls: 'mark', id: 'nm' }) });
    node(s, 64, 48, 44, 50, 'RESOLVER', { k: 'cache', ly: 9,
      top: '<rect class="glass" x="4" y="13" width="36" height="9" rx="1"/>' + T(22, 19.4, '', { anchor: 'middle', size: 2.6, cls: 'ot', id: 'know' }) +
        [1, 2, 3].map(i => lampR('c' + i, 2 + i * 9, 29, 5, 2.4)).join('') + T(22, 41, 'CACHE', { anchor: 'middle', size: 2.6, cls: 'mark' }) });
    node(s, 150, 0, 40, 28, 'ROOT', { ly: 17, top: lampR('q0', 4, 4) });
    node(s, 150, 50, 40, 28, '', { top: lampR('q1', 4, 4) + T(20, 17, '', { anchor: 'middle', size: 3.4, id: 'tl' }) });
    node(s, 150, 100, 40, 28, 'AUTH', { ly: 17, top: lampR('q2', 4, 4) + T(20, 24, 'EXAMPLE', { anchor: 'middle', size: 2.2 }) });
    lane(s, [34, 73, H], [64, 73, H]);
    [14, 64, 114].forEach(y => lane(s, [108, 73, H], [150, y, H]));
    marker(s, 'pk');
    return s.html();
  },
  run(ui) {
    const st = { t: 0, cl: 0, nm: 0 };
    const C0 = [17, 73, H], R = [86, 73, H];
    return { ...phase(st),
      press(k, down) { if (!down) return; if (k === 'cache') st.cl = (st.cl + 1) % 4; else if (k === 'name') st.nm = (st.nm + 1) % NAMES.length; },
      save: () => ({ c: st.cl, n: st.nm }),
      load(o) { if (Number.isInteger(o.c) && o.c >= 0 && o.c < 4) st.cl = o.c; if (Number.isInteger(o.n) && o.n >= 0 && o.n < NAMES.length) st.nm = o.n; },
      tick() {
        const nm = NAMES[st.nm];
        const up = [{ p: [170, 14, H], nm: 'root', ms: 15, got: 'NS ' + nm.tld }, { p: [170, 64, H], nm: 'tld', ms: 20, got: 'NS EXAMPLE' }, { p: [170, 114, H], nm: 'auth', ms: 12, got: 'A ' + nm.ip }];
        const legs = [{ a: C0, b: R, ms: 1, say: 'client → resolver', q: -1 }];
        for (let i = st.cl; i < 3; i++) legs.push({ a: R, b: up[i].p, ms: up[i].ms, say: `resolver → ${up[i].nm}`, q: i }, { a: up[i].p, b: R, ms: up[i].ms, say: `${up[i].nm} → resolver`, q: i, got: up[i].got });
        legs.push({ a: R, b: C0, ms: 1, say: 'resolver → client', q: -1 });
        const u = st.t / 0.9, done = u >= 1, [i, f] = step(u, legs.length), leg = legs[i];
        let know = ['?', up[0].got, up[1].got, up[2].got][st.cl];       // what the resolver holds: its cache, then each reply as it lands
        legs.forEach((l, j) => { if (l.got && (j < i || done)) know = l.got; });
        put(ui, 'pk', done ? C0 : lerp3(leg.a, leg.b, f));
        const ms = Math.round(spent(legs.map(l => l.ms), { i, f, done }));
        ui.txt('know', know); ui.txt('nm', nm.n); ui.txt('tl', nm.tld + ' TLD');
        [0, 1, 2].forEach(q => { ui.cls('q' + q, 'on', !done && leg.q === q); ui.cls('c' + (q + 1), 'on', st.cl > q); });
        return done ? `${nm.n} · answer ${nm.ip} · ${legs.length} messages · ${ms} ms · cache ${CACHE[st.cl]}`
                    : `${nm.n} · msg ${i + 1}/${legs.length} · ${leg.say} · ${ms} ms · cache ${CACHE[st.cl]}`;
      },
    };
  },
});

// =====================================================================================================
// 5. Disk array. Pull disks, change the level, and see whether the array still holds its data.
// =====================================================================================================
const NB = 6, TB = 4, DW = 26.1, DL = 147, DTALL = 89.6, BASE = 30, dx = i => 12 + i * 38;   // 3.5 inch disks on edge, 12 mm of each seated in the base
const LEVELS = ['0', '1', '5', '6', '10'];
function arrayState(level, out) {                                    // out[i] true when disk i is pulled
  const f = out.filter(Boolean).length, n = out.length;
  if (level === '0') return { alive: f === 0, cap: n * TB, more: 0 };
  if (level === '1') return { alive: f < n, cap: TB, more: n - 1 - f };
  if (level === '5') return { alive: f <= 1, cap: (n - 1) * TB, more: 1 - f };
  if (level === '6') return { alive: f <= 2, cap: (n - 2) * TB, more: 2 - f };
  let dead = false, half = false;                                    // level 10: mirrored pairs 1+2, 3+4, 5+6, striped together
  for (let i = 0; i < n; i += 2) { if (out[i] && out[i + 1]) dead = true; else if (out[i] || out[i + 1]) half = true; }
  return { alive: !dead, cap: n / 2 * TB, more: half ? 0 : 1 };
}

BOARDS.push({
  cat: 'systems', slug: 'raid', short: 'Disk array', name: 'Disk array · six disks, five levels',
  hint: 'Pull a disk · does the array survive?',
  aria: 'Isometric disk array: six 3.5 inch disks standing on edge in a base with a lamp for each bay, a level button and a display. Pressing a disk pulls or reseats it; pressing the button changes the redundancy level. The display and readout say whether the array survives and how much it holds.',
  note: '<kbd>1</kbd>–<kbd>6</kbd> pull or reseat a disk, <kbd>R</kbd> steps the level through 0, 1, 5, 6 and 10. Each disk holds 4 TB. Level 10 mirrors disks 1+2, 3+4 and 5+6, so it survives one loss for certain and up to three if they fall in different pairs. “Survives n more” is the number of further losses it is guaranteed to take. The verdict is worked out from the disks present, as if each had just been pulled.',
  keys: { 1: 'd1', 2: 'd2', 3: 'd3', 4: 'd4', 5: 'd5', 6: 'd6', r: 'lvl' },
  pad: [0, 26, 0, 0],
  scene() {
    const s = Scene(), W = 240, D = 206;
    let fan = ''; [52, 154].forEach(cx => { fan += `<circle class="detail" cx="${cx}" cy="15" r="11"/><circle class="detail" cx="${cx}" cy="15" r="6"/><path class="detail" d="M${cx - 11} 15H${cx + 11}M${cx} 4V26"/>`; });
    s.box(0, 0, 0, W, D, BASE, { r: 3, front: vents(W, BASE, 4) + T(W - 8, 25, '6 BAY', { anchor: 'end', size: 5 }), side: fan });
    let bays = ''; for (let i = 0; i < NB; i++) bays += slot(dx(i) - 1, 7, DW + 2, DL + 2, 1) + T(dx(i) + DW / 2, 174, String(i + 1), { anchor: 'middle', size: 5 });
    bays += '<path class="detail" d="M12 160H228"/>' + [0, 2, 4].map(i => `<path class="detail" d="M${dx(i)} 175v2H${n3(dx(i + 1) + DW)}v-2"/>`).join('');   // brackets mark the mirrored pairs
    s.flat(0, 0, BASE, W, D, bays);
    for (let i = 0; i < NB; i++) {
      s.box(dx(i), 8, BASE, DW, DL, DTALL, { cls: 'mt', r: 1, k: 'd' + (i + 1), id: 'dr' + i,
        top: '<rect class="detail" x="3" y="6" width="20.1" height="96" rx="1"/><path class="detail" d="M6 14H20M6 20H20M6 26H20"/><circle class="dot" cx="4" cy="3" r=".9"/><circle class="dot" cx="22" cy="3" r=".9"/>' + T(DW / 2, 134, 'D' + (i + 1), { anchor: 'middle', size: 8, cls: 'mark' }),
        front: '<rect class="detail" x="4" y="8" width="18.1" height="46" rx="2"/><path class="lead" d="M8 18H18"/><path class="detail" d="M5 64H21M5 70H21M5 76H21"/>',
        side: '<rect class="detail" x="10" y="10" width="127" height="62" rx="2"/><circle class="detail" cx="100" cy="41" r="24"/><circle class="dot" cx="100" cy="41" r="2"/>' });
      s.box(dx(i) + 8, 163, BASE, 10, 5, 2, { cls: 'led deco', id: 'l' + i, r: 0.5 });
    }
    s.box(12, 180, BASE, 46, 20, 5, { k: 'lvl', cls: 'mt', r: 2, top: T(23, 13, 'LEVEL', { anchor: 'middle', size: 7, cls: 'mark' }) });
    s.box(66, 179, BASE, 162, 22, 3, { cls: 'dk', r: 1.5, top: '<rect class="glass" x="3" y="3" width="156" height="16" rx="1"/>' + T(8, 15, '', { size: 7.5, cls: 'ot', id: 'lcd' }) });
    return s.html();
  },
  run(ui) {
    const st = { lvl: 2, out: Array(NB).fill(false) };
    return {
      press(k, down) { if (!down) return;
        if (k === 'lvl') st.lvl = (st.lvl + 1) % LEVELS.length;
        else { const i = +k.slice(1) - 1; if (i >= 0 && i < NB) st.out[i] = !st.out[i]; } },
      save: () => ({ l: st.lvl, o: toMask(st.out) }),
      load(o) { if (Number.isInteger(o.l) && o.l >= 0 && o.l < LEVELS.length) st.lvl = o.l; const m = mask(o, 'o', NB); if (m !== null) st.out = st.out.map((v, i) => !!(m >> i & 1)); },
      tick() {
        const level = LEVELS[st.lvl], a = arrayState(level, st.out), f = st.out.filter(Boolean).length;
        const state = !a.alive ? 'failed' : f ? 'degraded' : 'healthy', cap = a.alive ? a.cap : 0;
        st.out.forEach((o, i) => { ui.move('dr' + i, 0, 0, o ? 24 : 0); ui.cls('l' + i, 'on', !o); ui.kcls('d' + (i + 1), 'sel', o); });
        ui.txt('lcd', `RAID ${level} · ${state.toUpperCase()} · ${cap} TB`);
        return `raid ${level} · ${NB - f}/${NB} disks · ${state} · ${cap} of ${NB * TB} tb usable · ${a.alive ? `survives ${Math.max(0, a.more)} more` : 'data lost'}`;
      },
    };
  },
});

// =====================================================================================================
// 6. Message queue. Producers fill it, consumers drain it; the depth is replayed from the start of the cycle.
// =====================================================================================================
const PROD = [{ k: 'p1', y: 10, every: 1 }, { k: 'p2', y: 64, every: 2 }];
const CONS = [{ k: 'c1', y: 0 }, { k: 'c2', y: 38 }, { k: 'c3', y: 76 }];
const QTICKS = 24, QCAP = 10;
function replay(st, upto) {                                          // run the queue from empty through tick `upto`; returns that tick's moves
  let depth = 0, drop = 0, made = 0, done = 0, ev = null;
  for (let j = 0; j <= upto; j++) {
    const start = depth, ins = [], outs = [];
    PROD.forEach((p, i) => { if (st.p[i] && j % p.every === 0) { if (depth < QCAP) { depth++; made++; ins.push(i); } else drop++; } });
    const mid = depth;
    CONS.forEach((c, i) => { if (st.c[i] && (j + i) % 2 === 0 && depth > 0) { depth--; done++; outs.push(i); } });   // each consumer takes one message every other tick
    ev = { start, mid, depth, ins, outs, drop, made, done };
  }
  return ev;
}

BOARDS.push({
  cat: 'systems', slug: 'queue', short: 'Message queue', name: 'Message queue · producers and consumers',
  hint: 'Press a consumer · the queue drains',
  aria: 'Isometric flow diagram: two producers feed a ten slot queue and three consumers take from it. Lit slots show the depth. Pressing a producer or consumer switches it on or off, and the depth over the cycle changes with the balance of arrival and service rates.',
  note: '<kbd>Q</kbd> <kbd>W</kbd> switch the producers, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> the consumers. The cycle is 24 ticks from an empty queue: producer 1 sends every tick, producer 2 every other tick, and each consumer takes one message every other tick. The queue holds ten; a message arriving at a full queue is dropped and counted.',
  keys: { q: 'p1', w: 'p2', 1: 'c1', 2: 'c2', 3: 'c3' },
  controls: [timeline({ period: 14, label: 'Ticks', format: v => 'tick ' + (Math.min(QTICKS - 1, Math.floor(v * QTICKS)) + 1) })],
  scene() {
    const s = Scene();
    PROD.forEach((p, i) => node(s, 0, p.y, 32, 26, 'P' + (i + 1), { k: p.k, size: 4.4, ly: 13, top: lampR('e' + p.k, 4, 4) + T(16, 22, p.every === 1 ? '1 / TICK' : '1 / 2 TICKS', { anchor: 'middle', size: 2.2, cls: 'mark' }) }));
    CONS.forEach((c, i) => node(s, 200, c.y, 32, 24, 'C' + (i + 1), { k: c.k, size: 4.4, ly: 13, top: lampR('e' + c.k, 4, 4) + T(16, 21, '1 / 2 TICKS', { anchor: 'middle', size: 2.2, cls: 'mark' }) }));
    s.box(56, 34, 0, 118, 32, 6, { cls: 'dk', r: 1.5, front: T(59, 4.6, 'QUEUE · 10 SLOTS', { anchor: 'middle', size: 2.8 }) });
    for (let i = 0; i < QCAP; i++) s.box(60 + i * 11, 39, 6, 9, 22, 6, { cls: 'led deco', id: 'q' + i, r: 0.8 });
    s.text(58, 76, 0, 'TAIL', { size: 3 }); s.text(172, 76, 0, 'HEAD', { size: 3, anchor: 'end' });
    PROD.forEach((p, i) => { lane(s, [32, p.y + 13, H], [56, 46 + i * 8, H]); marker(s, 'm' + i, { hide: true }); });
    CONS.forEach((c, i) => { lane(s, [174, 50, H], [200, c.y + 12, H]); marker(s, 'x' + i, { hide: true }); });
    return s.html();
  },
  run(ui) {
    const st = { t: 0, p: [true, true], c: [true, false, false] };
    return { ...phase(st),
      press(k, down) { if (!down) return; let i = PROD.findIndex(p => p.k === k); if (i >= 0) { st.p[i] = !st.p[i]; return; }
        i = CONS.findIndex(c => c.k === k); if (i >= 0) st.c[i] = !st.c[i]; },
      save: () => ({ p: toMask(st.p), c: toMask(st.c) }),
      load(o) { const p = mask(o, 'p', 2), c = mask(o, 'c', 3); if (p !== null) st.p = st.p.map((v, i) => !!(p >> i & 1)); if (c !== null) st.c = st.c.map((v, i) => !!(c >> i & 1)); },
      tick() {
        const [j, u] = step(st.t, QTICKS), ev = replay(st, j);
        const depth = u < 0.45 ? ev.start : u < 0.55 ? ev.mid : ev.depth;   // arrivals land in the first half of a tick, departures leave in the second
        for (let i = 0; i < QCAP; i++) ui.cls('q' + i, 'on', i >= QCAP - depth);
        PROD.forEach((p, i) => { ui.cls('e' + p.k, 'on', st.p[i]); ui.kcls(p.k, 'sel', st.p[i]); const go = ev.ins.includes(i) && u < 0.45;
          ui.cls('m' + i, 'in', go); put(ui, 'm' + i, lerp3([16, p.y + 13, H], [56, 46 + i * 8, H], clamp(u / 0.45, 0, 1))); });
        CONS.forEach((c, i) => { ui.cls('e' + c.k, 'on', st.c[i]); ui.kcls(c.k, 'sel', st.c[i]); const go = ev.outs.includes(i) && u >= 0.55;
          ui.cls('x' + i, 'in', go); put(ui, 'x' + i, lerp3([174, 50, H], [216, c.y + 12, H], clamp((u - 0.55) / 0.45, 0, 1))); });
        const rin = PROD.reduce((a, p, i) => a + (st.p[i] ? 1 / p.every : 0), 0), rout = st.c.filter(Boolean).length / 2;
        return `tick ${j + 1}/${QTICKS} · depth ${depth}/${QCAP} · in ${rin} out ${rout} per tick · ${ev.done} delivered · ${ev.drop} dropped · ${rin > rout ? 'growing' : rin < rout ? 'draining' : 'steady'}`;
      },
    };
  },
});

// =====================================================================================================
// 7. Edge cache. Eight requests in order; a hit or a miss depends on what was asked for before.
// =====================================================================================================
const OBJ = ['/a', '/b', '/c', '/d'], NCDN = 8, SLOTS = 2;

BOARDS.push({
  cat: 'systems', slug: 'cdn', short: 'Edge cache', name: 'Edge cache · hit or miss',
  hint: 'Press a request · change what it asks for',
  aria: 'Isometric flow diagram: a client, an edge cache holding two objects, and an origin server, with a row of eight request tiles in front. A marker carries each request; a hit turns back at the edge, a miss goes on to the origin. Pressing a tile changes the object that request asks for.',
  note: '<kbd>1</kbd>–<kbd>8</kbd> step a request through /a, /b, /c and /d. The edge keeps the two most recently used objects. A hit costs 10 ms; a miss adds the 80 ms round trip to the origin and evicts the object used longest ago. A tile’s lamp lights once its request has been answered from the cache.',
  keys: { 1: 'r0', 2: 'r1', 3: 'r2', 4: 'r3', 5: 'r4', 6: 'r5', 7: 'r6', 8: 'r7' },
  controls: [timeline({ period: 20, label: 'Requests' })],
  scene() {
    const s = Scene();
    node(s, 0, 20, 32, 30, 'CLIENT');
    node(s, 70, 12, 50, 46, 'EDGE', { ly: 10, size: 4,
      top: [0, 1].map(i => `<rect class="glass" x="${6 + i * 20}" y="15" width="18" height="12" rx="1"/>` + T(15 + i * 20, 23.4, '', { anchor: 'middle', size: 4, cls: 'ot', id: 's' + i })).join('') +
        T(25, 34, 'CACHE · 2 OBJECTS', { anchor: 'middle', size: 2.3 }) + lampR('hit', 6, 38, 6, 2.4) + T(14, 40.4, 'HIT', { size: 2.3 }) });
    node(s, 170, 18, 40, 34, 'ORIGIN', { top: lampR('org', 4, 4) });
    lane(s, [32, 35, H], [70, 35, H]); lane(s, [120, 35, H], [170, 35, H]);
    for (let i = 0; i < NCDN; i++) s.box(-4 + i * 27, 86, 0, 22, 20, 5, { k: 'r' + i, r: 1.5,
      top: T(11, 10, '', { anchor: 'middle', size: 4.4, cls: 'mark', id: 'o' + i }) + T(3, 17.6, String(i + 1), { size: 2.4 }) + lampR('j' + i, 12, 14.4, 7, 2.6) });
    s.text(-4, 114, 0, 'REQUESTS, IN ORDER', { size: 3 });
    marker(s, 'pk');
    return s.html();
  },
  run(ui) {
    const st = { t: 0, seq: [0, 1, 0, 2, 0, 1, 3, 0] };
    const C0 = [16, 35, H], E = [95, 35, H], O = [190, 35, H];
    return { ...phase(st),
      press(k, down) { if (!down) return; const i = +k.slice(1); if (i >= 0 && i < NCDN) st.seq[i] = (st.seq[i] + 1) % OBJ.length; },
      save: () => ({ s: st.seq.join('') }),
      load(o) { if (typeof o.s === 'string' && /^[0-3]{8}$/.test(o.s)) st.seq = o.s.split('').map(Number); },
      tick() {
        const [r, u] = step(st.t, NCDN), hits = [];
        let cache = [], before = [];                                  // most recently used first
        for (let i = 0; i <= r; i++) { before = cache.slice(); const at = cache.indexOf(st.seq[i]); hits.push(at >= 0);
          if (at >= 0) cache.splice(at, 1); cache.unshift(st.seq[i]); cache.length = Math.min(cache.length, SLOTS); }
        const hit = hits[r], h = hop(hit ? [C0, E, C0] : [C0, E, O, E, C0], u / 0.92), cost = hit ? [5, 5] : [5, 40, 40, 5];
        const filled = hit || h.done || h.i >= 2, shown = filled ? cache : before;   // a missed object is stored once it comes back from the origin
        put(ui, 'pk', h.p);
        [0, 1].forEach(i => ui.txt('s' + i, shown[i] === undefined ? '' : OBJ[shown[i]]));
        st.seq.forEach((v, i) => { ui.txt('o' + i, OBJ[v]); ui.kcls('r' + i, 'sel', i === r); ui.cls('j' + i, 'on', i <= r && hits[i]); });
        ui.cls('hit', 'on', hit); ui.cls('org', 'on', !hit && !h.done && (h.i === 1 || h.i === 2));
        const nh = hits.filter(Boolean).length;
        return `req ${r + 1}/${NCDN} ${OBJ[st.seq[r]]} · ${hit ? 'hit' : 'miss · origin fetch'} · ${Math.round(spent(cost, h))} of ${hit ? 10 : 90} ms · hits ${nh} of ${r + 1} · ${Math.round(nh / (r + 1) * 100)}%`;
      },
    };
  },
});

// =====================================================================================================
// 8. Firewall. Rules are read top down and the first enabled match decides; anything unmatched is dropped.
// =====================================================================================================
const RULES = [{ act: 'deny', proto: 'tcp', port: 22 }, { act: 'allow', proto: 'tcp', port: 443 }, { act: 'allow', proto: 'tcp', port: 22 }, { act: 'allow', proto: 'udp', port: 53 }, { act: 'allow', proto: 'icmp', port: 0 }];
const PKTS = [['tcp', 443], ['tcp', 22], ['udp', 53], ['tcp', 23], ['icmp', 0], ['tcp', 443]];
const pname = p => p[0] + (p[1] ? '/' + p[1] : '');

BOARDS.push({
  cat: 'systems', slug: 'firewall', short: 'Firewall', name: 'Firewall · first match wins',
  hint: 'Press a rule · packets pass or drop',
  aria: 'Isometric flow diagram: packets travel from the outside network to a firewall and on to the inside network, or fall into a drop tray. Five rule tiles sit in front in order. Pressing a tile enables or disables that rule; the first enabled rule that matches a packet decides its fate.',
  note: '<kbd>1</kbd>–<kbd>5</kbd> switch a rule on or off. Six packets arrive each cycle: tcp/443, tcp/22, udp/53, tcp/23, icmp, tcp/443. Rules are read left to right and the first enabled match decides, so switching on rule 1 shadows rule 3. A packet that matches nothing meets the default deny.',
  keys: { 1: 'f0', 2: 'f1', 3: 'f2', 4: 'f3', 5: 'f4' },
  controls: [timeline({ period: 15, label: 'Packets' })],
  scene() {
    const s = Scene();
    node(s, 0, 10, 30, 30, 'WAN', { size: 4.4 });
    let bricks = ''; for (let r = 0; r < 3; r++) bricks += `M2 ${4 * r + 4}H38` + [0, 1, 2, 3].map(c => `M${6 + c * 9 + (r % 2) * 4} ${4 * r}v4`).join('');
    node(s, 64, 2, 40, 46, 'FIREWALL', { ly: 9, front: `<path class="detail" d="${bricks}"/>`,
      top: '<rect class="glass" x="6" y="13" width="28" height="9" rx="1"/>' + T(20, 19.6, '', { anchor: 'middle', size: 3.2, cls: 'ot', id: 'cur' }) + '<path class="lead" d="M4 28H36"/>' + T(20, 38, '', { anchor: 'middle', size: 2.6, id: 'why' }) });
    node(s, 140, 10, 30, 30, 'LAN', { size: 4.4, ly: 13, top: T(15, 24, '0', { anchor: 'middle', size: 4, cls: 'ot', id: 'np' }) });
    lane(s, [30, 25, H], [64, 25, H]); lane(s, [104, 25, H], [140, 25, H]);
    s.box(68, 66, 0, 32, 22, 4, { cls: 'dk', r: 1.5, top: '<rect class="slot" x="3" y="3" width="26" height="16" rx="1"/>' + T(6, 16, 'DROP', { size: 3 }) + T(27, 16, '0', { anchor: 'end', size: 4, cls: 'ot', id: 'nd' }) });
    RULES.forEach((r, i) => s.box(-18 + i * 44, 104, 0, 40, 20, 5, { k: 'f' + i, r: 1.5,
      top: lampR('e' + i, 3, 3, 6, 2.6) + T(37, 6.4, String(i + 1), { anchor: 'end', size: 3 }) + T(20, 12, r.act.toUpperCase(), { anchor: 'middle', size: 3.6, cls: 'mark' }) + T(20, 17.6, pname([r.proto, r.port]).toUpperCase(), { anchor: 'middle', size: 3, cls: 'mark' }) }));
    s.text(-18, 132, 0, 'RULES, READ LEFT TO RIGHT · THEN DENY ALL', { size: 3 });
    marker(s, 'pk');
    return s.html();
  },
  run(ui) {
    const st = { t: 0, on: [false, true, true, true, false] };
    const W0 = [15, 25, H], F = [84, 25, H], L = [155, 25, H], BIN = [84, 77, 4];
    const judge = p => { const i = RULES.findIndex((r, n) => st.on[n] && r.proto === p[0] && r.port === p[1]); return { i, pass: i >= 0 && RULES[i].act === 'allow' }; };
    return { ...phase(st),
      press(k, down) { if (!down) return; const i = +k.slice(1); if (i >= 0 && i < RULES.length) st.on[i] = !st.on[i]; },
      save: () => ({ r: toMask(st.on) }),
      load(o) { const m = mask(o, 'r', RULES.length); if (m !== null) st.on = st.on.map((v, i) => !!(m >> i & 1)); },
      tick() {
        const [r, u] = step(st.t, PKTS.length), p = PKTS[r], v = judge(p), h = hop([W0, F, v.pass ? L : BIN], u / 0.9);
        let np = 0, nd = 0; for (let i = 0; i < r; i++) judge(PKTS[i]).pass ? np++ : nd++;
        const decided = h.i >= 1 || h.done; if (h.done) v.pass ? np++ : nd++;                                    // a packet is counted when it arrives
        const rule = v.i < 0 ? 'default deny' : `rule ${v.i + 1} ${RULES[v.i].act}`;
        put(ui, 'pk', h.p);
        ui.txt('cur', pname(p).toUpperCase()); ui.txt('why', decided ? rule.toUpperCase() : 'CHECKING'); ui.txt('np', String(np)); ui.txt('nd', String(nd));
        RULES.forEach((x, i) => { ui.cls('e' + i, 'on', st.on[i]); ui.kcls('f' + i, 'sel', decided && v.i === i); });
        return `pkt ${r + 1}/${PKTS.length} ${pname(p)} · ${decided ? `${rule} · ${v.pass ? 'passed' : 'dropped'}` : 'checking rules'} · ${np} passed ${nd} dropped · ${st.on.filter(Boolean).length} of ${RULES.length} rules on`;
      },
    };
  },
});

// =====================================================================================================
// 9. Ring of six switches. Break a link and traffic takes the other way round; break two and the ring splits.
// =====================================================================================================
const RING = [[15, 57], [65, 12], [135, 12], [185, 57], [135, 102], [65, 102]];   // block centres; link i joins switch i to switch i+1
const RN = RING.length;

BOARDS.push({
  cat: 'systems', slug: 'ring', short: 'Ring reroute', name: 'Ring · a broken link reroutes',
  hint: 'Press a link · traffic goes round',
  aria: 'Isometric diagram of six switches joined in a ring, with a small block on each link. A marker carries a packet from switch 0 to the chosen destination by the shortest working way round. Pressing a link block breaks or mends that link; pressing a switch makes it the destination.',
  note: '<kbd>1</kbd>–<kbd>5</kbd> choose the destination switch; <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>T</kbd> <kbd>Y</kbd> break or mend links 0–1, 1–2, 2–3, 3–4, 4–5 and 5–0. The packet leaves switch 0 and takes the way round with fewer hops among those still whole. The detour is counted against the unbroken ring; with a break on both sides of the destination it cannot be reached.',
  keys: { 1: 'n1', 2: 'n2', 3: 'n3', 4: 'n4', 5: 'n5', q: 'l0', w: 'l1', e: 'l2', r: 'l3', t: 'l4', y: 'l5' },
  controls: [timeline({ period: 5, label: 'Transit' })],
  scene() {
    const s = Scene();
    RING.forEach(([cx, cy], i) => node(s, cx - 15, cy - 12, 30, 24, i ? 'SW' + i : 'SW0 · SRC', { k: i ? 'n' + i : null, size: i ? 4 : 3, ly: 14, top: lampR('d' + i, 4, 4) }));
    RING.forEach((a, i) => { const b = RING[(i + 1) % RN], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      s.box(mx - 5, my - 5, 0, 10, 10, H, { k: 'l' + i, cls: 'mt', r: 1.5, top: lampR('u' + i, 3, 4, 4, 2) });
      lane(s, [a[0] + ux * 18, a[1] + uy * 18, H], [b[0] - ux * 18, b[1] - uy * 18, H], { cls: 'cable', id: 'w' + i }); });
    marker(s, 'pk');
    return s.html();
  },
  run(ui) {
    const st = { t: 0, dst: 3, up: Array(RN).fill(true) };
    function route() {                                               // the two ways round, keeping whichever is whole and shorter
      const cw = [], ccw = []; let okCw = true, okCcw = true;
      for (let i = 0; i < st.dst; i++) { cw.push(i + 1); if (!st.up[i]) okCw = false; }
      for (let i = RN - 1; i >= st.dst; i--) { ccw.push(i); if (!st.up[i]) okCcw = false; }
      const pick = okCw && okCcw ? (cw.length <= ccw.length ? cw : ccw) : okCw ? cw : okCcw ? ccw : null;
      return { path: pick, best: Math.min(cw.length, ccw.length) };
    }
    return { ...phase(st),
      press(k, down) { if (!down) return; const i = +k.slice(1);
        if (k[0] === 'n' && i >= 1 && i < RN) st.dst = i; else if (k[0] === 'l' && i >= 0 && i < RN) st.up[i] = !st.up[i]; },
      save: () => ({ d: st.dst, u: toMask(st.up) }),
      load(o) { if (Number.isInteger(o.d) && o.d >= 1 && o.d < RN) st.dst = o.d; const m = mask(o, 'u', RN); if (m !== null) st.up = st.up.map((v, i) => !!(m >> i & 1)); },
      tick() {
        const r = route(), down = st.up.filter(v => !v).length, at = i => [RING[i][0], RING[i][1], H];
        const h = r.path ? hop([at(0)].concat(r.path.map(at)), st.t / 0.85) : { p: at(0), i: 0, done: false };
        put(ui, 'pk', h.p);
        st.up.forEach((v, i) => { ui.cls('w' + i, 'in', v); ui.cls('u' + i, 'on', v); ui.kcls('l' + i, 'sel', !v); });
        RING.forEach((c, i) => { ui.cls('d' + i, 'on', i === 0 || i === st.dst); if (i) ui.kcls('n' + i, 'sel', i === st.dst); });
        const links = `${down} link${down === 1 ? '' : 's'} down`;
        if (!r.path) return `sw0 → sw${st.dst} · unreachable · ${links} · ring split`;
        const hops = r.path.length, via = r.path.slice(0, -1).map(i => 'sw' + i).join(' ');
        return `sw0 → sw${st.dst} · ${via ? 'via ' + via : 'direct'} · ${h.done ? 'arrived' : `hop ${h.i + 1}`} of ${hops} · ${links} · detour +${hops - r.best}`;
      },
    };
  },
});
})();
