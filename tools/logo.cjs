// The names, lettered the way a robot programme letters its title: blade strokes, a lacquered face with a horizon in it, a plated rim, a dark block behind, one cut through the lot.
// node tools/logo.cjs <reggae ttf/woff2 dir> <out dir> : writes assets/ui/*.webp and js/forged.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [FD, OUT] = process.argv.slice(2), R = path.join(__dirname, '..');
(async () => {
  const LIV = (await import('file://' + R + '/js/livery.js')).LIV, KIT = (await import('file://' + R + '/js/kit.js')).KIT;
  const gold = { a: '#ff8a12', b: '#fff0c0', d: '#4a1600', l: '#ffe07a' }, red = { a: '#f01818', b: '#ffe6c8', d: '#3a0004', l: '#ff8a5a' };
  const W = { 巨骸: ['logo', gold], 開戰: ['fight', red], 'K.O.': ['ko', red], 完勝: ['perf', gold], 勝利: ['win', gold], 敗北: ['lose', { a: '#7d8ea3', b: '#eef4fb', d: '#0e1622', l: '#c5d3e2' }], 第一回合: ['r1', gold], 第二回合: ['r2', gold], 最終回合: ['rf', red], 時間到: ['time', gold], 練習開始: ['train', gold], VS: ['vs', red] };
  for (const n in KIT) W[KIT[n].n] = ['n_' + n, LIV[n]];
  let css = fs.readFileSync(FD + '/400.css', 'utf8').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, n) => `url(data:font/woff2;base64,${fs.readFileSync(`${FD}/files/${n}`).toString('base64')})`).replace(/, url\(\.\/files[^)]+\) format\('woff'\)/g, '');
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent(`<style>${css}</style>`);
  const out = await p.evaluate(async W => {
    const res = {}, E = 230; await document.fonts.load(E + 'px "Reggae One"', Object.keys(W).join('')); 
    for (const [t, [f, c]] of Object.entries(W)) {
      const ch = [...t], sz = ch.map((_, i) => ch.length > 3 ? 1 : i ? 1 : 1.16), w = Math.ceil(E * (ch.length + 1.6)), h = E * 1.9 | 0, mk = () => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k.getContext('2d'); };
      const each = (g, fn) => { let x = E * .5; ch.forEach((q, i) => { g.save(); g.font = `${E * sz[i]}px "Reggae One"`; g.textBaseline = 'alphabetic'; const m = g.measureText(q).width * (t === 'VS' ? .92 : .97); g.transform(1, -.045, -.19, 1, x + E * .1, E * 1.36 - (i ? 0 : -E * .045)); fn(g, q); g.restore(); x += m; }); };
      const base = (pad) => { const g = mk(); g.lineJoin = 'miter'; g.miterLimit = 2.6; each(g, (g, q) => { if (pad) { g.lineWidth = pad * 2; g.strokeText(q, 0, 0); } g.fillText(q, 0, 0); }); return g; };
      // the cut: a sliver out of the face and the rim, along the slant of a blade
      const slit = (g, k = 1) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); const y0 = h * .72, y1 = h * .4; g.moveTo(0, y0); g.lineTo(w, y1); g.lineTo(w, y1 + 7 * k); g.lineTo(0, y0 + 3 * k); g.fill(); g.restore(); };
      const tint = (g, fill) => { g.globalCompositeOperation = 'source-in'; g.fillStyle = fill; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; return g; };
      const grad = (g, S) => { const q = g.createLinearGradient(0, h * .2, -h * .02, h * .78); S.forEach(([a, v]) => q.addColorStop(a, v)); return q; };
      const o = mk(), put = (g, x = 0, y = 0) => o.drawImage(g.canvas, x, y);
      const B = tint(base(19), '#06080c'); for (let i = 14; i >= 0; i--) put(B, i * .75, i * 1.05); // the block
      let g = base(13); put(tint(g, c.d));
      g = base(8.5); slit(g); put(tint(g, grad(g, [[0, '#fff'], [.3, c.b], [.47, '#fff'], [.5, '#6d7480'], [.62, c.b], [.86, '#fff'], [1, c.b]]))); // the plated rim
      g = base(2.6); put(tint(g, '#0a0508'));
      g = base(0); slit(g, 1.7); put(tint(g, grad(g, [[0, '#fff'], [.2, c.l], [.485, c.a], [.5, c.d], [.56, c.a], [.8, c.l], [1, '#fff']]))); // the face
      { // light along the upper edge of every stroke
        const m = base(0), n = mk(); n.drawImage(m.canvas, 0, 0); n.globalCompositeOperation = 'destination-out'; n.drawImage(m.canvas, 2.4, 4.2); tint(n, '#ffffffd0'); slit(n, 1.7); put(n); }
      const d = o.getImageData(0, 0, w, h).data; let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const k = document.createElement('canvas'); k.width = x1 - x0 + 1; k.height = y1 - y0 + 1; k.getContext('2d').drawImage(o.canvas, -x0, -y0); res[t] = [f, k.height / E, k.width / E, k.toDataURL('image/png')];
    } return res;
  }, W);
  let js = '// words lettered and plated by tools/logo.cjs: file, height and width in the size of the letters\nexport const FORGED = {'; for (const [t, [f, H, w, u]] of Object.entries(out)) { const q = OUT + '/' + f; fs.writeFileSync(q + '.png', Buffer.from(u.split(',')[1], 'base64')); execFileSync('convert', [q + '.png', '-quality', '86', q + '.webp']); fs.unlinkSync(q + '.png'); js += `\n  ${JSON.stringify(t)}: ["${f}", ${H.toFixed(3)}, ${w.toFixed(3)}],`; }
  fs.writeFileSync(R + '/js/forged.js', js + '\n};\n'); await b.close();
})();
