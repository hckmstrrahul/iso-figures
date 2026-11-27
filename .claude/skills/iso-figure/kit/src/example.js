'use strict';
/* The smallest complete figure: a switch box with a lamp. Copy this file, rename it, and grow it.
   Lengths are millimetres. A file declares its category once, then pushes one definition per figure. */
(() => {   // every category file is wrapped, because all files share one global scope once built
category('bench', 'Bench');

BOARDS.push({
  cat: 'bench', slug: 'lamp', short: 'Lamp switch', name: 'Lamp switch',
  hint: 'Press the rocker · the lamp answers',                       // bottom-left caption: the instruction
  aria: 'Isometric switch box with a rocker and a lamp. Pressing the rocker turns the lamp on and off.',
  note: '<kbd>L</kbd> or the rocker switches the lamp. The readout counts how many times it has been thrown.',
  keys: { l: 'sw' },                                                 // keyboard key -> the data-k of a pressable part
  scene() {                                                          // returns SVG; the Scene sorts parts back to front for you
    const s = Scene();
    s.box(0, 0, 0, 80, 50, 12, { r: 3, top: T(8, 44, 'MAINS', { size: 3 }) + '<rect class="detail" x="4" y="4" width="72" height="42" rx="2"/>' });
    s.box(12, 14, 12, 22, 22, 5, { k: 'sw', cls: 'mt', r: 2, top: '<path class="lead" d="M6 11H16"/>' });   // k makes it pressable
    s.cyl(58, 25, 12, 9, 14, { cls: 'led', id: 'lamp' });                                                    // id lets the firmware find it
    s.text(47, 44, 12, 'LAMP', { size: 3 });
    return s.html();
  },
  run(ui) {                                                          // the firmware: one state object, press() changes it, tick() paints it
    const st = { on: false, n: 0 };
    return {
      press(k, down) { if (down) { st.on = !st.on; st.n++; } },
      save: () => ({ on: st.on, n: st.n }),                          // lets a link reopen the figure as it was left
      load(o) { if (typeof o.on === 'boolean') st.on = o.on; if (Number.isInteger(o.n)) st.n = clamp(o.n, 0, 9999); },   // the address is untrusted: check everything
      tick() {
        ui.cls('lamp', 'on', st.on); ui.kcls('sw', 'sel', st.on);
        return `${st.on ? 'on' : 'off'} · ${st.n} press${st.n === 1 ? '' : 'es'}`;   // bottom-right caption: terse, lowercase
      },
    };
  },
});
})();
