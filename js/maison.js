import { st, $, toast, saveGame, onGame, listen, send } from './core.js?v=56';

/* =========================================================
   Notre future maison : plan à deux (pièces + meubles)
   1 case = 1 m, le plan fait 30 m × 20 m
   ========================================================= */
const M = 40;
let GW = 30, GH = 20, W = GW * M, H = GH * M;
function dims() { const t = data().terrain || {}; GW = Math.max(30, (+t.w || 0) + 4); GH = Math.max(20, (+t.h || 0) + 4); W = GW * M; H = GH * M; }
const ROOMS = [
  ['Salon', '#f4e3c8'], ['Cuisine', '#fde7c2'], ['Salle à manger', '#f7dcc6'], ['Chambre', '#e4e9fb'], ['Chambre d\'amis', '#e9e4f7'],
  ['Chambre d\'enfant', '#fbe3ec'], ['Salle de bain', '#d8f0f4'], ['WC', '#e0f1ee'], ['Bureau', '#e6efdc'], ['Dressing', '#efe3f4'],
  ['Buanderie', '#e8eef2'], ['Entrée', '#efe9e1'], ['Couloir', '#f1ede6'], ['Garage', '#e2e2e2'], ['Terrasse', '#e8d9c4'], ['Jardin', '#cfe8c2'], ['Piscine', '#bfe6f7'],
];
const MIN = { 'Chambre': 9, 'Chambre d\'amis': 9, 'Chambre d\'enfant': 9, 'Salon': 14, 'Cuisine': 6, 'Salle de bain': 3, 'WC': 1, 'Salle à manger': 9, 'Bureau': 6, 'Garage': 15 };
const OUT = ['Jardin', 'Terrasse', 'Piscine'];
const roomCol = t => (ROOMS.find(r => r[0] === t) || [0, '#f1ede6'])[1];
/* [clé, nom, largeur m, profondeur m] */
const FURN = [
  ['lit2', 'Lit double', 1.6, 2], ['lit1', 'Lit simple', 0.9, 1.9], ['canape', 'Canapé', 2.2, 0.9], ['fauteuil', 'Fauteuil', 0.85, 0.85],
  ['table', 'Table et chaises', 1.8, 1.6], ['bureau', 'Bureau', 1.4, 0.7], ['armoire', 'Armoire', 1.6, 0.6], ['tv', 'Meuble TV', 1.8, 0.45],
  ['cuisine', 'Plan de travail', 2.4, 0.65], ['frigo', 'Frigo', 0.7, 0.7], ['ilot', 'Îlot', 1.8, 0.9], ['baignoire', 'Baignoire', 1.7, 0.75],
  ['douche', 'Douche', 0.9, 0.9], ['lavabo', 'Lavabo', 0.6, 0.45], ['wc', 'Toilettes', 0.4, 0.65], ['porte', 'Porte', 0.9, 0.9],
  ['fenetre', 'Fenêtre', 1.2, 0.2], ['escalier', 'Escalier', 1, 3], ['plante', 'Plante', 0.6, 0.6], ['arbre', 'Arbre', 2.4, 2.4], ['voiture', 'Voiture', 1.8, 4.3], ['tapis', 'Tapis', 2, 1.4],
];
const fdef = k => FURN.find(f => f[0] === k) || FURN[0];
const FLOORS = ['Rez-de-chaussée', 'Étage'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sid = s => String(s).replace(/[^\w-]/g, '');

let floor = 0, tool = 'move', roomType = 'Salon', sel = null, act = null, lastMv = 0;
const fresh = () => ({ f: [{ rooms: [], items: [] }, { rooms: [], items: [] }], notes: '' });
function data() {
  const d = st.games.maison;
  if (!d || !Array.isArray(d.f)) return fresh();
  while (d.f.length < 2) d.f.push({ rooms: [], items: [] });
  return d;
}
const clone = o => JSON.parse(JSON.stringify(o));
function mutate(fn) { const d = clone(data()); fn(d, d.f[floor]); saveGame('maison', d); }
const fl = () => data().f[floor];

function fshape(k, w, h) {
  const L = '#5b4636', F = '#fffdf8', A = '#c9b8a6';
  const x = -w / 2, y = -h / 2;
  const box = (fill = F) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${fill}" stroke="${L}" stroke-width="2"/>`;
  switch (k) {
    case 'lit2': case 'lit1': return box() + `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${h * .18}" rx="5" fill="#e9eef8" stroke="${A}"/>` + (k === 'lit2' ? `<line x1="0" y1="${y + 4}" x2="0" y2="${y + 4 + h * .18}" stroke="${A}"/>` : '') + `<rect x="${x + 2}" y="${y + h * .32}" width="${w - 4}" height="${h * .66}" rx="4" fill="#cfdcf3" stroke="${A}"/>`;
    case 'canape': return box('#e7d6c3') + `<rect x="${x}" y="${y}" width="${w}" height="${h * .3}" rx="4" fill="#d6bfa6" stroke="${L}" stroke-width="2"/><rect x="${x}" y="${y}" width="${h * .28}" height="${h}" rx="4" fill="#d6bfa6" stroke="${L}" stroke-width="2"/><rect x="${-x - h * .28}" y="${y}" width="${h * .28}" height="${h}" rx="4" fill="#d6bfa6" stroke="${L}" stroke-width="2"/>`;
    case 'fauteuil': return box('#e7d6c3') + `<rect x="${x}" y="${y}" width="${w}" height="${h * .3}" rx="4" fill="#d6bfa6" stroke="${L}" stroke-width="2"/>`;
    case 'table': { const tw = w * .7, th = h * .55; let s = `<rect x="${-tw / 2}" y="${-th / 2}" width="${tw}" height="${th}" rx="6" fill="#e3c59f" stroke="${L}" stroke-width="2"/>`; [[-tw / 4, y + 4], [tw / 4, y + 4], [-tw / 4, -y - 18], [tw / 4, -y - 18]].forEach(([cx, cy]) => s += `<rect x="${cx - 9}" y="${cy}" width="18" height="14" rx="3" fill="${F}" stroke="${L}" stroke-width="1.5"/>`); return s; }
    case 'bureau': return box('#e3c59f') + `<rect x="${-10}" y="${-y - 2}" width="20" height="14" rx="3" fill="${F}" stroke="${L}" stroke-width="1.5"/>`;
    case 'armoire': return box('#eadcc8') + `<line x1="0" y1="${y}" x2="0" y2="${-y}" stroke="${L}" stroke-width="1.5"/>`;
    case 'tv': return box('#e3c59f') + `<rect x="${-w * .3}" y="${y + 2}" width="${w * .6}" height="4" fill="#222"/>`;
    case 'cuisine': return box('#eef0f2') + `<rect x="${x + 10}" y="${y + 5}" width="${h * .8}" height="${h * .65}" rx="3" fill="#cfd8e0" stroke="${A}"/>` + [0, 1, 2, 3].map(i => `<circle cx="${w / 2 - 20 - (i % 2) * 18}" cy="${(i < 2 ? -1 : 1) * 6}" r="6" fill="none" stroke="${L}"/>`).join('');
    case 'frigo': return box('#eef0f2') + `<line x1="${x}" y1="${y + h * .35}" x2="${-x}" y2="${y + h * .35}" stroke="${A}"/>`;
    case 'ilot': return box('#eef0f2');
    case 'baignoire': return box() + `<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${h - 12}" rx="${h / 3}" fill="#d8f0f4" stroke="${A}"/>`;
    case 'douche': return box() + `<path d="M${x} ${y}L${-x} ${-y}M${-x} ${y}L${x} ${-y}" stroke="${A}"/><circle r="4" fill="${A}"/>`;
    case 'lavabo': return box() + `<ellipse rx="${w * .3}" ry="${h * .28}" fill="#d8f0f4" stroke="${A}"/>`;
    case 'wc': return `<rect x="${x}" y="${y}" width="${w}" height="${h * .3}" rx="3" fill="${F}" stroke="${L}" stroke-width="2"/><ellipse cy="${h * .12}" rx="${w / 2}" ry="${h * .35}" fill="${F}" stroke="${L}" stroke-width="2"/>`;
    case 'porte': return `<path d="M${x} ${-y}V${y}A${w} ${w} 0 0 1 ${-x} ${-y}" fill="#fffdf880" stroke="${L}" stroke-width="1.5" stroke-dasharray="4 3"/><line x1="${x}" y1="${-y}" x2="${x}" y2="${y}" stroke="${L}" stroke-width="4"/>`;
    case 'fenetre': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#bfe6f7" stroke="${L}" stroke-width="2"/><line x1="${x}" y1="0" x2="${-x}" y2="0" stroke="${L}"/>`;
    case 'escalier': { let s = box(); for (let i = 1; i < 10; i++) s += `<line x1="${x}" y1="${y + i * h / 10}" x2="${-x}" y2="${y + i * h / 10}" stroke="${A}"/>`; return s + `<path d="M0 ${-y - 10}V${y + 10}m-8 10l8-10 8 10" stroke="${L}" fill="none" stroke-width="1.5"/>`; }
    case 'plante': return `<circle r="${w / 2}" fill="#7bbf6a" stroke="#3f7d34" stroke-width="2"/><circle r="${w / 5}" fill="#5aa04a"/>`;
    case 'arbre': return `<circle r="${w / 2}" fill="#8fd07a" stroke="#3f7d34" stroke-width="2" opacity=".85"/><circle r="${w / 3.5}" fill="#6db85a" opacity=".8"/>`;
    case 'voiture': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w * .35}" fill="#9fb4d6" stroke="${L}" stroke-width="2"/><rect x="${x + 8}" y="${y + h * .22}" width="${w - 16}" height="${h * .2}" rx="6" fill="#d9e6f7" stroke="${A}"/><rect x="${x + 8}" y="${y + h * .62}" width="${w - 16}" height="${h * .14}" rx="6" fill="#d9e6f7" stroke="${A}"/>`;
    case 'tapis': return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#e8b4a0" opacity=".7" stroke="#c98b72" stroke-width="2" stroke-dasharray="6 4"/>`;
  }
  return box();
}

