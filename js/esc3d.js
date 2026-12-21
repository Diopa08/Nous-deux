import { three, svgImage, TEX } from './v3d.js?v=54';
import { send, listen } from './core.js?v=54';

/* =========================================================
   Tous les escape games en 3D à la première personne (format Nocturne) :
   chaque lieu devient une pièce où l'on marche dans le noir, lampe torche à la main.
   Le décor de la scène est peint sur le mur du fond, chaque objet à examiner
   se dresse dans la pièce. Examiner un objet ouvre la même énigme qu'avant.
   ========================================================= */
let R = null, failed = false, building = 0;
const PROPS = ['fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-anchor', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin'];
function inlineClone(svg) {
  const c = svg.cloneNode(true), a = svg.querySelectorAll('*'), b = c.querySelectorAll('*');
  a.forEach((el, i) => { if (!el.getAttribute('class') && !el.closest('[class]:not(svg)')) return; const cs = getComputedStyle(el); b[i].setAttribute('style', PROPS.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';') + ';' + (b[i].getAttribute('style') || '')); });
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); return c;
}
const ser = el => new XMLSerializer().serializeToString(el);
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
const modalUp = () => [...document.querySelectorAll('.escModal')].some(m => !m.hidden);
const RW = 8, RD = 8, RH = 3.4, MW = 7.6, MH = MW * 450 / 800;

