'use strict';
/* Interface breakdowns. A screen is a stack of flat layers standing on FRONT planes; the layers slide
   apart along y so each can be read on its own. Units are a fifth (or a tenth) of a design point, and the
   controls on the layers work: tabs select, chips filter, text can be typed and sent.
   Brand marks and third-party logos from the source screens are replaced by neutral glyphs. */

category('interface', 'Interface');

// ---- flat UI vocabulary, all drawn in a layer's own 2D coordinates ----
const ut = (x, y, str, size, o = {}) =>
  `<text class="u ${o.c || 't1'}" transform="translate(${x} ${y}) scale(.25)" text-anchor="${o.a || 'start'}" style="font-size:${size * 4}px;${o.w ? `font-weight:${o.w};` : ''}${o.ls ? `letter-spacing:${o.ls}em;` : ''}"${o.id ? ` data-id="${o.id}"` : ''}>${str}</text>`;
const ur = (x, y, w, h, r, cls, extra = '') => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${extra}/>`;
const up = (d, cls = 'ic') => `<path class="${cls}" d="${d}"/>`;
const hitr = (x, y, w, h) => `<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const btn = (k, inner, cls = '') => `<g class="press ui ${cls}" data-k="${k}">${inner}</g>`;
// line icons, each centred on (x,y) and about 4 units across
const IC = {
  menu: (x, y) => up(`M${x - 2} ${y - 1.6}h4M${x - 2} ${y}h2.6M${x - 2} ${y + 1.6}h4`),
  bell: (x, y) => up(`M${x - 2} ${y + 1.2}c.9-.7.9-1.6.9-2.6a1.5 1.5 0 0 1 3 0c0 1 0 1.9.9 2.6zM${x - .6} ${y + 2}h1.2`),
  search: (x, y) => `<circle class="ic" cx="${x - .4}" cy="${y - .4}" r="1.5"/>` + up(`M${x + .7} ${y + .7}l1.4 1.4`),
  plus: (x, y) => up(`M${x - 1.5} ${y}h3M${x} ${y - 1.5}v3`),
  close: (x, y) => up(`M${x - 1.2} ${y - 1.2}l2.4 2.4M${x + 1.2} ${y - 1.2}l-2.4 2.4`),
  clock: (x, y) => `<circle class="ic" cx="${x}" cy="${y}" r="1.6"/>` + up(`M${x} ${y - .9}v1h.8`),
  expand: (x, y) => up(`M${x - 1.4} ${y + .2}v1.2h1.2M${x + 1.4} ${y - .2}v-1.2h-1.2`),
  // a paperclip drawn upright about (x,y), 3.7 units tall, then leaned 45 degrees like the usual attach icon
  clip: (x, y) => { const f = n => +n.toFixed(2), c = y - .15;
    return `<g transform="rotate(45 ${x} ${y})">` + up(`M${f(x + .9)} ${f(c - .3)}V${f(c + 1.1)}A.9 .9 0 0 1 ${f(x - .9)} ${f(c + 1.1)}V${f(c - 1.1)}` +
      `A.6 .6 0 0 1 ${f(x + .3)} ${f(c - 1.1)}V${f(c + .8)}A.3 .3 0 0 1 ${f(x - .3)} ${f(c + .8)}V${f(c - .6)}`) + `</g>`; },
  mic: (x, y) => ur(x - .6, y - 1.5, 1.2, 2.1, .6, 'ic') + up(`M${x - 1.2} ${y}a1.2 1.2 0 0 0 2.4 0M${x} ${y + 1.2}v.6`),
  send: (x, y) => up(`M${x - 1.5} ${y - .3}l3-1.1-1.1 3-.6-1.3z`),
  turn: (x, y) => up(`M${x - .8} ${y - 1}v1.2h1.8M${x + .4} ${y - .4}l.6.6-.6.6`, 'ic dim'),
  dot: (x, y) => `<circle class="ic" cx="${x}" cy="${y}" r="1.4"/>`,
  sq: (x, y) => ur(x - 1.4, y - 1.4, 2.8, 2.8, .6, 'ic'),
  pie: (x, y) => `<circle class="ic" cx="${x}" cy="${y}" r="1.5"/>` + up(`M${x} ${y - 1.5}v1.5h1.5`),
  bars: (x, y) => up(`M${x - 1.2} ${y + 1.4}v-1.6M${x} ${y + 1.4}v-2.8M${x + 1.2} ${y + 1.4}v-2`),
  wave: (x, y) => ur(x - 1.6, y - 1.4, 3.2, 2.8, .7, 'ic') + up(`M${x - 1} ${y + .2}l.6-.8.6 1.2.6-.9.4.5`),
};

