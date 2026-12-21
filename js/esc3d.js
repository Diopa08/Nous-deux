import { three, svgImage } from './v3d.js?v=50';

/* Escape games en 3D : chaque scène devient un diorama en relief.
   Le décor est au fond, chaque objet cliquable est une plaque posée plus ou moins en avant.
   On bouge la souris (ou on penche le téléphone) pour voir la profondeur. */
const KEY = 'nd-esc3d';
let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } })();
let R = null; /* moteur unique, déplacé de scène en scène */
let failed = false;

const PROPS = ['fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-anchor', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin'];
function inlineClone(svg) {
  const c = svg.cloneNode(true), a = svg.querySelectorAll('*'), b = c.querySelectorAll('*');
  a.forEach((el, i) => { if (!el.getAttribute('class') && !el.closest('[class]:not(svg)')) return; const cs = getComputedStyle(el); b[i].setAttribute('style', PROPS.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';') + ';' + (b[i].getAttribute('style') || '')); });
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  return c;
}
const ser = el => new XMLSerializer().serializeToString(el);

async function engine() {
  if (R) return R;
  const { T } = await three();
  const canvas = document.createElement('canvas'); canvas.className = 'esc3dCanvas';
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(40, 16 / 9, .1, 50);
  const C = 2.25 / Math.tan(T.MathUtils.degToRad(20));
  camera.position.set(0, 0, C);
  const world = new T.Group(); scene.add(world);
  R = { T, canvas, renderer, scene, camera, world, C, cards: [], host: null, aim: { x: 0, y: 0 }, cur: { x: 0, y: 0 }, hover: null, t0: performance.now() };
  const ray = new T.Raycaster(), p = new T.Vector2();
  const hit = e => { const r = canvas.getBoundingClientRect(); p.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(p, camera); return ray.intersectObjects(R.cards.map(c => c.mesh))[0]?.object || null; };
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(); R.aim.x = ((e.clientX - r.left) / r.width - .5) * 2; R.aim.y = ((e.clientY - r.top) / r.height - .5) * 2;
    const h = e.pointerType === 'mouse' ? hit(e) : null; R.hover = h; canvas.style.cursor = h ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerleave', () => { R.aim.x = R.aim.y = 0; R.hover = null; });
  let down = null;
  canvas.addEventListener('pointerdown', e => down = { x: e.clientX, y: e.clientY });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { down = null; return; } down = null;
    const h = hit(e); if (!h) return; const el = h.userData.el; if (!el?.isConnected) return;
    navigator.vibrate?.(14); el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  addEventListener('deviceorientation', e => { if (e.gamma == null || !R.host) return; R.aim.x = Math.max(-1, Math.min(1, e.gamma / 25)); R.aim.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30)); });
  const loop = () => {
    requestAnimationFrame(loop);
    if (!R.host?.isConnected) return;
    const t = (performance.now() - R.t0) / 1000;
    R.cur.x += (R.aim.x - R.cur.x) * .06; R.cur.y += (R.aim.y - R.cur.y) * .06;
    camera.position.set(R.cur.x * .9, -R.cur.y * .45, C); camera.lookAt(0, 0, 0);
    R.cards.forEach((c, i) => { const s = R.hover === c.mesh ? 1.06 : 1; c.mesh.scale.x += (c.s * s - c.mesh.scale.x) * .2; c.mesh.scale.y = c.mesh.scale.x; c.mesh.position.y = c.y + Math.sin(t * 1.3 + i) * .012; c.sh.position.y = c.mesh.position.y - .05; });
    renderer.render(scene, camera);
  };
  loop();
  return R;
}

function size() { if (!R?.host) return; const w = R.host.clientWidth, h = w * 450 / 800; R.renderer.setSize(w, h, false); R.canvas.style.width = w + 'px'; R.canvas.style.height = h + 'px'; R.camera.aspect = w / h; R.camera.updateProjectionMatrix(); }
const ro = new ResizeObserver(size);

async function texFrom(svgText, w, h) {
  const im = await svgImage(svgText); if (!im) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
  const t = new R.T.CanvasTexture(c); t.colorSpace = R.T.SRGBColorSpace; t.anisotropy = 4; return { t, c };
}

