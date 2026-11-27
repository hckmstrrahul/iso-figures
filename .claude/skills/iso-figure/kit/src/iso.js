'use strict';
/* Isometric kernel, scene builder with automatic depth order, a parts library, and the figure runtime
   (auto framing, zoom and pan, pointer and keyboard input). No dependencies.
   Every length is in millimetres, so the viewBox is in millimetres too. */

// ---- iso kernel (verbatim from the iso-figure skill; origin 0,0 because each plate frames itself) ----
const C = Math.cos(Math.PI/6), S = Math.sin(Math.PI/6), OX = 0, OY = 0; // where the 3D origin lands in the viewBox
const P = (x,y,z) => [(x-y)*C + OX, (x+y)*S - z + OY];   // point: 3D -> screen
const D = (x,y,z) => [(x-y)*C, (x+y)*S - z];              // direction only
// plane = origin O + in-plane axes U,V. Anything inside a <g> with this transform lies flat on that plane.
const plane = (O,U,V) => { const o=P(...O), u=D(...U), v=D(...V);
  return `matrix(${u[0]} ${u[1]} ${v[0]} ${v[1]} ${o[0]} ${o[1]})`; };
const TOP   = (x,y,z) => plane([x,y,z],[1,0,0],[0,1,0]);   // z = const
const FRONT = (x,y,z) => plane([x,y,z],[1,0,0],[0,0,-1]);  // y = const (faces lower-left); pass its top-left corner
const SIDE  = (x,y,z) => plane([x,y,z],[0,-1,0],[0,0,-1]); // x = const (faces lower-right); pass its top-left corner
const rect = (t,w,h,r=0,cls='face') =>
  `<g transform="${t}"><rect class="${cls}" width="${w}" height="${h}" rx="${r}"/></g>`;
// box at (x,y,z), size w along x, d along y, h along z
const box = (x,y,z,w,d,h,r=0) =>
  rect(SIDE(x+w,y+d,z+h), d,h,Math.min(r,h/4)) +
  rect(FRONT(x,y+d,z+h), w,h,Math.min(r,h/4)) +
  rect(TOP(x,y,z+h), w,d,r,'face top');

// ---- extensions: the same three faces, each able to carry flat detail in its own local millimetres ----
const n3 = v => +v.toFixed(3);
const boxSvg = (x, y, z, w, d, h, r = 0, f = {}) =>
  `<g transform="${SIDE(x + w, y + d, z + h)}"><rect class="face" width="${n3(d)}" height="${n3(h)}" rx="${Math.min(r, h / 4)}"/>${f.side || ''}</g>` +
  `<g transform="${FRONT(x, y + d, z + h)}"><rect class="face" width="${n3(w)}" height="${n3(h)}" rx="${Math.min(r, h / 4)}"/>${f.front || ''}</g>` +
  `<g transform="${TOP(x, y, z + h)}"><rect class="face top" width="${n3(w)}" height="${n3(d)}" rx="${r}"/>${f.top || ''}</g>`;
const topSvg = (x, y, z, inner) => `<g transform="${TOP(x, y, z)}">${inner}</g>`;
// upright cylinder from three flat shapes: base circle, a wall on the plane that faces the viewer, top circle
function cylSvg(cx, cy, z, r, h, top = '', wall = '') {
  const q = n3(r / Math.SQRT2);
  return `<g transform="${TOP(cx, cy, z)}"><circle class="face" r="${r}"/></g>` +
    `<g transform="${plane([cx, cy, z + h], [1, -1, 0], [0, 0, -1])}"><rect class="face wall" x="${-q}" width="${2 * q}" height="${h}"/><path class="edge" d="M${-q} 0V${h}M${q} 0V${h}"/>${wall}</g>` +
    `<g transform="${TOP(cx, cy, z + h)}"><circle class="face top" r="${r}"/>${top}</g>`;
}
// text is authored at 4x and scaled down, so glyphs keep their spacing at millimetre sizes
const T = (x, y, str, o = {}) =>
  `<text class="${o.cls || 'silk'}" transform="translate(${n3(x)} ${n3(y)})${o.rot ? ` rotate(${o.rot})` : ''} scale(.25)" text-anchor="${o.anchor || 'start'}" style="font-size:${(o.size || 1.4) * 4}px"${o.id ? ` data-id="${o.id}"` : ''}>${str}</text>`;

// ---- depth order: the viewer looks down (1,1,1), so a part is in front if it clears another on any axis ----
function order(parts) {
  const n = parts.length, done = new Array(n).fill(false), out = [];
  const inFront = (a, b) => { let fa = false, fb = false;
    for (let i = 0; i < 3; i++) { if (a[i] >= b[i + 3] - 1e-6) fa = true; if (b[i] >= a[i + 3] - 1e-6) fb = true; }
    return fa && !fb; };
  const waiting = parts.map((p, i) => parts.reduce((c, q, j) => c + (j !== i && inFront(p.b, q.b) ? 1 : 0), 0));
  for (let step = 0; step < n; step++) {
    let pick = -1;
    for (let i = 0; i < n; i++) if (!done[i] && waiting[i] === 0) { pick = i; break; }
    if (pick < 0) pick = done.indexOf(false);                       // cycle: fall back to insertion order
    done[pick] = true; out.push(parts[pick]);
    for (let j = 0; j < n; j++) if (!done[j] && inFront(parts[j].b, parts[pick].b)) waiting[j]--;
  }
  return out;
}

function leadsPath(w, d, sides, p = 0.8, L = 0.55) {                // gull-wing leads as short strokes round a package
  let o = '';
  const run = (len, f) => { const n = Math.max(2, Math.floor((len - 0.8) / p) + 1), a = (len - (n - 1) * p) / 2; for (let i = 0; i < n; i++) o += f(n3(a + i * p)); };
  if (sides.includes('x')) run(w, x => `M${x} ${-L}V0M${x} ${d}V${n3(d + L)}`);
  if (sides.includes('y')) run(d, y => `M${-L} ${y}H0M${w} ${y}H${n3(w + L)}`);
  return `<path class="lead" d="${o}"/>`;
}

