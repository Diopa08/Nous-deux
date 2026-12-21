import { st, $, toast, saveGame, onGame, listen, send, celebrate, partner, partnerName, notify } from './core.js?v=56';
import { viewer, TEX } from './v3d.js?v=56';

/* =========================================================
   NOCTURNE — La maison Vauclair
   Escape game en 3D à la première personne, à deux, dans le noir.
   Lampe torche, lampe UV, sons de frayeur, vibrations, énigmes longues.
   ========================================================= */
const KEY = 'nuit', REC = 'nuitrec', PEN = 5 * 60000, LOCKN = 3, LOCKMS = 2 * 60000;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const g = () => st.games[KEY] || null;
const clone = o => JSON.parse(JSON.stringify(o || {}));
const clock = ms => { ms = Math.max(0, ms | 0); const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const fresh = () => ({ start: Date.now(), end: 0, solved: {}, inv: [], seen: {}, hints: {}, fails: {}, lock: {} });
function save(fn) { const d = clone(g() || fresh()); fn(d); saveGame(KEY, d); }
const has = (d, it) => (d.inv || []).includes(it);
const elapsed = d => (d.end || Date.now()) - d.start + Object.values(d.hints || {}).reduce((a, n) => a + n * PEN, 0);

const ITEMS = { lettre: 'Lettre froissée', manivelle: 'Manivelle', cle: 'Petite clé en laiton', uv: 'Lampe UV', fusible: 'Fusible en céramique', journal: 'Page du journal d\'Élise', bague: 'Bague de fiançailles' };
const PUZ = {
  horloge: { name: 'L\'horloge du hall', need: d => d.seen.lettre, h: ['Relis la lettre trouvée dans le manteau : « quand les deux aiguilles s\'embrassent une dernière fois avant minuit ».', 'Les aiguilles se superposent toutes les 12/11 d\'heure, soit toutes les 65 min 27 s environ, en partant de midi pile.', 'Règle l\'horloge sur 10 h 54.'] },
  piano: { name: 'Le piano du salon', need: d => d.seen.partition, h: ['La partition est déchirée : le gramophone, lui, connaît la mélodie entière. Il lui manque une manivelle…', 'C\'est le début de « La Lettre à Élise » de Beethoven : 9 notes.', 'Mi, Ré#, Mi, Ré#, Mi, Si, Ré, Do, La.'] },
  porte: { name: 'La porte de la bibliothèque', need: d => d.seen.porte, h: ['Le code JJMM est une date de naissance. Laquelle compte dans cette histoire ?', 'Lis la plaque sous le portrait d\'Élise, dans le salon : elle est née le jour de la fête d\'un saint.', 'La Saint-Patrick, c\'est le 17 mars : 1703.'] },
  globe: { name: 'Le globe', need: d => d.solved.porte, h: ['La lettre d\'Élise parle d\'une ville « que seuls ceux qui voient l\'invisible trouveront » : il faut la lampe UV, cachée dans le bureau.', 'La lampe UV révèle une latitude dans le hall et une longitude dans le salon. Cherche sur les murs, en hauteur.', '6°22′ N, 2°26′ E : c\'est Cotonou.'] },
  leviers: { name: 'Le tableau électrique de la cave', need: d => d.seen.fusibles, h: ['Il faut d\'abord remettre le fusible trouvé derrière la cheminée.', 'Chaque levier inverse aussi ses voisins directs. Essaie de ne toucher que les leviers pairs.', 'Actionne le levier 2 puis le levier 4.'] },
  malle: { name: 'La malle d\'Élise', need: d => d.solved.leviers, h: ['La page du journal d\'Élise décrit trois symboles, dans l\'ordre d\'une journée.', 'Le matin : ce qui pousse sous sa fenêtre. Le soir : ce qui monte sur la mer. Pour toujours : ce qui ouvre un cœur.', 'Rose, Lune, Clé.'] },
  portrait: { name: 'Le portrait d\'Élise', need: d => has(d, 'bague') || d.solved.portrait, h: ['Tu as la bague. Rends-la à celle à qui elle appartient.', 'Son portrait est dans le salon, le dernier de la rangée.', 'Examine le portrait d\'Élise avec la bague dans votre sac.'] },
};

/* ---------------- Son : tout est synthétisé ---------------- */
export function makeAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ac = new AC(), master = ac.createGain(); master.gain.value = .9; master.connect(ac.destination);
  const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const noise = () => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; return s; };
  const env = (gn, t, a, peak, d) => { gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(peak, t + a); gn.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const pan = v => { const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = v; return p; };
  /* nappe d'angoisse */
  const drone = ac.createGain(); drone.gain.value = .0; drone.connect(master);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(drone);
  [41, 41.6, 61.7].forEach(f => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const gg = ac.createGain(); gg.gain.value = .07; o.connect(gg).connect(lp); o.start(); });
  const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .07; lg.gain.value = 90; lfo.connect(lg).connect(lp.frequency); lfo.start();
  const wind = noise(), wf = ac.createBiquadFilter(), wg = ac.createGain(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = .8; wg.gain.value = .035; wind.connect(wf).connect(wg).connect(master); wind.start();
  const wl = ac.createOscillator(), wlg = ac.createGain(); wl.frequency.value = .05; wlg.gain.value = 300; wl.connect(wlg).connect(wf.frequency); wl.start();
  drone.gain.setTargetAtTime(.55, ac.currentTime, 3);
  const A = {
    ac, master,
    tense(v) { drone.gain.setTargetAtTime(.35 + v * .6, ac.currentTime, 1.5); lp.frequency.setTargetAtTime(160 + v * 260, ac.currentTime, 1.5); },
    calm() { drone.gain.setTargetAtTime(.12, ac.currentTime, 2); wg.gain.setTargetAtTime(.015, ac.currentTime, 2); },
    heart(k = 1) { const t = ac.currentTime; [0, .28].forEach((dt, i) => { const o = ac.createOscillator(), gg = ac.createGain(); o.frequency.setValueAtTime(70, t + dt); o.frequency.exponentialRampToValueAtTime(38, t + dt + .18); env(gg, t + dt, .01, (.7 - i * .25) * k, .22); o.connect(gg).connect(master); o.start(t + dt); o.stop(t + dt + .4); }); },
    creak() { const t = ac.currentTime, s = noise(), f = ac.createBiquadFilter(), gg = ac.createGain(), p = pan(Math.random() * 2 - 1); f.type = 'bandpass'; f.Q.value = 18; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(880 + Math.random() * 400, t + .9); env(gg, t, .05, .5, 1.0); s.connect(f).connect(gg).connect(p).connect(master); s.start(t); s.stop(t + 1.3); },
    whisper(long = 1.6) { const t = ac.currentTime, s = noise(), f = ac.createBiquadFilter(), gg = ac.createGain(), am = ac.createOscillator(), ag = ac.createGain(), p = pan(Math.random() * 2 - 1); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 2.5; am.frequency.value = 6 + Math.random() * 5; ag.gain.value = .08; gg.gain.value = 0; am.connect(ag).connect(gg.gain); s.connect(f).connect(gg).connect(p).connect(master); const g2 = ac.createGain(); env(g2, t, .3, 1, long); gg.disconnect(); s.disconnect(); s.connect(f).connect(gg).connect(g2).connect(p); am.start(t); s.start(t); s.stop(t + long + .5); am.stop(t + long + .5); },
    sting() { const t = ac.currentTime; [233, 247, 311, 466, 494].forEach(fq => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(fq, t); o.frequency.linearRampToValueAtTime(fq * .94, t + 1.8); env(gg, t, .02, .16, 1.9); o.connect(gg).connect(master); o.start(t); o.stop(t + 2.1); }); const s = noise(), gg = ac.createGain(); env(gg, t, .005, .6, .5); s.connect(gg).connect(master); s.start(t); s.stop(t + .7); },
    gong(n = 1) { for (let i = 0; i < n; i++) { const t = ac.currentTime + i * 1.6; [110, 220, 331, 440.5].forEach((fq, j) => { const o = ac.createOscillator(), gg = ac.createGain(); o.frequency.value = fq; env(gg, t, .01, .25 / (j + 1), 3.2); o.connect(gg).connect(master); o.start(t); o.stop(t + 3.5); }); } },
    note(fq, v = .35, d = 1.6) { const t = ac.currentTime; [1, 2, 3].forEach((h, j) => { const o = ac.createOscillator(), gg = ac.createGain(); o.type = j ? 'sine' : 'triangle'; o.frequency.value = fq * h; env(gg, t, .005, v / (h * 1.6), d / h); o.connect(gg).connect(master); o.start(t); o.stop(t + d + .2); }); },
    knock(n = 3) { for (let i = 0; i < n; i++) { const t = ac.currentTime + i * .32, o = ac.createOscillator(), gg = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t + .1); env(gg, t, .003, .8, .14); o.connect(gg).connect(master); o.start(t); o.stop(t + .2); } },
    thunder() { const t = ac.currentTime, s = noise(), f = ac.createBiquadFilter(), gg = ac.createGain(); f.type = 'lowpass'; f.frequency.value = 180; env(gg, t, .08, 1.2, 3.5); s.connect(f).connect(gg).connect(master); s.start(t); s.stop(t + 4); },
    drip() { const t = ac.currentTime, o = ac.createOscillator(), gg = ac.createGain(); o.frequency.setValueAtTime(1500 + Math.random() * 900, t); o.frequency.exponentialRampToValueAtTime(600, t + .08); env(gg, t, .002, .12, .1); o.connect(gg).connect(pan(Math.random() * 2 - 1)).connect(master); o.start(t); o.stop(t + .15); },
    chord() { [98, 103.8, 146.8, 155.6].forEach(f => A.note(f, .3, 3)); },
    thud() { const t = ac.currentTime, o = ac.createOscillator(), gg = ac.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + .3); env(gg, t, .005, .9, .4); o.connect(gg).connect(master); o.start(t); o.stop(t + .5); },
    close() { try { ac.close(); } catch (e) { } },
  };
  return A;
}
const NOTE = { 'Do': 261.63, 'Do#': 277.18, 'Ré': 293.66, 'Ré#': 311.13, 'Mi': 329.63, 'Fa': 349.23, 'Fa#': 369.99, 'Sol': 392, 'Sol#': 415.3, 'La': 440, 'La#': 466.16, 'Si': 493.88, 'Do2': 523.25, 'Ré2': 587.33, 'Mi2': 659.25 };
const ELISE = ['Mi2', 'Ré#', 'Mi2', 'Ré#', 'Mi2', 'Si', 'Ré', 'Do', 'La'];
/* la mélodie se joue une octave plus haut pour Mi : on l'écoute et on la rejoue */
const MEL = ['Mi', 'Ré#', 'Mi', 'Ré#', 'Mi', 'Si', 'Ré', 'Do', 'La'];