async function engine() {
  if (R) return R;
  const { T } = await three();
  const canvas = document.createElement('canvas'); canvas.className = 'esc3dCanvas'; canvas.tabIndex = 0;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
  const scene = new T.Scene(); scene.background = new T.Color('#000'); scene.fog = new T.FogExp2('#000', .07);
  const camera = new T.PerspectiveCamera(68, 16 / 9, .05, 60); camera.rotation.order = 'YXZ';
  const world = new T.Group(); scene.add(world);
  const M = o => new T.MeshStandardMaterial(o);
  const floorM = M({ map: TEX.wood(T, '#4a3220'), roughness: .75 }); floorM.map.repeat.set(4, 4);
  const wallM = M({ map: TEX.plaster(T, '#3a352f'), roughness: .95 }); wallM.map.repeat.set(3, 1.5);
  const ceilM = M({ color: '#1c1916', roughness: 1 });
  const plane = (w, h, m, x, y, z, rx, ry) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); o.receiveShadow = true; scene.add(o); return o; };
  plane(RW, RD, floorM, 0, 0, 0, -Math.PI / 2); plane(RW, RD, ceilM, 0, RH, 0, Math.PI / 2);
  plane(RD, RH, wallM, -RW / 2, RH / 2, 0, 0, Math.PI / 2); plane(RD, RH, wallM, RW / 2, RH / 2, 0, 0, -Math.PI / 2); plane(RW, RH, wallM, 0, RH / 2, RD / 2, 0, Math.PI); plane(RW, RH, wallM, 0, RH / 2, -RD / 2 - .01);
  const amb = new T.HemisphereLight('#6a7aa0', '#100c08', .22); scene.add(amb);
  const lamp = new T.SpotLight('#fff1d6', 26, 14, .5, .45, 1.5); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0005; scene.add(lamp, lamp.target);
  const pLamp = new T.SpotLight('#cfe0ff', 0, 12, .42, .5, 1.6); scene.add(pLamp, pLamp.target);
  const pOrb = new T.Mesh(new T.SphereGeometry(.11, 16, 12), new T.MeshBasicMaterial({ color: '#9fc0ff' })); pOrb.visible = false; scene.add(pOrb);
  const ghost = new T.Group(); { const m = new T.MeshBasicMaterial({ color: '#020203' }); const b = new T.Mesh(new T.CylinderGeometry(.18, .3, 1.6, 12), m); b.position.y = .8; ghost.add(b); const h = new T.Mesh(new T.SphereGeometry(.15, 12, 10), m); h.position.y = 1.72; ghost.add(h); [-.055, .055].forEach(dx => { const e = new T.Mesh(new T.SphereGeometry(.016, 8, 6), new T.MeshBasicMaterial({ color: '#ff2222' })); e.position.set(dx, 1.75, .13); ghost.add(e); }); } ghost.visible = false; scene.add(ghost);
  R = { T, canvas, renderer, scene, camera, world, lamp, amb, pLamp, pOrb, ghost, host: null, key: '', cards: [], walls: [], P: { x: 0, z: 3, yaw: 0, pitch: 0 }, keys: {}, lampOn: true, A: null, sound: true, flickT: 0, ghostT: 0, nextAmb: 0, peer: null, lastSend: 0, joy: null };
  let look = null;
  canvas.addEventListener('pointerdown', e => { look = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; canvas.setPointerCapture(e.pointerId); startAudio(); });
  canvas.addEventListener('pointermove', e => { if (!look || e.pointerId !== look.id) return; R.P.yaw -= (e.clientX - look.x) * .0045; R.P.pitch = Math.max(-1.2, Math.min(1.2, R.P.pitch - (e.clientY - look.y) * .0038)); look.x = e.clientX; look.y = e.clientY; });
  canvas.addEventListener('pointerup', e => { const l = look; look = null; if (l && Math.hypot(e.clientX - l.x0, e.clientY - l.y0) < 6 && performance.now() - l.t < 350) tapPick(e); });
  canvas.addEventListener('pointercancel', () => look = null);
  const kd = e => {
    if (!R.host?.isConnected || !R.host.offsetParent || typing() || modalUp()) return; const r = R.host.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
    const k = { KeyW: 'f', KeyZ: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyQ: 'l', ArrowLeft: 'tl', KeyD: 'r', ArrowRight: 'tr' }[e.code];
    if (k) { R.keys[k] = e.type === 'keydown'; e.preventDefault(); startAudio(); }
    if (e.type === 'keydown' && e.code === 'KeyE') { e.preventDefault(); examine(); }
    if (e.type === 'keydown' && e.code === 'KeyF') toggleLamp();
  };
  addEventListener('keydown', kd); addEventListener('keyup', kd);
  addEventListener('deviceorientation', e => { if (e.alpha == null || !R.host?.isConnected || !R.gyroOn) return; if (R.g0 == null) R.g0 = e.alpha; let da = e.alpha - R.g0; if (da > 180) da -= 360; if (da < -180) da += 360; R.P.yaw += da * Math.PI / 180; R.g0 = e.alpha; });
  listen('esc-fp', p => { R.peer = { ...p, at: performance.now() }; });
  let last = performance.now();
  const ray = new T.Raycaster(), center = new T.Vector2(0, 0);
  const loop = now => {
    requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!R.host?.isConnected || !R.host.offsetParent) return;
    const P = R.P, K = R.keys, busy = modalUp();
    let f = 0, s = 0;
    if (!busy) {
      f = (K.f ? 1 : 0) - (K.b ? 1 : 0); s = (K.r ? 1 : 0) - (K.l ? 1 : 0); if (R.joy) { f = -R.joy.dy; s = R.joy.dx; }
      if (K.tl) P.yaw += dt * 1.8; if (K.tr) P.yaw -= dt * 1.8;
      if (f || s) { const sp = 1.8 * dt, dx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * sp, dz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * sp; if (!hit(P.x + dx, P.z)) P.x += dx; if (!hit(P.x, P.z + dz)) P.z += dz; }
    }
    camera.position.set(P.x, 1.6 + (f || s ? Math.sin(now / 110) * .022 : 0), P.z); camera.rotation.set(P.pitch, P.yaw, 0);
    const fwd = new T.Vector3(0, 0, -1).applyEuler(camera.rotation);
    lamp.position.copy(camera.position).add(new T.Vector3(.15, -.15, 0).applyEuler(camera.rotation)); lamp.target.position.copy(camera.position).add(fwd);
    let li = R.lampOn ? 26 : 0; if (now < R.flickT) li *= Math.random() < .5 ? 0 : Math.random(); lamp.intensity = li;
    if (ghost.visible && now > R.ghostT) ghost.visible = false;
    ray.setFromCamera(center, camera); ray.far = 3.4;
    const h = ray.intersectObjects(R.cards.map(c => c.mesh))[0]; R.aim = h ? h.object.userData : null;
    R.cards.forEach(c => { const on = R.aim === c.mesh.userData; c.glow.material.opacity += ((on ? .55 : 0) - c.glow.material.opacity) * .2; });
    const act = R.host.querySelector('.fpAct'); if (act) { act.hidden = !R.aim || busy; if (R.aim) act.textContent = 'Examiner : ' + (R.aim.label || 'objet'); }
    if (R.A && R.sound && now > R.nextAmb) { R.nextAmb = now + 20000 + Math.random() * 40000; const r = Math.random(); r < .3 ? R.A.creak() : r < .55 ? R.A.whisper() : r < .75 ? (R.flickT = now + 900, R.A.thud()) : r < .9 ? R.A.knock(3) : scare(); }
    const pe = R.peer; if (pe && now - pe.at < 4000 && pe.k === R.key) { pOrb.visible = true; pOrb.position.set(pe.x, 1.5, pe.z); pLamp.intensity = pe.l ? 18 : 0; pLamp.position.set(pe.x, 1.6, pe.z); pLamp.target.position.set(pe.x - Math.sin(pe.yaw) * Math.cos(pe.pitch), 1.6 + Math.sin(pe.pitch), pe.z - Math.cos(pe.yaw) * Math.cos(pe.pitch)); } else { pOrb.visible = false; pLamp.intensity = 0; }
    if (now - R.lastSend > 160 && R.key) { R.lastSend = now; send('esc-fp', { k: R.key, x: +P.x.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3), l: R.lampOn ? 1 : 0 }); }
    renderer.render(scene, camera);
  };
  requestAnimationFrame(loop);
  return R;
}
const hit = (x, z) => x < -RW / 2 + .3 || x > RW / 2 - .3 || z < -RD / 2 + .3 || z > RD / 2 - .3 || R.walls.some(w => x > w[0] - .25 && x < w[1] + .25 && z > w[2] - .25 && z < w[3] + .25);
async function startAudio() {
  if (R.A || !R.sound || R.loadingA) return; R.loadingA = true;
  try { const m = await import('./nuit.js?v=54'); R.A = m.makeAudio(); R.A?.ac.resume(); R.A?.tense(.15); R.nextAmb = performance.now() + 25000; } catch (e) { }
  try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(r => R.gyroOn = r === 'granted').catch(() => { }); else R.gyroOn = /Android|iPhone|iPad/i.test(navigator.userAgent); } catch (e) { }
}
function scare() {
  const P = R.P; R.ghost.position.set(P.x - Math.sin(P.yaw) * 2.6, 0, P.z - Math.cos(P.yaw) * 2.6); R.ghost.lookAt(P.x, 0, P.z); R.ghost.visible = true; R.ghostT = performance.now() + 650; R.flickT = performance.now() + 1200;
  if (R.sound) R.A?.sting(); navigator.vibrate?.([160, 60, 220]);
}
function toggleLamp() { R.lampOn = !R.lampOn; R.host?.querySelector('[data-fplamp]')?.classList.toggle('on', R.lampOn); }
function examine() {
  const a = R?.aim; if (!a?.el?.isConnected) return;
  navigator.vibrate?.(14); if (R.sound) R.A?.note(180, .08, .3);
  a.el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}
