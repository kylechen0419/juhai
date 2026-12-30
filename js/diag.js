// The flight recorder: what the graphics side did, and when. Costs a few comparisons a frame; writes only when something happens.
// Open the page with ?log=1 to read it on the phone; the log of the last visit is kept as well.
import { renderer, canvas, dyn, camera } from './core.js';
const KEY = 'juhai.log', MAX = 80, L = [], t0 = performance.now(); let box = null, shown = false, dirty = 0, prog = 0, slow = 0, slowT = 0, last = '', geo = 0, tex = 0, where = () => '', nan = 0;
let before = ''; try { before = localStorage.getItem(KEY) || ''; } catch {}
/** one line: seconds since the page opened, where the game was, what happened */
export const log = s => { const m = renderer.info.memory; L.push(`${((performance.now() - t0) / 1000).toFixed(2)} [${where()}] ${s} | 檔${dyn.step} 程式${renderer.info.programs?.length || 0} 形${m.geometries} 圖${m.textures}`); if (L.length > MAX) L.shift(); dirty = 1; };
export const lines = () => L;
/** called once a picture. raw: seconds since the last one */
let fN = 0, fT = 0, fW = 0, fS = 0; const EVERY = 10;
export function watch(raw, work = 0) {
  /* every ten seconds: how many pictures a second, how long the game's own work takes, how many came late */ if (raw < 1) { fN++; fT += raw; fW += work; if (raw > .025) fS++; if (fT > EVERY) { log(`平均 ${(fN / fT).toFixed(0)} fps，程式每格 ${(fW / fN).toFixed(1)} ms，慢格 ${(fS / fN * 100).toFixed(0)}%`); fN = fT = fW = fS = 0; } }
  const n = renderer.info.programs?.length || 0; if (n > prog) log(`新編譯 ${n - prog} 個 shader（這一格 ${raw * 1000 | 0} ms）`); prog = n;
  if (raw > .1) { if (!slow) slowT = performance.now(); slow++; } else if (slow) { log(`連續 ${slow} 格超過 100 ms，共 ${performance.now() - slowT | 0} ms`); slow = 0; }
  if (box) { const on = where() === 'menu' && !!document.querySelector('.home'); if (on !== shown) { shown = on; box.style.display = on ? '' : 'none'; } }
  const bad = !Number.isFinite(camera.matrixWorld.elements[12] + camera.matrixWorld.elements[0] + camera.projectionMatrix.elements[0]); if (bad && !nan) log('鏡頭數值壞掉（NaN）'); nan = bad;
  if (dirty && raw < .1) { dirty = 0; try { localStorage.setItem(KEY, L.join('\n')); } catch {} }
}
export function initDiag(f) {
  where = f; canvas.addEventListener('webglcontextlost', () => log('★ WebGL context 遺失')); canvas.addEventListener('webglcontextrestored', () => log('★ WebGL context 恢復'));
  log('開始'); if (!/[?&]log=1/.test(location.search)) return;
  /* nothing is ever written over the picture: one small button, on the home page only */
  box = document.createElement('button'); box.textContent = '複製記錄'; box.style.cssText = 'display:none;position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 8px);transform:translateX(-50%);z-index:99;font:500 13px sans-serif;color:#fff;background:#0009;border:1px solid #fff5;border-radius:6px;min-height:40px;padding:0 14px';
  box.onclick = async () => { try { await navigator.clipboard.writeText(`上次：\n${before}\n\n這次：\n${L.join('\n')}`); box.textContent = '已複製'; } catch { box.textContent = '複製失敗，再點一次'; } setTimeout(() => { box.textContent = '複製記錄'; }, 1500); }; document.body.append(box);
}