/* ---------------- Monde 3D ---------------- */
export async function openNuit(opts = {}) {
  let v;
  try { v = await viewer({ title: 'Nocturne — la maison Vauclair', bg: '#000', tools: '<button data-lamp class="on">Lampe</button><button data-uv hidden>UV</button><button data-bag>Sac</button><button data-hint>Indices</button><button data-snd class="on">Son</button>' }); }
  catch (e) { toast('La 3D n\'est pas disponible sur cet appareil.'); return; }
  const { T, scene, camera, controls, renderer } = v;
  controls.enabled = false; scene.environment = null;
  renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = true;
  scene.fog = new T.FogExp2('#000000', .085);
  camera.fov = 70; camera.near = .05; camera.updateProjectionMatrix();
  const A = makeAudio();
  const M = o => new T.MeshStandardMaterial(o);
  const walls = []; /* boîtes de collision {x0,x1,z0,z1,id} */
  const solid = (x0, x1, z0, z1, id) => { const b = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), id }; walls.push(b); return b; };
  const H = 3.1;
  /* textures */
  const damask = (base, ink) => { const t = TEX.plaster(T, base); const c = t.image, x = c.getContext('2d'); x.strokeStyle = ink; x.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const cx = i * 64 + (j % 2) * 32, cy = j * 64; x.beginPath(); x.ellipse(cx, cy + 32, 12, 24, 0, 0, Math.PI * 2); x.moveTo(cx - 20, cy + 32); x.quadraticCurveTo(cx, cy + 5, cx + 20, cy + 32); x.stroke(); } t.needsUpdate = true; return t; };
  const mWallHall = M({ map: damask('#3b3a33', '#2a2924'), roughness: .9 }); mWallHall.map.repeat.set(3, 1.2);
  const mWallSalon = M({ map: damask('#4a2a2c', '#331c1e'), roughness: .9 }); mWallSalon.map.repeat.set(3, 1.2);
  const mWallLib = M({ map: TEX.wood(T, '#4a3020'), roughness: .8 }); mWallLib.map.repeat.set(2, 1);
  const mStone = M({ map: TEX.tile(T, '#4a4741', '#2e2c28'), roughness: 1 }); mStone.map.repeat.set(4, 2);
  const mFloor = M({ map: TEX.wood(T, '#5a3b22'), roughness: .7 }); mFloor.map.repeat.set(4, 4);
  const mCeil = M({ color: '#2a2622', roughness: 1 });
  const mDark = M({ color: '#1a120c', roughness: .7 }), mWood = M({ map: TEX.wood(T, '#6b4528'), roughness: .6 }), mBrass = M({ color: '#b08d3c', metalness: .8, roughness: .35 }), mBlack = M({ color: '#0d0d0f', roughness: .5 }), mCloth = M({ color: '#5a1f24', roughness: 1 }), mIron = M({ color: '#3a3a3e', metalness: .7, roughness: .5 }), mPaper = M({ color: '#d8ccb0', roughness: 1 });
  const box = (w, h, d, m, x, y, z, cast = true) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o; };
  const cyl = (rt, rb, h, m, x, y, z, s = 16) => { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, s), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; scene.add(o); return o; };
  /* un mur plein avec ouvertures [a,b] le long de l'axe */
  function wall(axis, at, from, to, gaps, mat, y0 = 0, h = H) {
    const segs = []; let p = from; [...gaps].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a > p) segs.push([p, a]); p = b; }); if (p < to) segs.push([p, to]);
    segs.forEach(([a, b]) => { const L = b - a, m = (a + b) / 2; if (axis === 'x') { box(L, h, .2, mat, m, y0 + h / 2, at); solid(a, b, at - .1, at + .1); } else { box(.2, h, L, mat, at, y0 + h / 2, m); solid(at - .1, at + .1, a, b); } });
    gaps.forEach(([a, b]) => { const L = b - a, m = (a + b) / 2, hh = h - 2.3; if (axis === 'x') box(L, hh, .2, mat, m, y0 + 2.3 + hh / 2, at); else box(.2, hh, L, mat, at, y0 + 2.3 + hh / 2, m); });
  }
  function room(x0, x1, z0, z1, floorM = mFloor, ceilM = mCeil) {
    const f = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), floorM); f.rotation.x = -Math.PI / 2; f.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); f.receiveShadow = true; scene.add(f);
    const c = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), ceilM); c.rotation.x = Math.PI / 2; c.position.set((x0 + x1) / 2, H, (z0 + z1) / 2); scene.add(c);
  }
  /* ----- plan : hall [0,8]×[0,6], salon [8,16]×[0,8], bibliothèque [0,8]×[6,13], cave [0,9]×[30,37] ----- */
  room(0, 8, 0, 6); room(8, 16, 0, 8); room(0, 8, 6, 13);
  const caveFloor = M({ map: TEX.concrete(T), color: '#6b665c', roughness: 1 }); caveFloor.map.repeat.set(3, 3); room(0, 9, 30, 37, caveFloor, M({ color: '#1d1b18' }));
  wall('x', 0, 0, 8, [[3.4, 4.6]], mWallHall); wall('z', 0, 0, 6, [], mWallHall); wall('z', 8, 0, 6, [[2, 3.5]], mWallHall);
  wall('x', 6, 0, 8, [[1.5, 2.7]], mWallHall);
  wall('x', 0, 8, 16, [], mWallSalon); wall('x', 8, 8, 16, [], mWallSalon); wall('z', 16, 0, 8, [], mWallSalon); wall('z', 8, 6, 8, [], mWallSalon);
  wall('z', 0, 6, 13, [], mWallLib); wall('x', 13, 0, 8, [], mWallLib); wall('z', 8, 8, 13, [], mWallLib);
  wall('x', 30, 0, 9, [], mStone); wall('x', 37, 0, 9, [], mStone); wall('z', 0, 30, 37, [], mStone); wall('z', 9, 30, 37, [], mStone);
  /* portes */
  const front = box(1.2, 2.3, .08, mDark, 4, 1.15, .06); const frontB = solid(3.4, 4.6, -.1, .2, 'front');
  const chains = new T.Group(); for (let i = 0; i < 2; i++) { const c = new T.Mesh(new T.TorusGeometry(.6, .025, 6, 30, Math.PI), mIron); c.position.set(4, 1.2 + i * .5, .14); c.rotation.z = i ? .2 : -.15; chains.add(c); } const lockB = box(.16, .2, .08, mBrass, 4, 1.15, .16); chains.add(lockB); scene.add(chains);
  const libDoor = box(1.2, 2.3, .08, mWood, 2.1, 1.15, 6); const libB = solid(1.5, 2.7, 5.9, 6.1, 'lib');
  const keypad = box(.18, .26, .05, mIron, 3.0, 1.35, 5.86);
  /* ----- mobilier : hall ----- */
  const clockG = new T.Group(); scene.add(clockG); clockG.position.set(7.4, 0, 5.4);
  const ck = new T.Mesh(new T.BoxGeometry(.6, 2.3, .45), mWood); ck.position.y = 1.15; ck.castShadow = true; clockG.add(ck);
  const faceC = document.createElement('canvas'); faceC.width = faceC.height = 256; const faceT = new T.CanvasTexture(faceC); faceT.colorSpace = T.SRGBColorSpace;
  function drawFace(h, m) { const x = faceC.getContext('2d'); x.fillStyle = '#e8dcc0'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.strokeStyle = '#3a2a1a'; x.lineWidth = 6; x.stroke(); x.fillStyle = '#2a1d10'; x.font = 'bold 28px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((r, i) => { const a = i / 12 * Math.PI * 2; x.fillText(r, 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }); const hand = (a, l, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); x.stroke(); }; hand((h % 12 + m / 60) / 12 * Math.PI * 2, 55, 7); hand(m / 60 * Math.PI * 2, 85, 4); faceT.needsUpdate = true; }
  drawFace(3, 17);
  const face = new T.Mesh(new T.CircleGeometry(.24, 32), M({ map: faceT, roughness: .6 })); face.position.set(0, 1.85, -.23); face.rotation.y = Math.PI; clockG.add(face);
  const pend = new T.Mesh(new T.CylinderGeometry(.09, .09, .02, 20), mBrass); pend.rotation.x = Math.PI / 2; pend.position.set(0, .8, -.24); clockG.add(pend);
  solid(7.1, 7.7, 5.15, 5.65);
  const rack = new T.Group(); scene.add(rack); rack.position.set(.7, 0, 1.0);
  const rp = new T.Mesh(new T.CylinderGeometry(.03, .05, 1.8, 8), mDark); rp.position.y = .9; rack.add(rp);
  const coat = new T.Mesh(new T.CylinderGeometry(.18, .32, 1.1, 10, 1, true), M({ color: '#2b2620', roughness: 1, side: T.DoubleSide })); coat.position.set(.1, 1.15, 0); rack.add(coat); solid(.4, 1.0, .7, 1.3);
  box(.4, .8, 1.2, mWood, .25, .4, 3.4); const mirror = box(.03, 1.0, .8, M({ color: '#8a9aa5', metalness: 1, roughness: .05 }), .05, 1.6, 3.4, false); solid(0, .5, 2.8, 4);
  /* escalier condamné */
  for (let i = 0; i < 8; i++) box(1.4, .2, .32, mWood, .8, .1 + i * .2, 5.85 - i * .32 - 1.8); [0, 1, 2].forEach(i => { const p = box(1.6, .12, .03, mWood, .8, .7 + i * .45, 4.2); p.rotation.z = (i - 1) * .25; }); solid(0, 1.6, 1.6, 4.2 + .2);
  /* ----- salon ----- */
  const fire = new T.Group(); scene.add(fire); fire.position.set(12, 0, .3);
  [[-.75, .6, 0, .3, 1.2, .5], [.75, .6, 0, .3, 1.2, .5], [0, 1.25, 0, 1.9, .15, .6], [0, .6, .2, 1.2, 1.2, .1]].forEach(([x, y, z, w, h, d], i) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), i === 3 ? mBlack : M({ map: TEX.tile(T, '#7a7266', '#4d473f'), roughness: .9 })); b.position.set(x, y, i === 3 ? -.05 : z); b.castShadow = true; fire.add(b); });
  const brick = new T.Mesh(new T.BoxGeometry(.3, .2, .05), M({ color: '#5b3a2c', roughness: 1 })); brick.position.set(.5, .9, .27); fire.add(brick); solid(11, 13, 0, .6);
  /* portraits */
  const PORTS = [
    { id: 'p1', name: 'Auguste Vauclair', plaque: 'Auguste Vauclair — né le jour de la Saint-Valentin, 1872', hair: '#2a2420', skin: '#cfa889', x: 9.6 },
    { id: 'p2', name: 'Hortense Vauclair', plaque: 'Hortense Vauclair — née à la Toussaint, 1878', hair: '#5a3a22', skin: '#e0bfa0', x: 11.2 },
    { id: 'p3', name: 'Louis Vauclair', plaque: 'Louis Vauclair — né le jour de Noël, 1905', hair: '#3a2a1a', skin: '#d7b190', x: 12.8 },
    { id: 'p4', name: 'Élise Vauclair', plaque: 'Élise Vauclair — née le jour de la Saint-Patrick, 1911', hair: '#1c1410', skin: '#e8c8aa', x: 14.4, elise: true },
  ];
  const ptex = {};
  function paint(p, clean) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 340; const x = c.getContext('2d');
    const bg = x.createRadialGradient(128, 150, 20, 128, 170, 220); bg.addColorStop(0, '#4a3a2a'); bg.addColorStop(1, '#120d08'); x.fillStyle = bg; x.fillRect(0, 0, 256, 340);
    x.fillStyle = '#1a1410'; x.beginPath(); x.ellipse(128, 330, 110, 90, 0, 0, 7); x.fill();
    x.fillStyle = p.hair; x.beginPath(); x.ellipse(128, 140, 66, 82, 0, 0, 7); x.fill();
    x.fillStyle = p.skin; x.beginPath(); x.ellipse(128, 160, 50, 64, 0, 0, 7); x.fill();
    x.fillStyle = '#1a120c'; [[108, 150], [148, 150]].forEach(([a, b]) => { x.beginPath(); x.ellipse(a, b, 7, 4, 0, 0, 7); x.fill(); });
    x.strokeStyle = '#7a4a3a'; x.lineWidth = 2; x.beginPath(); clean || !p.elise ? x.arc(128, 188, 12, .2, Math.PI - .2) : (x.moveTo(116, 192), x.lineTo(140, 192)); x.stroke();
    if (p.elise && !clean) { x.strokeStyle = '#0a0705'; x.lineWidth = 5; for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(90 + Math.random() * 80, 110 + Math.random() * 30); x.lineTo(90 + Math.random() * 80, 190 + Math.random() * 40); x.stroke(); } }
    if (p.elise && clean) { x.fillStyle = '#d8c48a'; x.beginPath(); x.arc(150, 300, 6, 0, 7); x.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  const portMesh = {};
  PORTS.forEach(p => {
    const fr = box(1.0, 1.3, .08, mBrass, p.x, 1.9, 7.92); const pic = new T.Mesh(new T.PlaneGeometry(.82, 1.1), M({ map: (ptex[p.id] = paint(p, false)), roughness: .7 })); pic.position.set(p.x, 1.9, 7.87); pic.rotation.y = Math.PI; scene.add(pic); portMesh[p.id] = pic;
    box(.4, .08, .02, mBrass, p.x, 1.15, 7.9);
  });
  const eyes = new T.Group(); [-.05, .05].forEach(dx => { const e = new T.Mesh(new T.SphereGeometry(.012, 8, 6), new T.MeshBasicMaterial({ color: '#ff1a1a' })); e.position.set(PORTS[3].x - dx * 3, 2.02, 7.85); eyes.add(e); }); eyes.visible = false; scene.add(eyes);
  /* piano */
  const pianoG = new T.Group(); scene.add(pianoG); pianoG.position.set(15.3, 0, 3.2); pianoG.rotation.y = -Math.PI / 2;
  const pb = new T.Mesh(new T.BoxGeometry(1.5, 1.3, .6), mBlack); pb.position.y = .65; pb.castShadow = true; pianoG.add(pb);
  const keys = new T.Mesh(new T.BoxGeometry(1.4, .04, .2), M({ color: '#e9e3d6' })); keys.position.set(0, .78, .38); pianoG.add(keys);
  for (let i = 0; i < 20; i++) if ([1, 2, 4, 5, 6].includes(i % 7)) { const k = new T.Mesh(new T.BoxGeometry(.03, .03, .12), mBlack); k.position.set(-.68 + i * .07, .81, .34); pianoG.add(k); }
  const sheet = new T.Mesh(new T.PlaneGeometry(.35, .25), mPaper); sheet.position.set(.1, 1.2, .31); sheet.rotation.x = -.25; pianoG.add(sheet); solid(14.9, 16, 2.4, 4);
  /* gramophone */
  const gramo = new T.Group(); scene.add(gramo); gramo.position.set(9.4, 0, 7.0);
  const gt = new T.Mesh(new T.BoxGeometry(.6, .7, .6), mWood); gt.position.y = .35; gramo.add(gt); const gb = new T.Mesh(new T.BoxGeometry(.35, .18, .35), mDark); gb.position.y = .79; gramo.add(gb);
  const horn = new T.Mesh(new T.ConeGeometry(.28, .55, 20, 1, true), M({ color: '#b08d3c', metalness: .7, roughness: .3, side: T.DoubleSide })); horn.position.set(0, 1.15, .1); horn.rotation.x = -1.0; gramo.add(horn); solid(9.1, 9.7, 6.7, 7.3);
  /* fauteuils, tapis, bougies */
  const chair = (x, z, r) => { const c = new T.Group(); const s = new T.Mesh(new T.BoxGeometry(.8, .45, .8), mCloth); s.position.y = .25; c.add(s); const b = new T.Mesh(new T.BoxGeometry(.8, .9, .18), mCloth); b.position.set(0, .7, -.33); c.add(b); [-.38, .38].forEach(dx => { const a = new T.Mesh(new T.BoxGeometry(.14, .55, .8), mCloth); a.position.set(dx, .45, 0); c.add(a); }); c.position.set(x, 0, z); c.rotation.y = r; c.traverse(o => o.castShadow = true); scene.add(c); solid(x - .45, x + .45, z - .45, z + .45); return c; };
  const ch1 = chair(11, 3.6, Math.PI), ch2 = chair(13.2, 3.6, Math.PI); const ch3 = chair(5.8, 8.2, 0);
  const rugM = M({ color: '#3d1518', roughness: 1 }); const rug1 = new T.Mesh(new T.PlaneGeometry(3.4, 2.2), rugM); rug1.rotation.x = -Math.PI / 2; rug1.position.set(12, .005, 2.4); scene.add(rug1);
  const candleLights = [];
  const candle = (x, y, z) => { cyl(.03, .03, .2, M({ color: '#efe6d2' }), x, y + .1, z); const fl = new T.Mesh(new T.SphereGeometry(.018, 8, 6), new T.MeshBasicMaterial({ color: '#ffcc66' })); fl.position.set(x, y + .23, z); fl.scale.y = 1.8; scene.add(fl); const L = new T.PointLight('#ff9a3c', 1.6, 5, 2); L.position.set(x, y + .35, z); scene.add(L); candleLights.push({ L, fl, base: 1.6 }); };
  candle(11.4, 1.33, .3); candle(12.6, 1.33, .3);
  /* ----- bibliothèque ----- */
  const shelfM = M({ map: TEX.wood(T, '#3d2716'), roughness: .8 }); const bookCols = ['#5a1f24', '#1f3a5a', '#2f4a2a', '#6b5020', '#3a2a4a', '#7a3a1a'];
  const shelf = (x, z, w, rotY) => { const s = new T.Group(); const b = new T.Mesh(new T.BoxGeometry(w, 2.6, .4), shelfM); b.position.y = 1.3; s.add(b); for (let r = 0; r < 5; r++) for (let i = 0; i < w * 9; i++) { const bk = new T.Mesh(new T.BoxGeometry(.07 + Math.random() * .04, .26 + Math.random() * .08, .26), M({ color: bookCols[(i * 7 + r) % 6], roughness: .9 })); bk.position.set(-w / 2 + .1 + i * .108, .32 + r * .5, .1); s.add(bk); } s.position.set(x, 0, z); s.rotation.y = rotY; scene.add(s); };
  shelf(4, 12.75, 7, Math.PI); shelf(.25, 9.5, 5, Math.PI / 2); solid(0, 8, 12.4, 13); solid(0, .5, 7, 12);
  const desk = new T.Group(); scene.add(desk); desk.position.set(4, 0, 9.2);
  const dt = new T.Mesh(new T.BoxGeometry(1.8, .08, .9), mWood); dt.position.y = .78; desk.add(dt); [[-.8, -.35], [.8, -.35], [-.8, .35], [.8, .35]].forEach(([a, b]) => { const l = new T.Mesh(new T.BoxGeometry(.08, .78, .08), mWood); l.position.set(a, .39, b); desk.add(l); });
  const drawer = new T.Mesh(new T.BoxGeometry(.6, .15, .5), mWood); drawer.position.set(.4, .65, .2); desk.add(drawer); desk.traverse(o => o.castShadow = true); solid(3.1, 4.9, 8.75, 9.65);
  candle(3.3, .82, 9.0);
  const globeG = new T.Group(); scene.add(globeG); globeG.position.set(6.6, 0, 11.4);
  const gstand = new T.Mesh(new T.CylinderGeometry(.05, .2, .9, 12), mWood); gstand.position.y = .45; globeG.add(gstand);
  const gc = document.createElement('canvas'); gc.width = 512; gc.height = 256; { const x = gc.getContext('2d'); x.fillStyle = '#c9b48a'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#7a6a48'; [[120, 80, 60, 40], [150, 150, 40, 60], [270, 90, 80, 50], [280, 160, 40, 50], [390, 120, 50, 30]].forEach(([a, b, w, h]) => { x.beginPath(); x.ellipse(a, b, w, h, .3, 0, 7); x.fill(); }); x.strokeStyle = '#6b5a3a55'; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(i * 43, 0); x.lineTo(i * 43, 256); x.stroke(); } for (let j = 1; j < 6; j++) { x.beginPath(); x.moveTo(0, j * 43); x.lineTo(512, j * 43); x.stroke(); } }
  const gtex = new T.CanvasTexture(gc); gtex.colorSpace = T.SRGBColorSpace;
  const globe = new T.Mesh(new T.SphereGeometry(.35, 32, 20), M({ map: gtex, roughness: .5 })); globe.position.y = 1.25; globe.rotation.z = .4; globeG.add(globe); solid(6.3, 6.9, 11.1, 11.7);
  const rug2 = new T.Mesh(new T.PlaneGeometry(2.2, 1.6), rugM); rug2.rotation.x = -Math.PI / 2; rug2.position.set(2.2, .006, 10.8); scene.add(rug2);
  const trap = new T.Mesh(new T.BoxGeometry(1.1, .04, 1.1), mDark); trap.position.set(2.2, -.01, 10.8); scene.add(trap);
  /* ----- cave ----- */
  const ladder = new T.Group(); scene.add(ladder); ladder.position.set(1.2, 0, 30.3); [-.25, .25].forEach(dx => { const r = new T.Mesh(new T.BoxGeometry(.06, 3.1, .06), mWood); r.position.set(dx, 1.55, 0); ladder.add(r); }); for (let i = 0; i < 9; i++) { const s = new T.Mesh(new T.BoxGeometry(.5, .04, .05), mWood); s.position.set(0, .3 + i * .32, 0); ladder.add(s); }
  const fuse = new T.Group(); scene.add(fuse); fuse.position.set(8.85, 1.4, 33.2); const fb = new T.Mesh(new T.BoxGeometry(.12, .8, .6), mIron); fuse.add(fb);
  const leverM = []; for (let i = 0; i < 5; i++) { const l = new T.Mesh(new T.BoxGeometry(.06, .18, .04), M({ color: '#c33', roughness: .5 })); l.position.set(-.08, -.15, -.22 + i * .11); fuse.add(l); leverM.push(l); }
  const trunk = new T.Group(); scene.add(trunk); trunk.position.set(4.5, 0, 36.2); const tb = new T.Mesh(new T.BoxGeometry(1.2, .6, .7), M({ map: TEX.wood(T, '#4a2e18'), roughness: .8 })); tb.position.y = .3; trunk.add(tb); const tl = new T.Mesh(new T.CylinderGeometry(.35, .35, 1.2, 16, 1, false, 0, Math.PI), M({ map: TEX.wood(T, '#4a2e18') })); tl.rotation.z = Math.PI / 2; tl.position.y = .6; trunk.add(tl); const tlock = new T.Mesh(new T.BoxGeometry(.14, .16, .05), mBrass); tlock.position.set(0, .5, .37); trunk.add(tlock); trunk.traverse(o => o.castShadow = true); solid(3.9, 5.1, 35.85, 36.6);
  for (let i = 0; i < 6; i++) { const c = new T.Mesh(new T.TorusGeometry(.05, .012, 5, 10), mIron); c.position.set(6 + (i % 2) * .02, 2.9 - i * .09, 31.5); c.rotation.y = i % 2 ? Math.PI / 2 : 0; scene.add(c); }
  /* ----- écritures invisibles (UV) ----- */
  const uvTexts = [];
  const uvText = (txt, x, y, z, ry, size = .5, col = '#c08bff') => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const k = c.getContext('2d'); k.font = 'bold 70px Georgia'; k.fillStyle = col; k.textAlign = 'center'; k.textBaseline = 'middle'; k.shadowColor = col; k.shadowBlur = 18; k.fillText(txt, 256, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(size * 4, size), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); uvTexts.push(m); return m; };
  uvText('6°22′ N', .12, 2.55, 2.0, Math.PI / 2, .42);
  uvText('2°26′ E', 12, 2.6, .12, 0, .42);
  uvText('ELLE TE REGARDE', 4, 2.95, 9.5, 0, .5, '#ff3355').rotation.x = Math.PI / 2;
  uvText('rose · lune · clé ?', 8.85, 2.4, 34.5, -Math.PI / 2, .35, '#9fe3ff');
  /* ----- silhouette ----- */
  const ghost = new T.Group(); { const m = new T.MeshBasicMaterial({ color: '#020203', transparent: true, opacity: .92 }); const b = new T.Mesh(new T.CylinderGeometry(.18, .32, 1.6, 12), m); b.position.y = .8; ghost.add(b); const h = new T.Mesh(new T.SphereGeometry(.16, 12, 10), m); h.position.y = 1.75; ghost.add(h); [-.06, .06].forEach(dx => { const e = new T.Mesh(new T.SphereGeometry(.018, 8, 6), new T.MeshBasicMaterial({ color: '#ff2222' })); e.position.set(dx, 1.78, .14); ghost.add(e); }); }
  ghost.visible = false; scene.add(ghost);
  /* ----- lumières ----- */
  const amb = new T.HemisphereLight('#3a4a6a', '#0a0806', .05); scene.add(amb);
  const moon = new T.DirectionalLight('#6a84c8', .12); moon.position.set(-5, 8, -4); scene.add(moon);
  const lamp = new T.SpotLight('#fff1d6', 34, 16, .48, .45, 1.6); lamp.castShadow = true; lamp.shadow.mapSize.set(v.low ? 512 : 1024, v.low ? 512 : 1024); lamp.shadow.bias = -.0005; scene.add(lamp, lamp.target);
  const power = []; [[4, 2.9, 3], [12, 2.9, 4], [4, 2.9, 9.5], [4.5, 2.8, 33.5]].forEach(([x, y, z]) => { const L = new T.PointLight('#ffcf8a', 0, 12, 1.4); L.position.set(x, y, z); scene.add(L); power.push(L); const bulb = new T.Mesh(new T.SphereGeometry(.07, 10, 8), new T.MeshStandardMaterial({ color: '#fff', emissive: '#ffcf8a', emissiveIntensity: 0 })); bulb.position.set(x, y + .1, z); scene.add(bulb); L.userData.bulb = bulb; });
  const pLamp = new T.SpotLight('#cfe0ff', 0, 12, .42, .5, 1.6); scene.add(pLamp, pLamp.target);
  const pOrb = new T.Mesh(new T.SphereGeometry(.12, 16, 12), new T.MeshBasicMaterial({ color: '#9fc0ff' })); pOrb.visible = false; scene.add(pOrb);

  /* ---------------- joueur ---------------- */
  const P = { x: 4, z: 1.4, y: 1.62, yaw: Math.PI, pitch: 0, cave: false };
  const keysDown = {}; let lampOn = true, uvOn = false, sound = true, modalOpen = false;
  const collide = (x, z) => walls.some(w => x > w.x0 - .27 && x < w.x1 + .27 && z > w.z0 - .27 && z < w.z1 + .27);
  function moveBy(dx, dz) { if (!collide(P.x + dx, P.z)) P.x += dx; if (!collide(P.x, P.z + dz)) P.z += dz; }
  const kd = e => { if (modalOpen) return; const k = { KeyW: 'f', KeyZ: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyQ: 'l', ArrowLeft: 'tl', KeyD: 'r', ArrowRight: 'tr' }[e.code]; if (k) { keysDown[k] = e.type === 'keydown'; e.preventDefault(); } if (e.type === 'keydown' && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); interact(); } if (e.type === 'keydown' && e.code === 'KeyF') toggleLamp(); };
  addEventListener('keydown', kd); addEventListener('keyup', kd);
  /* regard : glisser ; déplacement : joystick à gauche sur mobile */
  const cv = renderer.domElement; let look = null, joy = null;
  const hud = document.createElement('div'); hud.className = 'nuitHud';
  hud.innerHTML = `<div class="nuitCross"></div><div class="nuitTime" data-t></div><button class="nuitAct" data-act hidden></button><div class="nuitJoy" data-joy><i></i></div><div class="nuitMsg" data-msg></div><div class="nuitFlash" data-flash></div><div class="nuitModal" data-modal hidden><div class="nuitBox"><button class="nuitX" data-x aria-label="Fermer">Fermer</button><div data-body></div></div></div><div class="nuitStart" data-start><div><h3>Nocturne</h3><p>La porte vient de claquer derrière vous. Les chaînes sont fermées de l'intérieur. Quelqu'un ne veut pas que vous partiez.</p><p class="mute">Casque recommandé. Sur ordinateur : flèches ou ZQSD pour avancer, glisse pour regarder, E pour examiner, F pour la lampe. Sur téléphone : joystick à gauche, glisse à droite pour regarder.</p><button data-go>Entrer dans la maison</button></div></div>`;
  v.el.append(hud);
  const $h = s => hud.querySelector(s);
  cv.addEventListener('pointerdown', e => { if (modalOpen) return; look = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!look || e.pointerId !== look.id) return; P.yaw -= (e.clientX - look.x) * .0045; P.pitch = Math.max(-1.25, Math.min(1.25, P.pitch - (e.clientY - look.y) * .0038)); look.x = e.clientX; look.y = e.clientY; });
  cv.addEventListener('pointerup', () => look = null); cv.addEventListener('pointercancel', () => look = null);
  const joyEl = $h('[data-joy]');
  joyEl.addEventListener('pointerdown', e => { e.preventDefault(); const r = joyEl.getBoundingClientRect(); joy = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2, dx: 0, dy: 0 }; joyEl.setPointerCapture(e.pointerId); });
  joyEl.addEventListener('pointermove', e => { if (!joy) return; let dx = (e.clientX - joy.cx) / 45, dy = (e.clientY - joy.cy) / 45; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } joy.dx = dx; joy.dy = dy; joyEl.querySelector('i').style.transform = `translate(${dx * 30}px,${dy * 30}px)`; });
  const joyEnd = () => { joy = null; joyEl.querySelector('i').style.transform = ''; }; joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
  let gyro = null, g0 = null; const onOri = e => { if (e.alpha != null) gyro = e; };

  /* ---------------- interactions ---------------- */
  const msg = (t, ms = 3500) => { const m = $h('[data-msg]'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.t); msg.t = setTimeout(() => m.classList.remove('on'), ms); };
  const flash = (col = '#ff0000') => { const f = $h('[data-flash]'); f.style.background = col; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); };
  const scare = (big = true) => { if (sound) A?.sting(); navigator.vibrate?.(big ? [220, 80, 320] : [120]); flash(big ? '#ff1a1a' : '#ffffff'); };
  function modal(title, html, bind) { modalOpen = true; Object.keys(keysDown).forEach(k => keysDown[k] = false); const m = $h('[data-modal]'); m.hidden = false; $h('[data-body]').innerHTML = `<h3>${title}</h3>${html}`; bind?.($h('[data-body]')); }
  function closeModal() { $h('[data-modal]').hidden = true; modalOpen = false; }
  $h('[data-x]').onclick = closeModal;
  const d0 = () => g() || fresh();
  const locked = k => { const d = d0(); return d.lock?.[k] && d.lock[k] > Date.now(); };
  function fail(k) { save(d => { d.fails[k] = (d.fails[k] || 0) + 1; if (d.fails[k] % LOCKN === 0) d.lock[k] = Date.now() + LOCKMS; }); if (sound) A?.thud(); navigator.vibrate?.(60); }
  const see = k => { if (!d0().seen?.[k]) save(d => { d.seen[k] = 1; }); };
  const give = (it, txt) => { save(d => { if (!d.inv.includes(it)) d.inv.push(it); }); msg('Ajouté au sac : ' + ITEMS[it] + (txt ? '. ' + txt : '')); };
  const solve = (k, fn) => save(d => { d.solved[k] = Date.now(); fn?.(d); });
  const lockMsg = k => `<p class="nuitErr">Trop d'erreurs. Le mécanisme se bloque encore ${clock(d0().lock[k] - Date.now())}.</p>`;

  const INTER = [
    { id: 'front', name: 'Porte d\'entrée', pos: [4, 1.2, .2], r: 2.2, act() { const d = d0(); if (d.solved.portrait) { escape(); return; } modal('La porte d\'entrée', `<p>Deux chaînes rouillées, un cadenas en laiton. La serrure n'a pas de trou de clé : juste un écusson gravé d'une rose.</p><p class="mute">Elle ne s'ouvrira pas tant que la maison ne vous laissera pas partir.</p>`); } },
    { id: 'coat', name: 'Manteau', pos: [.8, 1.2, 1], r: 1.9, act() { const d = d0(); if (!has(d, 'lettre')) { give('lettre'); see('lettre'); } modal('Le manteau', `<p>Un manteau d'homme, humide, qui sent la pluie. Dans la poche intérieure, une lettre pliée en quatre :</p><blockquote>« Mon Élise,<br>je t'attendrai dans le hall jusqu'à ce que les deux aiguilles s'embrassent une dernière fois avant minuit. Ensuite, il sera trop tard, et notre porte restera close — celle qui s'ouvre sur le jour de ta naissance.<br>— A. »</blockquote>`); } },
    { id: 'mirror', name: 'Miroir', pos: [.1, 1.6, 3.4], r: 1.8, act() { const d = d0(); modal('Le miroir', `<p>Ton reflet, la lampe… et derrière toi, dans le fond du hall, une forme sombre qui n'y était pas.</p>`); if (!d.seen.mirror) { see('mirror'); setTimeout(() => { closeModal(); appear(6.5, 3, 900); scare(true); }, 1800); } } },
    { id: 'stairs', name: 'Escalier condamné', pos: [.9, 1, 3.4], r: 1.9, act() { modal('L\'escalier', '<p>Des planches clouées en travers. Quelqu\'un a gravé dans le bois : « PAS EN HAUT ». Des pas résonnent pourtant à l\'étage.</p>'); if (sound) setTimeout(() => A?.knock(4), 800); } },
    { id: 'clock', name: 'Horloge comtoise', pos: [7.4, 1.6, 5.2], r: 2.1, act: clockUI },
    { id: 'libdoor', name: 'Porte de la bibliothèque', pos: [2.4, 1.3, 5.9], r: 2.1, act: codeUI },
    { id: 'fire', name: 'Cheminée', pos: [12, .9, .5], r: 2.2, act() { const d = d0(); if (!d.solved.piano) modal('La cheminée', '<p>Froide depuis longtemps. Une brique, à droite, sonne creux quand tu la touches… mais elle ne bouge pas. Un mécanisme semble la retenir.</p>'); else modal('La cheminée', `<p>La brique creuse s'est descellée. ${has(d, 'fusible') ? 'Il n\'y a plus rien derrière.' : ''}</p>`); } },
    { id: 'armchair', name: 'Fauteuil', pos: [11, .6, 3.6], r: 1.7, act() { const d = d0(); if (!has(d, 'manivelle')) { give('manivelle', 'Elle était coincée sous le coussin'); modal('Le fauteuil', '<p>Sous le coussin, tes doigts rencontrent du métal froid : une <b>manivelle</b>. Elle a la forme de celles qu\'on insère dans les vieux gramophones.</p>'); } else modal('Le fauteuil', '<p>Le coussin est encore tiède. Personne ne s\'est assis ici depuis des années.</p>'); } },
    { id: 'armchair2', name: 'Fauteuil', pos: [13.2, .6, 3.6], r: 1.7, act() { modal('Le fauteuil', '<p>Rien sous le coussin. Juste un long cheveu noir.</p>'); } },
    { id: 'gramo', name: 'Gramophone', pos: [9.4, 1, 7], r: 1.9, act: gramoUI },
    { id: 'piano', name: 'Piano', pos: [15, 1, 3.2], r: 2.0, act: pianoUI },
    ...PORTS.map(p => ({ id: p.id, name: 'Portrait : ' + p.name, pos: [p.x, 1.9, 7.8], r: 2.4, act: () => portraitUI(p) })),
    { id: 'desk', name: 'Bureau', pos: [4.4, .8, 9.2], r: 1.9, act: deskUI },
    { id: 'globe', name: 'Globe', pos: [6.6, 1.25, 11.4], r: 1.9, act: globeUI },
    { id: 'books', name: 'Bibliothèque', pos: [4, 1.4, 12.5], r: 2.0, act() { modal('Les livres', '<p>Des traités de botanique, des atlas, un recueil de poèmes annoté. Une page cornée : « La rose sous ma fenêtre, la lune sur la mer, et ta clé, qui ouvre tout. » La même écriture fine que dans le journal ?</p>'); } },
    { id: 'rug', name: 'Tapis', pos: [2.2, .1, 10.8], r: 1.7, act() { const d = d0(); if (!d.solved.globe) modal('Le tapis', '<p>Sous le tapis, une trappe en bois. Pas de poignée. Elle est verrouillée par-dessous, par un mécanisme relié à… quelque chose dans la pièce.</p>'); else { closeModal(); goCave(true); } } },
    { id: 'ladder', name: 'Échelle', pos: [1.2, 1.2, 30.4], r: 1.8, act() { goCave(false); } },
    { id: 'fuse', name: 'Tableau électrique', pos: [8.8, 1.4, 33.2], r: 2.0, act: fuseUI },
    { id: 'trunk', name: 'Malle', pos: [4.5, .5, 36.2], r: 2.0, act: trunkUI },
  ];
  /* mesh cliquables */
  INTER.forEach(o => { const s = new T.Mesh(new T.SphereGeometry(.45, 8, 6), new T.MeshBasicMaterial({ visible: false })); s.position.set(...o.pos); s.userData.inter = o; scene.add(s); o.mesh = s; });
  const ray = new T.Raycaster(); let target = null;
  function aim() {
    ray.setFromCamera(new T.Vector2(0, 0), camera); ray.far = 3.2;
    const hit = ray.intersectObjects(INTER.map(o => o.mesh))[0];
    const o = hit && hit.object.userData.inter;
    target = o && Math.hypot(o.pos[0] - P.x, o.pos[2] - P.z) < o.r + .4 ? o : null;
    const b = $h('[data-act]'); b.hidden = !target || modalOpen; if (target) b.textContent = 'Examiner : ' + target.name;
  }
  $h('[data-act]').onclick = () => interact();
  function interact() { if (modalOpen || !target) return; target.act(); }

  /* --- énigmes --- */
  function clockUI() {
    const d = d0();
    if (d.solved.horloge) return modal('L\'horloge', `<p>Le balancier bat de nouveau. Le petit compartiment est ouvert${has(d, 'cle') ? ', vide' : ''}.</p>`);
    if (!d.seen.lettre) return modal('L\'horloge comtoise', '<p>Arrêtée sur 3 h 17. Les aiguilles se règlent à la main, mais à quelle heure ? Il te manque quelque chose.</p>');
    let h = +(clockUI.h || 3), m = +(clockUI.m || 17);
    modal('L\'horloge comtoise', `${locked('horloge') ? lockMsg('horloge') : ''}<p>À quelle heure les aiguilles doivent-elles « s'embrasser une dernière fois avant minuit » ?</p><div class="nuitRow"><button data-hm>−</button><b data-hv></b><button data-hp>+</button><span>h</span><button data-mm>−</button><b data-mv></b><button data-mp>+</button><span>min</span></div><button data-ok ${locked('horloge') ? 'disabled' : ''}>Régler l'horloge</button>`, b => {
      const up = () => { b.querySelector('[data-hv]').textContent = h; b.querySelector('[data-mv]').textContent = String(m).padStart(2, '0'); drawFace(h, m); clockUI.h = h; clockUI.m = m; };
      b.querySelector('[data-hm]').onclick = () => { h = h > 1 ? h - 1 : 12; up(); }; b.querySelector('[data-hp]').onclick = () => { h = h < 12 ? h + 1 : 1; up(); };
      b.querySelector('[data-mm]').onclick = () => { m = (m + 59) % 60; up(); }; b.querySelector('[data-mp]').onclick = () => { m = (m + 1) % 60; up(); }; up();
      b.querySelector('[data-ok]').onclick = () => {
        if (h === 10 && (m === 54 || m === 55)) { solve('horloge', d => { if (!d.inv.includes('cle')) d.inv.push('cle'); }); closeModal(); if (sound) { A?.gong(3); setTimeout(() => A?.whisper(2.4), 2200); } msg('Le balancier repart. Trois coups. Un tiroir s\'ouvre sous le cadran : une petite clé en laiton.', 6000); flicker(1500); }
        else { fail('horloge'); b.querySelector('h3')?.after(Object.assign(document.createElement('p'), { className: 'nuitErr', textContent: 'Rien ne se passe. Le balancier reste immobile.' })); }
      };
    });
  }
  function codeUI() {
    const d = d0(); see('porte');
    if (d.solved.porte) return modal('La porte', '<p>Elle est ouverte.</p>');
    let code = '';
    modal('La porte de la bibliothèque', `${locked('porte') ? lockMsg('porte') : ''}<p>Un clavier en laiton, 4 chiffres. Gravé au-dessus : <b>JJ · MM</b>.</p><div class="nuitCode" data-code>____</div><div class="nuitPad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, 'OK'].map(k => `<button data-k="${k}" ${locked('porte') ? 'disabled' : ''}>${k}</button>`).join('')}</div>`, b => {
      const show = () => b.querySelector('[data-code]').textContent = (code + '____').slice(0, 4);
      b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => {
        const k = x.dataset.k; if (sound) A?.note(800 + Math.random() * 40, .08, .1);
        if (k === '⌫') code = code.slice(0, -1); else if (k === 'OK') { if (code === '1703') { solve('porte'); closeModal(); if (sound) { A?.creak(); } msg('Un déclic. La porte de la bibliothèque s\'entrouvre en grinçant.', 5000); } else { fail('porte'); code = ''; b.querySelector('[data-code]').classList.add('bad'); setTimeout(() => b.querySelector('[data-code]')?.classList.remove('bad'), 600); } }
        else if (code.length < 4) code += k; show();
      });
    });
  }
  function gramoUI() {
    const d = d0();
    if (!has(d, 'manivelle')) return modal('Le gramophone', '<p>Un disque est posé sur le plateau : « Bagatelle en la mineur ». Le remontoir a disparu : impossible de le faire tourner.</p>');
    modal('Le gramophone', '<p>Tu insères la manivelle et tu remontes le ressort. Le disque grésille…</p><button data-play>Écouter le disque</button>', b => b.querySelector('[data-play]').onclick = () => { MEL.forEach((n, i) => setTimeout(() => sound && A?.note(NOTE[n] * (n === 'Mi' && [0, 2, 4].includes(i) ? 1 : 1), .3, 1.2), 380 * i)); setTimeout(() => { if (sound) A?.whisper(1.5); }, 380 * 10); });
  }
  function pianoUI() {
    const d = d0(); see('partition');
    if (d.solved.piano) return modal('Le piano', '<p>Le couvercle est fermé. Tu n\'as plus envie d\'y toucher.</p>');
    let seq = [];
    const ks = ['Do', 'Do#', 'Ré', 'Ré#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
    modal('Le piano', `${locked('piano') ? lockMsg('piano') : ''}<p>Sur le pupitre, une partition déchirée. On lit le titre : « Pour É… », et seulement trois notes : <b>Mi, Ré#, Mi…</b> Le reste a été arraché.</p><div class="nuitPiano">${ks.map(k => `<button data-n="${k}" class="${k.includes('#') ? 'blk' : ''}" ${locked('piano') ? 'disabled' : ''}>${k}</button>`).join('')}</div><p class="mute" data-seq>Joue la mélodie complète.</p><button class="ghost" data-clr>Recommencer</button>`, b => {
      const sh = () => b.querySelector('[data-seq]').textContent = seq.length ? seq.join(' · ') : 'Joue la mélodie complète.';
      b.querySelector('[data-clr]').onclick = () => { seq = []; sh(); };
      b.querySelectorAll('[data-n]').forEach(x => x.onclick = () => {
        const n = x.dataset.n; if (sound) A?.note(NOTE[n], .35, 1.2); seq.push(n); sh();
        if (seq.length === MEL.length) {
          if (seq.every((s, i) => s === MEL[i])) { solve('piano', d => { if (!d.inv.includes('fusible')) d.inv.push('fusible'); if (!d.inv.includes('journal')) d.inv.push('journal'); }); closeModal(); candlesOut(3500); if (sound) setTimeout(() => A?.chord(), 600); msg('Toutes les bougies s\'éteignent. Le piano joue un accord tout seul. Dans la cheminée, une brique est tombée : derrière, un fusible et une page de journal.', 8000); brick.visible = false; }
          else { fail('piano'); seq = []; setTimeout(sh, 300); if (sound) A?.chord(); }
        }
      });
    });
  }
  function portraitUI(p) {
    const d = d0();
    if (p.elise && has(d, 'bague') && !d.solved.portrait) { solve('portrait'); closeModal(); ending(); return; }
    modal(p.name, `<p>${p.elise ? (d.solved.portrait ? 'Élise sourit. La bague brille à son doigt.' : 'Le visage a été lacéré au couteau. Seule la main, sur le côté, est intacte : il manque quelque chose à son annulaire.') : 'Un regard sévère, presque vivant à la lumière de la lampe.'}</p><p class="nuitPlaque">${esc(p.plaque)}</p>`);
    if (p.elise && !d.seen.eyes) { see('eyes'); setTimeout(() => { eyes.visible = true; if (sound) A?.whisper(2); setTimeout(() => eyes.visible = false, 1400); }, 2500); }
  }
  function deskUI() {
    const d = d0();
    if (!has(d, 'cle') && !d.solved.tiroir) return modal('Le bureau', '<p>Un buvard taché d\'encre, une plume sèche. Le tiroir est fermé à clé : une toute petite serrure en laiton.</p>');
    if (!d.solved.tiroir) { solve('tiroir', d => { if (!d.inv.includes('uv')) d.inv.push('uv'); }); $q('[data-uv]').hidden = false; }
    modal('Le tiroir du bureau', `<p>La petite clé tourne. Dans le tiroir : une <b>lampe à ultraviolets</b> et une lettre d'Élise.</p><blockquote>« Je fuirai avec toi vers la ville que seuls ceux qui voient l'invisible trouveront. Je l'ai écrite sur nos murs, là où personne ne lève les yeux. Le globe saura nous y mener. »</blockquote><p class="mute">Bouton « UV » en haut : la lampe change de lumière.</p>`);
  }
  function globeUI() {
    const d = d0();
    if (d.solved.globe) return modal('Le globe', '<p>Il est arrêté sur le golfe de Guinée.</p>');
    const C = ['Lagos', 'Accra', 'Lomé', 'Ouidah', 'Cotonou', 'Porto-Novo', 'Abidjan', 'Dakar'];
    modal('Le globe', `${locked('globe') ? lockMsg('globe') : ''}<p>Le globe tourne sur son axe. Sur le socle, une aiguille et une liste de villes gravées. Où Élise voulait-elle fuir ?</p><div class="nuitGrid">${C.map(c => `<button data-c="${c}" ${locked('globe') ? 'disabled' : ''}>${c}</button>`).join('')}</div>`, b => b.querySelectorAll('[data-c]').forEach(x => x.onclick = () => {
      if (x.dataset.c === 'Cotonou') { solve('globe'); closeModal(); if (sound) { A?.thunder(); setTimeout(() => A?.creak(), 1200); } msg('Le globe s\'arrête dans un claquement. Sous le tapis, une trappe s\'est déverrouillée.', 6000); rug2.position.x = 3.6; flicker(2000); }
      else { fail('globe'); if (sound) A?.thud(); x.disabled = true; }
    }));
  }
  function fuseUI() {
    const d = d0(); see('fusibles');
    if (d.solved.leviers) return modal('Le tableau électrique', '<p>Tous les voyants sont allumés.</p>');
    if (!has(d, 'fusible') && !d.fuseIn) return modal('Le tableau électrique', '<p>Cinq leviers rouges et un emplacement vide, en forme de fusible en céramique. Sans lui, rien ne marchera.</p>');
    if (!d.fuseIn) save(x => { x.fuseIn = 1; });
    let L = (d.levers || [0, 0, 1, 0, 0]).slice();
    modal('Le tableau électrique', `${locked('leviers') ? lockMsg('leviers') : ''}<p>Le fusible est en place. Chaque levier semble relié à ses voisins… Il faut que les cinq voyants s'allument.</p><div class="nuitLev">${L.map((x, i) => `<button data-l="${i}" ${locked('leviers') ? 'disabled' : ''}><span class="lamp"></span>${i + 1}</button>`).join('')}</div><button class="ghost" data-reset>Tout remettre comme avant</button>`, b => {
      const up = () => { b.querySelectorAll('[data-l]').forEach((x, i) => x.classList.toggle('on', !!L[i])); leverM.forEach((m, i) => m.rotation.x = L[i] ? -.6 : .6); };
      b.querySelectorAll('[data-l]').forEach(x => x.onclick = () => { const i = +x.dataset.l; [i - 1, i, i + 1].forEach(j => { if (j >= 0 && j < 5) L[j] = L[j] ? 0 : 1; }); if (sound) A?.thud(); up(); save(s => { s.levers = L; }); if (L.every(Boolean)) { solve('leviers'); closeModal(); powerOn(); } });
      b.querySelector('[data-reset]').onclick = () => { L = [0, 0, 1, 0, 0]; up(); save(s => { s.levers = L; }); fail('leviers'); };
      up();
    });
  }
  function trunkUI() {
    const d = d0();
    if (!d.solved.leviers) return modal('La malle', '<p>Trop sombre pour distinguer quoi que ce soit sur la serrure. Il faudrait de la vraie lumière.</p>');
    if (d.solved.malle) return modal('La malle', '<p>Ouverte. Une robe de mariée pliée avec soin, et l\'odeur des roses fanées.</p>');
    const S = ['Soleil', 'Lune', 'Étoile', 'Rose', 'Clé', 'Cœur', 'Oiseau', 'Croix'];
    let pick = [];
    modal('La malle d\'Élise', `${locked('malle') ? lockMsg('malle') : ''}<p>Une serrure à trois disques gravés de symboles. Il faut les tourner dans le bon ordre.</p><p class="mute">Page du journal : « Trois choses me visitent chaque jour : au réveil, ce qui pousse sous ma fenêtre ; à midi, rien ; le soir, ce qui monte sur la mer ; et pour toujours, ce qui ouvre ton cœur. »</p><div class="nuitGrid">${S.map(s => `<button data-s="${s}" ${locked('malle') ? 'disabled' : ''}>${s}</button>`).join('')}</div><p data-pick class="nuitCode">— · — · —</p>`, b => b.querySelectorAll('[data-s]').forEach(x => x.onclick = () => {
      pick.push(x.dataset.s); b.querySelector('[data-pick]').textContent = [...pick, '—', '—', '—'].slice(0, 3).join(' · '); if (sound) A?.note(200 + pick.length * 60, .15, .3);
      if (pick.length === 3) { if (pick.join() === 'Rose,Lune,Clé') { solve('malle', d => { if (!d.inv.includes('bague')) d.inv.push('bague'); }); closeModal(); if (sound) { A?.whisper(3); } msg('Le couvercle se soulève. Sous la robe : une bague de fiançailles. Une voix, tout près : « Rends-la-moi. »', 7000); appear(4.5, 33, 1200); } else { fail('malle'); pick = []; setTimeout(() => b.querySelector('[data-pick]') && (b.querySelector('[data-pick]').textContent = '— · — · —'), 400); } }
    }));
  }
  /* --- effets --- */
  let flickT = 0; const flicker = ms => { flickT = performance.now() + ms; };
  let candleOff = 0; const candlesOut = ms => { candleOff = performance.now() + ms; };
  let ghostT = 0; function appear(x, z, ms) { ghost.position.set(x, 0, z); ghost.lookAt(P.x, 0, P.z); ghost.visible = true; ghostT = performance.now() + ms; }
  function powerOn() { if (sound) { A?.thud(); setTimeout(() => A?.calm(), 600); } flicker(1800); setTimeout(() => { power.forEach(L => { L.intensity = 5; L.userData.bulb.material.emissiveIntensity = 2.5; }); amb.intensity = .25; scene.fog.density = .03; appear(P.x - Math.sin(P.yaw) * -2.2, P.z - Math.cos(P.yaw) * -2.2, 500); }, 1800); msg('Le courant revient dans toute la maison. Les ampoules grésillent… et s\'allument.', 6000); }
  function goCave(down) { flash('#000'); if (sound) A?.creak(); if (down) { P.x = 1.8; P.z = 31.3; P.cave = true; P.yaw = Math.PI; if (!d0().seen.cave) { see('cave'); setTimeout(() => sound && A?.knock(3), 2500); } } else { P.x = 3; P.z = 10.8; P.cave = false; P.yaw = 0; } }
  function ending() { if (sound) { A?.whisper(3); A?.chord(); } ptex.p4 = paint(PORTS[3], true); portMesh.p4.material.map = ptex.p4; portMesh.p4.material.needsUpdate = true; flicker(2500); msg('La bague glisse au doigt d\'Élise. Son visage se recompose et sourit. Quelque part dans le hall, des chaînes tombent sur le sol.', 9000); setTimeout(() => { chains.visible = false; front.position.x = 4.6; front.rotation.y = -1.2; const i = walls.indexOf(frontB); if (i >= 0) walls.splice(i, 1); }, 2500); }
  function escape() {
    const d = d0(); if (d.end) return;
    save(x => { x.end = Date.now(); });
    const t = elapsed({ ...d, end: Date.now() }); const best = st.games[REC]?.best;
    if (!best || t < best) saveGame(REC, { best: t, at: Date.now() });
    celebrate(14); navigator.vibrate?.([100, 60, 100, 60, 300]);
    notify('game', `Nocturne : vous êtes sortis de la maison Vauclair en ${clock(t)} !`, { force: true });
    modal('Vous êtes libres', `<p>La porte s'ouvre sur la nuit fraîche. Derrière vous, au premier étage, une fenêtre s'éclaire : une jeune femme en robe blanche vous fait signe, puis disparaît.</p><p class="nuitCode">${clock(t)}</p><p class="mute">Temps total, indices compris${best ? ` · record : ${clock(Math.min(best, t))}` : ''}.</p>`);
  }
  /* --- sac et indices --- */
  const $q = s => v.el.querySelector(s);
  $q('[data-bag]').onclick = () => { const d = d0(); modal('Le sac', d.inv.length ? `<ul class="nuitInv">${d.inv.map(i => `<li>${ITEMS[i] || i}</li>`).join('')}</ul>` : '<p>Vide.</p>'); };
  $q('[data-hint]').onclick = () => {
    const d = d0(), open = Object.entries(PUZ).filter(([k, p]) => !d.solved[k] && p.need(d));
    modal('Indices', open.length ? `<p class="mute">Chaque indice ajoute 5 minutes à votre temps, pour vous deux.</p>${open.map(([k, p]) => { const n = d.hints[k] || 0; return `<div class="nuitHint"><b>${p.name}</b>${p.h.slice(0, n).map(t => `<p>${esc(t)}</p>`).join('')}${n < p.h.length ? `<button class="ghost" data-h="${k}">${n ? 'Indice suivant' : 'Voir un indice'}</button>` : ''}</div>`; }).join('')}` : '<p>Explore encore : fouille chaque pièce, chaque meuble. Tant que vous n\'avez rien trouvé, il n\'y a pas d\'indice à donner.</p>', b => b.querySelectorAll('[data-h]').forEach(x => x.onclick = () => { save(s => { s.hints[x.dataset.h] = (s.hints[x.dataset.h] || 0) + 1; }); setTimeout(() => $q('[data-hint]').click(), 250); }));
  };
  const toggleLamp = () => { lampOn = !lampOn; $q('[data-lamp]').classList.toggle('on', lampOn); if (sound) A?.note(2000, .05, .05); };
  $q('[data-lamp]').onclick = toggleLamp;
  $q('[data-uv]').onclick = () => { uvOn = !uvOn; $q('[data-uv]').classList.toggle('on', uvOn); lamp.color.set(uvOn ? '#7a3cff' : '#fff1d6'); lamp.intensity = uvOn ? 22 : 34; };
  $q('[data-snd]').onclick = e => { sound = !sound; e.target.classList.toggle('on', sound); A && (A.master.gain.value = sound ? .9 : 0); };
  if (has(d0(), 'uv')) $q('[data-uv]').hidden = false;

  /* --- état partagé : appliquer ce que l'autre a résolu --- */
  function apply(d) {
    if (!d) return;
    if (d.solved.porte) { libDoor.position.x = 1.6; libDoor.rotation.y = 1.3; const i = walls.indexOf(libB); if (i >= 0) walls.splice(i, 1); }
    if (d.solved.piano) brick.visible = false;
    if (d.solved.globe) rug2.position.x = 3.6, trap.position.y = -.4;
    if (d.solved.leviers && !power[0].intensity) { power.forEach(L => { L.intensity = 5; L.userData.bulb.material.emissiveIntensity = 2.5; }); amb.intensity = .25; scene.fog.density = .03; }
    if (d.solved.malle) tl.rotation.x = -1.2, tl.position.set(0, .75, -.3);
    if (d.solved.portrait && chains.visible) { ptex.p4 = paint(PORTS[3], true); portMesh.p4.material.map = ptex.p4; portMesh.p4.material.needsUpdate = true; chains.visible = false; front.position.x = 4.6; front.rotation.y = -1.2; const i = walls.indexOf(frontB); if (i >= 0) walls.splice(i, 1); }
    if (d.solved.horloge) drawFace(10, 54);
    if (d.inv?.includes('uv')) $q('[data-uv]').hidden = false;
    if (d.levers) leverM.forEach((m, i) => m.rotation.x = d.levers[i] ? -.6 : .6);
  }
  const unG = d => apply(d); opts.onGame?.(unG); apply(g());
  /* partenaire */
  let peer = null; opts.onPeer?.(p => { peer = { ...p, at: performance.now() }; });
  let lastSend = 0;

  /* --- démarrage (il faut un geste pour le son) --- */
  $h('[data-go]').onclick = () => {
    $h('[data-start]').remove();
    try { A?.ac.resume(); } catch (e) { }
    if (!g()) saveGame(KEY, fresh());
    if (sound) { A?.creak(); setTimeout(() => A?.thud(), 500); }
    msg('La porte a claqué. Les chaînes sont verrouillées. Fouillez la maison.', 6000);
    try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(r => r === 'granted' && addEventListener('deviceorientation', onOri)).catch(() => { }); else if (/Android|iPhone|iPad/i.test(navigator.userAgent)) addEventListener('deviceorientation', onOri); } catch (e) { }
    started = true;
  };
  let started = false, nextAmb = performance.now() + 15000, beat = 0, seenSalon = false, seenLib = false;

  /* --- boucle --- */
  v.onFrame((dt, t) => {
    const now = performance.now();
    if (started && !modalOpen) {
      let f = (keysDown.f ? 1 : 0) - (keysDown.b ? 1 : 0), s = (keysDown.r ? 1 : 0) - (keysDown.l ? 1 : 0);
      if (joy) { f = -joy.dy; s = joy.dx; }
      if (keysDown.tl) P.yaw += dt * 1.8; if (keysDown.tr) P.yaw -= dt * 1.8;
      const sp = 1.9 * dt; if (f || s) { moveBy((-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * sp, (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * sp); }
      if (gyro) { if (g0 == null) g0 = gyro.alpha; let da = gyro.alpha - g0; if (da > 180) da -= 360; if (da < -180) da += 360; P.yaw += da * Math.PI / 180; g0 = gyro.alpha; }
      const bob = (f || s) ? Math.sin(t * 9) * .025 : 0;
      camera.position.set(P.x, P.y + bob, P.z);
      camera.rotation.set(0, 0, 0); camera.rotation.order = 'YXZ'; camera.rotation.y = P.yaw; camera.rotation.x = P.pitch;
    } else if (!started) { camera.position.set(P.x, P.y, P.z); camera.rotation.order = 'YXZ'; camera.rotation.set(P.pitch, P.yaw, 0); }
    /* lampe */
    const fwd = new T.Vector3(0, 0, -1).applyEuler(camera.rotation);
    lamp.position.copy(camera.position).add(new T.Vector3(.15, -.15, 0).applyEuler(camera.rotation)); lamp.target.position.copy(camera.position).add(fwd);
    let li = lampOn ? (uvOn ? 22 : 34) : 0;
    if (now < flickT) li *= Math.random() < .5 ? 0 : Math.random();
    lamp.intensity = li;
    /* écritures UV : visibles dans le cône de la lampe UV */
    uvTexts.forEach(m => { let o = 0; if (uvOn && lampOn) { const to = m.position.clone().sub(camera.position), dist = to.length(); to.normalize(); const c = to.dot(fwd); if (dist < 7 && c > .86) o = Math.min(1, (c - .86) / .08) * Math.min(1, (7 - dist) / 2); } m.material.opacity += (o - m.material.opacity) * .2; });
    /* bougies */
    candleLights.forEach((c, i) => { const off = now < candleOff; c.L.intensity = off ? 0 : c.base * (.8 + Math.sin(t * 11 + i * 3) * .12 + Math.random() * .1); c.fl.visible = !off; });
    if (ghost.visible && now > ghostT) ghost.visible = false;
    /* ambiance */
    if (started && sound && A) {
      const d = d0(), inCave = P.z > 29;
      if (now > nextAmb) { nextAmb = now + 22000 + Math.random() * 35000; const r = Math.random(); if (inCave) (r < .5 ? A.drip() : r < .8 ? A.knock(2) : A.whisper()); else (r < .35 ? A.creak() : r < .6 ? A.whisper() : r < .8 ? (flicker(900), A.thud()) : A.knock(3)); }
      if (inCave && !d.solved.malle) { const dist = Math.hypot(P.x - 4.5, P.z - 36.2), k = Math.max(0, 1 - dist / 7); if (k > 0 && now > beat) { A.heart(.4 + k); beat = now + 1100 - k * 550; } A.tense(k); }
      else if (!d.solved.leviers) A.tense(.2);
      if (inCave && Math.random() < .004) A.drip();
      if (!seenSalon && P.x > 8.5 && P.z < 8) { seenSalon = true; setTimeout(() => A.note(65.4, .5, 3), 1200); }
      if (!seenLib && P.z > 6.3 && P.z < 13) { seenLib = true; candlesOut(2500); A.thud(); setTimeout(() => A.thud(), 220); msg('Des livres tombent quelque part dans la pièce.', 3000); }
    }
    /* partenaire */
    if (peer && now - peer.at < 4000) {
      pOrb.visible = true; pOrb.position.set(peer.x, peer.y - .1, peer.z); pLamp.intensity = peer.lamp ? (peer.uv ? 14 : 20) : 0; pLamp.color.set(peer.uv ? '#7a3cff' : '#cfe0ff');
      pLamp.position.set(peer.x, peer.y, peer.z); pLamp.target.position.set(peer.x - Math.sin(peer.yaw) * Math.cos(peer.pitch), peer.y + Math.sin(peer.pitch), peer.z - Math.cos(peer.yaw) * Math.cos(peer.pitch));
    } else { pOrb.visible = false; pLamp.intensity = 0; }
    if (opts.send && now - lastSend > 140 && started) { lastSend = now; opts.send({ x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), yaw: +P.yaw.toFixed(3), pitch: +P.pitch.toFixed(3), lamp: lampOn ? 1 : 0, uv: uvOn ? 1 : 0 }); }
    /* temps */
    const d = g(); if (d) $h('[data-t]').textContent = clock(elapsed(d)) + (Object.values(d.hints || {}).reduce((a, n) => a + n, 0) ? ' (indices compris)' : '');
    aim();
  });
  v.onClose = () => { removeEventListener('keydown', kd); removeEventListener('keyup', kd); removeEventListener('deviceorientation', onOri); A?.close(); opts.onClose?.(); };
  return { apply };
}