function tapPick(e) {
  const { T, camera, canvas } = R, r = canvas.getBoundingClientRect(), ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera); ray.far = 3.6;
  const h = ray.intersectObjects(R.cards.map(c => c.mesh))[0]; if (h) { R.aim = h.object.userData; examine(); }
}
function size() { if (!R?.host) return; const full = R.host.classList.contains('sapinFull'), w = R.host.clientWidth; const h = full ? R.host.clientHeight : Math.round(Math.max(320, Math.min(innerHeight * .72, w * 10 / 16))); if (!full) R.host.style.height = h + 'px'; else R.host.style.height = ''; R.renderer.setSize(w, h, false); R.canvas.style.width = w + 'px'; R.canvas.style.height = h + 'px'; R.camera.aspect = w / h; R.camera.updateProjectionMatrix(); }
const ro = new ResizeObserver(() => size());
async function texFrom(svgText, w, h) {
  const im = await svgImage(svgText); if (!im) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h);
  const t = new R.T.CanvasTexture(c); t.colorSpace = R.T.SRGBColorSpace; t.anisotropy = 4; return { t, c };
}

async function mount(sceneEl) {
  const svg = sceneEl.querySelector(':scope > svg'); if (!svg) return;
  const my = ++building;
  try { await engine(); } catch (e) { failed = true; return; }
  if (my !== building || !sceneEl.isConnected) return;
  const { T, world } = R, label = svg.getAttribute('aria-label') || '';
  const base = inlineClone(svg); base.setAttribute('width', 1600); base.setAttribute('height', 900);
  const eos = [...svg.querySelectorAll('.eo')];
  base.querySelectorAll('.eo').forEach(e => e.setAttribute('visibility', 'hidden'));
  const bg = await texFrom(ser(base), 1600, 900); if (!bg || my !== building || !sceneEl.isConnected) return;
  const cards = [];
  for (let i = 0; i < eos.length; i++) {
    const el = eos[i]; let bb; try { bb = el.getBBox(); } catch (e) { continue; }
    if (bb.width < 4 || bb.height < 4) continue;
    const pad = 6, x = bb.x - pad, y = bb.y - pad, w = bb.width + pad * 2, h = bb.height + pad * 2;
    const cl = inlineClone(svg); cl.setAttribute('visibility', 'hidden'); cl.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    const sc = Math.min(4, 600 / Math.max(w, h)); cl.setAttribute('width', Math.round(w * sc)); cl.setAttribute('height', Math.round(h * sc));
    cl.querySelectorAll('.eo')[i].setAttribute('visibility', 'visible');
    const tx = await texFrom(ser(cl), Math.round(w * sc), Math.round(h * sc)); if (!tx) continue;
    cards.push({ el, x, y, w, h, tx, label: el.getAttribute('aria-label') || '' });
  }
  if (my !== building || !sceneEl.isConnected) return;
  world.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
  world.clear(); R.cards = []; R.walls = [];
  const mural = new T.Mesh(new T.PlaneGeometry(MW, MH), new T.MeshStandardMaterial({ map: bg.t, roughness: .9, emissive: '#ffffff', emissiveMap: bg.t, emissiveIntensity: .07 }));
  mural.position.set(0, .15 + MH / 2, -RD / 2 + .02); mural.receiveShadow = true; world.add(mural);
  const frameM = new T.MeshStandardMaterial({ color: '#2a1d12', roughness: .6 });
  [[MW + .2, .1, 0, MH / 2 + .05], [MW + .2, .1, 0, -MH / 2 - .05], [.1, MH + .2, MW / 2 + .05, 0], [.1, MH + .2, -MW / 2 - .05, 0]].forEach(([w, h, x, y]) => { const f = new T.Mesh(new T.BoxGeometry(w, h, .06), frameM); f.position.set(x, .15 + MH / 2 + y, -RD / 2 + .04); world.add(f); });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffe7a8'); g.addColorStop(1, '#ffe7a800'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  cards.forEach(cd => {
    const s = MW / 800, wm = cd.w * s * 1.05, hm = cd.h * s * 1.05, bottom = Math.min(1, (cd.y + cd.h) / 450);
    const depth = .6 + Math.pow(bottom, 1.6) * 4.2, z = -RD / 2 + depth;
    const xm = Math.max(-RW / 2 + .5, Math.min(RW / 2 - .5, ((cd.x + cd.w / 2) / 800 - .5) * MW * (1 + depth * .08)));
    const onFloor = bottom > .62, ym = onFloor ? hm / 2 + .02 : .15 + MH - (cd.y + cd.h / 2) * s;
    const mat = new T.MeshStandardMaterial({ map: cd.tx.t, transparent: true, alphaTest: .08, side: T.DoubleSide, roughness: .7, emissive: '#ffffff', emissiveMap: cd.tx.t, emissiveIntensity: .1 });
    const mesh = new T.Mesh(new T.PlaneGeometry(wm, hm), mat); mesh.position.set(xm, ym, z); mesh.castShadow = true; mesh.userData = { el: cd.el, label: cd.label };
    const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); glow.scale.set(wm * 1.5 + .3, hm * 1.5 + .3, 1); glow.position.set(xm, ym, z - .02);
    world.add(glow, mesh);
    if (onFloor) { const sh = new T.Mesh(new T.CircleGeometry(Math.max(wm, .3) * .55, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .45, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(xm, .005, z + .05); world.add(sh); R.walls.push([xm - wm / 2, xm + wm / 2, z - .08, z + .08]); }
    R.cards.push({ mesh, glow });
  });
  const candle = new T.PointLight('#ff9a3c', 2.2, 7, 2); candle.position.set(-MW / 2 + .4, .6, -RD / 2 + .6); world.add(candle);
  const fl = new T.Mesh(new T.SphereGeometry(.02, 8, 6), new T.MeshBasicMaterial({ color: '#ffcc66' })); fl.position.copy(candle.position); fl.scale.y = 1.8; world.add(fl);
  if (R.key !== label) { R.key = label; R.P.x = 0; R.P.z = RD / 2 - 1.2; R.P.yaw = 0; R.P.pitch = -.05; R.flickT = performance.now() + 600; if (R.A && R.sound) R.A.creak(); }
  R.host = sceneEl; sceneEl.classList.add('is3d', 'isFP'); sceneEl.append(R.canvas); hud(sceneEl);
  ro.disconnect(); ro.observe(sceneEl); size();
}

