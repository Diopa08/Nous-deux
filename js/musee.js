import { st, $, toast, saveGame, onGame, listen, send, partner, partnerName, signedUrls, onTable } from './core.js?v=57';
import { viewer, TEX } from './v3d.js?v=57';

/* =========================================================
   Notre musée : une galerie en 3D avec toutes vos photos souvenirs.
   Chacun a son personnage, vous vous promenez ensemble, vous vous voyez,
   vous pouvez vous asseoir côte à côte devant le grand écran, danser, vous écrire.
   ========================================================= */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SKIN = ['#f1d2b6', '#e0b08a', '#c68c63', '#8d5a3a', '#5c3a24'];
const HAIRC = ['#1b1410', '#4a2c18', '#8a5a2b', '#d9b26a', '#7a1f2b'];
const TOPS = ['#b3233b', '#2d6cdf', '#2a9d8f', '#f2b705', '#f4f1ec', '#1f1f24', '#8e5bd6'];
const BOTS = ['#1f2a44', '#2b2b2f', '#5a3b22', '#d8cfc0'];
const STYLES = [['long', 'Cheveux longs'], ['court', 'Cheveux courts'], ['afro', 'Afro'], ['tresses', 'Tresses'], ['chignon', 'Chignon']];
const lookKey = id => 'avatar-' + id;
const defLook = mine => mine ? { skin: SKIN[3], hair: HAIRC[0], style: 'long', top: TOPS[0], bot: BOTS[0] } : { skin: SKIN[3], hair: HAIRC[0], style: 'court', top: TOPS[1], bot: BOTS[1] };
const lookOf = id => ({ ...defLook(id === st.me), ...(st.games[lookKey(id)] || {}) });
const myName = () => (st.members.find(m => m.user_id === st.me) || {}).display_name || 'Moi';