function Scene() {
  const parts = [];
  const open = o => { const cls = [o.k || o.port ? 'press' : '', o.port ? 'port' : '', o.cls || ''].filter(Boolean).join(' ');
    return `<g${cls ? ` class="${cls}"` : ''}${o.k ? ` data-k="${o.k}"` : ''}${o.port ? ` data-port="${o.port}"` : ''}${o.id ? ` data-id="${o.id}"` : ''}>`; };
  const s = {
    raw(b, svg, o = {}) { parts.push({ b, svg: open(o) + svg + '</g>' }); return s; },
    box(x, y, z, w, d, h, o = {}) { return s.raw([x, y, z, x + w, y + d, z + h], (o.pre || '') + boxSvg(x, y, z, w, d, h, o.r, o), o); },
    cyl(cx, cy, z, r, h, o = {}) { return s.raw([cx - r, cy - r, z, cx + r, cy + r, z + h], (o.pre || '') + cylSvg(cx, cy, z, r, h, o.top, o.wall), o); },
    // a hoop round an upright cylinder: the half of a ground-plane circle that faces the viewer
    band(cx, cy, z, R, cls = 'mt') { const q = n3(R / Math.SQRT2); return s.raw([cx - R, cy - R, z, cx + R, cy + R, z], topSvg(cx, cy, z, `<path class="edge" d="M${q} ${-q}A${R} ${R} 0 0 1 ${-q} ${q}"/>`), { cls: cls + ' deco' }); },
    cylY(cx, cz, y0, r, d, o = {}) { return s.raw([cx - r, y0, cz - r, cx + r, y0 + d, cz + r], cylYSvg(cx, cz, y0, r, d, o.cap), o); },
    cylX(cy, cz, x0, r, len, o = {}) { return s.raw([x0, cy - r, cz - r, x0 + len, cy + r, cz + r], cylXSvg(cy, cz, x0, r, len, o.cap, o.wall), o); },
    extrude(x, y, z, w, d, h, path, o = {}) { return s.raw([x, y, z, x + w, y + d, z + h], extrudeSvg(x, y, z, h, path, o.top), o); },
    flat(x, y, z, w, d, inner, o = {}) { return s.raw([x, y, z, x + w, y + d, z], topSvg(x, y, z, inner), o); },
    text(x, y, z, str, o = {}) {
      const fs = o.size || 1.4, w = str.length * fs * 0.62, a = o.anchor || 'start';
      const x0 = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x;
      return s.raw([x0, y - fs, z, x0 + w, y, z], topSvg(x, y, z, T(0, 0, str, o)));
    },
    // rectangular IC. o.leads: 'x' leads on the two long-x sides, 'y' on the other two, 'xy' all four
    chip(x, y, z, w, d, h, label, o = {}) {
      const fs = o.size || 1.3;
      const top = (label ? T(w / 2, d / 2 + fs * 0.35, label, { anchor: 'middle', size: fs }) : '') + `<circle class="dot" cx=".7" cy=".7" r=".28"/>`;
      return s.raw([x, y, z, x + w, y + d, z + h], (o.leads ? topSvg(x, y, z, leadsPath(w, d, o.leads, o.pitch)) : '') + boxSvg(x, y, z, w, d, h, 0.25, { top }), { cls: 'chip', ...o });
    },
    // square IC turned 45 degrees, as the quad flat packs on the Nano and Nucleo are
    diamond(cx, cy, z, side, h, label, o = {}) {
      const a = side / Math.SQRT2, fs = o.size || 1.2, q = -side / 2;
      return s.raw([cx - a, cy - a, z, cx + a, cy + a, z + h],
        topSvg(cx, cy, z, `<g transform="rotate(45)"><g transform="translate(${q} ${q})">${leadsPath(side, side, 'xy', o.pitch)}</g></g>`) +
        `<g transform="${plane([cx + a, cy, z + h], [-1, 1, 0], [0, 0, -1])}"><rect class="face" width="${n3(a)}" height="${h}"/></g>` +
        topSvg(cx, cy, z + h, `<g transform="rotate(45)"><rect class="face top" x="${q}" y="${q}" width="${side}" height="${side}" rx=".3"/><circle class="dot" cx="${q + 0.9}" cy="${q + 0.9}" r=".3"/></g>` +
          T(0, fs * 0.35, label, { anchor: 'middle', size: fs })), { cls: 'chip', ...o });
    },
    html() { return order(parts).map(p => p.svg).join(''); },
  };
  return s;
}

// lying cylinders, same recipe: far disc, a wall on the plane that faces the viewer, near disc (which can carry detail)
function cylYSvg(cx, cz, y0, r, d, cap = '') {                      // axis along y; the near end faces lower-left
  const q = n3(r / Math.SQRT2);
  return `<g transform="${plane([cx, y0, cz], [1, 0, 0], [0, 0, -1])}"><circle class="face" r="${r}"/></g>` +
    `<g transform="${plane([cx, y0, cz], [1, 0, -1], [0, 1, 0])}"><rect class="face wall" x="${-q}" width="${2 * q}" height="${d}"/><path class="edge" d="M${-q} 0V${d}M${q} 0V${d}"/></g>` +
    `<g transform="${plane([cx, y0 + d, cz], [1, 0, 0], [0, 0, -1])}"><circle class="face top" r="${r}"/>${cap}</g>`;
}
function cylXSvg(cy, cz, x0, r, len, cap = '', wall = '') {         // axis along x; the near end faces lower-right
  const q = n3(r / Math.SQRT2);
  return `<g transform="${plane([x0, cy, cz], [0, -1, 0], [0, 0, -1])}"><circle class="face" r="${r}"/></g>` +
    `<g transform="${plane([x0, cy, cz], [0, -1, 1], [1, 0, 0])}"><rect class="face wall" x="${-q}" width="${2 * q}" height="${len}"/><path class="edge" d="M${-q} 0V${len}M${q} 0V${len}"/>${wall}</g>` +
    `<g transform="${plane([x0 + len, cy, cz], [0, -1, 0], [0, 0, -1])}"><circle class="face top" r="${r}"/>${cap}</g>`;
}
// A flat panel with rounded corners (a phone, a tablet, a base plate), d thick, lying on plane (O, U, V) and going
// back along N, a unit vector pointing away from the viewer. Everything is drawn in the plane's own coordinates: the
// side is the outline of the face swept along N (the convex hull of the face and its far copy), so corners stay round
// and edges stay straight from any direction. o.at starts the panel that far behind the plane; o.face is detail drawn
// on the front face; o.cls is a class for the group.
const slabShift = (U, V, N) => { const u = D(...U), v = D(...V), n = D(...N), det = u[0] * v[1] - u[1] * v[0];
  return Math.abs(det) < 1e-9 ? [0, 0] : [(n[0] * v[1] - n[1] * v[0]) / det, (u[0] * n[1] - u[1] * n[0]) / det]; };
function slabSvg(O, U, V, N, x, y, w, h, r, d, o = {}) {
  r = Math.min(r, w / 2, h / 2);
  const [sp, sq] = slabShift(U, V, N), a0 = o.at || 0, pts = [];
  [[x + r, y + r, 180], [x + w - r, y + r, 270], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90]].forEach(([cx, cy, st]) => {
    for (let k = 0; k <= 8; k++) { const t = (st + k * 90 / 8) * Math.PI / 180; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } });
  const at = k => pts.map(([px, py]) => [px + sp * k, py + sq * k]);
  const all = at(a0).concat(at(a0 + d)).sort((p1, p2) => p1[0] - p2[0] || p1[1] - p2[1]);
  const cross = (o1, a1, b1) => (a1[0] - o1[0]) * (b1[1] - o1[1]) - (a1[1] - o1[1]) * (b1[0] - o1[0]);
  const half = list => { const hh = []; list.forEach(pt => { while (hh.length > 1 && cross(hh[hh.length - 2], hh[hh.length - 1], pt) <= 0) hh.pop(); hh.push(pt); }); hh.pop(); return hh; };
  const hull = half(all).concat(half(all.slice().reverse()));
  const fx = n3(x + sp * a0), fy = n3(y + sq * a0);
  return `<g transform="${plane(O, U, V)}"${o.cls ? ` class="${o.cls}"` : ''}><path class="face" d="M${hull.map(([px, py]) => n3(px) + ' ' + n3(py)).join('L')}Z"/>` +
    `<rect class="face top" x="${fx}" y="${fy}" width="${n3(w)}" height="${n3(h)}" rx="${n3(r)}"/>${o.face || ''}</g>`;
}
// a flat outline given thickness by stacking copies of it up the z axis
function extrudeSvg(x, y, z, h, d, top = '') {
  const n = Math.min(40, Math.max(2, Math.ceil(h / 1)));
  let g = topSvg(x, y, z, `<path class="face" d="${d}"/>`);
  for (let i = 1; i < n; i++) g += topSvg(x, y, z + h * i / n, `<path class="face wall" d="${d}"/>`);
  return g + topSvg(x, y, z + h, `<path class="face top" d="${d}"/>${top}`);
}

// ---- parts library (all millimetres) ----
const hole = (x, y, r = 1.35) => `<circle class="ring" cx="${x}" cy="${y}" r="${r + 0.9}"/><circle class="thru" cx="${x}" cy="${y}" r="${r}"/>`;
const slot = (x, y, w, h, r = 0.4) => `<rect class="slot" x="${n3(x)}" y="${n3(y)}" width="${w}" height="${h}" rx="${r}"/>`;
// connector faces, drawn in the local millimetres of a w x h face
const trapFace = (w, h, W, H) => { const x = n3((w - W) / 2), y = n3((h - H) / 2), c = n3(H * 0.45);
  return `<path class="slot" d="M${x} ${y}h${W}v${n3(H - c)}l${-c} ${c}h${n3(-(W - 2 * c))}l${-c} ${-c}z"/>`; };