let building = 0;
async function mount(sceneEl) {
  const svg = sceneEl.querySelector(':scope > svg'); if (!svg) return;
  const my = ++building;
  try { await engine(); } catch (e) { failed = true; return; }
  if (my !== building || !sceneEl.isConnected) return;
  const { T, world, C } = R;
  /* décor sans les objets */
  const base = inlineClone(svg); base.setAttribute('width', 1600); base.setAttribute('height', 900);
  const eos = [...svg.querySelectorAll('.eo')];
  base.querySelectorAll('.eo').forEach(e => e.setAttribute('visibility', 'hidden'));
  const bg = await texFrom(ser(base), 1600, 900); if (!bg || my !== building || !sceneEl.isConnected) return;
  /* chaque objet sur sa plaque */
  const cards = [];
  for (let i = 0; i < eos.length; i++) {
    const el = eos[i]; let bb; try { bb = el.getBBox(); } catch (e) { continue; }
    if (bb.width < 4 || bb.height < 4) continue;
    const pad = 6, x = bb.x - pad, y = bb.y - pad, w = bb.width + pad * 2, h = bb.height + pad * 2;
    const cl = inlineClone(svg); cl.setAttribute('visibility', 'hidden'); cl.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    const sc = Math.min(4, 600 / Math.max(w, h)); cl.setAttribute('width', Math.round(w * sc)); cl.setAttribute('height', Math.round(h * sc));
    cl.querySelectorAll('.eo')[i].setAttribute('visibility', 'visible');
    const tx = await texFrom(ser(cl), Math.round(w * sc), Math.round(h * sc)); if (!tx) continue;
    cards.push({ el, x, y, w, h, tx });
  }
  if (my !== building || !sceneEl.isConnected) return;
  /* remplacer la scène 3D */
  world.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  world.clear(); R.cards = [];
  const back = new T.Mesh(new T.PlaneGeometry(8, 4.5), new T.MeshBasicMaterial({ map: bg.t })); world.add(back);
  /* murs, sol et plafond prolongent les bords du décor */
  const ctx = bg.c.getContext('2d'), avg = (sx, sy, sw, sh) => { const d = ctx.getImageData(sx, sy, sw, sh).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; return new T.Color(r / n / 255, g / n / 255, b / n / 255).convertSRGBToLinear(); };
  const D = C - .6, mk = (w, h, col, dark) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col.clone().multiplyScalar(dark), side: T.DoubleSide }));
  const floor = mk(8, D, avg(0, 860, 1600, 40), .8); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.25, D / 2); world.add(floor);
  const ceil = mk(8, D, avg(0, 0, 1600, 40), .7); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 2.25, D / 2); world.add(ceil);
  const L = mk(D, 4.5, avg(0, 0, 40, 900), .75); L.rotation.y = Math.PI / 2; L.position.set(-4, 0, D / 2); world.add(L);
  const Rr = mk(D, 4.5, avg(1560, 0, 40, 900), .75); Rr.rotation.y = -Math.PI / 2; Rr.position.set(4, 0, D / 2); world.add(Rr);
  const shadowM = new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .28, depthWrite: false });
  cards.forEach(cd => {
    const bottom = (cd.y + cd.h) / 450, z = .12 + Math.pow(Math.min(1, bottom), 2) * 1.3, k = (C - z) / C;
    const cx = (cd.x + cd.w / 2) / 800 * 8 - 4, cy = 2.25 - (cd.y + cd.h / 2) / 450 * 4.5;
    const geo = new T.PlaneGeometry(cd.w / 800 * 8, cd.h / 450 * 4.5);
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map: cd.tx.t, transparent: true, alphaTest: .05 }));
    mesh.position.set(cx * k, cy * k, z); mesh.userData.el = cd.el;
    const shm = shadowM.clone(); shm.alphaMap = null; shm.map = cd.tx.t; shm.color = new T.Color('#000');
    const sh = new T.Mesh(geo, new T.MeshBasicMaterial({ map: cd.tx.t, color: '#000', transparent: true, opacity: .3, depthWrite: false }));
    sh.position.set(cx * k + .05, cy * k - .05, z - .04);
    mesh.scale.setScalar(k); sh.scale.setScalar(k);
    world.add(sh, mesh); R.cards.push({ mesh, sh, s: k, y: cy * k });
  });
  R.host = sceneEl; sceneEl.classList.add('is3d'); sceneEl.append(R.canvas); ro.disconnect(); ro.observe(sceneEl); size();
}

function button(sceneEl) {
  if (sceneEl.querySelector('.esc3dBtn')) return;
  const b = document.createElement('button'); b.className = 'esc3dBtn'; b.type = 'button'; b.textContent = on ? 'Vue 2D' : 'Vue 3D';
  b.onclick = () => { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { } document.querySelectorAll('.escScene').forEach(s => { const x = s.querySelector('.esc3dBtn'); if (x) x.textContent = on ? 'Vue 2D' : 'Vue 3D'; if (on) { s.dataset.m3d = '1'; mount(s); } else { s.dataset.m3d = ''; s.classList.remove('is3d'); if (R) { R.canvas.remove(); R.host = null; } } }); };
  sceneEl.append(b);
}

export function initEsc3D() {
  if (!window.WebGLRenderingContext) return;
  let t = 0;
  const scan = () => {
    document.querySelectorAll('.escScene').forEach(s => { button(s); if (on && !failed && R?.host !== s && s.dataset.m3d !== '1' && s.offsetParent) { s.dataset.m3d = '1'; mount(s); } });
  };
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 60); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', () => setTimeout(scan, 100));
}
