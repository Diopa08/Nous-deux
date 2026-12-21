import { viewer, TEX, picker } from './v3d.js?v=53';

/* Maquette 3D de la maison, construite à partir du plan (1 unité = 1 m) */
const OUT = ['Jardin', 'Terrasse', 'Piscine'];
const WOOD = ['Salon', 'Salle à manger', 'Chambre', 'Chambre d\'amis', 'Chambre d\'enfant', 'Bureau', 'Dressing', 'Couloir', 'Entrée'];
const TILE = ['Cuisine', 'Salle de bain', 'WC', 'Buanderie'];
const HW = 2.7, TH = 0.2, LEVEL = 3.0, M = 40;

export async function openMaison3D(data, opts = {}) {
  let v;
  try { v = await viewer({ container: opts.container, title: 'Notre maison en 3D', bg: '#1c1d26', tools: '<button data-mode="maquette" class="on">Maquette</button><button data-mode="exterieur">Extérieur</button><button data-mode="visite">Visiter</button><button data-up>Étage</button>' + (opts.container ? '<button data-full>Plein écran</button>' : '') }); }
  catch (e) { opts.toast?.('La 3D n\'est pas disponible sur cet appareil.'); return; }
  const { T, scene, camera, controls } = v;
  const mats = {
    wall: new T.MeshStandardMaterial({ map: TEX.plaster(T), roughness: .92 }),
    wallTop: new T.MeshStandardMaterial({ color: '#fbf8f3', roughness: .9 }),
    wood: new T.MeshStandardMaterial({ map: TEX.wood(T), roughness: .62 }),
    woodDark: new T.MeshStandardMaterial({ map: TEX.wood(T, '#8a5a32'), roughness: .55 }),
    tile: new T.MeshStandardMaterial({ map: TEX.tile(T), roughness: .35 }),
    tileBath: new T.MeshStandardMaterial({ map: TEX.tile(T, '#dfe9ec', '#c2d0d4'), roughness: .3 }),
    concrete: new T.MeshStandardMaterial({ map: TEX.concrete(T), roughness: .95 }),
    grass: new T.MeshStandardMaterial({ map: TEX.grass(T), roughness: 1 }),
    pavers: new T.MeshStandardMaterial({ map: TEX.pavers(T), roughness: .9 }),
    water: new T.MeshStandardMaterial({ map: TEX.water(T), roughness: .08, metalness: .1, transparent: true, opacity: .92 }),
    fabric: new T.MeshStandardMaterial({ color: '#d9d3cb', roughness: 1 }),
    fabricDark: new T.MeshStandardMaterial({ color: '#b9b0a5', roughness: 1 }),
    duvet: new T.MeshStandardMaterial({ color: '#5d6f8c', roughness: 1 }),
    sheet: new T.MeshStandardMaterial({ color: '#f4f1ec', roughness: 1 }),
    pillow: new T.MeshStandardMaterial({ color: '#8d9bb3', roughness: 1 }),
    white: new T.MeshStandardMaterial({ color: '#f7f7f5', roughness: .25 }),
    steel: new T.MeshStandardMaterial({ color: '#c3c6ca', roughness: .3, metalness: .7 }),
    black: new T.MeshStandardMaterial({ color: '#1c1c1f', roughness: .4 }),
    glass: new T.MeshPhysicalMaterial({ color: '#cfe8f0', roughness: .05, transmission: .85, transparent: true, opacity: .35 }),
    frame: new T.MeshStandardMaterial({ color: '#2a2a2d', roughness: .5 }),
    counter: new T.MeshStandardMaterial({ color: '#efece6', roughness: .3 }),
    leaf: new T.MeshStandardMaterial({ color: '#4f7f3a', roughness: .9 }),
    leaf2: new T.MeshStandardMaterial({ color: '#6b9a4b', roughness: .9 }),
    pot: new T.MeshStandardMaterial({ color: '#7c5a44', roughness: .8 }),
    trunk: new T.MeshStandardMaterial({ color: '#6b4a2f', roughness: .9 }),
    rug: new T.MeshStandardMaterial({ color: '#b8a48e', roughness: 1 }),
    car: new T.MeshStandardMaterial({ color: '#7d93b8', roughness: .25, metalness: .6 }),
    roof: new T.MeshStandardMaterial({ map: TEX.concrete(T), color: '#9a9aa0', roughness: 1 }),
    lamp: new T.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffcf86', emissiveIntensity: 2.2 }),
    ground: new T.MeshStandardMaterial({ color: '#2a2b33', roughness: 1 }),
  };
  const box = (w, h, d, m, x = 0, y = 0, z = 0, sh = true) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; return o; };
  const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, seg = 20) => { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
  const sph = (r, m, x = 0, y = 0, z = 0, sy = 1) => { const o = new T.Mesh(new T.SphereGeometry(r, 20, 14), m); o.position.set(x, y, z); o.scale.y = sy; o.castShadow = true; return o; };
  const rbox = (w, h, d, r, m, x = 0, y = 0, z = 0) => { /* boîte arrondie (coussins, matelas) */
    const s = new T.Shape(), hw = w / 2 - r, hd = d / 2 - r;
    s.moveTo(-hw, -d / 2); s.lineTo(hw, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd); s.lineTo(w / 2, hd); s.quadraticCurveTo(w / 2, d / 2, hw, d / 2); s.lineTo(-hw, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd); s.lineTo(-w / 2, -hd); s.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);
    const g = new T.ExtrudeGeometry(s, { depth: h - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelSegments: 3, curveSegments: 6 });
    g.rotateX(-Math.PI / 2); g.translate(0, r / 4, 0);
    const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
  };

  /* ---------- Meubles (devant = +Z, dos = −Z, comme sur le plan) ---------- */
  function furniture(k) {
    const g = new T.Group();
    switch (k) {
      case 'lit2': case 'lit1': {
        const w = k === 'lit2' ? 1.6 : 0.9, d = k === 'lit2' ? 2 : 1.9;
        g.add(box(w + .06, .28, d, mats.woodDark, 0, .14, 0));
        g.add(rbox(w - .04, .22, d - .1, .05, mats.sheet, 0, .28, .02));
        g.add(rbox(w + .02, .08, d * .62, .04, mats.duvet, 0, .48, d * .19));
        g.add(box(w + .1, 1.0, .08, mats.woodDark, 0, .5, -d / 2 + .02));
        const np = k === 'lit2' ? 2 : 1; for (let i = 0; i < np; i++) g.add(rbox(np === 2 ? .6 : .6, .13, .38, .06, mats.pillow, np === 2 ? (i ? .36 : -.36) : 0, .5, -d / 2 + .3));
        if (k === 'lit2') [-1, 1].forEach(sd => { g.add(box(.45, .5, .4, mats.woodDark, sd * (w / 2 + .3), .25, -d / 2 + .25)); g.add(cyl(.07, .1, .25, mats.lamp, sd * (w / 2 + .3), .62, -d / 2 + .25)); });
        break;
      }
      case 'canape': case 'fauteuil': {
        const w = k === 'canape' ? 2.2 : .85, d = k === 'canape' ? .9 : .85, n = k === 'canape' ? 3 : 1;
        g.add(rbox(w, .4, d, .06, mats.fabricDark, 0, 0, 0));
        g.add(rbox(w, .45, .22, .08, mats.fabric, 0, .38, -d / 2 + .11));
        [-1, 1].forEach(sd => g.add(rbox(.2, .25, d, .08, mats.fabric, sd * (w / 2 - .1), .38, 0)));
        for (let i = 0; i < n; i++) g.add(rbox((w - .4) / n - .03, .14, d - .3, .06, mats.fabric, -((w - .4) / 2) + (i + .5) * (w - .4) / n, .4, .08));
        if (k === 'canape') { g.add(rbox(.4, .35, .12, .06, mats.pillow, -.65, .6, -d / 2 + .3)); g.add(rbox(.4, .35, .12, .06, mats.sheet, .65, .6, -d / 2 + .3)); g.add(box(1.1, .35, .6, mats.wood, 0, .17, d / 2 + .55)); }
        break;
      }
      case 'table': {
        g.add(box(1.3, .05, .85, mats.wood, 0, .75, 0)); [[-.58, -.36], [.58, -.36], [-.58, .36], [.58, .36]].forEach(([x, z]) => g.add(box(.06, .73, .06, mats.woodDark, x, .365, z)));
        [[-.33, -.72, 0], [.33, -.72, 0], [-.33, .72, Math.PI], [.33, .72, Math.PI]].forEach(([x, z, r]) => { const c = new T.Group(); c.add(rbox(.45, .06, .45, .02, mats.fabric, 0, .43, 0)); c.add(rbox(.45, .45, .06, .02, mats.fabric, 0, .5, -.2)); [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]].forEach(([a, b]) => c.add(box(.03, .44, .03, mats.black, a, .22, b))); c.position.set(x, 0, z); c.rotation.y = r; g.add(c); });
        break;
      }
      case 'bureau': g.add(box(1.4, .04, .7, mats.wood, 0, .74, 0)); [[-.66, 0], [.66, 0]].forEach(([x]) => g.add(box(.04, .72, .66, mats.black, x, .36, 0))); g.add(box(.6, .38, .03, mats.black, 0, 1.0, -.25)); g.add(rbox(.5, .08, .5, .03, mats.black, 0, .48, .55)); g.add(rbox(.5, .5, .06, .03, mats.black, 0, .75, .78)); break;
      case 'armoire': g.add(box(1.6, 2.1, .6, mats.wood, 0, 1.05, 0)); g.add(box(.01, 2.0, .01, mats.black, 0, 1.05, .301)); [-.06, .06].forEach(x => g.add(box(.02, .3, .03, mats.steel, x, 1.1, .31))); break;
      case 'tv': g.add(box(1.8, .45, .45, mats.woodDark, 0, .225, 0)); g.add(box(1.3, .75, .04, mats.black, 0, .95, -.12)); g.add(box(.25, .03, .2, mats.black, 0, .46, -.08)); break;
      case 'cuisine': {
        g.add(box(2.4, .86, .6, mats.wood, 0, .43, 0)); g.add(box(2.44, .04, .65, mats.counter, 0, .88, 0));
        g.add(box(2.4, .7, .35, mats.wood, 0, 1.85, -.15)); for (let i = 0; i < 4; i++) g.add(box(.01, .8, .01, mats.black, -1.2 + .6 * (i + 1), .43, .301));
        g.add(box(.55, .02, .4, mats.steel, -.75, .905, 0)); g.add(cyl(.015, .015, .3, mats.steel, -.75, 1.05, -.2));
        g.add(box(.6, .02, .5, mats.black, .7, .905, 0)); g.add(box(.6, .3, .45, mats.steel, .7, 1.5, -.08));
        break;
      }
      case 'frigo': g.add(box(.7, 1.85, .68, mats.steel, 0, .925, 0)); g.add(box(.02, .6, .03, mats.black, .2, 1.3, .35)); g.add(box(.7, .01, .01, mats.black, 0, 1.15, .341)); break;
      case 'ilot': g.add(box(1.8, .88, .9, mats.wood, 0, .44, 0)); g.add(box(1.9, .05, 1, mats.counter, 0, .9, 0)); [-.5, 0, .5].forEach(x => { g.add(cyl(.18, .18, .05, mats.black, x, .75, .7)); g.add(cyl(.02, .02, .72, mats.steel, x, .36, .7)); }); break;
      case 'baignoire': g.add(rbox(1.7, .55, .75, .1, mats.white, 0, 0, 0)); g.add(box(1.45, .02, .55, mats.water, 0, .48, 0, false)); break;
      case 'douche': g.add(box(.9, .06, .9, mats.white, 0, .03, 0)); [[.45, 0, Math.PI / 2], [0, .45, 0]].forEach(([x, z, r]) => { const p = box(.9, 2, .01, mats.glass, x, 1.05, z, false); p.rotation.y = r; g.add(p); }); g.add(cyl(.1, .1, .02, mats.steel, 0, 2, -.35)); break;
      case 'lavabo': g.add(box(.6, .8, .45, mats.wood, 0, .4, 0)); g.add(box(.62, .1, .47, mats.white, 0, .85, 0)); g.add(box(.5, .7, .02, mats.glass, 0, 1.4, -.22, false)); break;
      case 'wc': g.add(box(.38, .4, .2, mats.white, 0, .5, -.22)); g.add(sph(.2, mats.white, 0, .3, .05, .9)); g.add(box(.36, .3, .4, mats.white, 0, .15, -.02)); break;
      case 'escalier': for (let i = 0; i < 15; i++) g.add(box(1, .2, .2, mats.wood, 0, .1 + i * .2, 1.4 - i * .2)); g.add(box(.04, 3.2, 3, mats.glass, .5, 1.6, 0, false)); break;
      case 'plante': g.add(cyl(.2, .15, .35, mats.pot, 0, .175, 0)); g.add(sph(.32, mats.leaf, 0, .65, 0)); g.add(sph(.22, mats.leaf2, .12, .85, .08)); break;
      case 'arbre': g.add(cyl(.12, .18, 2, mats.trunk, 0, 1, 0)); g.add(sph(1.0, mats.leaf, 0, 2.6, 0)); g.add(sph(.75, mats.leaf2, .5, 2.9, .3)); g.add(sph(.7, mats.leaf, -.4, 3.1, -.3)); break;
      case 'voiture': g.add(rbox(1.8, .55, 4.3, .2, mats.car, 0, .3, 0)); g.add(rbox(1.6, .45, 2.2, .2, mats.car, 0, .8, -.1)); g.add(box(1.5, .35, 2, mats.glass, 0, 1.0, -.1, false)); [[-.85, 1.35], [.85, 1.35], [-.85, -1.35], [.85, -1.35]].forEach(([x, z]) => { const w = cyl(.33, .33, .22, mats.black, x, .33, z); w.rotation.z = Math.PI / 2; g.add(w); }); break;
      case 'tapis': g.add(box(2, .015, 1.4, mats.rug, 0, .008, 0, false)); break;
      case 'porte': { const leaf = box(.86, 2.08, .04, mats.wood, .43, 1.04, 0); const piv = new T.Group(); piv.add(leaf); piv.position.set(-.45, 0, 0); piv.rotation.y = -0.6; g.add(piv); break; }
      case 'fenetre': break;
    }
    return g;
  }

  /* ---------- Murs : arêtes de 0,5 m dédoublonnées, portes et fenêtres percées ---------- */
  function buildFloor(f, lvl, roof) {
    const G = new T.Group(), base = lvl * LEVEL;
    const edges = new Map(); /* clé "h:x:y" ou "v:x:y" (unités de 0,5 m) */
    f.rooms.forEach(r => {
      const x0 = r.x * 2, y0 = r.y * 2, x1 = (r.x + r.w) * 2, y1 = (r.y + r.h) * 2;
      const fm = OUT.includes(r.t) ? (r.t === 'Jardin' ? mats.grass : r.t === 'Terrasse' ? mats.pavers : mats.pavers) : WOOD.includes(r.t) ? mats.wood : TILE.includes(r.t) ? (r.t === 'Cuisine' ? mats.tile : mats.tileBath) : mats.concrete;
      const sl = box(r.w, .12, r.h, fm, r.x + r.w / 2, base - .06 + (r.t === 'Jardin' ? -.05 : 0), r.y + r.h / 2, false);
      sl.material = fm.clone(); if (sl.material.map) { sl.material.map = fm.map.clone(); sl.material.map.repeat.set(r.w / 2, r.h / 2); sl.material.map.needsUpdate = true; }
      G.add(sl);
      if (r.t === 'Piscine') { G.add(box(r.w - .4, .1, r.h - .4, mats.water, r.x + r.w / 2, base + .02, r.y + r.h / 2, false)); return; }
      if (OUT.includes(r.t)) return;
      for (let x = x0; x < x1; x++) { edges.set(`h:${x}:${y0}`, 1); edges.set(`h:${x}:${y1}`, 1); }
      for (let y = y0; y < y1; y++) { edges.set(`v:${x0}:${y}`, 1); edges.set(`v:${x1}:${y}`, 1); }
    });
    /* ouvertures */
    f.items.filter(i => i.k === 'porte' || i.k === 'fenetre').forEach(it => {
      const px = it.x / M * 2, py = it.y / M * 2, wid = (it.k === 'porte' ? .9 : 1.2) * 2;
      let best = null;
      edges.forEach((val, k) => { const [o, a, b] = k.split(':'); const cx = o === 'h' ? +a + .5 : +a, cy = o === 'h' ? +b : +b + .5; const d = Math.hypot(cx - px, cy - py); if (d < 1.4 && (!best || d < best.d)) best = { d, o, line: o === 'h' ? +b : +a }; });
      if (!best) return;
      const along = best.o === 'h' ? px : py;
      edges.forEach((val, k) => { const [o, a, b] = k.split(':'); if (o !== best.o) return; const line = o === 'h' ? +b : +a, pos = (o === 'h' ? +a : +b) + .5; if (line === best.line && Math.abs(pos - along) < wid / 2) edges.set(k, it.k === 'porte' ? 2 : 3); });
    });
    /* fusion des arêtes contiguës de même type */
    const segs = [];
    ['h', 'v'].forEach(o => {
      const byLine = {};
      edges.forEach((val, k) => { const [oo, a, b] = k.split(':'); if (oo !== o) return; const line = o === 'h' ? +b : +a, pos = o === 'h' ? +a : +b; (byLine[line] ||= []).push([pos, val]); });
      Object.entries(byLine).forEach(([line, arr]) => {
        arr.sort((p, q) => p[0] - q[0]);
        let s = arr[0][0], t = arr[0][1], prev = s;
        for (let i = 1; i <= arr.length; i++) { const c = arr[i]; if (c && c[0] === prev + 1 && c[1] === t) { prev = c[0]; continue; } segs.push({ o, line: +line / 2, a: s / 2, b: (prev + 1) / 2, t }); if (c) { s = prev = c[0]; t = c[1]; } }
      });
    });
    const hTop = roof ? HW : HW;
    segs.forEach(s => {
      const len = s.b - s.a + (s.t === 1 ? TH : 0), mid = (s.a + s.b) / 2;
      const put = (h, y0, m = mats.wall) => { const w = s.o === 'h' ? box(len, h, TH, m, mid, base + y0 + h / 2, s.line) : box(TH, h, len, m, s.line, base + y0 + h / 2, mid); G.add(w); return w; };
      if (s.t === 1) put(hTop, 0);
      else if (s.t === 2) put(hTop - 2.1, 2.1);
      else { put(.9, 0); put(hTop - 2.15, 2.15); const gl = s.o === 'h' ? box(s.b - s.a, 1.25, .03, mats.glass, mid, base + 1.525, s.line, false) : box(.03, 1.25, s.b - s.a, mats.glass, s.line, base + 1.525, mid, false); G.add(gl);
        const fr = s.o === 'h' ? box(s.b - s.a, .05, .12, mats.frame, mid, base + .92, s.line) : box(.12, .05, s.b - s.a, mats.frame, s.line, base + .92, mid); G.add(fr); }
      /* chapeau clair sur les murs coupés (effet maquette) */
      if (!roof) { const cap = s.o === 'h' ? box(len, .02, TH + .01, mats.wallTop, mid, base + hTop + .01, s.line, false) : box(TH + .01, .02, len, mats.wallTop, s.line, base + hTop + .01, mid, false); G.add(cap); }
    });
    /* appliques murales lumineuses */
    let n = 0; segs.filter(s => s.t === 1 && s.b - s.a >= 2).forEach(s => { if (n++ > 10) return; const mid = (s.a + s.b) / 2, off = TH / 2 + .04; [-1, 1].forEach(sd => { const L = s.o === 'h' ? box(.1, .18, .06, mats.lamp, mid, base + 2.05, s.line + sd * off, false) : box(.06, .18, .1, mats.lamp, s.line + sd * off, base + 2.05, mid, false); G.add(L); }); });
    /* meubles */
    f.items.forEach(it => { if (it.k === 'fenetre') return; const m = furniture(it.k); m.position.set(it.x / M, base, it.y / M); m.rotation.y = -(+it.r || 0) * Math.PI / 180; m.userData = { id: it.id, lvl, k: it.k }; furn.push(m); G.add(m); });
    /* toit plat + acrotère (vue extérieur) */
    if (roof) {
      f.rooms.filter(r => !OUT.includes(r.t)).forEach(r => G.add(box(r.w + TH, .25, r.h + TH, mats.roof, r.x + r.w / 2, base + HW + .125, r.y + r.h / 2)));
      segs.forEach(s => { const len = s.b - s.a + TH, mid = (s.a + s.b) / 2; G.add(s.o === 'h' ? box(len, .45, TH, mats.wall, mid, base + HW + .45, s.line) : box(TH, .45, len, mats.wall, s.line, base + HW + .45, mid)); });
    }
    return G;
  }

  /* ---------- Scène ---------- */
  const hemi = new T.HemisphereLight('#fff6e8', '#3a3540', 1.1); scene.add(hemi);
  const sun = new T.DirectionalLight('#ffe2bd', 2.2); sun.castShadow = true; sun.shadow.mapSize.set(v.low ? 1024 : 2048, v.low ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = .02; scene.add(sun, sun.target);
  const world = new T.Group(); scene.add(world);
  let mode = 'maquette', showUp = true, bbox = null;
  let furn = [];
  function build() {
    world.clear(); furn = [];
    const d = data(); const floors = d.f || [];
    floors.forEach((f, i) => { if (i === 1 && !showUp && mode !== 'exterieur') return; if (f.rooms.length || f.items.length) world.add(buildFloor(f, i, mode === 'exterieur' && (i === floors.length - 1 || !floors[i + 1]?.rooms.length || !showUp))); });
    bbox = new T.Box3().setFromObject(world);
    if (bbox.isEmpty()) bbox.set(new T.Vector3(0, 0, 0), new T.Vector3(10, 3, 8));
    const c = bbox.getCenter(new T.Vector3()), s = bbox.getSize(new T.Vector3()), R = Math.max(s.x, s.z);
    const t = d.terrain;
    const gw = t ? +t.w : s.x + 8, gh = t ? +t.h : s.z + 8, gx = t ? 2 + gw / 2 : c.x, gz = t ? 2 + gh / 2 : c.z;
    const lawn = box(gw, .1, gh, mats.grass.clone(), gx, -.11, gz, false); lawn.material.map = mats.grass.map.clone(); lawn.material.map.repeat.set(gw / 2, gh / 2); lawn.material.map.needsUpdate = true; world.add(lawn);
    const plinth = box(gw + .6, .5, gh + .6, mats.ground, gx, -.42, gz, false); world.add(plinth);
    sun.position.set(c.x + R * .6, 18, c.z + R * .9); sun.target.position.copy(c);
    const sc = sun.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 60; sc.updateProjectionMatrix();
    return { c, R };
  }
  let view = build();
  function frame() { const { c, R } = view; controls.target.set(c.x, 0.6, c.z); camera.position.set(c.x + R * .45, R * .75 + 3, c.z + R * .8 + 2); controls.minDistance = 2; controls.maxDistance = R * 4 + 10; controls.maxPolarAngle = Math.PI / 2.05; }
  frame();

  /* ---------- Visite à hauteur d'yeux (glisser pour regarder, flèches / boutons pour avancer, inclinaison du téléphone) ---------- */
  let walk = null; const keys = {};
  const pad = document.createElement('div'); pad.className = 'v3dPad'; pad.hidden = true;
  pad.innerHTML = '<button data-k="f" aria-label="Avancer">▲</button><div><button data-k="l" aria-label="Tourner à gauche">◀</button><button data-k="b" aria-label="Reculer">▼</button><button data-k="r" aria-label="Tourner à droite">▶</button></div>';
  v.el.append(pad);
  pad.querySelectorAll('[data-k]').forEach(b => { const k = b.dataset.k; b.onpointerdown = e => { e.preventDefault(); keys[k] = 1; }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => keys[k] = 0; });
  const kd = e => { const m = { ArrowUp: 'f', KeyW: 'f', KeyZ: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', KeyQ: 'l', ArrowRight: 'r', KeyD: 'r' }[e.code]; if (m && walk) { keys[m] = e.type === 'keydown' ? 1 : 0; e.preventDefault(); } };
  addEventListener('keydown', kd); addEventListener('keyup', kd);
  let gyro = null; const onOri = e => { if (walk && e.gamma != null) gyro = e; };
  function startWalk() {
    const d = data(), f = d.f[0], room = f.rooms.find(r => r.t === 'Entrée') || f.rooms.find(r => r.t === 'Salon') || f.rooms.find(r => !OUT.includes(r.t));
    const p = room ? new T.Vector3(room.x + room.w / 2, 1.6, room.y + room.h / 2 + Math.min(1.2, room.h / 4)) : view.c.clone().setY(1.6);
    walk = { yaw: 0, pitch: -.08, pos: p }; camera.fov = 68; camera.updateProjectionMatrix(); controls.enabled = false; pad.hidden = false;
    v.hint('Glisse pour regarder autour. Flèches pour avancer.');
    try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') DeviceOrientationEvent.requestPermission().then(r => r === 'granted' && addEventListener('deviceorientation', onOri)).catch(() => { }); else addEventListener('deviceorientation', onOri); } catch (e) { }
  }
  function stopWalk() { camera.fov = 45; camera.updateProjectionMatrix(); walk = null; controls.enabled = true; pad.hidden = true; v.hint(''); removeEventListener('deviceorientation', onOri); gyro = null; frame(); }
  let look = null; const cv = v.renderer.domElement;
  cv.addEventListener('pointerdown', e => { if (walk) look = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointermove', e => { if (!walk || !look) return; walk.yaw -= (e.clientX - look.x) * .005; walk.pitch = Math.max(-1.2, Math.min(1.2, walk.pitch - (e.clientY - look.y) * .004)); look = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => look = null);
  let g0 = null;
  v.onFrame(dt => {
    if (!walk) return;
    if (keys.l) walk.yaw += dt * 1.6; if (keys.r) walk.yaw -= dt * 1.6;
    if (gyro) { g0 ??= gyro.gamma; walk.yaw -= (gyro.gamma - g0) * dt * .04; }
    const sp = (keys.f ? 1 : 0) - (keys.b ? 1 : 0);
    if (sp) { walk.pos.x -= Math.sin(walk.yaw) * sp * dt * 1.6; walk.pos.z -= Math.cos(walk.yaw) * sp * dt * 1.6; }
    camera.position.copy(walk.pos);
    camera.lookAt(walk.pos.x - Math.sin(walk.yaw) * Math.cos(walk.pitch), walk.pos.y + Math.sin(walk.pitch), walk.pos.z - Math.cos(walk.yaw) * Math.cos(walk.pitch));
  });

  /* ---------- Où regarde l'autre ---------- */
  const mark = new T.Mesh(new T.SphereGeometry(.22, 20, 14), new T.MeshStandardMaterial({ color: '#ff5d8f', emissive: '#ff2d6f', emissiveIntensity: 1.4 })); mark.visible = false; scene.add(mark);
  let lastSend = 0;
  v.onFrame((dt, t) => {
    if (opts.send && performance.now() - lastSend > 400) { lastSend = performance.now(); const p = walk ? walk.pos : controls.target; opts.send({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }); }
    if (mark.visible) mark.scale.setScalar(1 + Math.sin(t * 4) * .12);
  });
  opts.onPeer?.(p => { mark.visible = true; mark.position.set(+p.x, Math.max(.4, +p.y), +p.z); });

  /* ---------- Barre d'outils ---------- */
  v.el.querySelector('.v3dTools').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.up !== undefined) { showUp = !showUp; b.classList.toggle('on', showUp); view = build(); return; }
    if (b.dataset.full !== undefined) { const on = opts.container.classList.toggle('sapinFull'); b.textContent = on ? 'Réduire' : 'Plein écran'; b.classList.toggle('on', on); return; }
    mode = b.dataset.mode; v.el.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('on', x === b));
    if (mode === 'visite') { if (mode !== 'exterieur') view = build(); startWalk(); } else { if (walk) stopWalk(); view = build(); frame(); }
  };
  v.el.querySelector('[data-up]').classList.toggle('on', showUp);
  v.el.querySelector('[data-up]').hidden = !(data().f?.[1]?.rooms.length);
  v.hint('Glisse pour tourner autour, pince ou molette pour zoomer.');
  setTimeout(() => !walk && v.hint(''), 5000);
  let framed = data().f?.some(f => f.rooms.length);
  const refresh = () => { if (v.el.isConnected) { view = build(); if (!framed && data().f?.some(f => f.rooms.length) && !walk) { framed = true; frame(); } } };
  v.onClose = () => { removeEventListener('keydown', kd); removeEventListener('keyup', kd); removeEventListener('deviceorientation', onOri); opts.onClose?.(); };
  /* ---------- déplacer / poser les meubles directement en 3D ---------- */
  const ray = new T.Raycaster(), np = new T.Vector2(), cvs = v.renderer.domElement, plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hp = new T.Vector3();
  const ndc = e => { const r = cvs.getBoundingClientRect(); np.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(np, camera); };
  const own = o => { while (o && !o.userData?.id) o = o.parent; return o; };
  const ring = new T.Mesh(new T.RingGeometry(.55, .68, 40), new T.MeshBasicMaterial({ color: '#4d8bff', transparent: true, opacity: .85, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 9; scene.add(ring);
  function showSel() { const id = opts.selected?.(); const o = id && furn.find(f => f.userData.id === id); ring.visible = !!o; if (o) { const b = new T.Box3().setFromObject(o), sz = b.getSize(new T.Vector3()); ring.position.set(o.position.x, o.position.y + .03, o.position.z); ring.scale.setScalar(Math.max(.6, Math.max(sz.x, sz.z) * .8)); } }
  let dr = null;
  cvs.addEventListener('pointerdown', e => {
    if (walk) return; ndc(e); const h = ray.intersectObjects(furn, true)[0], o = h && own(h.object);
    dr = { x: e.clientX, y: e.clientY, o, moved: false };
    if (o) { opts.onSelect?.(o.userData.id); showSel(); controls.enabled = false; plane.constant = -o.position.y; cvs.setPointerCapture(e.pointerId); }
  });
  cvs.addEventListener('pointermove', e => {
    if (!dr?.o) return; if (Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 6) dr.moved = true; if (!dr.moved) return;
    ndc(e); if (!ray.ray.intersectPlane(plane, hp)) return;
    dr.o.position.x = Math.round(hp.x * 8) / 8; dr.o.position.z = Math.round(hp.z * 8) / 8; showSel();
  });
  cvs.addEventListener('pointerup', e => {
    const d = dr; dr = null; if (walk) return; controls.enabled = true; if (!d) return;
    if (d.o) { if (d.moved) opts.moveItem?.(d.o.userData.id, d.o.userData.lvl, Math.round(d.o.position.x * M), Math.round(d.o.position.z * M)); return; }
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7) return;
    const k = opts.tool?.(); if (!k) { opts.onSelect?.(null); showSel(); return; }
    ndc(e); plane.constant = 0; if (!ray.ray.intersectPlane(plane, hp)) return;
    opts.addItem?.(Math.round(hp.x * M), Math.round(hp.z * M)); navigator.vibrate?.(12);
  });
  return { refresh: () => { refresh(); showSel(); }, select: showSel };
}