// A stack of layers: [{ name, at (label height), svg }]. Every layer is one flat group on a plane, and the stack
// can stand facing left, stand facing right, or lie flat; layer i is pushed i steps along that plane's normal by CSS.
const VIEWS = ['facing left', 'facing right', 'lying flat'];
const viewPlanes = (W, H) => [FRONT(0, 0, H), plane([0, W, H], [0, -1, 0], [0, 0, -1]), TOP(0, 0, 0)];
// the same three planes as origin, axes and the direction pointing away from the viewer, for slabSvg
const viewAxes = (W, H) => [[[0, 0, H], [1, 0, 0], [0, 0, -1], [0, -1, 0]], [[0, W, H], [0, -1, 0], [0, 0, -1], [-1, 0, 0]], [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, -1]]];
// What the layers lift off. 'phone': a phone body with a display inset, a camera pill and side buttons standing proud
// of its edge. Otherwise a plain base. Both are slabs, so corners stay round and edges straight from every direction.
function stackBody(W, H, v, o) {
  const [O, U, V, N] = viewAxes(W, H)[v], m = o.m == null ? 3 : o.m, d = o.d || 8, r = o.r || 8;
  if (o.body !== 'phone') return slabSvg(O, U, V, N, -m, -m, W + 2 * m, H + 2 * m, r + m, d);
  // buttons on the far side of the side wall are drawn before the body, the near side after it
  const keys = [[-1, .16, .035], [-1, .235, .07], [-1, .325, .07], [1, .27, .11]], near = slabShift(U, V, N)[0] > 0 ? 1 : -1;
  const key = ([sd, at, len]) => slabSvg(O, U, V, N, sd < 0 ? -m - .8 : W + m - .4, H * at, 1.2, H * len, .6, d * .4, { at: d * .3, cls: 'mt' });
  const face = `<rect class="sheet" x="0" y="0" width="${W}" height="${H}" rx="${r}"/>` + `<rect class="cut" x="${n3(W / 2 - 9)}" y="3" width="18" height="5.4" rx="2.7"/>`;
  return keys.filter(k => k[0] !== near).map(key).join('') + slabSvg(O, U, V, N, -m, -m, W + 2 * m, H + 2 * m, r + m, d, { face }) +
    keys.filter(k => k[0] === near).map(key).join('');
}
function layerStack(W, H, layers, o = {}) {
  const P3 = viewPlanes(W, H), d = o.d || 8, m = o.m == null ? 3 : o.m, r = o.r || 8;
  const lay = (L, i) => `<g class="lay" data-id="lay${i}" style="--i:${i + 1}"><g class="pl" transform="${P3[0]}">${L.svg}` +
    `<g class="lab"><path class="detail" d="M${W + 1.5} ${L.at}H${W + 6.5}"/>` +
    btn('lay' + i, hitr(W + 6.5, L.at - 3.2, 44, 6.4) + ut(W + 8, L.at + 0.9, two(i + 1) + '  ' + L.name, 2.3, { c: 't2 mono' })) + `</g></g></g>`;
  const body = [0, 1, 2].map(v => stackBody(W, H, v, o));
  return `<g class="stack v0" data-id="root" style="--gap:${GAP_MAX}">` + body.map((bd, v) => `<g class="vw vw${v}">${bd}</g>`).join('') + layers.map(lay).join('') + `</g>`;
}
// spacing and direction are settings of the drawing, not parts of the screen, so they live as sliders in the plate's corner
const GAP_MAX = 26, gapName = g => g < 1 ? 'flat' : g > GAP_MAX - 1 ? 'far apart' : `${Math.round(g / GAP_MAX * 100)}% apart`;
const STACK_CONTROLS = [{ k: 'gap', label: 'Layers', min: 0, max: GAP_MAX, step: 0.5, format: g => g < 1 ? 'flat' : Math.round(g / GAP_MAX * 100) + '%' },
  { k: 'view', label: 'View', min: 0, max: 2, step: 1, format: v => ['left', 'right', 'flat'][v] }];
