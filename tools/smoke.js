#!/usr/bin/env node
/* Smoke-test a category file without a browser.   Usage: node tools/smoke.js src/<category>.js
   Loads the runtime and the file, then for every figure: draws the scene, checks the markup is balanced,
   checks that keys, ids, ports and sliders the firmware uses really exist in the drawing, presses every
   part, and round-trips save/load. It cannot see the picture: overlap and hidden labels need a browser. */
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path');
const file = process.argv[2];
if (!file) { console.error('usage: node tools/smoke.js src/<category>.js'); process.exit(2); }
const root = path.resolve(__dirname, '..');
const noop = () => {};
const sandbox = { console, performance: { now: () => Date.now() }, matchMedia: () => ({ matches: false }), window: { addEventListener() {} }, navigator: {}, history: {}, location: { hash: '', href: '' },
  document: { createElementNS: () => ({}), createElement: () => ({}), addEventListener: noop, querySelectorAll: () => [], documentElement: { dataset: {} } },
  setInterval: noop, setTimeout: noop, requestAnimationFrame: noop, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary') };
vm.createContext(sandbox);
const run = f => vm.runInContext(fs.readFileSync(f, 'utf8'), sandbox, { filename: f });
run(path.join(root, 'src/iso.js'));
const before = vm.runInContext('BOARDS.length', sandbox);
run(path.resolve(file));
const defs = vm.runInContext('BOARDS', sandbox).slice(before), cats = vm.runInContext('CATS', sandbox);
let failed = 0;
const say = (ok, slug, msg) => { if (!ok) failed++; console.log(`${ok ? '  ok ' : ' FAIL'} ${slug.padEnd(14)} ${msg}`); };
console.log(`${path.basename(file)}: ${defs.length} figure(s), categories: ${cats.map(c => c.id).join(', ') || 'NONE DECLARED'}`);
if (!defs.length) { console.log(' FAIL no figures were pushed'); process.exit(1); }
const slugs = new Set();
for (const def of defs) {
  const slug = def.slug || '(no slug)', problems = [];
  try {
    for (const k of ['cat', 'slug', 'short', 'name', 'hint', 'aria', 'note', 'scene', 'run']) if (!def[k]) problems.push(`missing ${k}`);
    if (slugs.has(def.slug)) problems.push('duplicate slug'); slugs.add(def.slug);
    if (def.cat && !cats.some(c => c.id === def.cat)) problems.push(`cat "${def.cat}" not declared with category()`);
    const svg = def.scene();
    if (typeof svg !== 'string' || svg.length < 200) problems.push('scene() returned almost nothing');
    const count = re => (svg.match(re) || []).length;
    if (count(/<g[\s>]/g) !== count(/<\/g>/g)) problems.push(`unbalanced <g>: ${count(/<g[\s>]/g)} open, ${count(/<\/g>/g)} close`);
    if (/NaN|undefined|Infinity/.test(svg)) problems.push('scene contains NaN/undefined/Infinity: ' + svg.match(/.{0,40}(NaN|undefined|Infinity).{0,20}/)[0]);
    if (/<(script|foreignObject|image|a)[\s>]|href=|on\w+=/.test(svg)) problems.push('scene must not contain script, links, images or event attributes');
    if (/#[0-9a-fA-F]{3,6}\b|rgb\(/.test(svg)) problems.push('hard-coded colour in scene (use classes)');
    const set = re => new Set([...svg.matchAll(re)].map(m => m[1]));
    const ks = set(/data-k="([^"]+)"/g), ids = set(/data-id="([^"]+)"/g), ports = set(/data-port="([^"]+)"/g);
    if (!ks.size && !ports.size && !def.typing && !def.controls) problems.push('nothing can be pressed');
    const settings = new Set((def.controls || []).map(c => c.k));           // a key may also step a slider
    Object.entries(def.keys || {}).forEach(([key, k]) => { if (!ks.has(k) && !settings.has(k)) problems.push(`keys.${key} -> "${k}" is not a data-k in the scene`); if ('+-=0'.includes(key)) problems.push(`key "${key}" is reserved for zoom`); });
    const used = new Set(), unknown = new Set(), note = id => { used.add(id); if (!ids.has(id)) unknown.add(id); };
    const el = () => ({ style: { setProperty: noop, getPropertyValue: () => '' }, classList: { toggle: noop, add: noop, remove: noop, contains: () => false }, setAttribute: noop, getAttribute: () => null, textContent: '', dataset: {}, blur: noop, focus: noop,
      querySelector: () => el(), querySelectorAll: () => [] });
    const ui = { svg: el(), id: id => { note(id); return el(); }, all: () => [], focused: () => true, frame: noop,
      cls: note, txt: note, attr: note, move: note, turn: note, kcls: k => { if (!ks.has(k)) unknown.add('k:' + k); }, spin: id => { note(id); return noop; } };
    const dev = def.run(ui);
    if (!dev || typeof dev.tick !== 'function') problems.push('run() must return an object with tick()');
    else {
      let t = 1000; const out = [];
      const tick = () => { const r = dev.tick(t += 60); if (typeof r !== 'string' || !r) problems.push('tick() must return a non-empty readout string'); else out.push(r); };
      tick();
      for (const k of ks) { if (dev.press) { dev.press(k, true, t += 20); if (dev.move) dev.move(k, [0.5, 0.5]); tick(); dev.press(k, false, t += 20); } tick(); }
      if (def.typing) { if (typeof dev.key !== 'function') problems.push('typing figures need key()'); else { 'ab '.split('').forEach(ch => dev.key(ch)); dev.key('Backspace'); dev.key('Enter'); tick(); } }
      (def.controls || []).forEach(c => { if (typeof dev.get !== 'function' || typeof dev.set !== 'function') return problems.push('controls need get(k) and set(k, v)');
        for (const v of [c.min, (c.min + c.max) / 2, c.max]) { dev.set(c.k, v); tick(); if (typeof dev.get(c.k) !== 'number') problems.push(`get("${c.k}") must be a number`); if (typeof c.format(dev.get(c.k)) !== 'string') problems.push(`controls.${c.k}.format must return a string`); } });
      (def.poses || []).forEach((p, i) => { if (typeof p !== 'function') problems.push(`poses[${i}] is not a function`); });
      for (const p of ports) { const spec = dev.ports && dev.ports[p]; if (!spec) problems.push(`port "${p}" drawn but missing from firmware ports`); else if (spec.dir === 'out' && typeof spec.read(t) !== 'number') problems.push(`ports.${p}.read() must return a number`); else if (spec.dir !== 'out' && spec.dir !== 'in') problems.push(`ports.${p}.dir must be 'in' or 'out'`); }
      Object.keys(dev.ports || {}).forEach(p => { if (!ports.has(p)) problems.push(`firmware port "${p}" has no part with port:"${p}" in the scene`); });
      if (dev.ports && Object.values(dev.ports).some(p => p.dir === 'in')) { if (typeof dev.plug !== 'function') problems.push('figures with input ports need plug(name, source)'); else { Object.entries(dev.ports).forEach(([n, p]) => { if (p.dir === 'in') { dev.plug(n, { read: x => Math.sin(x / 100) * 2, label: 'test', from: 'smoke' }); tick(); dev.plug(n, null); tick(); } }); } }
      if (typeof dev.save !== 'function' || typeof dev.load !== 'function') problems.push('needs save() and load(o) so a link can reopen it');
      else { const saved = dev.save(); let json; try { json = JSON.stringify(saved); } catch (e) { problems.push('save() is not JSON'); }
        if (json && json.length > 900) problems.push(`save() is ${json.length} chars; keep it under 900`);
        if (json) { dev.load(JSON.parse(json)); tick(); for (const bad of [{}, { x: 'junk' }, JSON.parse(json.replace(/\d+/g, '999999'))]) { try { dev.load(bad); tick(); } catch (e) { problems.push('load() threw on bad input: ' + e.message); } } } }
      if (dev.stop) dev.stop(); if (dev.frame) dev.frame();
      if (new Set(out).size < 2 && ks.size) problems.push('the readout never changed when parts were pressed');
      if (out.some(r => r !== r.toLowerCase())) problems.push('readout should be lowercase: ' + out.find(r => r !== r.toLowerCase()));
      if (unknown.size) problems.push('firmware uses ids/keys that are not in the scene: ' + [...unknown].join(', '));
      say(!problems.length, slug, problems.length ? problems.join('; ') : `${count(/<g[\s>]/g)} groups, ${ks.size} pressable, ${ports.size} ports, ${out.length} readouts, e.g. "${out[out.length - 1]}"`);
      continue;
    }
  } catch (e) { problems.push('threw: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
  say(false, slug, problems.join('; '));
}
console.log(failed ? `\n${failed} figure(s) failed` : '\nall figures passed the smoke test (now it needs a browser)');
process.exit(failed ? 1 : 0);