const hdmiFace = (w, h) => trapFace(w, h, 13.9, 4.5);
const microHdmiFace = (w, h) => trapFace(w, h, 5.8, 2.2);
const microUsbFace = (w, h) => trapFace(w, h, 6.9, 1.85);
const miniUsbFace = (w, h) => trapFace(w, h, 6.8, 3);
const usbCFace = (w, h) => slot((w - 8.3) / 2, (h - 2.5) / 2, 8.3, 2.5, 1.25) + `<path class="lead" d="M${n3((w - 8.3) / 2 + 1.5)} ${n3(h / 2)}h5.3"/>`;
const usbAFace = (w, h, n = 1) => { let o = ''; for (let i = 0; i < n; i++) { const y = h * (i + 0.5) / n - 2.6, x = (w - 12.2) / 2;
  o += slot(x, y, 12.2, 5.2, 0.3) + `<rect class="tongue" x="${n3(x + 0.9)}" y="${n3(y + 2.7)}" width="10.4" height="1.7"/>`; } return o; };
const usbBFace = (w, h) => { const W = 8.4, H = 7.6, x = n3((w - W) / 2), y = n3((h - H) / 2);
  return `<path class="slot" d="M${x + 1.2} ${y}h${W - 2.4}l1.2 1.2v${H - 1.2}h${-W}v${-(H - 1.2)}z"/><rect class="tongue" x="${x + 1.7}" y="${y + 2.3}" width="${W - 3.4}" height="${H - 4.2}"/>`; };
const rj45Face = (w, h, id) => { const x = n3((w - 11.8) / 2), y = n3(h - 9.4);
  return `<path class="slot" d="M${x} ${y + 2}h2.6v-2h6.6v2h2.6v6.4h-11.8z"/>` +
    `<rect class="jled" x="${x}" y="${n3(y - 2.4)}" width="2.6" height="1.4"/><rect class="jled"${id ? ` data-id="${id}"` : ''} x="${n3(x + 9.2)}" y="${n3(y - 2.4)}" width="2.6" height="1.4"/>`; };
const jackFace = (w, h, r = 3.1) => `<circle class="slot" cx="${w / 2}" cy="${h / 2}" r="${r}"/><circle class="dot" cx="${w / 2}" cy="${h / 2}" r=".9"/>`;
const dpFace = (w, h) => { const x = n3((w - 16) / 2), y = n3((h - 4.6) / 2); return `<path class="slot" d="M${x} ${y}h16v4.6h-14.4l-1.6 -1.6z"/>`; };

function maleHeader(s, x, y, z, n, rows, o = {}) {                  // 2.54 mm pin strip; runs along x, or along y with dir:'y'
  const p = o.pitch || 2.54, nx = o.dir === 'y' ? rows : n, ny = o.dir === 'y' ? n : rows;
  s.box(x, y, z, nx * p, ny * p, 2.5, { cls: 'dk', r: 0.2 });
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    s.box(x + i * p + p / 2 - 0.32, y + j * p + p / 2 - 0.32, z + 2.5, 0.64, 0.64, 6, { cls: 'pin' });
}
function legRow(s, x, y, n, p = 2.54) {                             // header soldered through from underneath
  s.box(x, y, -2.5, n * p, p, 2.5, { cls: 'dk', r: 0.2 });
  for (let i = 0; i < n; i++) s.box(x + i * p + p / 2 - 0.32, y + p / 2 - 0.32, -8.5, 0.64, 0.64, 6, { cls: 'pin' });
}
function socket(s, x, y, z, n, rows, o = {}) {                      // female header; names print on its front face
  const p = o.pitch || 2.54, h = o.h || 8.5, fs = o.size || 1.2, names = o.names;
  const front = names ? names.map((nm, i) => T(i * p + p / 2, h - 1.4, nm, { anchor: 'middle', size: fs })).join('') : '';
  s.box(x, y, z, n * p, rows * p, h, { cls: 'dk', r: 0.2, front });
  const q = p * 0.24, hw = n3(p - 2 * q); let still = '';
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const k = o.k && names && o.k(names[i]);
    const hole_ = `<rect class="hole" x="${n3(q)}" y="${n3(q)}" width="${hw}" height="${hw}"/>`;
    // a pressable socket also answers on its printed name: the whole column of the front face is the target
    if (k) s.raw([x + i * p, y + r * p, z + h, x + (i + 1) * p, y + (r + 1) * p, z + h],
      (r === rows - 1 ? `<g transform="${FRONT(x + i * p, y + rows * p, z + h)}"><rect class="hit" width="${p}" height="${h}"/></g>` : '') +
      topSvg(x + i * p, y + r * p, z + h, `<rect class="hit" width="${p}" height="${p}"/>` + hole_), { k, cls: 'sock' });
    else still += `<g transform="translate(${n3(i * p)} ${n3(r * p)})">${hole_}</g>`;
  }
  if (still) s.flat(x, y, z + h, n * p, rows * p, still);
}
// through-hole pad with its silk label, for boards whose pins are soldered in from below
function padPin(s, name, x, yPad, yLabel, z, o = {}) {
  const y0 = Math.min(yPad - 1.27, yLabel - 1.5), y1 = Math.max(yPad + 1.27, yLabel + 0.3);
  s.raw([x - 1.27, y0, z, x + 1.27, y1, z],
    topSvg(x - 1.27, y0, z, `<rect class="hit" width="2.54" height="${n3(y1 - y0)}"/>`) +
    topSvg(x, 0, z, T(0, yLabel, name, { anchor: 'middle', size: o.size || 1.15 }) + `<circle class="padf" cx="0" cy="${yPad}" r=".85"/><circle class="dot" cx="0" cy="${yPad}" r=".32"/>`),
    { cls: 'pin ' + (o.cls || ''), id: o.id, k: o.k });
}
function tact(s, k, x, y, z, w, d, o = {}) {                        // tactile switch: metal body, round plunger, generous hit area
  const h = o.h || (Math.min(w, d) > 5 ? 3.4 : 1.6), r = Math.min(w, d) * 0.3;
  s.box(x, y, z, w, d, h, { cls: 'mt', r: 0.3 });
  s.cyl(x + w / 2, y + d / 2, z + h, r, 0.9, { k, cls: 'btn ' + (o.cap || ''), pre: topSvg(x - 1, y - 1, z + h, `<rect class="hit" width="${w + 2}" height="${d + 2}"/>`) });
}
function led(s, id, x, y, z, label, o = {}) {                       // 0805 lamp
  const w = o.w || 2, d = o.d || 1.25;
  s.box(x, y, z, w, d, 0.8, { cls: 'led', id, r: 0.2 });
  if (label) o.side === 'right' ? s.text(x + w + 0.6, y + d, z, label, { size: o.size || 1.15 })
                                : s.text(x - 0.6, y + d, z, label, { anchor: 'end', size: o.size || 1.15 });
}
const smds = (s, z, list, cls = 'smd') => list.forEach(([x, y, w, d, h]) => s.box(x, y, z, w, d, h || 0.5, { cls, r: 0.1 }));
function fpc(s, x, y, z, len, dir = 'x') {                          // flat-flex connector: pale base, dark latch
  if (dir === 'x') { s.box(x, y, z, len, 3, 1.2, { cls: 'lt' }); s.box(x + 0.6, y, z + 1.2, len - 1.2, 1.3, 0.5, { cls: 'dk' }); }
  else { s.box(x, y, z, 3, len, 1.2, { cls: 'lt' }); s.box(x, y + 0.6, z + 1.2, 1.3, len - 1.2, 0.5, { cls: 'dk' }); }
}
function wire(s, a, b, lift = 5) {                                  // a sagging lead between two points
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(a[2], b[2]) + lift], f = p => P(...p).map(n3).join(' ');   // points come from P, never typed by hand
  s.raw([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), m[2]],
    `<path class="wire" d="M${f(a)}Q${f(m)} ${f(b)}"/>`);
}
const ribs = (w, d) => `<path class="detail" d="M${n3(w * 0.3)} ${n3(d * 0.25)}V${n3(d * 0.75)}M${n3(w * 0.5)} ${n3(d * 0.25)}V${n3(d * 0.75)}M${n3(w * 0.7)} ${n3(d * 0.25)}V${n3(d * 0.75)}"/>`;
function plugX(s, k, x, y, z, w, d, h, len, cls = 'plug mt') {      // cable entering from +x
  s.raw([x, y, z, x + w + len, y + d, z + h],
    boxSvg(x, y, z, w, d, h, 0.8, { top: ribs(w, d) }) + boxSvg(x + w, y + d / 2 - 1.8, z + h / 2 - 1.3, len, 3.6, 2.6, 1.2), { k, cls });
}
function plugW(s, k, x, y, z, w, d, h, len, cls = 'plug west mt') { // cable entering from -x; x is the socket face
  s.raw([x - w - len, y, z, x, y + d, z + h],
    boxSvg(x - w - len, y + d / 2 - 1.8, z + h / 2 - 1.3, len, 3.6, 2.6, 1.2) + boxSvg(x - w, y, z, w, d, h, 0.8, { top: ribs(w, d) }), { k, cls });
}
function plugY(s, k, x, y, z, w, d, h, len, cls = 'plug mt') {      // cable entering from +y
  s.raw([x, y, z, x + w, y + d + len, z + h],
    boxSvg(x, y, z, w, d, h, 0.8) + boxSvg(x + w / 2 - 1.8, y + d, z + h / 2 - 1.3, 3.6, len, 2.6, 1.2), { k, cls });
}
function fanSvg(cx, cy, r, id) {
  let b = '';
  for (let i = 0; i < 8; i++) b += `<path class="blade" transform="rotate(${i * 45})" d="M0 ${n3(-r * 0.3)}C${n3(r * 0.45)} ${n3(-r * 0.42)} ${n3(r * 0.62)} ${n3(-r * 0.8)} ${n3(r * 0.2)} ${n3(-r * 0.93)}C${n3(r * 0.3)} ${n3(-r * 0.6)} ${n3(r * 0.1)} ${n3(-r * 0.4)} 0 ${n3(-r * 0.3)}Z"/>`;
  return `<circle class="hole" cx="${cx}" cy="${cy}" r="${r}"/><g transform="translate(${cx} ${cy})">` +
    `<g class="spin" data-id="${id}"><circle r="${r}" fill="none"/>${b}</g><circle class="face" r="${n3(r * 0.26)}"/></g>`;
}