/* ---------- personnage ---------- */
function makeAvatar(T, look, name) {
  const M = c => new T.MeshStandardMaterial({ color: c, roughness: .75 });
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const skin = M(look.skin), hairM = M(look.hair), top = M(look.top), bot = M(look.bot), shoe = M('#1a1412');
  const cap = (r, l, m) => { const o = new T.Mesh(new T.CapsuleGeometry(r, l, 6, 12), m); o.castShadow = true; return o; };
  const legs = [-1, 1].map(s => { const p = new T.Group(); p.position.set(s * .1, .92, 0); const l = cap(.075, .62, bot); l.position.y = -.38; p.add(l); const f = new T.Mesh(new T.BoxGeometry(.12, .08, .24), shoe); f.position.set(0, -.84, .05); p.add(f); body.add(p); return p; });
  const torso = cap(.19, .42, top); torso.position.y = 1.25; torso.scale.z = .75; body.add(torso);
  const arms = [-1, 1].map(s => { const p = new T.Group(); p.position.set(s * .25, 1.5, 0); const a = cap(.06, .5, top); a.position.y = -.3; p.add(a); const h = new T.Mesh(new T.SphereGeometry(.065, 10, 8), skin); h.position.y = -.62; p.add(h); body.add(p); return p; });
  const neck = new T.Mesh(new T.CylinderGeometry(.06, .07, .1, 10), skin); neck.position.y = 1.62; body.add(neck);
  const head = new T.Group(); head.position.y = 1.82; body.add(head);
  const hd = new T.Mesh(new T.SphereGeometry(.16, 20, 16), skin); hd.scale.set(1, 1.1, 1); hd.castShadow = true; head.add(hd);
  [-.055, .055].forEach(x => { const e = new T.Mesh(new T.SphereGeometry(.018, 8, 6), M('#1a1210')); e.position.set(x, .02, .145); head.add(e); });
  const mouth = new T.Mesh(new T.TorusGeometry(.03, .006, 4, 10, Math.PI), M('#8a3a3a')); mouth.position.set(0, -.06, .148); mouth.rotation.z = Math.PI; head.add(mouth);
  const H = new T.Group(); head.add(H);
  const cap2 = new T.Mesh(new T.SphereGeometry(.172, 20, 14, 0, Math.PI * 2, 0, Math.PI * .55), hairM); cap2.position.y = .02; cap2.rotation.x = -.25; H.add(cap2);
  if (look.style === 'long') { const b = new T.Mesh(new T.BoxGeometry(.32, .5, .12), hairM); b.position.set(0, -.2, -.1); H.add(b); [-1, 1].forEach(s => { const sd = new T.Mesh(new T.BoxGeometry(.06, .38, .14), hairM); sd.position.set(s * .15, -.12, 0); H.add(sd); }); }
  if (look.style === 'afro') { const a = new T.Mesh(new T.SphereGeometry(.26, 18, 14), hairM); a.position.set(0, .07, -.04); H.add(a); cap2.visible = false; }
  if (look.style === 'tresses') { for (let i = 0; i < 9; i++) { const a = -1 + i * .25, t = cap(.022, .42, hairM); t.position.set(Math.sin(a) * .16, -.18, -Math.cos(a) * .12 - .02); H.add(t); } }
  if (look.style === 'chignon') { const b = new T.Mesh(new T.SphereGeometry(.09, 14, 10), hairM); b.position.set(0, .14, -.13); H.add(b); }
  /* étiquette du prénom + bulle */
  const label = (txt, bg, fg, w = 512) => { const c = document.createElement('canvas'); c.width = w; c.height = 128; const x = c.getContext('2d'); x.font = '600 46px system-ui,sans-serif'; const tw = Math.min(w - 30, x.measureText(txt).width + 50); x.fillStyle = bg; x.beginPath(); if (x.roundRect) x.roundRect((w - tw) / 2, 22, tw, 80, 40); else x.rect((w - tw) / 2, 22, tw, 80); x.fill(); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.2 * w / 512, .3, 1); s.renderOrder = 5; return s; };
  const tag = label(name, '#0b0d1acc', '#fff'); tag.position.y = 2.28; g.add(tag);
  let bubble = null;
  const api = {
    g, body, anim: 'idle', t: 0,
    say(txt) { if (bubble) { g.remove(bubble); bubble.material.map.dispose(); } if (!txt) { bubble = null; return; } bubble = label(txt.slice(0, 40), '#ffffff', '#1a1a1a', 1024); bubble.scale.set(2.4, .3, 1); bubble.position.y = 2.65; g.add(bubble); clearTimeout(api.bt); api.bt = setTimeout(() => api.say(''), 7000); },
    update(dt, moving, a = 'idle') {
      api.t += dt; const t = api.t;
      body.position.y = 0; body.rotation.set(0, 0, 0); legs.forEach(l => l.rotation.set(0, 0, 0)); arms.forEach(r => r.rotation.set(0, 0, 0)); head.rotation.set(0, 0, 0);
      if (a === 'sit') { body.position.y = -.42; legs.forEach(l => l.rotation.x = -1.5); arms.forEach(r => r.rotation.x = -.35); return; }
      if (moving) { const s = Math.sin(t * 9); legs[0].rotation.x = s * .6; legs[1].rotation.x = -s * .6; arms[0].rotation.x = -s * .5; arms[1].rotation.x = s * .5; body.position.y = Math.abs(Math.cos(t * 9)) * .04; return; }
      if (a === 'wave') { arms[1].rotation.z = 2.6; arms[1].rotation.x = Math.sin(t * 8) * .3; head.rotation.z = .1; return; }
      if (a === 'dance') { const s = Math.sin(t * 6); body.rotation.y = s * .4; body.position.y = Math.abs(Math.sin(t * 12)) * .08; arms[0].rotation.z = -1.2 - s * .6; arms[1].rotation.z = 1.2 - s * .6; legs[0].rotation.x = s * .35; legs[1].rotation.x = -s * .35; head.rotation.z = s * .15; return; }
      if (a === 'hug') { arms.forEach((r, i) => { r.rotation.x = -1.3; r.rotation.z = i ? -.5 : .5; }); return; }
      torso.scale.y = 1 + Math.sin(t * 2) * .012;
    },
  };
  return api;
}