// put the drawing in one direction with the layers fully apart: used to frame each direction, and by the firmware
function poseStack(svg, W, H, view, gap = GAP_MAX) {
  const root = svg.querySelector('[data-id="root"]'), t = viewPlanes(W, H)[view];
  [0, 1, 2].forEach(i => root.classList.toggle('v' + i, i === view));
  if (root.style.getPropertyValue('--gap') !== String(gap)) root.style.setProperty('--gap', gap);
  root.classList.toggle('tight', gap < 5);                           // layer names only once there is room for them
  svg.querySelectorAll('.pl').forEach(g => { if (g.getAttribute('transform') !== t) g.setAttribute('transform', t); });
}
const stackPoses = (W, H) => [0, 1, 2].map(v => svg => poseStack(svg, W, H, v));
// shared behaviour: spacing and direction (also on the E and V keys), and tapping a layer's label to look at it alone
function stackState(ui, n, names, W, H) {
  const st = { gap: GAP_MAX, solo: -1, view: 0 };
  return { st, get: k => st[k], set(k, v) { st[k] = v; },
    press(k) {
      if (k === 'gap') { st.gap = st.gap < GAP_MAX / 2 - 1 ? GAP_MAX / 2 : st.gap < GAP_MAX - 1 ? GAP_MAX : 0; return true; }   // the E key steps flat, half, far
      if (k === 'view') { st.view = (st.view + 1) % 3; return true; }
      if (k.startsWith('lay')) { const i = +k.slice(3); st.solo = st.solo === i ? -1 : i; if (st.gap < 5) st.gap = GAP_MAX / 2; return true; }
      return false;
    },
    paint() {
      poseStack(ui.svg, W, H, st.view, st.gap); ui.frame(st.view, st.gap);
      ui.id('root').classList.toggle('solo', st.solo >= 0);
      for (let i = 0; i < n; i++) { ui.cls('lay' + i, 'sel', st.solo === i); ui.kcls('lay' + i, 'sel', st.solo === i); }
      return st.solo >= 0 ? `layer ${st.solo + 1} of ${n} · ${names[st.solo]}` : `${VIEWS[st.view]} · ${gapName(st.gap)}`;
    } };
}