function hud(sceneEl) {
  if (sceneEl.querySelector('.fpHud')) return;
  const h = document.createElement('div'); h.className = 'fpHud';
  h.innerHTML = `<div class="nuitCross"></div><button class="fpAct" hidden></button><div class="nuitJoy fpJoy"><i></i></div><div class="fpTools"><button data-fplamp class="${R.lampOn ? 'on' : ''}">Lampe</button><button data-fpsnd class="${R.sound ? 'on' : ''}">Son</button><button data-fpfull>Plein écran</button></div><div class="fpHelp">Glisse pour regarder · flèches, ZQSD ou joystick pour marcher · touche un objet ou E pour l'examiner</div>`;
  sceneEl.append(h);
  h.querySelector('.fpAct').onclick = () => examine();
  h.querySelector('[data-fplamp]').onclick = () => toggleLamp();
  h.querySelector('[data-fpsnd]').onclick = e => { R.sound = !R.sound; e.target.classList.toggle('on', R.sound); if (R.A) R.A.master.gain.value = R.sound ? .9 : 0; };
  h.querySelector('[data-fpfull]').onclick = e => { const on = sceneEl.classList.toggle('sapinFull'); e.target.textContent = on ? 'Réduire' : 'Plein écran'; size(); };
  const j = h.querySelector('.fpJoy');
  j.addEventListener('pointerdown', e => { e.preventDefault(); startAudio(); const r = j.getBoundingClientRect(); R.joy = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, dx: 0, dy: 0 }; j.setPointerCapture(e.pointerId); });
  j.addEventListener('pointermove', e => { if (!R.joy) return; let dx = (e.clientX - R.joy.cx) / 45, dy = (e.clientY - R.joy.cy) / 45; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } R.joy.dx = dx; R.joy.dy = dy; j.querySelector('i').style.transform = `translate(${dx * 30}px,${dy * 30}px)`; });
  const end = () => { R.joy = null; j.querySelector('i').style.transform = ''; }; j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
  setTimeout(() => h.querySelector('.fpHelp')?.classList.add('off'), 9000);
}

export function initEsc3D() {
  if (!window.WebGLRenderingContext) return;
  let t = 0;
  document.body.classList.add('fp3d');
  const scan = () => document.querySelectorAll('.escScene').forEach(s => {
    if (failed || R?.host === s || s.dataset.m3d === '1' || !s.offsetParent) return;
    s.dataset.m3d = '1';
    if (R) { R.host = s; s.classList.add('is3d', 'isFP'); s.append(R.canvas); hud(s); ro.disconnect(); ro.observe(s); size(); }
    mount(s);
  });
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 60); }).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', () => setTimeout(scan, 100));
}