/* ---------- le musée ---------- */
export async function openMusee(opts = {}) {
  const rows = (st.rows.memories || []).filter(m => !/\/t-[^/]+$/.test(m.path || '')).slice(0, 60);
  let v;
  try { v = await viewer({ title: 'Notre musée', bg: '#d9d4cc', tools: '<button data-cam>Vue</button><button data-wave>Coucou</button><button data-dance>Danser</button><button data-hug>Câlin</button>' }); }
  catch (e) { toast('La 3D n\'est pas disponible sur cet appareil.'); return; }
  const { T, scene, camera, controls, renderer } = v;
  controls.enabled = false; scene.fog = new T.Fog('#d9d4cc', 18, 60); renderer.toneMappingExposure = 1.1;
  const N = rows.length, W = 10, L = Math.max(18, Math.ceil(N / 2) * 3.4 + 10), H = 4.2;
  const M = o => new T.MeshStandardMaterial(o);
  const floor = new T.Mesh(new T.PlaneGeometry(W, L), M({ map: TEX.tile(T, '#ecebe7', '#dcdad4'), roughness: .25, metalness: .05 })); floor.material.map.repeat.set(W / 2, L / 2); floor.rotation.x = -Math.PI / 2; floor.position.z = -L / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = M({ color: '#f4f2ee', roughness: .9 });
  const wall = (w, x, z, ry) => { const o = new T.Mesh(new T.PlaneGeometry(w, H), wallM); o.position.set(x, H / 2, z); o.rotation.y = ry; o.receiveShadow = true; scene.add(o); };
  wall(L, -W / 2, -L / 2, Math.PI / 2); wall(L, W / 2, -L / 2, -Math.PI / 2); wall(W, 0, -L, 0); wall(W, 0, 0, Math.PI);
  const ceil = new T.Mesh(new T.PlaneGeometry(W, L), M({ color: '#2a2a2e' })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, -L / 2); scene.add(ceil);
  for (let z = -2; z > -L; z -= 3.4) [-3, 3].forEach(x => { const r = new T.Mesh(new T.BoxGeometry(.08, .06, 1.2), M({ color: '#111' })); r.position.set(x, H - .05, z); scene.add(r); });
  /* lumières */
  scene.add(new T.HemisphereLight('#ffffff', '#b8b0a4', 1.4));
  const sun = new T.DirectionalLight('#fff4e6', 1.2); sun.position.set(3, 10, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -8; sun.shadow.camera.right = 8; sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8; sun.shadow.bias = -.0004; scene.add(sun, sun.target);
  /* panneau d'accueil */
  const S = st.settings || {}, since = S.together ? new Date(S.together).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#f4f2ee'; x.fillRect(0, 0, 1024, 512); x.fillStyle = '#1a1a1a'; x.textAlign = 'center'; x.font = '600 84px Georgia,serif'; x.fillText('Le musée de', 512, 170); x.fillText(`${myName()} & ${partnerName()}`.slice(0, 26), 512, 280); x.font = 'italic 44px Georgia,serif'; x.fillStyle = '#7a1f2b'; if (since) x.fillText('ensemble depuis le ' + since, 512, 380); x.font = '32px system-ui'; x.fillStyle = '#777'; x.fillText(N ? N + ' souvenirs exposés' : 'Ajoutez des photos dans Souvenirs pour remplir le musée', 512, 450); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const p = new T.Mesh(new T.PlaneGeometry(4, 2), new T.MeshBasicMaterial({ map: t })); p.position.set(0, 2.3, -.02); p.rotation.y = Math.PI; scene.add(p); }
  /* cadres */
  const urls = N ? await signedUrls(rows.map(r => r.path)) : {};
  const loader = new T.TextureLoader(); loader.setCrossOrigin('anonymous');
  const frames = [], frameM = M({ color: '#141414', roughness: .4 }), texs = [];
  const capTex = (cap, date) => { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 160); x.fillStyle = '#1a1a1a'; x.font = '600 34px Georgia,serif'; x.textAlign = 'center'; x.fillText((cap || 'Souvenir').slice(0, 26), 256, 66); x.font = '26px system-ui'; x.fillStyle = '#777'; x.fillText(date, 256, 116); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
  rows.forEach((r, i) => {
    const side = i % 2 ? 1 : -1, z = -5 - Math.floor(i / 2) * 3.4, x = side * (W / 2 - .03);
    const g = new T.Group(); g.position.set(x, 2.05, z); g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(g);
    const fr = new T.Mesh(new T.BoxGeometry(1.7, 1.3, .06), frameM); fr.castShadow = true; g.add(fr);
    const mat = new T.MeshBasicMaterial({ color: '#ddd' }); const pic = new T.Mesh(new T.PlaneGeometry(1.5, 1.1), mat); pic.position.z = .035; g.add(pic);
    const date = new Date(r.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const cp = new T.Mesh(new T.PlaneGeometry(.75, .235), new T.MeshBasicMaterial({ map: capTex(r.caption, date) })); cp.position.set(0, -.95, .01); g.add(cp);
    const spot = new T.SpotLight('#fff1dc', 0, 5, .55, .6, 1.2); spot.position.set(x - side * 1.2, H - .2, z); spot.target.position.set(x, 2, z); if (i < 14) { spot.intensity = 18; scene.add(spot, spot.target); }
    const url = urls[r.path];
    if (url) loader.load(url, t => { t.colorSpace = T.SRGBColorSpace; texs.push(t); mat.map = t; mat.color.set('#fff'); mat.needsUpdate = true; const ar = t.image.width / t.image.height, w = ar >= 1.36 ? 1.5 : 1.1 * ar, h = ar >= 1.36 ? 1.5 / ar : 1.1; pic.scale.set(w / 1.5, h / 1.1, 1); fr.scale.set((w + .2) / 1.7, (h + .2) / 1.3, 1); });
    frames.push({ g, r, url, date, pos: new T.Vector3(x - side * 1.6, 0, z) });
  });
  /* grand écran au fond + banc */
  const scr = new T.Mesh(new T.PlaneGeometry(5, 2.8), new T.MeshBasicMaterial({ color: '#222' })); scr.position.set(0, 2.2, -L + .05); scene.add(scr);
  const scrF = new T.Mesh(new T.BoxGeometry(5.2, 3, .08), frameM); scrF.position.set(0, 2.2, -L + .02); scene.add(scrF);
  let slide = 0; const nextSlide = () => { const ts = texs.filter(Boolean); if (!ts.length) return; scr.material.map = ts[slide++ % ts.length]; scr.material.color.set('#fff'); scr.material.needsUpdate = true; };
  const slideT = setInterval(nextSlide, 6000); setTimeout(nextSlide, 2500);
  const benches = [];
  const bench = (x, z, ry) => { const b = new T.Group(); const seat = new T.Mesh(new T.BoxGeometry(2, .08, .5), M({ map: TEX.wood(T, '#c9a77a'), roughness: .6 })); seat.position.y = .46; b.add(seat); [-.85, .85].forEach(dx => { const l = new T.Mesh(new T.BoxGeometry(.06, .46, .45), M({ color: '#222' })); l.position.set(dx, .23, 0); b.add(l); }); b.position.set(x, 0, z); b.rotation.y = ry; b.traverse(o => o.castShadow = true); scene.add(b); benches.push({ x, z, ry }); };
  bench(0, -L + 4, 0);
  for (let z = -9; z > -L + 7; z -= 10.2) bench(0, z, 0);
  /* plantes */
  const plant = (x, z) => { const p = new T.Mesh(new T.CylinderGeometry(.25, .2, .5, 16), M({ color: '#f4f2ee' })); p.position.set(x, .25, z); scene.add(p); const f = new T.Mesh(new T.SphereGeometry(.45, 14, 10), M({ color: '#4f7f3a' })); f.position.set(x, .95, z); f.scale.y = 1.3; f.castShadow = true; scene.add(f); };
  plant(-4.3, -.8); plant(4.3, -.8); plant(-4.3, -L + .8); plant(4.3, -L + .8);

  /* ---------- personnages ---------- */
  let me = makeAvatar(T, lookOf(st.me), myName()); scene.add(me.g);
  const pid = partner()?.user_id; let other = null;
  const P = { x: 0, z: -6, rot: Math.PI, anim: 'idle', sit: null };
  me.g.position.set(P.x, 0, P.z);
  let camYaw = 0, camPitch = .38, camDist = 5, firstPerson = false;
  const keys = {}; let joy = null;
  const kd = e => { if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) return; const k = { KeyW: 'f', KeyZ: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyQ: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }[e.code]; if (k) { keys[k] = e.type === 'keydown'; e.preventDefault(); } if (e.type === 'keydown' && e.code === 'KeyE') act(); };
  addEventListener('keydown', kd); addEventListener('keyup', kd);
  const cv = renderer.domElement; let look = null;
  cv.addEventListener('pointerdown', e => { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!look || look.id !== e.pointerId) return; camYaw -= (e.clientX - look.x) * .006; camPitch = Math.max(-.2, Math.min(1.1, camPitch + (e.clientY - look.y) * .004)); look.x = e.clientX; look.y = e.clientY; });
  cv.addEventListener('pointerup', () => look = null); cv.addEventListener('pointercancel', () => look = null);
  cv.addEventListener('wheel', e => { camDist = Math.max(2, Math.min(9, camDist + e.deltaY * .004)); }, { passive: true });
  /* interface */
  const hud = document.createElement('div'); hud.className = 'museeHud';
  hud.innerHTML = `<div class="nuitJoy fpJoy" data-joy><i></i></div><button class="fpAct" data-act hidden></button><form class="museeSay" data-say><input maxlength="40" placeholder="Écrire un message…" aria-label="Message"><button>Envoyer</button></form><div class="museeView" data-view hidden><div class="museeViewBox"><button class="nuitX" data-x>Fermer</button><img alt=""><p></p></div></div>`;
  v.el.append(hud);
  const jEl = hud.querySelector('[data-joy]');
  jEl.addEventListener('pointerdown', e => { e.preventDefault(); const r = jEl.getBoundingClientRect(); joy = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, dx: 0, dy: 0 }; jEl.setPointerCapture(e.pointerId); });
  jEl.addEventListener('pointermove', e => { if (!joy) return; let dx = (e.clientX - joy.cx) / 45, dy = (e.clientY - joy.cy) / 45; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.dx = dx; joy.dy = dy; jEl.querySelector('i').style.transform = `translate(${dx * 30}px,${dy * 30}px)`; });
  const jEnd = () => { joy = null; jEl.querySelector('i').style.transform = ''; }; jEl.addEventListener('pointerup', jEnd); jEl.addEventListener('pointercancel', jEnd);
  hud.querySelector('[data-say]').onsubmit = e => { e.preventDefault(); const i = e.target.querySelector('input'), t = i.value.trim(); if (!t) return; me.say(t); bubbleOut = t; i.value = ''; i.blur(); sendNow(); };
  hud.querySelector('[data-x]').onclick = () => hud.querySelector('[data-view]').hidden = true;
  let bubbleOut = '', emoteT = 0;
  const emote = a => { if (P.sit) return; P.anim = P.anim === a ? 'idle' : a; emoteT = a === 'wave' ? performance.now() + 2500 : 0; sendNow(); };
  v.el.querySelector('[data-wave]').onclick = () => emote('wave');
  v.el.querySelector('[data-dance]').onclick = () => emote('dance');
  v.el.querySelector('[data-hug]').onclick = () => { if (other && other.g.position.distanceTo(me.g.position) < 1.6) { emote('hug'); } else toast('Rapproche-toi de ' + partnerName() + ' pour un câlin.'); };
  v.el.querySelector('[data-cam]').onclick = () => { firstPerson = !firstPerson; me.g.visible = !firstPerson; };
  /* action contextuelle : regarder une photo / s'asseoir */
  let near = null;
  function act() {
    if (P.sit) { P.sit = null; P.anim = 'idle'; P.z += .6; sendNow(); return; }
    if (!near) return;
    if (near.kind === 'photo') { const f = near.f, vw = hud.querySelector('[data-view]'); vw.querySelector('img').src = f.url || ''; vw.querySelector('p').innerHTML = `<b>${esc(f.r.caption || 'Souvenir')}</b><br><span>${esc(f.date)}</span>`; vw.hidden = false; }
    if (near.kind === 'bench') { const b = near.b, taken = other && other.sit && Math.hypot(other.g.position.x - b.x, other.g.position.z - b.z) < 1.2; P.sit = { x: b.x + (taken ? (other.g.position.x < b.x ? .45 : -.45) : -.45), z: b.z + .05 }; P.x = P.sit.x; P.z = P.sit.z; P.rot = Math.PI; P.anim = 'sit'; sendNow(); }
  }
  hud.querySelector('[data-act]').onclick = () => act();
  /* réseau */
  let lastSend = 0;
  function sendNow() { lastSend = performance.now(); send('musee-pos', { x: +P.x.toFixed(2), z: +P.z.toFixed(2), r: +P.rot.toFixed(2), a: P.anim, b: bubbleOut, m: moving ? 1 : 0 }); bubbleOut = ''; }
  let peer = null;
  opts.onPeer?.(p => {
    peer = { ...p, at: performance.now() };
    if (!other && pid) { other = makeAvatar(T, lookOf(pid), partnerName()); scene.add(other.g); other.g.position.set(p.x, 0, p.z); }
    if (p.b && other) other.say(p.b);
  });
  opts.onLook?.(() => { /* changement de tenue : on reconstruit */ if (other) { scene.remove(other.g); other = null; } const was = me.g.position.clone(); scene.remove(me.g); me = makeAvatar(T, lookOf(st.me), myName()); scene.add(me.g); me.g.position.copy(was); me.g.visible = !firstPerson; });
  /* boucle */
  let moving = false;
  v.onFrame((dt, t) => {
    let f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0), s = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); if (joy) { f = -joy.dy; s = joy.dx; }
    moving = !!(f || s) && !P.sit && hud.querySelector('[data-view]').hidden;
    if (moving) {
      if (P.anim !== 'idle') P.anim = 'idle';
      const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw), rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
      let mx = fx * f + rx * s, mz = fz * f + rz * s; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      const sp = 2.4 * dt * Math.min(1, Math.hypot(f, s));
      P.x = Math.max(-W / 2 + .5, Math.min(W / 2 - .5, P.x + mx * sp)); P.z = Math.max(-L + .6, Math.min(-.6, P.z + mz * sp));
      benches.forEach(b => { if (Math.abs(P.x - b.x) < 1.2 && Math.abs(P.z - b.z) < .5) P.z = b.z + (P.z > b.z ? .5 : -.5); });
      const tr = Math.atan2(mx, mz); let d = tr - P.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); P.rot += d * Math.min(1, dt * 10);
    }
    if (emoteT && performance.now() > emoteT) { emoteT = 0; if (P.anim === 'wave') { P.anim = 'idle'; sendNow(); } }
    me.g.position.set(P.x, 0, P.z); me.g.rotation.y = P.rot; me.update(dt, moving, P.anim);
    /* caméra */
    const head = new T.Vector3(P.x, 1.6, P.z);
    if (firstPerson) { camera.position.set(P.x, P.sit ? 1.2 : 1.65, P.z); camera.rotation.order = 'YXZ'; camera.rotation.set(-camPitch * .6, camYaw, 0); }
    else { const cx = P.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist, cz = P.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist, cy = 1.4 + Math.sin(camPitch) * camDist; camera.position.lerp(new T.Vector3(Math.max(-W / 2 + .3, Math.min(W / 2 - .3, cx)), Math.min(H - .3, cy), Math.min(-.3, cz)), Math.min(1, dt * 8)); camera.lookAt(head); }
    sun.position.set(P.x + 3, 10, P.z + 4); sun.target.position.set(P.x, 0, P.z);
    /* proximité */
    near = null; let best = 2.3;
    frames.forEach(fr => { const d = Math.hypot(fr.pos.x - P.x, fr.pos.z - P.z); if (d < best) { best = d; near = { kind: 'photo', f: fr }; } });
    benches.forEach(b => { const d = Math.hypot(b.x - P.x, b.z + .6 - P.z); if (d < 1.4 && (!near || d < best)) { best = d; near = { kind: 'bench', b }; } });
    const ab = hud.querySelector('[data-act]'); const label = P.sit ? 'Se lever' : near ? (near.kind === 'photo' ? 'Voir la photo : ' + (near.f.r.caption || 'souvenir') : 'S\'asseoir') : '';
    ab.hidden = !label; ab.textContent = label;
    /* l'autre */
    if (other && peer) {
      const live = performance.now() - peer.at < 5000; other.g.visible = live;
      const tgt = new T.Vector3(peer.x, 0, peer.z); const mv = other.g.position.distanceTo(tgt) > .02; other.g.position.lerp(tgt, Math.min(1, dt * 8));
      let d = peer.r - other.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); other.g.rotation.y += d * Math.min(1, dt * 8);
      other.sit = peer.a === 'sit'; other.update(dt, mv && peer.a !== 'sit', peer.a || 'idle');
    }
    if (performance.now() - lastSend > 120) sendNow();
  });
  v.hint('Joystick ou flèches pour marcher, glisse pour tourner la caméra. Approche-toi d\'un cadre pour voir la photo.');
  setTimeout(() => v.hint(''), 8000);
  v.onClose = () => { clearInterval(slideT); removeEventListener('keydown', kd); removeEventListener('keyup', kd); opts.onClose?.(); };
  return { v };
}