// a socket that a cable can plug into; the firmware describes it under the same name in its `ports`
function jack(s, port, cx, cy, z, o = {}) {
  const r = o.r || 3, h = o.h || 2;
  s.cyl(cx, cy, z, r, h, { port, cls: 'mt', top: `<circle class="slot" r="${n3(r * 0.45)}"/>`, pre: topSvg(cx - r - 1.5, cy - r - 1.5, z + h, `<rect class="hit" width="${2 * r + 3}" height="${2 * r + 3}"/>`) });
  if (o.label) s.text(cx, cy + r + (o.size || 1.6) + 1.2, z, o.label, { anchor: 'middle', size: o.size || 1.6 });
}
// a looping time setting for figures whose point is motion: a scrubber with a play button, value 0..1
const timeline = (o = {}) => ({ k: o.k || 't', label: o.label || 'Cycle', min: 0, max: 1, step: 0.001, format: o.format || (v => Math.round(v * 100) + '%'), play: { period: o.period || 4, auto: o.auto !== false } });

// ---- small firmware helpers ----
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const two = n => String(n).padStart(2, '0');
const bits = (v, n) => v.toString(2).padStart(n, '0');

// seeded random numbers, for anything that should look scattered yet draw the same every time
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- sound: synthesised in the browser with Web Audio, no samples and no downloads ----
// The audio context is created inside the first press, because browsers block sound before a gesture.
const Sound = (() => {
  let ctx = null, master = null, an = null, muted = false, noiseBuf = null; const strings = new Map();
  function get() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6;
      const comp = ctx.createDynamicsCompressor(); an = ctx.createAnalyser(); an.fftSize = 2048;
      master.connect(comp); comp.connect(an); an.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const env = (g, t, a, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function tone(o) {                                                 // one decaying oscillator, optionally swept in pitch
    const c = get(); if (!c) return;
    const t = o.t || c.currentTime, a = o.a || 0.004, d = o.d || 0.5, osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.sweep || d));
    env(g, t, a, d, o.g || 0.3); osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + a + d + 0.05);
  }
  function noise(o) {                                                // filtered burst of white noise
    const c = get(); if (!c) return;
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
    const t = o.t || c.currentTime, d = o.d || 0.2, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noiseBuf; f.type = o.type || 'highpass'; f.frequency.value = o.f || 4000; f.Q.value = o.q || 0.7;
    env(g, t, o.a || 0.002, d, o.g || 0.3); src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random()); src.stop(t + d + 0.1);
  }
  function pluck(f, o = {}) {                                        // plucked string by Karplus-Strong: a noise burst circulating in a delay line
    const c = get(); if (!c) return;
    const key = Math.round(f * 10);
    if (!strings.has(key)) { const sr = c.sampleRate, n = Math.round(sr / f), buf = c.createBuffer(1, Math.floor(sr * 2.4), sr), y = buf.getChannelData(0);
      for (let i = 0; i < y.length; i++) y[i] = i < n ? Math.random() * 2 - 1 : 0.4975 * (y[i - n] + y[Math.max(0, i - n - 1)]);
      strings.set(key, buf); }
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = strings.get(key); g.gain.value = o.g || 0.5;
    src.connect(g); g.connect(master); src.start(o.t || c.currentTime);
  }
  return { get, tone, noise, pluck, out: () => master, analyser: () => an, now: () => (ctx ? ctx.currentTime : 0),
    get muted() { return muted; }, mute(v) { muted = v; if (master) master.gain.value = v ? 0 : 0.6; } };
})();
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const NOTE = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const noteName = m => NOTE[m % 12] + (Math.floor(m / 12) - 1);