// ─────────────────────────────── 1 · wealth home ───────────────────────────────
BOARDS.push({
  cat: 'interface', slug: 'wealth', short: 'Wealth home', name: 'Wealth home · five layers',
  hint: 'Press the screen · pull the layers apart',
  aria: 'Isometric breakdown of a wealth app home screen into five stacked layers: screen, header and net worth, chart, asset cards, and a floating tab bar. The range chips redraw the chart, the eye button hides amounts, cards and tabs select.',
  note: 'Two sliders sit at the top left of the plate. Drag Layers to pull the stack apart by any amount (<kbd>E</kbd> steps flat, half, far). View (or <kbd>V</kbd>) turns the stack: facing left, facing right, or lying flat with the layers lifting upward. Click a layer name to see it alone. On the screen itself: <kbd>1</kbd>–<kbd>4</kbd> or the range chips redraw the chart and the readout gives the change over that range; <kbd>H</kbd> or the round button hides every amount; a card shows its share of net worth; the tab bar switches tab.',
  keys: { e: 'gap', v: 'view', h: 'hide', 1: 'r0', 2: 'r1', 3: 'r2', 4: 'r3' }, poses: stackPoses(75, 162), square: true, controls: STACK_CONTROLS,
  CARDS: [['STOCKS & ETF', '₹23.92Cr', '35 Stocks, 14 ETFs', 23.92], ['MUTUAL FUNDS', '₹13.61Cr', '35 holdings', 13.61], ['PMS BY W', '₹51.29L', '2 active', 0.5129], ['UNLISTED SHARES', '07', 'Stocks', null], ['AIF', '₹20.45L', '4 AIFs', 0.2045]],
  RANGES: ['1M', '6M', '1Y', 'ALL'], TABS: ['Wealth', 'Wall', 'World', 'Wisdom'],
  NAMES: ['screen · status bar', 'header · net worth', 'chart · range', 'asset cards', 'tab bar'],
  scene() {
    const W = 75, H = 162;
    const l1 = ur(0, 0, W, H, 7, 'sheet') + ut(9.4, 11.6, '9:41', 2.9, { w: 600 }) + ur(27.5, 6.4, 20, 5.6, 2.8, 'cut') +
      up('M57.6 11v-1.2M59 11v-1.9M60.4 11v-2.6M61.8 11v-3.3', 'ic') + up('M64.2 9.3a2.4 2.4 0 0 1 3.4 0M65 10.3a1.3 1.3 0 0 1 1.8 0', 'ic') + ur(69.4, 8.1, 4.2, 2.4, .7, 'ic') ;
    const l2 = IC.menu(6.6, 26.6) + ut(37.5, 27.4, 'WEALTH', 2.2, { a: 'middle', ls: 0.22, w: 600 }) + IC.bell(69, 26.6) +
      ut(4, 38.6, 'NET WORTH', 1.9, { c: 't2', ls: 0.16 }) + `<circle class="ic dim" cx="20.6" cy="37.9" r="1"/>` +
      ut(4, 47.2, '₹39.53 Cr', 6.6, { w: 600, id: 'net' }) +
      btn('hide', `<circle class="chip" cx="68.5" cy="44.4" r="3.7"/>` + up('M66.6 44h3.8M66.9 44l.5-1.4h2.2l.5 1.4', 'ic') + `<circle class="ic" cx="67.5" cy="45.4" r=".8"/><circle class="ic" cx="69.5" cy="45.4" r=".8"/>`);
    const l3 = `<path class="area" data-id="area" d=""/><path class="spark" data-id="line" d=""/>` +
      this.RANGES.map((r, i) => btn('r' + i, ur(22.6 + i * 7.7, 79.4, 6.6, 4.4, 2.2, 'chip') + ut(25.9 + i * 7.7, 82.4, r, 1.8, { a: 'middle', c: 't2', ls: 0.1 }), 'rng')).join('');
    const l4 = `<clipPath id="wl-clip">${ur(0, 0, W, H, 7, '')}</clipPath><g clip-path="url(#wl-clip)">` + this.CARDS.map((c, i) => { const y = 91 + i * 14.3;
      return btn('c' + i, ur(3, y, 69, 22, 3.6, 'card') + `<circle class="ic dim" cx="7" cy="${y + 4.4}" r=".9"/>` + ut(9.4, y + 5.1, c[0], 1.85, { c: 't2', ls: 0.16 }) +
        ut(69, y + 7, c[1], 3.2, { a: 'end', w: 600, id: 'amt' + i }) + ut(69, y + 11.2, c[2], 2, { a: 'end', c: 't2' }), 'cardp'); }).join('') +
      ur(3, 162.5, 69, 22, 3.6, 'card') + `</g>`;
    const l5 = ur(9, 148.6, 57, 11, 5.5, 'float') + this.TABS.map((t, i) => { const x = 18.4 + i * 12.75;
      return btn('t' + i, hitr(x - 6, 149, 12, 10.4) + [IC.dot, IC.sq, IC.wave, IC.bars][i](x, 153) + ut(x, 157.5, t, 1.8, { a: 'middle', c: 't2' }), 'tabp'); }).join('');
    return layerStack(W, H, [l1, l2, l3, l4, l5].map((svg, i) => ({ svg, name: this.NAMES[i], at: [11, 44, 68, 110, 154][i] })), { r: 9, m: 2.4, d: 7.5, body: 'phone' });
  },
  run(ui) {
    const stack = stackState(ui, 5, this.NAMES, 75, 162), CARDS = this.CARDS, RANGES = this.RANGES, TABS = this.TABS;
    const st = { range: 2, hidden: false, card: -1, tab: 0 };
    const series = RANGES.map((_, r) => { const rand = rng(11 + r * 7), n = 64, out = []; let v = 100;
      for (let i = 0; i < n; i++) { v *= 1 + (rand() - 0.47) * [0.012, 0.03, 0.05, 0.075][r] + (i === 40 && r >= 2 ? 0.12 : 0); out.push(v); } return out; });
    const drawn = { range: -1 };
    return {
      save: () => ({ r: st.range, h: st.hidden, c: st.card, t: st.tab }),
      load(o) { if ([0, 1, 2, 3].includes(o.r)) st.range = o.r; if (typeof o.h === 'boolean') st.hidden = o.h; if (Number.isInteger(o.c) && o.c >= -1 && o.c < CARDS.length) st.card = o.c; if ([0, 1, 2, 3].includes(o.t)) st.tab = o.t; },
      get: stack.get, set: stack.set,
      press(k, down) {
        if (!down) return;
        if (stack.press(k)) return;
        if (k === 'hide') st.hidden = !st.hidden;
        else if (k[0] === 'r') st.range = +k[1];
        else if (k[0] === 'c') st.card = st.card === +k[1] ? -1 : +k[1];
        else if (k[0] === 't') st.tab = +k[1];
      },
      tick() {
        const s = series[st.range], lo = Math.min(...s), hi = Math.max(...s), pct = (s[s.length - 1] / s[0] - 1) * 100;
        if (drawn.range !== st.range) { drawn.range = st.range;     // the chart is the only thing that is recomputed
          const pts = s.map((v, i) => [n3(i * 75 / (s.length - 1)), n3(73 - (v - lo) / (hi - lo) * 17)]);
          ui.attr('line', 'd', 'M' + pts.map(p => p.join(' ')).join('L')); ui.attr('area', 'd', 'M0 77L' + pts.map(p => p.join(' ')).join('L') + 'L75 77Z'); }
        RANGES.forEach((_, i) => ui.kcls('r' + i, 'sel', i === st.range));
        TABS.forEach((_, i) => ui.kcls('t' + i, 'sel', i === st.tab));
        CARDS.forEach((c, i) => { ui.kcls('c' + i, 'sel', i === st.card); ui.txt('amt' + i, st.hidden && c[3] != null ? '₹ ••••' : c[1]); });
        ui.txt('net', st.hidden ? '₹ ••••••' : '₹39.53 Cr'); ui.kcls('hide', 'sel', st.hidden);
        const lay = stack.paint();
        if (stack.st.solo >= 0) return lay;
        if (st.card >= 0) { const c = CARDS[st.card];
          return c[0].toLowerCase() + (c[3] == null ? ` · ${c[1]} ${c[2].toLowerCase()} · not valued` : st.hidden ? ' · hidden' : ` · ${c[1].toLowerCase()} · ${(c[3] / 39.53 * 100).toFixed(1)}% of net worth`); }
        return `${TABS[st.tab].toLowerCase()} · ${RANGES[st.range].toLowerCase()} ${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% · ${st.hidden ? 'hidden' : '₹39.53 cr'} · ${lay}`;
      },
    };
  },
});

