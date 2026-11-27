'use strict';
/* Export for every plate: a still SVG, an interactive SVG that carries its own code, and a video.
   A download holds the drawing only, on a plain ground: nothing from the page around it. */
const Exporter = (() => {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs = {}, text) => { const e = document.createElementNS(SVGNS, name); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); if (text != null) e.textContent = text; return e; };
  const theme = () => document.documentElement.dataset.theme || 'dark';
  const MOVING = '.spin, .pinr, .lay, .lab, .press, .arm, .hand, .cable';
  const W = 1200;

  // A copy of the stage with every animated or transitioning part pinned where it is at this instant.
  function frozen(svg) {
    const copy = svg.cloneNode(true), live = svg.querySelectorAll(MOVING), still = copy.querySelectorAll(MOVING);
    live.forEach((a, i) => { const cs = getComputedStyle(a);
      still[i].setAttribute('style', (still[i].getAttribute('style') || '') + `;animation:none;transition:none;transform:${cs.transform};opacity:${cs.opacity};` + (cs.display === 'none' ? 'display:none;' : '')); });
    return copy;
  }
  // The drawing alone as one SVG document: a plain ground and the stage. None of the page's own furniture
  // (figure number, name, hint, readout, sliders, buttons) is carried into a download.
  function sheet(fig, stage, extra) {
    const b = fig.base(), H = Math.round(W * b.h / b.w);
    const root = el('svg', { xmlns: SVGNS, viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'xroot', 'data-theme': theme() });
    root.appendChild(el('title', {}, fig.def.name));
    root.appendChild(el('style', {}, document.getElementById('fig-css').textContent));
    root.appendChild(el('rect', { class: 'xplate', width: W, height: H }));
    ['class', 'tabindex', 'style'].forEach(a => stage.removeAttribute(a));
    Object.entries({ id: 'stage', class: 'stage' + (fig.svg.classList.contains('nolabels') ? ' nolabels' : '') + (fig.def.glide ? ' glide' : ''), tabindex: 0,
      x: 0, y: 0, width: W, height: H, viewBox: [b.x, b.y, b.w, b.h].map(n3).join(' ') }).forEach(([k, v]) => stage.setAttribute(k, v));
    root.appendChild(stage);
    if (extra) extra(root);
    return root;
  }
  const blobOf = root => new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' });

  // 1. still: the drawing exactly as it looks now
  const still = fig => blobOf(sheet(fig, frozen(fig.svg)));

  // 2. interactive: a fresh drawing plus the code that runs it, in one file that works when opened in a browser
  function live(fig) {
    const stage = fig.svg.cloneNode(false), tmp = document.createElementNS(SVGNS, 'svg');
    tmp.innerHTML = fig.def.scene(); while (tmp.firstChild) stage.appendChild(tmp.firstChild);
    return blobOf(sheet(fig, stage, root => {
      root.appendChild(el('text', { id: 'readout', display: 'none' }));                              // the firmware writes its status here; it is not shown
      // the runtime plus the one category file that defines this figure: nothing else from the page
      const own = [...document.querySelectorAll('script[id^="src-"]:not(#src-iso):not(#src-export)')].find(sc => sc.textContent.includes(`slug: '${fig.def.slug}'`));
      const code = [document.getElementById('src-iso'), own].filter(Boolean).map(sc => sc.textContent).join('\n;\n');
      root.appendChild(el('script', {}, code + `\n;Figures.standalone(${JSON.stringify({ slug: fig.def.slug, index: fig.index })});`));
    }));
  }

  // 3. video: redraw the plate onto a canvas frame after frame while the reader plays, and record the canvas (and the sound)
  // let the browser choose the H.264 profile: naming a low level (such as 3.0) silently yields an empty file at this frame size
  const KINDS = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const mime = () => (typeof MediaRecorder === 'undefined' ? null : KINDS.find(t => MediaRecorder.isTypeSupported(t)) || null);
  const videoKind = () => { const m = mime(); return m ? (m.includes('mp4') ? 'MP4' : 'WebM') : null; };
  async function video(fig, seconds = 6, onLeft = () => {}) {
    const type = mime(); if (!type) throw new Error('recording unavailable');
    const first = sheet(fig, frozen(fig.svg)), vw = 1280, vh = Math.round(vw * first.getAttribute('height') / W / 2) * 2;
    const canvas = document.createElement('canvas'); canvas.width = vw; canvas.height = vh;
    const ctx = canvas.getContext('2d'), stream = canvas.captureStream(30);
    let tap = null;
    if (typeof Sound !== 'undefined' && (CATS.find(c => c.id === catOf(fig.def)) || {}).sound) { const c = Sound.get(); if (c) { tap = c.createMediaStreamDestination(); Sound.out().connect(tap); tap.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } }
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 }), chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise(res => { rec.onstop = res; });
    const draw = async () => { const url = URL.createObjectURL(blobOf(sheet(fig, frozen(fig.svg)))), img = new Image(); img.src = url;
      try { await img.decode(); ctx.drawImage(img, 0, 0, vw, vh); } finally { URL.revokeObjectURL(url); } };
    await draw(); rec.start(250);
    const t0 = performance.now(); let frames = 1;
    while (performance.now() - t0 < seconds * 1000) { onLeft(Math.max(1, Math.ceil(seconds - (performance.now() - t0) / 1000))); await draw(); frames++; await new Promise(r => setTimeout(r, 0)); }
    rec.stop(); await done; stream.getTracks().forEach(t => t.stop());
    if (tap) Sound.out().disconnect(tap);
    if (!chunks.length) throw new Error('nothing recorded');
    return { blob: new Blob(chunks, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm', frames };
  }

  function save(blob, name) {
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  return { still, live, video, videoKind, save };
})();
