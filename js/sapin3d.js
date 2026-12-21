import { viewer, TEX, picker, svgImage } from './v3d.js?v=50';

/* Le même sapin en 3D : les décorations posées en 2D s'enroulent autour de l'arbre */
const TIERS = [[70, 245, 110], [160, 380, 160], [260, 510, 205], [380, 610, 245]]; /* haut, bas, demi-largeur au bas (2D) */
const S = 2.1 / 540; /* 2D → mètres */
const H0 = .32; /* hauteur du bas des branches */
function hw(y) { let w = 0; TIERS.forEach(([t, b, h]) => { if (y >= t && y <= b) w = Math.max(w, h * (y - t) / (b - t)); }); return w; }
const height = y => (610 - y) * S + H0;
const SPREAD = Math.PI * .92;

export async function openSapin3D(get, { shape, add, toast, onClose } = {}) {
  let v;
  try { v = await viewer({ title: 'Notre sapin en 3D', bg: '#120f1c', tools: '<button data-rot class="on">Tourner</button>' }); }
  catch (e) { toast?.('La 3D n\'est pas disponible sur cet appareil.'); return; }
  const { T, scene, camera, controls } = v;
  const M = (o) => new T.MeshStandardMaterial(o);
  /* ---------- pièce cosy : parquet, murs, fenêtres sous la neige, cheminée ---------- */
  const floor = new T.Mesh(new T.PlaneGeometry(10, 10), M({ map: TEX.wood(T, '#8f5f35'), roughness: .55 })); floor.material.map.repeat.set(5, 5); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = M({ map: TEX.plaster(T, '#e9dccb'), roughness: .95 }); wallM.map.repeat.set(4, 2);
  const back = new T.Mesh(new T.PlaneGeometry(10, 3.6), wallM); back.position.set(0, 1.8, -2.6); back.receiveShadow = true; scene.add(back);
  const side = new T.Mesh(new T.PlaneGeometry(10, 3.6), wallM); side.position.set(-3.4, 1.8, 0); side.rotation.y = Math.PI / 2; side.receiveShadow = true; scene.add(side);
  const side2 = side.clone(); side2.position.x = 3.4; side2.rotation.y = -Math.PI / 2; scene.add(side2);
  const plinthM = M({ color: '#f4efe8' }); [[0, -2.58, 10, 0], [-3.38, 0, 10, Math.PI / 2], [3.38, 0, 10, -Math.PI / 2]].forEach(([x, z, w, r]) => { const b = new T.Mesh(new T.BoxGeometry(w, .14, .03), plinthM); b.position.set(x, .07, z); b.rotation.y = r; scene.add(b); });
  const rug = new T.Mesh(new T.CircleGeometry(1.25, 64), M({ color: '#8e1424', roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.y = .006; rug.receiveShadow = true; scene.add(rug);
  const rugEdge = new T.Mesh(new T.RingGeometry(1.2, 1.27, 64), M({ color: '#d4a64a', roughness: .5, metalness: .5 })); rugEdge.rotation.x = -Math.PI / 2; rugEdge.position.y = .008; scene.add(rugEdge);
  const fluffy = new T.Mesh(new T.PlaneGeometry(3.2, 1.8), M({ color: '#f1eee9', roughness: 1 })); fluffy.rotation.x = -Math.PI / 2; fluffy.position.set(0, .004, 2.2); fluffy.receiveShadow = true; scene.add(fluffy);
  /* fenêtres de nuit avec neige qui tombe */
  const glassM = M({ color: '#0e1a3a', emissive: '#0b1838', emissiveIntensity: .9, roughness: .1 }), frameM = M({ color: '#f7f4ef', roughness: .6 });
  [[-2.1, -2.59, 0], [2.1, -2.59, 0]].forEach(([x, z]) => {
    const w = new T.Group(); w.add(new T.Mesh(new T.PlaneGeometry(1.5, 2.3), glassM));
    [[0, 0, .07, 2.3], [-.37, 0, .04, 2.3], [.37, 0, .04, 2.3], [0, .4, 1.5, .05], [0, -.4, 1.5, .05], [0, 1.15, 1.6, .1], [0, -1.15, 1.6, .1], [-.76, 0, .1, 2.4], [.76, 0, .1, 2.4]].forEach(([a, b, ww, hh]) => { const m = new T.Mesh(new T.BoxGeometry(ww, hh, .06), frameM); m.position.set(a, b, .03); w.add(m); });
    w.position.set(x, 1.6, z + .005); scene.add(w);
    const cur = new T.Mesh(new T.PlaneGeometry(.45, 2.9), M({ color: '#7c1d26', roughness: 1, side: T.DoubleSide })); cur.position.set(x + (x < 0 ? -.95 : .95), 1.55, z + .08); scene.add(cur);
  });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffe6a8'); g.addColorStop(.6, '#ffb34733'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); return t; })();
  const snowN = v.low ? 250 : 500, snowG = new T.BufferGeometry(), sp = new Float32Array(snowN * 3);
  for (let i = 0; i < snowN; i++) { sp[i * 3] = (Math.random() - .5) * 6; sp[i * 3 + 1] = Math.random() * 3.2; sp[i * 3 + 2] = -2.75 - Math.random() * .6; }
  snowG.setAttribute('position', new T.BufferAttribute(sp, 3));
  const snowP = new T.Points(snowG, new T.PointsMaterial({ size: .035, map: glowTex, color: '#dfe9ff', transparent: true, depthWrite: false, blending: T.AdditiveBlending })); scene.add(snowP);
  /* cheminée avec feu */
  const brick = M({ map: TEX.tile(T, '#9b6a55', '#6e4636'), roughness: .9 }); brick.map.repeat.set(2, 2);
  const fp = new T.Group();
  const body = new T.Mesh(new T.BoxGeometry(1.6, 1.25, .45), M({ color: '#efe7dc', roughness: .8 })); body.position.y = .625; body.castShadow = true; fp.add(body);
  const hole = new T.Mesh(new T.BoxGeometry(.9, .75, .1), M({ color: '#1a0d08' })); hole.position.set(0, .4, .2); fp.add(hole);
  const mantel = new T.Mesh(new T.BoxGeometry(1.85, .08, .55), M({ color: '#e4d8c8' })); mantel.position.y = 1.29; fp.add(mantel);
  const flames = []; for (let i = 0; i < 5; i++) { const f = new T.Mesh(new T.ConeGeometry(.08 + Math.random() * .05, .3 + Math.random() * .15, 8), new T.MeshBasicMaterial({ color: i % 2 ? '#ffb02e' : '#ff6a1a', transparent: true, opacity: .9 })); f.position.set(-.25 + i * .12, .2, .24); fp.add(f); flames.push(f); }
  const logs = new T.Mesh(new T.CylinderGeometry(.05, .05, .6, 10), M({ color: '#4a2c18' })); logs.rotation.z = Math.PI / 2; logs.position.set(0, .08, .24); fp.add(logs);
  const candleM = M({ color: '#fbf6ea' }); [-.6, -.45, .55].forEach((x, i) => { const c = new T.Mesh(new T.CylinderGeometry(.03, .03, .12 + i * .05, 12), candleM); c.position.set(x, 1.38 + (.12 + i * .05) / 2, 0); fp.add(c); const fl = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#ffcf70', blending: T.AdditiveBlending, depthWrite: false })); fl.scale.setScalar(.14); fl.position.set(x, 1.47 + (.12 + i * .05), 0); fp.add(fl); flames.push(fl); });
  fp.position.set(3.15, 0, .2); fp.rotation.y = -Math.PI / 2; scene.add(fp);
  const fire = new T.PointLight('#ff8a3d', 2.2, 5, 1.8); fire.position.set(2.8, .5, .2); scene.add(fire);
  /* couronne au-dessus de la cheminée */
  const wreath = new T.Mesh(new T.TorusGeometry(.32, .09, 10, 36), M({ color: '#24572e', roughness: .9 })); wreath.position.set(3.37, 2.1, .2); wreath.rotation.y = -Math.PI / 2; scene.add(wreath);
  /* ---------- sapin touffu : branches dessinées + instanciées ---------- */
  const tree = new T.Group(); scene.add(tree);
  const branchTex = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
    x.strokeStyle = '#3b2a17'; x.lineWidth = 3; x.beginPath(); x.moveTo(64, 256); x.lineTo(64, 10); x.stroke();
    for (let i = 0; i < 230; i++) { const t = Math.random(), y = 250 - t * 235, side = Math.random() < .5 ? -1 : 1, len = (1 - t * .55) * (30 + Math.random() * 22); x.strokeStyle = ['#1f5a32', '#2a6f3d', '#18492a', '#3a8048', '#2f7a44'][i % 5]; x.lineWidth = 2.2; x.beginPath(); x.moveTo(64, y); x.lineTo(64 + side * len, y - len * .55); x.stroke(); }
    for (let i = 0; i < 40; i++) { x.fillStyle = '#e9f1ff55'; x.fillRect(30 + Math.random() * 68, 20 + Math.random() * 220, 3, 2); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const inner = M({ color: '#123d22', roughness: 1 });
  const core = new T.Mesh(new T.ConeGeometry(245 * S * .78, (610 - 70) * S * .97, 32), inner); core.position.y = H0 + (610 - 70) * S * .97 / 2; tree.add(core);
  const hitCone = new T.Mesh(new T.ConeGeometry(245 * S * .98, (610 - 70) * S, 32), new T.MeshBasicMaterial({ visible: false })); hitCone.position.y = H0 + (610 - 70) * S / 2; tree.add(hitCone);
  const brM = new T.MeshStandardMaterial({ map: branchTex, alphaTest: .45, side: T.DoubleSide, roughness: .85, transparent: false });
  const NB = v.low ? 900 : 1700, brG = new T.PlaneGeometry(.2, .42); brG.translate(0, .2, 0);
  const inst = new T.InstancedMesh(brG, brM, NB); inst.castShadow = true; inst.receiveShadow = true;
  const dm = new T.Object3D(), col = new T.Color();
  for (let i = 0; i < NB; i++) {
    const y = 75 + Math.pow(Math.random(), .85) * 535, w = hw(y), a = Math.random() * Math.PI * 2, rr = w * S * (.55 + Math.random() * .45);
    const ri = w * S * (.25 + Math.random() * .3); dm.position.set(Math.sin(a) * ri, height(y) - .02, Math.cos(a) * ri);
    dm.rotation.set(0, 0, 0); dm.rotateY(a); dm.rotateX(Math.PI / 2 - .35 - Math.random() * .35); dm.rotateY((Math.random() - .5) * .8);
    const sc = Math.max(.35, (w * S - ri) / .36 * (.85 + Math.random() * .25)); dm.scale.set(sc, sc * (.8 + Math.random() * .5), sc); dm.updateMatrix(); inst.setMatrixAt(i, dm.matrix);
    col.setHSL(.36 + Math.random() * .04, .45, .22 + Math.random() * .14); inst.setColorAt(i, col);
  }
  tree.add(inst);
  const trunk = new T.Mesh(new T.CylinderGeometry(.08, .11, H0 + .05, 16), M({ color: '#5b3a20', roughness: .9 })); trunk.position.y = (H0 + .05) / 2; trunk.castShadow = true; tree.add(trunk);
  /* guirlande de petites lumières (toujours là, allumée avec le bouton) */
  const NL = v.low ? 160 : 280, lg = new T.BufferGeometry(), lp = new Float32Array(NL * 3), lc = new Float32Array(NL * 3), base = [];
  for (let i = 0; i < NL; i++) { const t = i / NL, y = 90 + t * 515, a = t * Math.PI * 2 * 7.5, r = hw(y) * S * 1.0; lp[i * 3] = Math.sin(a) * r; lp[i * 3 + 1] = height(y); lp[i * 3 + 2] = Math.cos(a) * r; base.push(Math.random() * 6.28); }
  lg.setAttribute('position', new T.BufferAttribute(lp, 3)); lg.setAttribute('color', new T.BufferAttribute(lc, 3));
  const fairy = new T.Points(lg, new T.PointsMaterial({ size: .13, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); tree.add(fairy);
  /* lumières de la pièce */
  const amb = new T.HemisphereLight('#ffe9d2', '#2a1d18', .9); scene.add(amb);
  const key = new T.DirectionalLight('#ffe0bd', 1.6); key.position.set(1.8, 4, 3.5); key.castShadow = true; key.shadow.mapSize.set(v.low ? 1024 : 2048, v.low ? 1024 : 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; scene.add(key);
  const glow = new T.PointLight('#ffb24d', 0, 5, 1.5); glow.position.set(0, 1.3, .8); scene.add(glow);
  camera.position.set(.3, 1.45, 4.1); controls.target.set(0, 1.15, 0); controls.minDistance = 1.4; controls.maxDistance = 6.5; controls.maxPolarAngle = Math.PI / 2.05; controls.autoRotate = true; controls.autoRotateSpeed = .7;
  v.onFrame((dt, t) => {
    const p = snowG.attributes.position; for (let i = 0; i < snowN; i++) { let y = p.getY(i) - dt * (.25 + (i % 5) * .05); if (y < 0) y = 3.2; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * .03); } p.needsUpdate = true;
    flames.forEach((f, i) => { const k = .85 + Math.sin(t * 9 + i * 2.1) * .12 + Math.random() * .06; f.scale.y = k; if (f.isSprite) f.scale.setScalar(.12 * k + .02); });
    fire.intensity = 1.8 + Math.sin(t * 11) * .25 + Math.random() * .25;
    const on = !!get().lit, c = fairy.geometry.attributes.color;
    for (let i = 0; i < NL; i++) { const b = on ? .55 + .45 * Math.sin(t * 2.2 + base[i]) : .07; c.setXYZ(i, b, b * .82, b * .45); } c.needsUpdate = true;
  });
  /* ---------- décorations ---------- */
  const deco = new T.Group(); scene.add(deco);
  const texCache = new Map();
  async function spriteTex(k, c, lit) {
    const id = k + c + lit; if (texCache.has(id)) return texCache.get(id);
    const wide = k === 'guirlande' || k === 'perles' || k === 'ruban';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${wide ? '-115 -25 230 80' : '-28 -32 56 60'}" width="${wide ? 460 : 168}" height="${wide ? 160 : 180}"><defs><radialGradient id="sShine" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs>${shape(k, c, false)}</svg>`;
    const p = svgImage(svg).then(im => { if (!im) return null; const cv = document.createElement('canvas'); cv.width = im.width || 168; cv.height = im.height || 180; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; });
    texCache.set(id, p); return p;
  }
  /* position 3D d'une déco à partir de ses coordonnées 2D */
  function place(it) {
    const x = +it.x, y = +it.y, w = hw(y), onTree = y >= 70 && y <= 615 && Math.abs(x - 500) <= w + 14;
    if (it.k === 'etoile' && y < 120 && Math.abs(x - 500) < 60) return { pos: new T.Vector3(0, height(70) + .1, 0), n: new T.Vector3(0, 0, 1), top: true };
    if (onTree) { const a = Math.max(-1, Math.min(1, (x - 500) / Math.max(w, 1))) * SPREAD, r = w * S + .01, h = height(y); return { pos: new T.Vector3(Math.sin(a) * r, h, Math.cos(a) * r), n: new T.Vector3(Math.sin(a), .25, Math.cos(a)).normalize(), a }; }
    if (y > 560) return { pos: new T.Vector3((x - 500) * S * 1.1, 0, .2 + (y - 600) * S * 3), floor: true };
    return { pos: new T.Vector3((x - 500) * S * 1.6, height(y) + .3, -2.55), n: new T.Vector3(0, 0, 1), wall: true };
  }
  const lights = [];
  async function draw() {
    const d = get(); deco.clear(); lights.length = 0;
    const lit = !!d.lit;
    amb.intensity = lit ? .3 : .9; key.intensity = lit ? .35 : 1.6; glow.intensity = lit ? 2.6 : 0;
    for (const it of d.items.slice(-160)) {
      const P = place(it), s = (+it.s || 1), col = /^#[0-9a-f]{6}$/i.test(it.c || '') ? it.c : '#d62839';
      let o = null;
      if (it.k === 'boule') { o = new T.Mesh(new T.SphereGeometry(.065 * s, 24, 18), M({ color: col, metalness: .55, roughness: .18 })); const cap = new T.Mesh(new T.CylinderGeometry(.015 * s, .015 * s, .025 * s, 10), M({ color: '#c9a45c', metalness: .8, roughness: .3 })); cap.position.y = .07 * s; o.add(cap); }
      else if (it.k === 'ampoule') { o = new T.Mesh(new T.SphereGeometry(.03 * s, 14, 10), M({ color: col, emissive: col, emissiveIntensity: lit ? 2.5 : .15, roughness: .3 })); o.scale.y = 1.4; if (lit) lights.push(o); }
      else if (it.k === 'etoile') { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .07 : .17, a = i / 10 * Math.PI * 2; i ? sh.lineTo(Math.sin(a) * r, Math.cos(a) * r) : sh.moveTo(0, r); } o = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }), M({ color: '#ffcf33', emissive: '#ffb400', emissiveIntensity: lit ? 1.8 : .25, metalness: .6, roughness: .25 })); o.geometry.center(); o.scale.setScalar(s / 1.5); if (lit) { lights.push(o); const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: '#ffd36b', blending: T.AdditiveBlending, depthWrite: false })); halo.scale.setScalar(.7); o.add(halo); } }
      else if (it.k === 'cadeau') { o = new T.Group(); const sz = .22 * s / 1.6; const b = new T.Mesh(new T.BoxGeometry(sz * 1.3, sz, sz), M({ color: col, roughness: .5 })); b.position.y = sz / 2; b.castShadow = true; o.add(b); const rib = M({ color: '#fafafa', roughness: .4 }); const r1 = new T.Mesh(new T.BoxGeometry(sz * 1.32, sz * 1.01, sz * .18), rib); r1.position.y = sz / 2; o.add(r1); const r2 = new T.Mesh(new T.BoxGeometry(sz * .18, sz * 1.01, sz * 1.02), rib); r2.position.y = sz / 2; o.add(r2); const bow = new T.Mesh(new T.TorusKnotGeometry(sz * .12, sz * .03, 40, 6, 2, 3), rib); bow.position.y = sz + sz * .08; o.add(bow); o.rotation.y = (it.x % 7) * .3; }
      else if (it.k === 'bonhomme') { o = new T.Group(); const sm = M({ color: '#fbfdff', roughness: .9 }); const sc = s / 1.7; [[.16, .16], [.12, .42], [.09, .62]].forEach(([r, y]) => { const b = new T.Mesh(new T.SphereGeometry(r * sc, 20, 14), sm); b.position.y = y * sc; b.castShadow = true; o.add(b); }); const hat = new T.Mesh(new T.CylinderGeometry(.06 * sc, .06 * sc, .1 * sc, 16), M({ color: '#222' })); hat.position.y = .74 * sc; o.add(hat); const nose = new T.Mesh(new T.ConeGeometry(.015 * sc, .07 * sc, 8), M({ color: '#f28c28' })); nose.rotation.x = Math.PI / 2; nose.position.set(0, .62 * sc, .1 * sc); o.add(nose); const sc2 = new T.Mesh(new T.TorusGeometry(.1 * sc, .025 * sc, 8, 20), M({ color: col })); sc2.rotation.x = Math.PI / 2; sc2.position.y = .52 * sc; o.add(sc2); }
      else if ((it.k === 'guirlande' || it.k === 'perles' || it.k === 'ruban') && !P.floor && !P.wall && P.a !== undefined) {
        /* enroulée autour du sapin à cette hauteur */
        o = new T.Group(); const y = +it.y, n = it.k === 'guirlande' ? 14 : it.k === 'ruban' ? 40 : 30, span = (it.k === 'ruban' ? 2.2 : 1.15) * s;
        if (it.k === 'ruban') { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, yy = y + (t - .5) * 90, a = P.a - span / 2 + span * t, r = hw(yy) * S + .04; pts.push(new T.Vector3(Math.sin(a) * r, height(yy), Math.cos(a) * r)); }
          const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .028, 4, false), M({ color: col, metalness: .75, roughness: .3, emissive: col, emissiveIntensity: lit ? .15 : 0 })); tube.scale.set(1, 1, 1); tube.castShadow = true; o.add(tube); deco.add(o); continue; }
        for (let i = 0; i <= n; i++) { const t = i / n, yy = y + Math.sin(t * Math.PI) * 18, a = P.a - span / 2 + span * t, r = hw(yy) * S + .03; const c = it.k === 'guirlande' ? ['#ff4d4d', '#ffd23f', '#4dd2ff', '#7dff6a', '#ff7de9'][i % 5] : col; const b = new T.Mesh(new T.SphereGeometry(it.k === 'guirlande' ? .022 : .016, 10, 8), M({ color: c, emissive: it.k === 'guirlande' ? c : '#000', emissiveIntensity: it.k === 'guirlande' && lit ? 2.6 : 0, metalness: it.k === 'perles' ? .6 : 0, roughness: .25 })); b.position.set(Math.sin(a) * r, height(yy), Math.cos(a) * r); o.add(b); if (it.k === 'guirlande' && lit) lights.push(b); }
        deco.add(o); continue;
      }
      else {
        const tex = await spriteTex(it.k, col, lit); if (!tex) continue; const wide = it.k === 'guirlande' || it.k === 'perles' || it.k === 'ruban';
        const pl = new T.Mesh(new T.PlaneGeometry((wide ? .9 : .14) * s, (wide ? .31 : .15) * s), new T.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .4, side: T.DoubleSide, roughness: .6, emissive: it.k === 'flocon' ? '#9fd8ff' : '#000', emissiveIntensity: it.k === 'flocon' ? .3 : 0 }));
        o = pl;
      }
      o.position.copy(P.pos);
      if (P.n && !P.top) { const tgt = P.pos.clone().add(P.n); o.lookAt(tgt); if (it.k === 'boule' || it.k === 'ampoule') o.rotation.set(0, 0, 0); }
      if (P.floor && o.isMesh && o.geometry.type === 'PlaneGeometry') { o.position.y = .08 * s; }
      if (it.k === 'boule') o.position.y -= .04 * s;
      o.rotation.z += (+it.r || 0) * Math.PI / 180 * (o.geometry?.type === 'PlaneGeometry' ? -1 : 0);
      o.traverse(m => { if (m.isMesh) m.castShadow = true; });
      o.userData.id = it.id; deco.add(o);
    }
  }
  await draw();
  v.onFrame((dt, t) => { lights.forEach((l, i) => { if (l.material) l.material.emissiveIntensity = 1.6 + Math.sin(t * 3 + i * 1.7) * 1.1; }); if (glow.intensity) glow.intensity = 2.4 + Math.sin(t * 2.3) * .4; });
  /* poser une déco en touchant l'arbre (comme en 2D) */
  picker(v, () => [hitCone], hit => {
    if (!hit) return;
    const p = hit.point, rr = Math.hypot(p.x, p.z), a = Math.atan2(p.x, p.z);
    const y = 610 - (p.y - H0) / S; if (y < 60 || y > 620) return;
    const x = 500 + Math.max(-1, Math.min(1, a / SPREAD)) * hw(y);
    if (Math.abs(a) > SPREAD) return toast?.('Tourne le sapin pour décorer ce côté.');
    add?.(Math.round(x), Math.round(y)); navigator.vibrate?.(12);
  });
  v.el.querySelector('[data-rot]').onclick = e => { controls.autoRotate = !controls.autoRotate; e.target.classList.toggle('on', controls.autoRotate); };
  v.hint('Choisis une déco dans le jeu, puis touche le sapin pour la poser.'); setTimeout(() => v.hint(''), 5000);
  v.onClose = () => onClose?.();
  let tm = 0;
  return { refresh: () => { clearTimeout(tm); tm = setTimeout(draw, 150); } };
}