// ─────────────────────────────── 2 · assistant composer ───────────────────────────────
BOARDS.push({
  cat: 'interface', slug: 'composer', short: 'Composer', name: 'Assistant composer · five layers',
  hint: 'Click the sheet, then type · send it to chat',
  aria: 'Isometric breakdown of an assistant composer sheet in five layers: sheet, header, greeting and suggestions, the composer card, and the disclaimer. Text typed on the keyboard appears in the composer and can be sent.',
  note: 'Click anywhere on the figure, then type: the words land in the composer, <kbd>Backspace</kbd> deletes, and <kbd>Enter</kbd> or the Send button sends it into the thread as a chat bubble; the assistant thinks for a few seconds, counting them, then answers; the round stop button that replaces Send cancels it (a canned reply picked by a word in the message, not a model). Older messages scroll off the top. A suggested prompt replaces the draft. The cross on the Stocks chip removes that context, the plus starts a new chat, and the microphone toggles listening. The Layers and View sliders at the top left pull the stack apart and turn it to face left, face right or lie flat; use those and the zoom buttons with the pointer here, since the keys are busy typing.',
  typing: true, poses: stackPoses(72, 78), square: true, controls: STACK_CONTROLS,
  SUG: ['Show status of my recent order', 'Why did Reliance fall today?', 'Set alert for INFY above ₹1,800'],
  NAMES: ['sheet', 'header · actions', 'greeting · prompts', 'composer', 'disclaimer'],
  scene() {
    const W = 72, H = 78;
    const l1 = ur(0, 0, W, H, 5, 'sheet');
    const l2 = `<circle class="ic dim" cx="4.2" cy="4.8" r="1"/>` + up('M4.2 4.8h1', 'ic dim') + ut(6.4, 5.6, 'GR-1', 2, { c: 't2', ls: 0.2, w: 600 }) + ur(32, 3.2, 9.6, .8, .4, 'ink2') +
      btn('new', hitr(48.2, 2.2, 5.2, 5.2) + IC.plus(50.8, 4.8)) + IC.clock(56.4, 4.8) + IC.expand(62, 4.8) + IC.close(67.6, 4.8);
    // the empty state (greeting and prompts) gives way to the conversation once something is sent; bubbles are
    // empty slots here, laid out by the firmware from the bottom up, with text written by textContent only
    const slot = i => `<g data-id="m${i}" style="display:none"><path class="bubble" data-id="m${i}r" d="M0 0"/>` +
      ut(0, 0, '', 2.6, { id: `m${i}a` }) + ut(0, 0, '', 2.6, { id: `m${i}b` }) + `</g>`;
    // while the assistant works: a pulsing mark, "thinking about your request", and the seconds so far
    const think = `<g data-id="think" style="display:none"><g class="pulse"><circle class="ic" cx="1.6" cy="-.9" r="1.6"/>` +
      up('M.4 -.7c.4-.6.8-.6 1.2 0s.8.6 1.2 0') + `</g>` + ut(4.4, 0, '', 2.5, { id: 'thinkt', c: 'tl' }) + `</g>`;
    const l3 = `<g data-id="intro">` + ut(3.2, 12.6, 'Hi Rahul, How can I help you?', 3.4, { w: 600 }) + ur(50.6, 12.3, 1.1, .4, .1, 'livefill') +
      this.SUG.map((q, i) => btn('sug' + i, hitr(2.4, 15.8 + i * 5.2, 50, 4.6) + IC.turn(4.4, 18 + i * 5.2) + ut(6.8, 18.7 + i * 5.2, q, 2.6, { c: 't2' }), 'sugp')).join('') +
      `</g><g data-id="thread">${[0, 1, 2, 3, 4].map(slot).join('')}${think}</g>`;
    const l4 = ur(3.2, 35.6, 65.6, 29.6, 3.6, 'field') + `<g data-id="ctx">` + btn('ctx', hitr(4.6, 36.8, 13, 4.6) + `<circle class="chip" cx="6.7" cy="39" r="1.1"/>` + up('M6.3 38.6l.8.8M7.1 38.6l-.8.8', 'ic') + ut(9.3, 39.8, 'Stocks', 2.3, { c: 'tl', w: 600 })) + `</g>` +
      ur(3.2, 42, 65.6, 23.2, 3.6, 'field2') + [0, 1, 2].map(i => ut(6, 47.4 + i * 4, '', 2.6, { id: 'ln' + i })).join('') + ut(6, 47.4, 'Ask GR-1 anything…', 2.6, { id: 'ph', c: 't2' }) +
      `<circle class="chip" cx="9.2" cy="61.8" r="3.1"/>` + IC.clip(9.2, 61.8) + btn('mic', `<circle class="chip" cx="47.4" cy="61.8" r="3.1"/>` + IC.mic(47.4, 61.8), 'micp') +
      btn('send', ur(51.8, 58.8, 15.4, 6, 3, 'pill') + up('M54.6 61.5l3-1.1-1.1 3-.6-1.3z', 'icd') + ut(59, 62.7, 'Send', 2.4, { c: 'td', w: 600 }), 'sendp') +
      // while the reply is being worked on, Send becomes a round stop button
      `<g data-id="stopg" style="display:none">` + btn('stop', `<circle class="chip" cx="63.8" cy="61.8" r="3.4"/>` + ur(62.5, 60.5, 2.6, 2.6, .6, 'pill'), 'stopp') + `</g>`;
    const l5 = ut(36, 71.7, 'AI can make mistakes. Verify before investing.', 2.1, { c: 't2', a: 'middle' }) + ur(25.2, 75.6, 21.6, .5, .25, 'ink2');
    return layerStack(W, H, [l1, l2, l3, l4, l5].map((svg, i) => ({ svg, name: this.NAMES[i], at: [30, 4.8, 18, 52, 71][i] })), { r: 5, d: 3, m: 1 });
  },
  run(ui) {
    const stack = stackState(ui, 5, this.NAMES, 72, 78), SUG = this.SUG;
    const FIRST = 'Tell me more about my portfolio performance, risk levels, or investment suggestions. Give me personalised insights.';
    const st = { text: FIRST, ctx: true, mic: false, sent: 0, last: null, thread: [], reply: null };
    const wrap = (str, n) => { const out = []; let line = '';
      str.split(' ').forEach(w => { while (w.length > n) { out.push((line ? line + ' ' : '') + w.slice(0, n - line.length - 1)); w = w.slice(n - line.length - 1); line = ''; }
        if ((line + ' ' + w).trim().length > n) { out.push(line); line = w; } else line = (line + ' ' + w).trim(); });
      out.push(line); return out; };
    // a canned reply, picked by a word in the message; the assistant here is a drawing, not a model
    const REPLY = [[/order/i, 'Your last order, 10 INFY at ₹1,742, was executed at 10:14.'],
      [/reliance|fall|drop/i, 'Reliance is down 2.1% today after weaker refining margins in its results.'],
      [/alert|infy/i, 'Done. I will notify you when INFY trades above ₹1,800.'],
      [/portfolio|risk|insight/i, 'Your portfolio is up 12.1% this year; 61% sits in stocks, so risk is moderate to high.'],
      [/./, 'I can help with orders, prices, alerts and your portfolio. Try one of those.']];
    const MAXT = 5;
    const THINK = 3200;                                              // how long the assistant "thinks", in ms
    const send = now => { const t = st.text.trim(); if (!t || st.reply) return; st.sent++; st.last = { chars: t.length, words: t.split(/\s+/).length }; st.text = '';
      st.thread.push({ me: true, t }); st.thread = st.thread.slice(-MAXT); st.reply = { from: now, at: now + THINK, t: REPLY.find(([re]) => re.test(t))[1] }; };
    // estimated advance of the UI face, used when the browser cannot measure
    const CH = 1.4, LH = 3.6, wrapN = (str, n) => { const ls = wrap(str, n); return ls.length > 2 ? [ls[0], ls[1].slice(0, n - 1) + '…'] : ls; };
    // a bubble: rounded on every corner but the bottom right, which tucks in towards the sender
    const bubble = (x, y, w, h, r) => { const q = 0.9; return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - q}A${q} ${q} 0 0 1 ${x + w - q} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
      .replace(/\d+\.\d{3,}/g, n => (+n).toFixed(2)); };
    const layout = now => {
      const items = st.thread.slice(), top = 9.4;
      let y = 33.6;
      const tg = ui.id('think');
      if (st.reply) { y -= 1.2; ui.attr('think', 'transform', `translate(3.4 ${y.toFixed(2)})`); tg.style.display = '';
        ui.txt('thinkt', `Thinking about your request  ·  ${Math.max(1, Math.ceil((now - st.reply.from) / 1000))}s`); y -= 5; }
      else tg.style.display = 'none';
      for (let i = MAXT - 1, j = items.length - 1; i >= 0; i--, j--) {
        const m = items[j], g = ui.id('m' + i);
        if (!m) { g.style.display = 'none'; continue; }
        const lines = wrapN(m.t, m.me ? 34 : 44), h = lines.length * LH + (m.me ? 3.4 : 0.8);
        if (y - h < top) { g.style.display = 'none'; y = top; continue; }   // older messages scroll off the top
        y -= h; g.style.display = '';
        ['a', 'b'].forEach((s, n) => ui.txt('m' + i + s, lines[n] || ''));
        const len = n => { const el = ui.id('m' + i + n); try { return el.getComputedTextLength() * .25; } catch (e) { return (lines[n === 'a' ? 0 : 1] || '').length * CH; } };
        const w = Math.max(len('a'), len('b')) + 6, x = 68.6 - w;     // 3 units of padding each side
        ui.attr('m' + i + 'r', 'd', m.me ? bubble(x, y, w, h, Math.min(3, h / 2)) : 'M0 0');
        ['a', 'b'].forEach((s, n) => ui.attr('m' + i + s, 'transform',
          `translate(${(m.me ? x + 3 : 3.4).toFixed(2)} ${(y + (m.me ? 4.4 : 2.9) + n * LH).toFixed(2)}) scale(.25)`));
        y -= 3;
      }
      ui.id('intro').style.display = items.length || st.reply ? 'none' : '';
    };
    return {
      // the draft and the thread are plain text; they are only ever written back with textContent
      save: () => ({ x: st.text.slice(0, 400), c: st.ctx, n: st.sent, m: st.thread.map(m => [m.me ? 1 : 0, m.t.slice(0, 160)]).concat(st.reply ? [[0, st.reply.t]] : []).slice(-MAXT) }),
      load(o) { if (typeof o.x === 'string') st.text = o.x.slice(0, 400); if (typeof o.c === 'boolean') st.ctx = o.c; if (Number.isInteger(o.n)) st.sent = clamp(o.n, 0, 999);
        if (Array.isArray(o.m)) { st.thread = o.m.slice(-MAXT).filter(m => Array.isArray(m) && m.length === 2 && (m[0] === 0 || m[0] === 1) && typeof m[1] === 'string' && m[1].trim())
          .map(m => ({ me: m[0] === 1, t: m[1].slice(0, 160) })); st.reply = null; } },
      get: stack.get, set: stack.set,
      press(k, down, now) {
        if (!down) return;
        if (stack.press(k)) return;
        if (k === 'send') send(now);
        else if (k === 'stop') { if (st.reply) { st.thread.push({ me: false, t: 'Stopped.' }); st.thread = st.thread.slice(-MAXT); st.reply = null; } }
        else if (k === 'mic') st.mic = !st.mic;
        else if (k === 'ctx') st.ctx = false;
        else if (k === 'new') { st.text = ''; st.ctx = true; st.last = null; st.thread = []; st.reply = null; }
        else if (k.startsWith('sug')) st.text = SUG[+k[3]];
      },
      key(key) {                                                    // every printable key is text; nothing typed is ever parsed as markup
        if (key === 'Enter') send(performance.now());
        else if (key === 'Backspace') st.text = st.text.slice(0, -1);
        else if (key === 'Escape') ui.svg.blur();
        else if (key.length === 1 && st.text.length < 400) st.text += key;
        else return false;
        st.last = key === 'Enter' ? st.last : null; return true;
      },
      tick(now) {
        const caret = ui.focused() && Math.floor(now / 500) % 2 === 0 ? '▏' : '';
        const lines = wrap(st.text, 46).slice(-3);
        for (let i = 0; i < 3; i++) ui.txt('ln' + i, (lines[i] || '') + (i === lines.length - 1 ? caret : ''));
        ui.id('ctx').style.display = st.ctx ? '' : 'none';
        ui.kcls('mic', 'sel', st.mic); ui.kcls('send', 'off', !st.text.trim() || !!st.reply);
        ui.id('ph').style.display = st.text || caret ? 'none' : '';
        ui.id('stopg').style.display = st.reply ? '' : 'none'; ui.kcls('send', 'gone', !!st.reply);
        SUG.forEach((q, i) => ui.kcls('sug' + i, 'sel', q === st.text));
        if (st.reply && now >= st.reply.at) { st.thread.push({ me: false, t: st.reply.t }); st.thread = st.thread.slice(-MAXT); st.reply = null; }
        layout(now);
        const lay = stack.paint();
        if (stack.st.solo >= 0) return lay;
        const t = st.text.trim(), where = st.ctx ? 'context stocks' : 'no context';
        if (st.reply) return `sent ${st.sent} · thinking ${Math.max(1, Math.ceil((now - st.reply.from) / 1000))}s · stop to cancel`;
        if (st.last && !t) return `sent ${st.sent} · ${st.last.chars} chars · ${st.last.words} words · ${st.thread.length && st.thread[st.thread.length - 1].t === 'Stopped.' ? 'stopped' : 'replied'}`;
        return (t ? `${t.length} chars · ${t.split(/\s+/).length} words` : 'empty draft') + ` · ${where}` + (st.mic ? ' · listening' : '') + (ui.focused() ? ` · ${VIEWS[stack.st.view]}` : ' · click to type');
      },
    };
  },
});