function render() {
  const svg = $('maisonSvg'); if (!svg) return;
  dims(); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const f = fl(), d0 = data(), cot = !!d0.cotes;
  let grid = '';
  for (let i = 0; i <= GW; i++) grid += `<line x1="${i * M}" y1="0" x2="${i * M}" y2="${H}" class="mGrid${i % 5 ? '' : ' b'}"/>`;
  for (let j = 0; j <= GH; j++) grid += `<line x1="0" y1="${j * M}" x2="${W}" y2="${j * M}" class="mGrid${j % 5 ? '' : ' b'}"/>`;
  const rooms = f.rooms.map(r => {
    const s = sel === r.id;
    return `<g class="mRoom${s ? ' sel' : ''}" data-r="${sid(r.id)}"><rect x="${r.x * M}" y="${r.y * M}" width="${r.w * M}" height="${r.h * M}" fill="${roomCol(r.t)}" stroke="${OUT.includes(r.t) ? '#9a8a7a' : '#3b2f27'}" stroke-width="${OUT.includes(r.t) ? 2 : 8}" stroke-linejoin="miter" ${OUT.includes(r.t) ? 'stroke-dasharray="8 6"' : ''}/>
      <text x="${(r.x + r.w / 2) * M}" y="${(r.y + r.h / 2) * M - 4}" class="mLbl">${esc(r.t)}</text><text x="${(r.x + r.w / 2) * M}" y="${(r.y + r.h / 2) * M + 16}" class="mArea">${(r.w * r.h).toFixed(0)} m² · ${r.w} × ${r.h} m</text>
      ${s || cot ? cote(r) : ''}
      ${s ? `<rect class="mHandle" data-h="${sid(r.id)}" x="${(r.x + r.w) * M - 13}" y="${(r.y + r.h) * M - 13}" width="26" height="26" rx="6"/>` : ''}</g>`;
  }).join('');
  const items = f.items.map(it => { const [, , fw, fh] = fdef(it.k); return `<g class="mItem${sel === it.id ? ' sel' : ''}" data-i="${sid(it.id)}" transform="translate(${+it.x} ${+it.y}) rotate(${+it.r || 0})">${fshape(it.k, fw * M, fh * M)}</g>`; }).join('');
  const draft = act?.type === 'draw' ? `<rect x="${Math.min(act.x0, act.x1) * M}" y="${Math.min(act.y0, act.y1) * M}" width="${Math.abs(act.x1 - act.x0) * M}" height="${Math.abs(act.y1 - act.y0) * M}" fill="${roomCol(roomType)}" stroke="#5b4636" stroke-width="4" stroke-dasharray="10 6" opacity=".9"/>` : '';
  const t = d0.terrain && +d0.terrain.w && +d0.terrain.h ? d0.terrain : null;
  const terr = t ? `<rect x="${2 * M}" y="${2 * M}" width="${t.w * M}" height="${t.h * M}" fill="none" stroke="#2f7d3a" stroke-width="3" stroke-dasharray="16 8 4 8"/><text x="${(2 + t.w / 2) * M}" y="${2 * M - 12}" class="mCote">Terrain ${t.w} m</text><text transform="translate(${2 * M - 12} ${(2 + t.h / 2) * M}) rotate(-90)" class="mCote">${t.h} m</text>` : '';
  const legend = `<g transform="translate(${W - 7 * M} ${H - 1.2 * M})"><rect x="-10" y="-30" width="${6 * M + 20}" height="44" rx="8" fill="#fffdf8cc"/><rect width="${M}" height="8" fill="#3b2f27"/><rect x="${M}" width="${M}" height="8" fill="#fff" stroke="#3b2f27"/><rect x="${2 * M}" width="${M}" height="8" fill="#3b2f27"/><rect x="${3 * M}" width="${2 * M}" height="8" fill="#fff" stroke="#3b2f27"/><text x="0" y="-8" class="mSc">0</text><text x="${3 * M}" y="-8" class="mSc">3</text><text x="${5 * M}" y="-8" class="mSc">5 m</text><g transform="translate(${5.7 * M} -6)"><path d="M0-18L8 6 0 0-8 6Z" fill="#3b2f27"/><text y="16" class="mSc" text-anchor="middle">N</text></g></g>`;
  svg.innerHTML = `<rect width="${W}" height="${H}" fill="#fbf8f2"/>${grid}${terr}${rooms}${items}${draft}${legend}`;
  const tot = f.rooms.filter(r => !['Jardin', 'Terrasse', 'Piscine', 'Garage'].includes(r.t)).reduce((a, r) => a + r.w * r.h, 0);
  $('maisonInfo').textContent = f.rooms.length ? `${FLOORS[floor]} : ${f.rooms.length} pièce${f.rooms.length > 1 ? 's' : ''}, ${tot} m² habitables` : 'Choisis une pièce et trace-la sur le plan.';
  $('maisonCotes').classList.toggle('on', cot);
  if (t && document.activeElement !== $('mTw')) $('mTw').value = t.w;
  if (t && document.activeElement !== $('mTh')) $('mTh').value = t.h;
  $('maisonTable').innerHTML = summary();
  const s = sel && (f.rooms.find(r => r.id === sel) || f.items.find(i => i.id === sel));
  $('maisonSelBox').hidden = !s;
  $('maisonRename').hidden = !(s && f.rooms.includes(s));
  if (document.activeElement !== $('maisonNotes')) $('maisonNotes').value = data().notes || '';
  document.querySelectorAll('#maisonFloors [data-f]').forEach(b => b.classList.toggle('on', +b.dataset.f === floor));
}

