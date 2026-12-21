/* Visionneuse 3D commune (chargée seulement quand on ouvre une vue 3D) */
let libs = null;
export async function three() {
  if (!libs) libs = Promise.all([import('./vendor/three.module.min.js'), import('./vendor/OrbitControls.js'), import('./vendor/RoomEnvironment.js')]).then(([T, O, R]) => ({ T, OrbitControls: O.OrbitControls, RoomEnvironment: R.RoomEnvironment }));
  return libs;
}

/* Textures dessinées en direct (pas d'image à télécharger) */
export function canvasTex(T, w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
export const TEX = {
  wood: (T, tone = '#b9824d') => canvasTex(T, 512, 512, (x, w, h) => {
    const n = 6, ph = h / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const off = (i % 2) * w / 2, l = rnd(-14, 14);
      x.fillStyle = shade(tone, l); x.fillRect(j * w / 2 + off - (off ? w / 2 : 0), i * ph, w / 2, ph);
      x.fillRect(j * w / 2 + off + (off ? w / 2 : 0), i * ph, w / 2, ph);
      for (let k = 0; k < 9; k++) { x.strokeStyle = shade(tone, l - rnd(8, 20)) + '55'; x.lineWidth = rnd(.6, 1.6); x.beginPath(); const yy = i * ph + rnd(3, ph - 3); x.moveTo(0, yy); x.bezierCurveTo(w * .3, yy + rnd(-3, 3), w * .6, yy + rnd(-3, 3), w, yy + rnd(-2, 2)); x.stroke(); }
      x.fillStyle = '#0000002a'; x.fillRect(0, i * ph, w, 2); x.fillRect((j * w / 2 + off) % w, i * ph, 2, ph);
    }
  }),
  tile: (T, a = '#e9e6e1', line = '#cfc9c0') => canvasTex(T, 256, 256, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = shade(a, rnd(-6, 6)); x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } x.strokeStyle = line; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); } }),
  grass: T => canvasTex(T, 256, 256, (x, w, h) => { x.fillStyle = '#5f8a3e'; x.fillRect(0, 0, w, h); for (let i = 0; i < 3500; i++) { x.fillStyle = ['#6f9b48', '#527a35', '#7aa651', '#4a7030'][i % 4]; x.fillRect(rnd(0, w), rnd(0, h), 1.5, rnd(2, 5)); } }),
  pavers: T => canvasTex(T, 256, 256, (x, w, h) => { x.fillStyle = '#9d978d'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { x.fillStyle = shade('#c6c0b5', rnd(-10, 10)); x.fillRect(i * 128 + (j % 2) * 64 + 3, j * 64 + 3, 122, 58); } }),
  concrete: T => canvasTex(T, 256, 256, (x, w, h) => { x.fillStyle = '#b7b4ae'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { x.fillStyle = shade('#b7b4ae', rnd(-18, 18)) + '66'; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }),
  plaster: (T, c = '#f1ece4') => canvasTex(T, 256, 256, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { x.fillStyle = shade(c, rnd(-7, 7)) + '88'; x.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }),
  stripes: T => canvasTex(T, 128, 128, (x, w, h) => { x.fillStyle = '#f6ebe0'; x.fillRect(0, 0, w, h); x.fillStyle = '#ecd8c6'; for (let i = 0; i < 4; i++) x.fillRect(i * 32, 0, 13, h); }),
  water: T => canvasTex(T, 256, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#3fb4e6'); g.addColorStop(1, '#1d7fc0'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffffff55'; x.lineWidth = 2; for (let i = 0; i < 30; i++) { x.beginPath(); const yy = rnd(0, h), xx = rnd(0, w); x.moveTo(xx, yy); x.quadraticCurveTo(xx + 15, yy - 6, xx + 30, yy); x.stroke(); } }),
};
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  const c = v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); return '#' + c(r) + c(g) + c(b);
}

/* Rasteriser un SVG (pour les décorations du sapin et les escape games) */
export function svgImage(svgText, w, h) {
  return new Promise(res => {
    const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null);
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText.includes('xmlns=') ? svgText : svgText.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'));
    if (w) { im.width = w; im.height = h; }
  });
}

/* Fenêtre plein écran avec la scène */
export async function viewer({ title = '', bg = '#15161f', tools = '', container = null } = {}) {
  const { T, OrbitControls, RoomEnvironment } = await three();
  const el = document.createElement('div'); el.className = container ? 'v3d v3dInline' : 'v3d';
  el.innerHTML = container ? `<canvas></canvas><div class="v3dHint"></div><div class="v3dTools">${tools}</div>` : `<div class="v3dBar"><b>${title}</b><span class="v3dTools">${tools}</span><button class="v3dClose" aria-label="Fermer la vue 3D">Fermer</button></div><canvas></canvas><div class="v3dHint"></div>`;
  if (container) container.append(el); else { document.body.append(el); document.body.classList.add('v3dOpen'); }
  const canvas = el.querySelector('canvas');
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { el.remove(); document.body.classList.remove('v3dOpen'); throw new Error('webgl'); }
  const low = (navigator.hardwareConcurrency || 4) <= 4 && /Android|iPhone|iPad/i.test(navigator.userAgent);
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2));
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color(bg);
  try { const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .35; pm.dispose(); } catch (e) { }
  const camera = new T.PerspectiveCamera(45, 1, 0.05, 400);
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = .08;
  const frames = [];
  let alive = true, last = performance.now();
  function size() { const w = el.clientWidth, h = el.clientHeight - (el.querySelector('.v3dBar')?.offsetHeight || 0); if (!w || !h) return; renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(el); size();
  function loop(now) {
    if (!alive) return; if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') { last = now; requestAnimationFrame(loop); return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    frames.forEach(f => f(dt, now / 1000)); if (controls.enabled) controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  const api = {
    T, el, scene, camera, renderer, controls, low,
    onFrame: f => frames.push(f),
    hint: t => { const h = el.querySelector('.v3dHint'); h.textContent = t; h.hidden = !t; },
    onClose: null,
    close() {
      if (!alive) return; alive = false; ro.disconnect();
      scene.traverse(o => { o.geometry?.dispose?.(); [].concat(o.material || []).forEach(m => { Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose?.(); }); });
      renderer.dispose(); el.remove(); document.body.classList.remove('v3dOpen'); api.onClose?.();
    }
  };
  if (!container) { el.querySelector('.v3dClose').onclick = () => api.close(); const esc = e => { if (e.key === 'Escape') { api.close(); removeEventListener('keydown', esc); } }; addEventListener('keydown', esc); }
  return api;
}

/* Clic sur un objet 3D (sans déclencher pendant un glissé) */
export function picker(v, targets, onPick, onHover) {
  const { T, camera, renderer } = v, ray = new T.Raycaster(), p = new T.Vector2();
  let down = null;
  const at = e => { const r = renderer.domElement.getBoundingClientRect(); p.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(p, camera); return ray.intersectObjects(targets(), true)[0] || null; };
  renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', e => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7; down = null; if (!moved) { const h = at(e); onPick(h, e); } });
  if (onHover) renderer.domElement.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || down) return; onHover(at(e)); });
}