/* ---------- carte du jeu : personnage + entrée ---------- */
export function initMusee() {
  const W = $('museeWrap'); if (!W) return;
  let peerFn = null, lookFn = null, open = null;
  const sw = (arr, k, cur) => arr.map(c => `<button class="sCol${c === cur ? ' on' : ''}" data-${k}="${c}" style="background:${c}" aria-label="${c}"></button>`).join('');
  const render = () => {
    const L = lookOf(st.me), n = (st.rows.memories || []).filter(m => !/\/t-[^/]+$/.test(m.path || '')).length;
    W.innerHTML = `<div class="museeCard"><h3>Notre musée</h3><p>Une galerie en 3D où toutes vos photos souvenirs sont exposées, avec leur légende et leur date. Chacun a son personnage : vous vous promenez ensemble, vous vous voyez en direct, vous pouvez vous asseoir côte à côte devant le grand écran, danser, vous faire un câlin et vous écrire.</p><p class="mute">${n} photo${n > 1 ? 's' : ''} exposée${n > 1 ? 's' : ''}. Ajoute-en dans l'onglet Souvenirs.</p>
      <div class="museeEdit"><b>Mon personnage</b>
      <div class="mRow"><span>Peau</span><div class="sCols">${sw(SKIN, 'skin', L.skin)}</div></div>
      <div class="mRow"><span>Coiffure</span><div class="row">${STYLES.map(([k, n]) => `<button class="ghost small${L.style === k ? ' on' : ''}" data-style="${k}">${n}</button>`).join('')}</div></div>
      <div class="mRow"><span>Cheveux</span><div class="sCols">${sw(HAIRC, 'hair', L.hair)}</div></div>
      <div class="mRow"><span>Haut</span><div class="sCols">${sw(TOPS, 'top', L.top)}</div></div>
      <div class="mRow"><span>Bas</span><div class="sCols">${sw(BOTS, 'bot', L.bot)}</div></div></div>
      <div class="row"><button data-in>Entrer dans le musée</button></div></div>`;
    W.querySelectorAll('[data-skin],[data-hair],[data-top],[data-bot],[data-style]').forEach(b => b.onclick = () => { const k = ['skin', 'hair', 'top', 'bot', 'style'].find(x => b.dataset[x] !== undefined); saveGame(lookKey(st.me), { ...lookOf(st.me), [k]: b.dataset[k] }); });
    W.querySelector('[data-in]').onclick = async () => { if (open) return; open = await openMusee({ onPeer: f => peerFn = f, onLook: f => lookFn = f, onClose: () => { open = null; peerFn = null; lookFn = null; } }); };
  };
  render();
  onGame('*', (d, k) => { if (String(k).startsWith('avatar-')) { render(); lookFn?.(); } });
  onTable('memories', () => !open && render());
  listen('musee-pos', p => peerFn?.(p));
}