function cote(r) {
  const x = r.x * M, y = r.y * M, w = r.w * M, h = r.h * M;
  return `<g class="mCoteG"><path d="M${x} ${y - 18}H${x + w}M${x} ${y - 26}v16M${x + w} ${y - 26}v16" /><text x="${x + w / 2}" y="${y - 24}" class="mCote">${r.w} m</text>
    <path d="M${x - 18} ${y}V${y + h}M${x - 26} ${y}h16M${x - 26} ${y + h}h16"/><text transform="translate(${x - 24} ${y + h / 2}) rotate(-90)" class="mCote">${r.h} m</text></g>`;
}
function checks(f) {
  const out = [];
  f.rooms.forEach(r => { const a = r.w * r.h, m = MIN[r.t]; if (m && a < m) out.push(`${r.t} : ${a} m², il faut au moins ${m} m² pour qu'elle soit confortable.`); if (r.t === 'Couloir' && Math.min(r.w, r.h) < 1) out.push('Couloir : prévois au moins 1 m de large.'); });
  const has = t => f.rooms.some(r => r.t.startsWith(t));
  if (floor === 0 && f.rooms.length && !has('Entrée') && !f.items.some(i => i.k === 'porte')) out.push('Pense à placer la porte d\'entrée.');
  if (data().f[1].rooms.length && !data().f.some(x => x.items.some(i => i.k === 'escalier'))) out.push('Il y a un étage : place un escalier.');
  const t = data().terrain; if (t && +t.w) f.rooms.forEach(r => { if (r.x < 2 || r.y < 2 || r.x + r.w > 2 + +t.w || r.y + r.h > 2 + +t.h) out.push(`${r.t} dépasse du terrain.`); });
  return out;
}
function summary() {
  const d = data(); let html = '';
  d.f.forEach((f, i) => {
    if (!f.rooms.length) return;
    const rows = f.rooms.map(r => `<tr><td>${esc(r.t)}</td><td>${r.w} × ${r.h} m</td><td>${(r.w * r.h).toFixed(1)} m²</td></tr>`).join('');
    const hab = f.rooms.filter(r => !OUT.includes(r.t) && r.t !== 'Garage').reduce((a, r) => a + r.w * r.h, 0);
    html += `<h4>${FLOORS[i]}</h4><table class="mTab"><tr><th>Pièce</th><th>Dimensions</th><th>Surface</th></tr>${rows}<tr><td><b>Habitable</b></td><td></td><td><b>${hab.toFixed(1)} m²</b></td></tr></table>`;
    if (i === floor) { const c = checks(f); if (c.length) html += `<ul class="mChecks">${c.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; }
  });
  return html || '<p class="mute">Le tableau des surfaces apparaît ici.</p>';
}
function printPlan() {
  const d = data(); const prev = floor; let pages = '';
  d.f.forEach((f, i) => { if (!f.rooms.length && !f.items.length) return; floor = i; render(); pages += `<section><h2>${FLOORS[i]}</h2>${$('maisonSvg').outerHTML.replace('id="maisonSvg"', '')}</section>`; });
  floor = prev; render();
  if (!pages) return toast('Le plan est vide.');
  const css = [...document.styleSheets].map(sh => { try { return [...sh.cssRules].map(r => r.cssText).filter(t => /\.m(Grid|Lbl|Area|Cote|Sc|Tab|Checks)|\.mCoteG/.test(t)).join('\n'); } catch (e) { return ''; } }).join('\n');
  const w = window.open('', '_blank'); if (!w) return toast('Autorise les fenêtres pour imprimer.');
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Plan de notre future maison</title><style>${css}body{font-family:Georgia,serif;color:#2b211a;margin:24px}svg{width:100%;height:auto;border:1px solid #ccc}section{page-break-after:always}h1{margin:0 0 4px}.mHandle{display:none}table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #bbb;padding:4px 10px;text-align:left}@page{size:A4 landscape;margin:12mm}</style></head><body><h1>Plan de notre future maison</h1><p>Échelle : 1 carreau = 1 m. Établi le ${new Date().toLocaleDateString('fr-FR')}.</p>${pages}<section><h2>Surfaces</h2>${summary()}${d.notes ? `<h2>Nos envies</h2><p style="white-space:pre-wrap">${esc(d.notes)}</p>` : ''}</section></body></html>`);
  w.document.close(); setTimeout(() => w.print(), 400);
}
function pt(e) { const svg = $('maisonSvg'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
const snap = v => Math.round(v * 2) / 2;

function tools() {
  $('maisonRooms').innerHTML = ROOMS.map(([t, c]) => `<button class="mRoomBtn${tool === 'room' && roomType === t ? ' on' : ''}" data-room="${esc(t)}"><i style="background:${c}"></i>${esc(t)}</button>`).join('');
  $('maisonFurn').innerHTML = FURN.map(([k, n, w, h]) => { const s = Math.max(w, h) * M * 1.15; return `<button class="sKind${tool === k ? ' on' : ''}" data-fk="${k}" title="${esc(n)}"><svg viewBox="${-s / 2} ${-s / 2} ${s} ${s}">${fshape(k, w * M, h * M)}</svg><span>${esc(n)}</span></button>`; }).join('');
  $('maisonMove').classList.toggle('on', tool === 'move');
}

export function initMaison() {
  if (!$('maisonSvg')) return;
  tools(); render();
  onGame('maison', render);
  listen('maison-mv', p => {
    if (act || +p.f !== floor) return;
    const g = $('maisonSvg').querySelector(p.i ? `[data-i="${sid(p.i)}"]` : `[data-r="${sid(p.r)}"]`); if (!g) return;
    if (p.i) { const it = fl().items.find(x => x.id === p.i); if (it) g.setAttribute('transform', `translate(${+p.x} ${+p.y}) rotate(${+it.r || 0})`); }
    else { const r = fl().rooms.find(x => x.id === p.r); if (r) g.setAttribute('transform', `translate(${(+p.x - r.x) * M} ${(+p.y - r.y) * M})`); }
  });
  $('maisonMove').onclick = () => { tool = 'move'; tools(); };
  $('maisonRooms').onclick = e => { const b = e.target.closest('[data-room]'); if (!b) return; tool = 'room'; roomType = b.dataset.room; tools(); toast('Trace la pièce sur le plan en glissant.'); };
  $('maisonFurn').onclick = e => { const b = e.target.closest('[data-fk]'); if (!b) return; tool = b.dataset.fk; tools(); };
  $('maisonFloors').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; floor = +b.dataset.f; sel = null; render(); };
  const svg = $('maisonSvg');
  svg.addEventListener('pointerdown', e => {
    const p = pt(e), h = e.target.closest('.mHandle'), gi = e.target.closest('.mItem'), gr = e.target.closest('.mRoom');
    e.preventDefault(); svg.setPointerCapture(e.pointerId);
    if (h) { const r = fl().rooms.find(x => x.id === h.dataset.h); if (r) act = { type: 'size', id: r.id, w: r.w, h: r.h, x: r.x, y: r.y }; return; }
    if (gi && (tool === 'move' || !FURN.some(f => f[0] === tool))) { const it = fl().items.find(x => x.id === gi.dataset.i); if (!it) return; sel = it.id; render(); act = { type: 'item', id: it.id, ox: p.x - it.x, oy: p.y - it.y, x: it.x, y: it.y, r: it.r || 0, g: svg.querySelector(`[data-i="${sid(it.id)}"]`) }; return; }
    if (FURN.some(f => f[0] === tool)) {
      const it = { id: Math.random().toString(36).slice(2, 10), k: tool, x: Math.round(p.x / (M / 4)) * (M / 4), y: Math.round(p.y / (M / 4)) * (M / 4), r: 0, by: st.me };
      sel = it.id; tool = 'move'; tools(); mutate((d, f) => f.items.push(it)); return;
    }
    if (gr && tool === 'move') { const r = fl().rooms.find(x => x.id === gr.dataset.r); if (!r) return; sel = r.id; render(); act = { type: 'room', id: r.id, ox: p.x / M - r.x, oy: p.y / M - r.y, x: r.x, y: r.y, x0: r.x, y0: r.y, g: svg.querySelector(`[data-r="${sid(r.id)}"]`) }; return; }
    if (tool === 'room') { const x = Math.round(p.x / M), y = Math.round(p.y / M); act = { type: 'draw', x0: x, y0: y, x1: x, y1: y }; return; }
    sel = null; render();
  });
  svg.addEventListener('pointermove', e => {
    if (!act) return; const p = pt(e);
    if (act.type === 'draw') { act.x1 = Math.max(0, Math.min(GW, Math.round(p.x / M))); act.y1 = Math.max(0, Math.min(GH, Math.round(p.y / M))); render(); return; }
    if (act.type === 'size') { act.w = Math.max(1, Math.min(GW - act.x, snap(p.x / M - act.x))); act.h = Math.max(1, Math.min(GH - act.y, snap(p.y / M - act.y))); const r = fl().rooms.find(x => x.id === act.id); if (r) { const old = { w: r.w, h: r.h }; r.w = act.w; r.h = act.h; render(); r.w = old.w; r.h = old.h; } return; }
    if (act.type === 'item') { act.x = Math.round(Math.max(0, Math.min(W, p.x - act.ox)) / 5) * 5; act.y = Math.round(Math.max(0, Math.min(H, p.y - act.oy)) / 5) * 5; act.moved = true; act.g?.setAttribute('transform', `translate(${act.x} ${act.y}) rotate(${act.r})`); }
    if (act.type === 'room') { act.x = Math.max(0, snap(p.x / M - act.ox)); act.y = Math.max(0, snap(p.y / M - act.oy)); act.moved = true; act.g?.setAttribute('transform', `translate(${(act.x - act.x0) * M} ${(act.y - act.y0) * M})`); }
    const now = Date.now(); if (now - lastMv > 70) { lastMv = now; send('maison-mv', act.type === 'item' ? { f: floor, i: act.id, x: act.x, y: act.y } : { f: floor, r: act.id, x: act.x, y: act.y }); }
  });
  const end = () => {
    if (!act) return; const a = act; act = null;
    if (a.type === 'draw') {
      const x = Math.min(a.x0, a.x1), y = Math.min(a.y0, a.y1), w = Math.abs(a.x1 - a.x0), h = Math.abs(a.y1 - a.y0);
      if (w < 1 || h < 1) { render(); return toast('Glisse pour tracer la pièce.'); }
      const r = { id: Math.random().toString(36).slice(2, 10), t: roomType, x, y, w, h, by: st.me };
      sel = r.id; tool = 'move'; tools(); mutate((d, f) => f.rooms.push(r)); return;
    }
    if (a.type === 'size') return mutate((d, f) => { const r = f.rooms.find(x => x.id === a.id); if (r) { r.w = a.w; r.h = a.h; } });
    if (a.type === 'item' && a.moved) return mutate((d, f) => { const it = f.items.find(x => x.id === a.id); if (it) { it.x = a.x; it.y = a.y; } });
    if (a.type === 'room' && a.moved) return mutate((d, f) => {
      const r = f.rooms.find(x => x.id === a.id); if (!r) return; const dx = (a.x - r.x) * M, dy = (a.y - r.y) * M;
      /* les meubles posés dans la pièce suivent la pièce */
      f.items.forEach(it => { if (it.x >= r.x * M && it.x <= (r.x + r.w) * M && it.y >= r.y * M && it.y <= (r.y + r.h) * M) { it.x += dx; it.y += dy; } });
      r.x = a.x; r.y = a.y;
    });
    render();
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  const edit = fn => sel && mutate((d, f) => { const o = f.rooms.find(r => r.id === sel) || f.items.find(i => i.id === sel); if (o) fn(o, f); });
  $('maisonRot').onclick = () => edit(o => { if ('k' in o) o.r = ((+o.r || 0) + 90) % 360; else { const w = o.w; o.w = o.h; o.h = w; } });
  $('maisonDup').onclick = () => edit((o, f) => { const c = { ...o, id: Math.random().toString(36).slice(2, 10) }; if ('k' in o) { c.x += 20; c.y += 20; f.items.push(c); } else { c.x = Math.min(GW - c.w, c.x + 1); c.y = Math.min(GH - c.h, c.y + 1); f.rooms.push(c); } sel = c.id; });
  $('maisonRename').onclick = () => { const r = fl().rooms.find(x => x.id === sel); if (!r) return; const t = prompt('Nom de la pièce', r.t); if (t && t.trim()) edit(o => o.t = t.trim().slice(0, 40)); };
  $('maisonDel').onclick = () => { if (!sel) return; const id = sel; sel = null; mutate((d, f) => { f.rooms = f.rooms.filter(r => r.id !== id); f.items = f.items.filter(i => i.id !== id); }); };
  $('maisonClear').onclick = () => { const f = fl(); if (!f.rooms.length && !f.items.length) return; if (confirm(`Effacer tout le plan du ${FLOORS[floor].toLowerCase()}, pour vous deux ?`)) { sel = null; mutate((d, f) => { f.rooms = []; f.items = []; }); } };
  $('maisonCotes').onclick = () => mutate(d => d.cotes = !d.cotes);
  $('maisonPrint').onclick = () => { sel = null; printPlan(); };
  const terr = () => { const w = Math.min(80, Math.max(0, +$('mTw').value || 0)), h = Math.min(80, Math.max(0, +$('mTh').value || 0)); mutate(d => d.terrain = w && h ? { w, h } : null); };
  $('mTw').onchange = terr; $('mTh').onchange = terr;
  let v3 = null, peer = null, t3 = 0, starting = false, view = '3d';
  const start3D = async () => {
    if (v3 || starting || !$('maison3dBox').offsetParent) return; starting = true;
    try {
      const m = await import('./maison3d.js?v=56');
      v3 = await m.openMaison3D(data, { container: $('maison3dBox'), toast, send: p => send('maison-3d', p), onPeer: fn => peer = fn,
        selected: () => sel, onSelect: id => { sel = id; render(); v3?.select(); },
        tool: () => FURN.some(f => f[0] === tool) ? tool : null,
        addItem: (x, y) => { const it = { id: Math.random().toString(36).slice(2, 10), k: tool, x, y, r: 0, by: st.me }; sel = it.id; tool = 'move'; tools(); mutate((d, f) => f.items.push(it)); },
        moveItem: (id, lvl, x, y) => { const d = clone(data()); const it = d.f[lvl]?.items.find(i => i.id === id); if (it) { it.x = x; it.y = y; saveGame('maison', d); } } });
      $('maison3dBox').querySelector('.sapinLoad')?.remove();
      if (!v3) { $('maison3dBox').innerHTML = ''; setView('plan'); }
    } catch (e) { console.error(e); $('maison3dBox').innerHTML = `<p class="mute center sapinLoad">La maison 3D n'a pas pu se charger (${String(e?.message || e).slice(0, 80)}).</p>`; } finally { starting = false; }
  };
  const setView = w => { view = w; $('maison3dBox').hidden = w !== '3d'; document.querySelector('.maisonPlan').hidden = w !== 'plan'; document.querySelectorAll('#maisonViewTabs [data-mv]').forEach(b => b.classList.toggle('on', b.dataset.mv === w)); if (w === '3d') setTimeout(start3D, 30); };
  $('maisonViewTabs').onclick = e => { const b = e.target.closest('[data-mv]'); if (b) setView(b.dataset.mv); };
  setView('3d');
  listen('game-open', k => k === 'maison' && view === '3d' && setTimeout(start3D, 50));
  new IntersectionObserver(es => es.some(e => e.isIntersecting) && view === '3d' && start3D()).observe($('maison3dBox'));
  onGame('maison', () => { if (v3) { clearTimeout(t3); t3 = setTimeout(() => v3?.refresh(), 300); } });
  listen('maison-3d', p => peer?.(p));
  const roomPick = $('maisonRooms').onclick; $('maisonRooms').onclick = e => { if (view !== 'plan') { setView('plan'); toast('Les pièces se tracent sur le plan. Reviens sur « Maison 3D » pour voir le résultat.'); } roomPick(e); };
  $('maisonNotes').onchange = () => { const v = $('maisonNotes').value.slice(0, 4000); mutate(d => d.notes = v); toast('Envies enregistrées.'); };
}