/* ---------------- carte du jeu ---------------- */
export function initNuit() {
  const W = $('nuitWrap'); if (!W) return;
  let gameFn = null, peerFn = null, open = null;
  const render = () => {
    const d = g(), r = st.games[REC];
    W.innerHTML = `<div class="nuitCard"><h3>Nocturne — la maison Vauclair</h3>
      <p>1931. Le soir de ses fiançailles, Élise Vauclair a disparu dans la maison familiale. Cette nuit, la porte vient de se refermer derrière vous deux.</p>
      <p class="mute">Escape game en 3D à la première personne, à deux dans la même maison : vous voyez la lampe de l'autre dans le noir. Frayeurs, sons, vibrations. Très difficile : comptez une à deux heures. Casque conseillé.</p>
      ${r?.best ? `<p>Votre record : <b>${clock(r.best)}</b></p>` : ''}
      ${d?.end ? `<p>Dernière partie terminée en <b>${clock(d.end - d.start + Object.values(d.hints || {}).reduce((a, n) => a + n * PEN, 0))}</b>.</p>` : d ? `<p>Partie en cours : ${Object.keys(d.solved || {}).length} mécanisme${Object.keys(d.solved || {}).length > 1 ? 's' : ''} débloqué${Object.keys(d.solved || {}).length > 1 ? 's' : ''}.</p>` : ''}
      <div class="row"><button data-in>${d && !d.end ? 'Reprendre' : 'Entrer dans la maison'}</button>${d ? '<button class="ghost" data-reset>Nouvelle partie</button>' : ''}</div></div>`;
    W.querySelector('[data-in]').onclick = async () => { if (open) return; open = await openNuit({ send: p => send('nuit-pos', p), onPeer: fn => peerFn = fn, onGame: fn => gameFn = fn, onClose: () => { open = null; gameFn = null; peerFn = null; render(); } }); if (open) notify('game', 'Nocturne : je suis entré·e dans la maison Vauclair… rejoins-moi.', { force: false }); };
    W.querySelector('[data-reset]')?.addEventListener('click', () => { if (confirm('Recommencer Nocturne depuis le début, pour vous deux ?')) saveGame(KEY, fresh()); });
  };
  render();
  onGame(KEY, d => { gameFn?.(d); if (!open) render(); });
  onGame(REC, () => !open && render());
  listen('nuit-pos', p => peerFn?.(p));
}