// ---- figure runtime ----
const MAX_ASPECT = 0.68;                                            // stage height never exceeds this share of its width
// A figure file declares its category once, then pushes figure definitions carrying that category's id.
const BOARDS = [], CATS = [];
const category = (id, label, o = {}) => { CATS.push({ id, label, ...o }); };
const catOf = def => def.cat || CATS[0].id;
const Figures = (() => {
  const figs = [], hosts = {}, mounted = {}; let active = null, io = null, listening = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const html = tag => document.createElementNS('http://www.w3.org/1999/xhtml', tag);   // also right inside an exported SVG file
  const FULL = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path class="e1" d="M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4"/></svg>';
  const EYE = '<svg viewBox="0 0 20 14" width="18" height="13" aria-hidden="true"><path class="e1" d="M1 7C4 2.5 7 1 10 1s6 1.5 9 6c-3 4.5-6 6-9 6S4 11.5 1 7Z"/><circle class="e1" cx="10" cy="7" r="2.6"/><path class="e2" d="M3 13L17 1"/></svg>';

  // The plate every figure gets on the page: captions, labels eye, zoom, settings sliders, export menu.
  function mount(def, index, host) {
    const sec = document.createElement('section'); sec.id = def.slug;
    const video = typeof Exporter !== 'undefined' ? Exporter.videoKind() : null;
    // static template: every interpolated value is a constant from the figure definitions in this file
    sec.innerHTML = `<figure>
      <div class="cap"><span class="hi">Fig ${index + 1}</span><span class="nm">${def.name}<button type="button" class="eye" aria-pressed="true" aria-label="Show or hide labels" title="Labels">${EYE}</button><button type="button" class="eye fsb" aria-label="Show this figure full screen" title="Full screen">${FULL}</button></span></div>
      <div class="stagewrap">
        <svg class="stage${def.glide ? ' glide' : ''}" tabindex="0" role="img" aria-label="${def.aria}"></svg>
        <div class="zoom" role="group" aria-label="Zoom">
          <button type="button" data-z="out" aria-label="Zoom out">&minus;</button>
          <button type="button" data-z="reset" class="pct" aria-label="Reset zoom">100%</button>
          <button type="button" data-z="in" aria-label="Zoom in">+</button>
        </div>
        ${def.controls ? '<div class="ctl"></div>' : ''}
        <details class="exp"><summary>export</summary><div class="menu" role="menu">
          <button type="button" role="menuitem" data-x="still">SVG · still<small>the drawing as it looks right now</small></button>
          <button type="button" role="menuitem" data-x="live">SVG · interactive<small>one file that still works when opened in a browser</small></button>
          <button type="button" role="menuitem" data-x="link">Link · copy<small>an address that reopens this figure as you left it</small></button>
          ${video ? `<button type="button" role="menuitem" data-x="video">${video} · record 6 s<small>captures what you do next, with sound</small></button>` : ''}
        </div></details>
      </div>
      <div class="cap foot"><span class="hint">${def.hint}</span><span class="hi readout">&hellip;</span></div>
    </figure><p>${def.note}</p>`;
    host.appendChild(sec);
    const svg = sec.querySelector('svg.stage');
    const eye = sec.querySelector('.eye');
    const fig = wire(def, { index, sec, svg, eye, readout: sec.querySelector('.readout'), pct: sec.querySelector('.pct'), zoom: sec.querySelector('.zoom'), ctl: sec.querySelector('.ctl') });
    if (io) io.observe(sec);

    eye.addEventListener('click', () => { const on = svg.classList.toggle('nolabels'); eye.setAttribute('aria-pressed', String(!on)); });
    sec.querySelector('.fsb').addEventListener('click', () => (full.host ? leave() : enter(fig)));

    const exp = sec.querySelector('.exp'), sum = exp.querySelector('summary'); let busy = false;
    exp.querySelector('.menu').addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b || busy) return;
      busy = true; exp.open = false; let failed = false, said = 'export';
      try {
        if (b.dataset.x === 'link') { const url = location.href.split('#')[0] + '#' + def.slug + pack(fig);
          try { await navigator.clipboard.writeText(url); said = 'link copied'; } catch (err) { history.replaceState(null, '', url); said = 'link is in the address bar'; } }
        else if (b.dataset.x === 'still') Exporter.save(Exporter.still(fig), `${def.slug}.svg`);
        else if (b.dataset.x === 'live') Exporter.save(Exporter.live(fig), `${def.slug}-interactive.svg`);
        else { exp.classList.add('busy'); const r = await Exporter.video(fig, 6, left => { sum.textContent = `recording ${left}s`; }); Exporter.save(r.blob, `${def.slug}.${r.ext}`); }
      } catch (err) { failed = true; }                               // the reader gets a plain message, never the internals
      exp.classList.remove('busy'); sum.textContent = failed ? 'export failed' : said; busy = false;
      if (failed || said !== 'export') setTimeout(() => { if (!busy) sum.textContent = 'export'; }, 2500);
    });
    return fig;
  }

  // Everything that makes a drawing work: framing, zoom and pan, firmware, pointer and keyboard input.
  // P names the pieces it should drive, so the same code runs on the page and inside an exported file.
  function wire(def, P) {
    const { sec, svg, readout, pct } = P;
    if (!P.prebuilt) svg.innerHTML = def.scene();

    // frame numerically from the drawn extents, plus room for parts that travel
    const [pl, pt, pr, pb] = def.pad || [0, 0, 0, 0];
    const grow = (f, W, H) => { f.x -= (W - f.w) / 2; f.y -= (H - f.h) / 2; f.w = W; f.h = H; };   // enlarge a frame about its centre
    const frameOf = bb => { const w = bb.width + pl + pr, h = bb.height + pt + pb, W = Math.max(w * 1.16, 130), H = Math.max(h * 1.2, W * 0.44);
      return { x: bb.x - pl - (W - w) / 2, y: bb.y - pt - (H - h) / 2, w: W, h: H }; };
    // a figure that can be turned gives one pose per direction; each is measured with motion switched off
    svg.classList.add('still');
    const frames = def.poses ? def.poses.map(pose => { pose(svg); return frameOf(svg.getBBox()); }) : [frameOf(svg.getBBox())];
    if (def.poses) def.poses[0](svg);
    svg.getBBox(); svg.classList.remove('still');
    // A figure that can be turned keeps one frame size for every pose, so the plate never resizes.
    if (def.square) { const W = Math.max(...frames.map(f => f.w)), H = Math.max(...frames.map(f => f.h)); frames.forEach(f => grow(f, W, H)); }
    // No plate is taller than MAX_ASPECT of its width: a tall object is drawn smaller in a wider frame, and zoom brings
    // it close. This keeps every plate, captions included, inside one screen.
    frames.forEach(f => { if (f.h > f.w * MAX_ASPECT) grow(f, f.h / MAX_ASPECT, f.h); });
    let base = frames[0], frameKey = '0|undefined';
    // A figure with a slider that moves its own geometry (explode, floors) is re-fitted as the slider moves: the plate
    // keeps the size it was measured at with everything fully spread, and the view closes in on what is drawn now.
    const plate = { w: base.w, h: base.h }, refits = !def.square && !def.poses && (def.controls || []).some(c => !c.play);
    const refit = () => {
      if (!refits || z.k > 1.001) return;                            // a reader who has zoomed keeps their view
      const bb = svg.getBBox(); if (!bb.width) return;
      let w = Math.max(bb.width * 1.16, plate.w * 0.42), h = Math.max(bb.height * 1.2, plate.h * 0.42);   // never closer than about 2.4x
      if (h / w < plate.h / plate.w) h = w * plate.h / plate.w; else w = h * plate.w / plate.h;
      if (w > plate.w) { w = plate.w; h = plate.h; }
      const f = { x: bb.x + bb.width / 2 - w / 2, y: bb.y + bb.height / 2 - h / 2, w, h };
      if (Math.abs(f.w - base.w) < base.w * 0.01 && Math.abs(f.x - base.x) < base.w * 0.01 && Math.abs(f.y - base.y) < base.h * 0.01) return;
      base = f; z.cx = f.x + f.w / 2; z.cy = f.y + f.h / 2; apply();
    };
    let refitQueued = false; const queueRefit = () => { if (refitQueued || !refits) return; refitQueued = true; requestAnimationFrame(() => { refitQueued = false; refit(); }); };

    // zoom and pan by moving the viewBox
    const z = { k: 1, cx: base.x + base.w / 2, cy: base.y + base.h / 2 };
    // In full screen the stage takes whatever shape the screen gives it, so the view grows to that shape about its centre.
    let screenAspect = null;
    const view = () => { if (!screenAspect) return base; const v = { ...base };
      if (v.h / v.w < screenAspect) grow(v, v.w, v.w * screenAspect); else grow(v, v.h / screenAspect, v.h); return v; };
    const apply = () => {
      const b = view(), vw = b.w / z.k, vh = b.h / z.k;
      z.cx = clamp(z.cx, b.x + vw / 2, b.x + b.w - vw / 2); z.cy = clamp(z.cy, b.y + vh / 2, b.y + b.h - vh / 2);
      svg.setAttribute('viewBox', [z.cx - vw / 2, z.cy - vh / 2, vw, vh].map(n3).join(' '));
      svg.classList.toggle('zoomed', z.k > 1.001); if (pct) pct.textContent = Math.round(z.k * 100) + '%';
    };
    const zoomAt = (factor, clientX, clientY) => {
      const r = svg.getBoundingClientRect(), b = view();
      const px = clientX == null ? 0.5 : (clientX - r.left) / r.width, py = clientY == null ? 0.5 : (clientY - r.top) / r.height;
      const w0 = b.w / z.k, h0 = b.h / z.k, ux = z.cx - w0 / 2 + px * w0, uy = z.cy - h0 / 2 + py * h0;
      z.k = clamp(z.k * factor, 1, 10);
      const w1 = b.w / z.k, h1 = b.h / z.k; z.cx = ux - px * w1 + w1 / 2; z.cy = uy - py * h1 + h1 / 2; apply();
    };
    const resetZoom = () => { z.k = 1; apply(); queueRefit(); };
    apply();
    if (P.zoom) P.zoom.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      b.dataset.z === 'in' ? zoomAt(1.5) : b.dataset.z === 'out' ? zoomAt(1 / 1.5) : resetZoom();
    });
    svg.addEventListener('wheel', e => {                             // pinch on a trackpad arrives as ctrl+wheel
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    }, { passive: false });
    svg.addEventListener('contextmenu', e => { if (e.target.closest('.press')) e.preventDefault(); });   // long-press on touch

    // lookups for the firmware
    const cache = new Map();
    const get = id => { if (!cache.has(id)) cache.set(id, svg.querySelector(`[data-id="${id}"]`)); return cache.get(id); };
    const many = new Map(), all = id => { if (!many.has(id)) many.set(id, [...svg.querySelectorAll(`[data-id="${id}"]`)]); return many.get(id); };
    const ui = {
      svg, id: get, all: sel => [...svg.querySelectorAll(sel)],
      focused: () => document.activeElement === svg,
      // pick pose i's frame; when `state` (say, the layer spacing) changes, the same-sized frame re-centres on what is drawn now
      frame(i, state) { const f = frames[i]; if (!f) return; const key = i + '|' + state;
        if (key === frameKey) return; const turned = base !== f && frameKey.split('|')[0] !== String(i); frameKey = key;
        if (!turned && z.k > 1.001) return;                          // a reader who has zoomed keeps their view
        let x = f.x, y = f.y;
        if (state !== undefined) { svg.classList.add('still'); const bb = svg.getBBox(); svg.classList.remove('still');   // measure where things end up, not mid-slide
          if (bb.width) { x = bb.x + bb.width / 2 - f.w / 2; y = bb.y + bb.height / 2 - f.h / 2; } }
        base = { x, y, w: f.w, h: f.h }; z.k = 1; z.cx = x + f.w / 2; z.cy = y + f.h / 2; apply(); },
      cls(id, c, on) { const el = get(id); if (el) el.classList.toggle(c, !!on); },
      txt(id, str) { const el = get(id); if (el && el.textContent !== str) el.textContent = str; },
      attr(id, name, v) { const el = get(id); if (el && el.getAttribute(name) !== String(v)) el.setAttribute(name, v); },
      kcls(k, c, on) { svg.querySelectorAll(`[data-k="${k}"]`).forEach(el => el.classList.toggle(c, !!on)); },
      // shift every part carrying this id by a 3D offset in millimetres (the projection is applied for you)
      move(id, dx = 0, dy = 0, dz = 0) { const [x, y] = D(dx, dy, dz), t = `translate(${n3(x)} ${n3(y)})`; all(id).forEach(el => { if (el.getAttribute('transform') !== t) el.setAttribute('transform', t); }); },
      // rotate an element inside a face's SVG about a point in that face's own coordinates
      turn(id, deg, cx = 0, cy = 0) { const t = `rotate(${n3(deg)} ${cx} ${cy})`; all(id).forEach(el => { if (el.getAttribute('transform') !== t) el.setAttribute('transform', t); }); },
      spin(id) {                                                     // returns setRate(turns per second)
        const el = get(id); if (!el || !el.animate || reduced) return () => {};
        const a = el.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 1000, iterations: Infinity });
        a.pause();
        return r => { if (r < 0.01) a.pause(); else { a.playbackRate = r; if (a.playState !== 'running') a.play(); } };
      },
    };
    const dev = def.run(ui);
    const held = new Set(), fingers = new Map();                     // keys held down; which pointer holds which part
    const segs = []; let last = performance.now();                   // sliders in the plate's corner for settings that are not part of the object
    const fig = { def, dev, sec, svg, index: P.index, visible: true,
      base: () => base, readout: () => readout.textContent,
      tick() {
        const now = performance.now(), dt = Math.min(now - last, 250); last = now;
        segs.forEach(([c, , , run]) => { if (!run || !run.on) return; const span = c.max - c.min; let v = dev.get(c.k) + dt / 1000 / c.play.period * span; if (v > c.max) v = c.min + (v - c.max) % span; dev.set(c.k, v); });
        const out = dev.tick(now); if (readout.textContent !== out) { readout.textContent = out; readout.title = out; }   // the full line on hover if the caption has to cut it
        segs.forEach(([c, inp, val, run, btn]) => { if (!inp) return; const v = dev.get(c.k); if (+inp.value !== v) inp.value = v; const t = c.format(v); if (val.textContent !== t) { val.textContent = t; inp.setAttribute('aria-valuetext', t); }
          if (btn) { const g = run.on ? '❚❚' : '▶'; if (btn.textContent !== g) { btn.textContent = g; btn.setAttribute('aria-pressed', String(run.on)); } } });
      },
      // what a link needs to reopen this figure as it was left: slider values, labels, and whatever the firmware chooses to save
      snapshot() { const o = {}; const c = {}; segs.forEach(([k, , , run]) => { if (!run || !run.on) c[k.k] = +(+dev.get(k.k)).toFixed(3); }); if (Object.keys(c).length) o.c = c;
        if (svg.classList.contains('nolabels')) o.l = 1; if (dev.save) { try { o.d = dev.save(); } catch (err) { /* a figure that cannot save is simply left out */ } } return o; },
      // the address is untrusted: take only numbers within each slider's range, and hand the rest to the firmware, which validates its own
      restore(o) { if (!o || typeof o !== 'object') return;
        if (o.c && typeof o.c === 'object') segs.forEach(([c, , , run]) => { const v = o.c[c.k]; if (typeof v === 'number' && isFinite(v)) { dev.set(c.k, clamp(v, c.min, c.max)); if (run) run.on = false; } });
        queueRefit();
        if (o.l === 1) { svg.classList.add('nolabels'); if (P.eye) P.eye.setAttribute('aria-pressed', 'false'); }
        if (dev.load && o.d && typeof o.d === 'object') { try { dev.load(o.d); } catch (err) { /* a malformed link changes nothing */ } }
        fig.tick(); },
      hold(k, on) {
        if (held.has(k) === on) return;
        on ? held.add(k) : held.delete(k);
        ui.kcls(k, 'down', on);
        if (dev.press) dev.press(k, on, performance.now());
        fig.tick(); if (on) queueRefit();                                // a press can move geometry too (a lid opens): re-fit figures that re-fit
      },
      lift(pointerId) {                                              // one finger up releases only what it was holding
        const k = fingers.get(pointerId); if (k === undefined) return;
        fingers.delete(pointerId);
        if (![...fingers.values()].includes(k)) fig.hold(k, false);
      },
      releaseAll() { fingers.clear(); [...held].forEach(k => fig.hold(k, false)); },
      zoomAt, resetZoom, refit: () => queueRefit(),
      // enter or leave full screen: take the stage's on-screen shape, or go back to the plate's own
      screen(on) { const r = svg.getBoundingClientRect(), a = on && r.width > 0 ? r.height / r.width : null; if (a === screenAspect) return;
        screenAspect = a; z.k = 1; z.cx = base.x + base.w / 2; z.cy = base.y + base.h / 2; apply(); queueRefit(); },
    };
    if (!P.ctl && def.controls) def.controls.forEach(c => { if (c.play && c.play.auto && !reduced) segs.push([c, null, null, { on: true }, null]); });
    if (P.ctl) def.controls.forEach(c => {                           // each setting is a labelled slider with its value written beside it
      const g = html('div'); g.className = 'slide';
      const lab = html('span'); lab.textContent = c.label;
      const inp = html('input'); inp.type = 'range'; inp.min = c.min; inp.max = c.max; inp.step = c.step; inp.setAttribute('aria-label', c.label);
      const val = html('output');
      const run = c.play ? { on: c.play.auto && !reduced } : null;   // a timeline plays by itself until it is dragged or paused
      let btn = null;
      if (run) { btn = html('button'); btn.type = 'button'; btn.className = 'play'; btn.setAttribute('aria-label', 'Play or pause ' + c.label);
        btn.addEventListener('click', () => { run.on = !run.on; fig.tick(); }); g.appendChild(btn); }
      inp.addEventListener('input', () => { if (run) run.on = false; dev.set(c.k, +inp.value); fig.tick(); if (!c.play) queueRefit(); });
      inp.addEventListener('change', () => { if (def.typing) svg.focus({ preventScroll: true }); });   // hand the keyboard back once the drag ends
      g.append(lab, inp, val); P.ctl.appendChild(g); segs.push([c, inp, val, run, btn]);
    });
    // where on a part the pointer is, as 0..1 across its hit area, measured in the part's own plane
    const where = (e, part) => {
      const hit = part.querySelector('.hit') || part, m = hit.getScreenCTM(); if (!m) return null;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), b = hit.getBBox();
      return [clamp((p.x - b.x) / b.width, 0, 1), clamp((p.y - b.y) / b.height, 0, 1)];
    };

    let pan = null;
    svg.addEventListener('pointerdown', e => {
      setActive(fig); svg.focus({ preventScroll: true });
      const port = e.target.closest('.port');
      if (port && svg.contains(port)) { e.preventDefault(); tapPort(fig, port.dataset.port); return; }   // a port belongs to the cables, not the firmware
      const t = e.target.closest('.press');
      if (t && svg.contains(t)) {
        e.preventDefault(); fingers.set(e.pointerId, t.dataset.k);
        if (dev.move) dev.move(t.dataset.k, where(e, t));
        fig.hold(t.dataset.k, true); return;
      }
      if (z.k > 1.001) { pan = { x: e.clientX, y: e.clientY }; svg.classList.add('panning');
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone: pan without capture */ } }
    });
    svg.addEventListener('pointermove', e => {
      const cur = fingers.get(e.pointerId);
      if (cur !== undefined) {                                       // dragging across parts plays each one in turn
        const t = document.elementFromPoint(e.clientX, e.clientY), p = t && t.closest('.press');
        const k = p && svg.contains(p) ? p.dataset.k : null;
        if (def.glide && k && k !== cur) { fig.lift(e.pointerId); fingers.set(e.pointerId, k); if (dev.move) dev.move(k, where(e, p)); fig.hold(k, true); }
        else if (dev.move && k === cur) { dev.move(k, where(e, p)); fig.tick(); }
        return;
      }
      if (!pan) return;
      const r = svg.getBoundingClientRect();
      const b = view(); z.cx -= (e.clientX - pan.x) / r.width * (b.w / z.k); z.cy -= (e.clientY - pan.y) / r.height * (b.h / z.k);
      pan = { x: e.clientX, y: e.clientY }; apply();
    });
    const endPan = () => { pan = null; svg.classList.remove('panning'); };
    svg.addEventListener('pointerup', endPan); svg.addEventListener('pointercancel', endPan);
    sec.addEventListener('pointerenter', () => setActive(fig));
    sec.addEventListener('focusin', () => setActive(fig));

    figs.push(fig); fig.tick(); queueRefit();
    fig.initial = fig.seen = JSON.stringify(fig.snapshot());
    return fig;
  }

  // ---- cables: tap one port, then another, and a lead joins them; tap a joined port to pull it ----
  // A firmware lists `ports: { name: { dir: 'out', label, read: now => value } | { dir: 'in', label } }` and takes
  // `plug(name, source | null)` for its inputs, where source.read(now) samples whatever is at the other end.
  const cables = []; let armed = null;
  const same = (e, fig, port) => e.fig === fig && e.port === port;
  const markPorts = () => figs.forEach(f => f.svg.querySelectorAll('.port').forEach(el => { const p = el.dataset.port;
    el.classList.toggle('armed', !!armed && same(armed, f, p)); el.classList.toggle('linked', cables.some(c => same(c.a, f, p) || same(c.b, f, p))); }));
  function tapPort(fig, port) {
    const spec = fig.dev.ports && fig.dev.ports[port]; if (!spec) return;
    const i = cables.findIndex(c => same(c.a, fig, port) || same(c.b, fig, port));
    if (i >= 0) { const c = cables.splice(i, 1)[0]; if (c.b.fig.dev.plug) c.b.fig.dev.plug(c.b.port, null); }
    else if (!armed) armed = { fig, port };
    else if (same(armed, fig, port)) armed = null;
    else { const first = armed.fig.dev.ports[armed.port], here = { fig, port };
      if (first.dir === spec.dir) armed = here;                      // two outputs or two inputs cannot join: start again from this one
      else { const a = first.dir === 'out' ? armed : here, b = first.dir === 'out' ? here : armed, src = a.fig.dev.ports[a.port];
        cables.push({ a, b }); armed = null;
        if (b.fig.dev.plug) b.fig.dev.plug(b.port, { read: now => src.read(now), label: src.label || a.port, from: a.fig.def.short }); } }
    markPorts(); figs.forEach(f => { if (f.visible) f.tick(); }); drawCables();
  }
  function drawCables() {
    Object.keys(hosts).forEach(cat => { const host = hosts[cat], ov = host.querySelector(':scope > svg.cables'); if (!ov || host.hidden) return;
      if (host.classList.contains('fs')) { if (ov.dataset.d) { ov.dataset.d = ''; ov.textContent = ''; } return; }   // one plate at a time in full screen: no leads to draw
      const hr = host.getBoundingClientRect(); let d = '';
      cables.forEach(c => { if (catOf(c.a.fig.def) !== cat || catOf(c.b.fig.def) !== cat) return;
        const mid = e => { const r = e.fig.svg.querySelector(`[data-port="${e.port}"]`).getBoundingClientRect(); return [n3(r.left + r.width / 2 - hr.left), n3(r.top + r.height / 2 - hr.top)]; };
        const [ax, ay] = mid(c.a), [bx, by] = mid(c.b), dist = Math.hypot(bx - ax, by - ay), side = n3(Math.max(ax, bx) + 50 + dist * 0.18), sag = n3(40 + dist * 0.12);
        // plates sit in a column, so a lead between two of them loops out to the right and back, hanging a little
        const path = Math.abs(by - ay) > Math.abs(bx - ax) ? `M${ax} ${ay}C${side} ${n3(ay + sag)} ${side} ${n3(by + sag)} ${bx} ${by}` : `M${ax} ${ay}C${ax} ${n3(ay + sag)} ${bx} ${n3(by + sag)} ${bx} ${by}`;
        d += `<path class="cab" d="${path}"/><circle class="cabend" cx="${ax}" cy="${ay}" r="5"/><circle class="cabend" cx="${bx}" cy="${by}" r="5"/>`; });
      if (ov.dataset.d !== d) { ov.dataset.d = d; ov.innerHTML = d; } });   // numbers computed here; no outside text
  }

  // ---- state in the address: #slug~packed reopens a figure as it was left ----
  const b64 = str => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const pack = fig => { const j = JSON.stringify(fig.snapshot()); return j === fig.initial ? '' : '~' + b64(j); };
  function unpack(str) {                                             // anything that is not a small JSON object is ignored
    if (typeof str !== 'string' || !str || str.length > 2400) return null;
    try { const o = JSON.parse(decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))))); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (err) { return null; }
  }

  // ---- full screen: the category panel fills the screen showing one plate; arrow keys step through the panel ----
  const full = { host: null, fake: false };
  const inPanel = host => figs.filter(f => f.sec.parentNode === host);
  function show1(fig) {
    const host = full.host, list = inPanel(host);
    list.forEach(f => { if (f !== fig && f.sec.classList.contains('cur')) f.screen(false); f.sec.classList.toggle('cur', f === fig); });
    const bar = host.querySelector(':scope > .fsbar'), i = list.indexOf(fig);
    bar.querySelector('.pos').textContent = `${i + 1} / ${list.length}  ·  ${fig.def.short}`;
    setActive(fig); fig.visible = true; fig.tick(); host.scrollTop = 0; fitScreen();
  }
  function fitScreen() { requestAnimationFrame(() => { if (!full.host) return; const f = inPanel(full.host).find(x => x.sec.classList.contains('cur')); if (f) { f.screen(false); f.screen(true); } }); }
  window.addEventListener('resize', () => { if (full.host) fitScreen(); });
  function step(dir) { if (!full.host) return; const list = inPanel(full.host), cur = list.findIndex(f => f.sec.classList.contains('cur')); show1(list[(cur + dir + list.length) % list.length]); }
  function enter(fig) {
    const host = fig.sec.parentNode; full.host = host;
    let bar = host.querySelector(':scope > .fsbar');
    if (!bar) { bar = document.createElement('div'); bar.className = 'fsbar';
      bar.innerHTML = '<button type="button" data-d="-1" aria-label="Previous figure">&larr;</button><span class="pos"></span><button type="button" data-d="1" aria-label="Next figure">&rarr;</button><button type="button" data-d="0" aria-label="Leave full screen">esc</button>';   // static markup; the position text is set with textContent
      bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) +b.dataset.d ? step(+b.dataset.d) : leave(); });
      host.appendChild(bar); }
    host.classList.add('fs', 'fake'); full.fake = true;            // fills the browser window, not the screen
    document.documentElement.classList.add('fsopen');               // the page behind stops scrolling
    show1(fig);
  }
  function leave() {
    const host = full.host; if (!host) return; full.host = null;
    const cur = inPanel(host).find(f => f.sec.classList.contains('cur'));
    host.classList.remove('fs', 'fake'); inPanel(host).forEach(f => f.sec.classList.remove('cur'));
    if (cur) cur.screen(false);
    document.documentElement.classList.remove('fsopen');
    if (cur) { cur.refit(); cur.sec.scrollIntoView({ block: 'center' }); }
    drawCables();
  }

  function setActive(fig) {
    if (active === fig) return;
    if (active) { active.releaseAll(); active.sec.classList.remove('active'); }
    active = fig; fig.sec.classList.add('active');
  }

  // one category on stage at a time; a category is built the first time it is shown, because framing needs layout
  function show(cat) {
    Object.keys(hosts).forEach(c => { hosts[c].hidden = c !== cat; });
    figs.forEach(f => { if (catOf(f.def) !== cat) { f.releaseAll(); if (f.dev.stop) f.dev.stop(); f.visible = false; } });
    const defs = BOARDS.filter(d => catOf(d) === cat);
    if (!mounted[cat]) { mounted[cat] = true; defs.forEach((d, i) => mount(d, i, hosts[cat]));
      const ov = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ov.setAttribute('class', 'cables'); ov.setAttribute('aria-hidden', 'true'); hosts[cat].appendChild(ov); }
    figs.forEach(f => { if (catOf(f.def) === cat) f.visible = true; });
    return defs;
  }

  // the clock and the window-level input, shared by the page and by an exported file
  function listen() {
    if (listening) return; listening = true;
    setInterval(() => { figs.forEach(f => { if (f.visible) f.tick(); }); if (cables.length || armed) drawCables(); }, 50);
    setInterval(() => {                                              // keep the address in step with the figure in hand, once it has been changed
      if (!active || !active.sec.id || !Object.keys(hosts).length) return;
      const j = JSON.stringify(active.snapshot()); if (j === active.seen) return; active.seen = j;
      const tail = pack(active); if (tail.length < 2000) { try { history.replaceState(null, '', '#' + active.def.slug + tail); } catch (err) { /* some browsers refuse on file:// */ } }
    }, 700);
    const frame = () => { figs.forEach(f => { if (f.visible && f.dev.frame) f.dev.frame(); }); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
    const lift = e => figs.forEach(f => f.lift(e.pointerId));
    window.addEventListener('pointerup', lift);
    window.addEventListener('pointercancel', lift);
    window.addEventListener('blur', () => figs.forEach(f => f.releaseAll()));
    document.addEventListener('click', e => document.querySelectorAll('details.exp[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
    window.addEventListener('keydown', e => {
      if (full.host && !e.metaKey && !e.ctrlKey && !e.altKey) {     // in full screen the arrows move between figures, unless a slider has them
        const onRange = e.target.matches && e.target.matches('input[type="range"]');
        if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !onRange) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); return; }
        if (e.key === 'Escape') { e.preventDefault(); leave(); return; }   // the browser usually takes Esc itself; this covers the cases where the page gets it
      }
      if (!active || !active.visible || e.metaKey || e.ctrlKey || e.altKey) return;
      const on = e.target.closest ? e.target.closest('button, a, input, textarea, summary') : null;        // leave native controls their own keys
      const nav = /^(Arrow|Home|End|Page)/.test(e.key);                // a slider keeps its arrow keys; the figure still gets its letters
      if (on && (on.matches('textarea, input:not([type="range"])') || (on.matches('input') && nav) || e.key === ' ' || e.key === 'Enter')) return;
      if (active.def.typing) {                                       // a figure that takes text gets every key, but only while it has focus
        if (document.activeElement === active.svg && active.dev.key(e.key)) { e.preventDefault(); active.tick(); }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === '+' || k === '=') active.zoomAt(1.5);
      else if (k === '-') active.zoomAt(1 / 1.5);
      else if (k === '0') active.resetZoom();
      else if (active.def.keys && active.def.keys[k]) { if (!e.repeat) active.hold(active.def.keys[k], true); }
      else return;
      e.preventDefault();
    });
    window.addEventListener('keyup', e => {
      const k = active && active.def.keys && active.def.keys[e.key.toLowerCase()];
      if (k) active.hold(k, false);
    });
  }

  function start(hostMap) {
    Object.assign(hosts, hostMap);
    if ('IntersectionObserver' in window)
      io = new IntersectionObserver(es => es.forEach(e => { const f = figs.find(g => g.sec === e.target); if (f) f.visible = e.isIntersecting; }), { rootMargin: '200px' });
    listen();
  }

  // Run one figure inside an exported SVG file: the plate is SVG text, the stage is already drawn.
  function standalone(o) {
    const def = BOARDS.find(d => d.slug === o.slug), root = document.documentElement; if (!def) return;
    listen();
    const fig = wire(def, { index: o.index, sec: root, svg: root.querySelector('#stage'), readout: root.querySelector('#readout'), ctl: root.querySelector('.ctl'), prebuilt: true });
    setActive(fig);
  }
  return { start, show, standalone, unpack, pack, figs: () => figs, cables: () => cables, tapPort, enter, leave, step, full: () => full.host };
})();
