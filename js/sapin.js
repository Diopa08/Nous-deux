import { st, $, toast, saveGame, onGame, listen, send, celebrate, partner, partnerName, notify } from './core.js?v=58';

/* =========================================================
   Notre sapin : on décore le même sapin, chacun de son côté
   ========================================================= */
const COLORS = [['#d62839', 'Rouge'], ['#f2b705', 'Or'], ['#c9ced6', 'Argent'], ['#2d6cdf', 'Bleu'], ['#2a9d8f', 'Vert'], ['#ff6fa3', 'Rose'], ['#8e5bd6', 'Violet'], ['#fafafa', 'Blanc']];
const KINDS = [
  ['boule', 'Boule', 1], ['ampoule', 'Ampoule', 1], ['cloche', 'Cloche', 1], ['noeud', 'Nœud', 1], ['coeur', 'Cœur', 1],
  ['chaussette', 'Chaussette', 1], ['cadeau', 'Cadeau', 1], ['etoile', 'Étoile', 0], ['sucre', 'Sucre d\'orge', 0],
  ['flocon', 'Flocon', 0], ['pomme', 'Pomme de pin', 0], ['guirlande', 'Guirlande lumineuse', 0], ['perles', 'Perles', 1], ['bonhomme', 'Bonhomme de neige', 0], ['poinsettia', 'Poinsettia', 1], ['ruban', 'Ruban', 1], ['baies', 'Baies', 0],
];
const SIZE0 = { poinsettia: 1.3, ruban: 1,  cadeau: 1.6, etoile: 1.5, guirlande: 1, perles: 1, bonhomme: 1.7, chaussette: 1.2 };
const BULBS = ['#ff4d4d', '#ffd23f', '#4dd2ff', '#7dff6a', '#ff7de9'];
const esc = s => String(s).replace(/[^#\w-]/g, '');
let tool = 'boule', color = COLORS[0][0], sel = null;

let mode = 'ens';
const other = () => partner()?.user_id || 'autre';
const keyOf = id => id === 'me' ? 'sapinc-' + st.me : id === 'other' ? 'sapinc-' + other() : 'sapin';
const curKey = () => mode === 'conc' ? 'sapinc-' + st.me : 'sapin';
const treeOf = k => { const d = st.games[k]; return d && Array.isArray(d.items) ? d : { items: [], lit: false }; };
const data = () => treeOf(curKey());
const meta = () => st.games.sapinc || { phase: 'idle' };
const clone = o => JSON.parse(JSON.stringify(o));
function mutate(fn, k = curKey()) { const d = clone(treeOf(k)); fn(d); saveGame(k, d); }

function shape(k, c, lit) {
  c = /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#d62839';
  const glow = lit ? ' class="sGlow"' : '';
  switch (k) {
    case 'boule': return `<path d="M-4-20h8v6h-8z" fill="#b9975b"/><circle r="17" cy="0" fill="${c}"/><circle r="17" fill="url(#sShine)"/><path d="M-12 2q12 7 24 0" stroke="#fff6" stroke-width="2" fill="none"/>`;
    case 'ampoule': return `<rect x="-5" y="-18" width="10" height="7" rx="2" fill="#555"/><ellipse${glow} rx="9" ry="13" cy="0" fill="${c}" style="--g:${c}"/><ellipse rx="3" ry="5" cx="-3" cy="-4" fill="#fff8"/>`;
    case 'cloche': return `<path d="M0-20c-11 0-14 10-14 20 0 6-4 9-6 12h40c-2-3-6-6-6-12 0-10-3-20-14-20z" fill="${c}"/><circle cy="15" r="4.5" fill="#b9975b"/><path d="M-9-6q9-6 18 0" stroke="#fff6" stroke-width="2" fill="none"/>`;
    case 'noeud': return `<path d="M0 0L-22-12v24zM0 0l22-12v24z" fill="${c}"/><path d="M-3 2l-8 20 6-2 5 6zM3 2l8 20-6-2-5 6z" fill="${c}"/><circle r="6" fill="${c}" stroke="#0003" stroke-width="2"/>`;
    case 'coeur': return `<path d="M0 16C-18 4-20-8-12-14-6-18 0-14 0-8 0-14 6-18 12-14 20-8 18 4 0 16z" fill="${c}"/><circle cx="-8" cy="-8" r="3" fill="#fff7"/>`;
    case 'chaussette': return `<path d="M-8-18h18v22c0 6 2 8 8 10 6 2 6 12-2 12h-14c-8 0-10-6-10-12z" fill="${c}"/><rect x="-10" y="-22" width="22" height="8" rx="3" fill="#fafafa"/>`;
    case 'cadeau': return `<rect x="-18" y="-12" width="36" height="28" rx="2" fill="${c}"/><rect x="-21" y="-18" width="42" height="9" rx="2" fill="${c}" stroke="#0002"/><rect x="-3" y="-18" width="6" height="34" fill="#fff" opacity=".85"/><path d="M0-18c-6-10-16-8-12-2 2 2 8 2 12 2 4 0 10 0 12-2 4-6-6-8-12 2z" fill="#fff" opacity=".9"/>`;
    case 'etoile': return `<path${glow} style="--g:#ffd23f" d="M0-24L7-8 24-7 11 4 15 21 0 12-15 21-11 4-24-7-7-8z" fill="#ffcf33" stroke="#e0a800" stroke-width="2"/>`;
    case 'sucre': return `<path d="M6 24V-8a10 10 0 0 0-20 0" stroke="#fafafa" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M6 24V-8a10 10 0 0 0-20 0" stroke="#d62839" stroke-width="7" fill="none" stroke-dasharray="5 6" stroke-linecap="butt"/>`;
    case 'flocon': return `<g stroke="#fff" stroke-width="3" stroke-linecap="round" style="filter:drop-shadow(0 0 2px #8bd3ff)"><path d="M0-20V20M-17-10L17 10M-17 10L17-10"/><path d="M-5-15L0-10 5-15M-5 15L0 10 5 15M-17-3l4-6-7-1M17 3l-4 6 7 1M-17 3l4 6-7 1M17-3l-4-6 7-1"/></g>`;
    case 'pomme': return `<ellipse rx="11" ry="17" fill="#7a4a24"/>${[-10, -3, 4, 11].map((y, i) => `<path d="M-${10 - i} ${y}q${10 - i} 6 ${2 * (10 - i)} 0" stroke="#4e2c12" stroke-width="2.5" fill="none"/>`).join('')}<path d="M-3-17q3-6 6 0" stroke="#2a6a2a" stroke-width="3" fill="none"/>`;
    case 'guirlande': {
      let s = '<path d="M-110 -10Q0 40 110 -10" stroke="#2b3a2b" stroke-width="2.5" fill="none"/>';
      for (let i = 0; i <= 10; i++) { const t = i / 10, x = -110 + 220 * t, y = (1 - t) * (1 - t) * -10 + 2 * (1 - t) * t * 40 + t * t * -10, b = BULBS[i % BULBS.length]; s += `<ellipse${lit ? ` class="sGlow" style="--g:${b};animation-delay:${i * 0.17}s"` : ''} cx="${x.toFixed(1)}" cy="${(y + 7).toFixed(1)}" rx="4.5" ry="6.5" fill="${b}"/>`; }
      return s;
    }
    case 'perles': {
      let s = '';
      for (let i = 0; i <= 18; i++) { const t = i / 18, x = -110 + 220 * t, y = (1 - t) * (1 - t) * -10 + 2 * (1 - t) * t * 40 + t * t * -10; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="${c}" stroke="#0002"/>`; }
      return s;
    }
    case 'poinsettia': return `<g>${[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<path transform="rotate(${a})" d="M0 0C-5-8-4-18 0-24 4-18 5-8 0 0z" fill="${i % 2 ? c : c}" opacity="${i % 2 ? .85 : 1}" stroke="#0002"/>`).join('')}<circle r="4" fill="#f2c94c"/><circle r="1.5" cx="2" cy="-1" fill="#8a6d1a"/></g>`;
    case 'ruban': return `<path d="M-110-14Q-55 30 0 6T110 0" stroke="${c}" stroke-width="13" fill="none" stroke-linecap="round" opacity=".92"/><path d="M-110-14Q-55 30 0 6T110 0" stroke="#fff8" stroke-width="2" fill="none" stroke-dasharray="2 5"/>`;
    case 'baies': return `<path d="M0 10L-8-8M0 10L6-10M0 10L12 0" stroke="#5a3a22" stroke-width="2"/>${[[-8, -8], [-11, -4], [-5, -12], [6, -10], [9, -14], [3, -15], [12, 0], [15, -4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#c8102e"/><circle cx="${x - 1}" cy="${y - 1}" r="1" fill="#fff9"/>`).join('')}`;
    case 'bonhomme': return `<circle cy="10" r="15" fill="#fafafa" stroke="#cdd8e6" stroke-width="2"/><circle cy="-13" r="10" fill="#fafafa" stroke="#cdd8e6" stroke-width="2"/><circle cx="-3.5" cy="-15" r="1.6" fill="#222"/><circle cx="3.5" cy="-15" r="1.6" fill="#222"/><path d="M0-12l8 2-8 1z" fill="#f28c28"/><rect x="-11" y="-5" width="22" height="5" rx="2" fill="${c}"/><circle cy="6" r="1.8" fill="#222"/><circle cy="13" r="1.8" fill="#222"/><rect x="-8" y="-30" width="16" height="9" fill="#222"/><rect x="-12" y="-22" width="24" height="3" fill="#222"/>`;
  }
  return '';
}

function scene(lit) {
  return `<defs>
    <pattern id="sStripe" width="44" height="10" patternUnits="userSpaceOnUse"><rect width="44" height="10" fill="#f6ebe0"/><rect width="18" height="10" fill="#efdccb"/></pattern>
    <pattern id="sWood" width="120" height="34" patternUnits="userSpaceOnUse"><rect width="120" height="34" fill="#d99a5b"/><path d="M0 33h120M60 0v34" stroke="#b97a40" stroke-width="2"/></pattern>
    <radialGradient id="sShine" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>
    <linearGradient id="sTree" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f8f4e"/><stop offset="1" stop-color="#1d6b36"/></linearGradient>
  </defs>
  <rect width="1000" height="600" fill="url(#sStripe)"/>
  <rect y="600" width="1000" height="160" fill="url(#sWood)"/>
  <rect y="592" width="1000" height="12" fill="#f3e6d6"/>
  <g transform="translate(70 70)"><rect width="190" height="220" fill="#1b2a5e"/><circle cx="140" cy="55" r="22" fill="#fff6c9"/><circle cx="152" cy="48" r="20" fill="#1b2a5e"/>
    ${[[30, 40], [80, 90], [40, 150], [120, 170], [160, 120], [100, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`).join('')}
    <rect y="196" width="190" height="24" fill="#fff"/><path d="M95 0v220M0 110h190" stroke="#e9e1d6" stroke-width="8"/><rect width="190" height="220" fill="none" stroke="#fff" stroke-width="10"/>
    <path d="M-22-14h40c-6 60 6 160-18 260h-22z" fill="#c62f3c"/><path d="M172-14h40v274h-22c-24-100-12-200-18-274z" fill="#c62f3c"/><rect x="-30" y="-22" width="250" height="12" rx="6" fill="#8a5a33"/></g>
  <g transform="translate(830 150)"><circle r="44" fill="none" stroke="#2a8a4a" stroke-width="22"/><circle r="44" fill="none" stroke="#3aa55e" stroke-width="10" stroke-dasharray="6 9"/>${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${(44 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(44 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="5" fill="#d62839"/>`).join('')}<path d="M0 40l-16 22 16-6 16 6z" fill="#d62839"/></g>
  <ellipse cx="500" cy="668" rx="230" ry="44" fill="#d62839"/><ellipse cx="500" cy="668" rx="230" ry="44" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="3 9"/>
  <rect x="478" y="575" width="44" height="72" fill="#7a4a24"/>
  <g fill="url(#sTree)">
    <path d="M500 70L610 245Q500 225 390 245Z"/>
    <path d="M500 160L660 380Q500 350 340 380Z"/>
    <path d="M500 260L705 510Q500 470 295 510Z"/>
    <path d="M500 380L745 610Q500 570 255 610Z"/>
  </g>
  <g fill="#fff" opacity=".9"><path d="M390 245Q500 225 610 245Q600 252 590 247Q560 258 540 248Q510 258 490 248Q460 258 440 248Q415 256 390 245Z"/><path d="M340 380Q500 350 660 380Q648 389 632 382Q600 394 570 383Q530 396 500 383Q470 396 430 383Q395 394 365 382Q352 389 340 380Z"/><path d="M295 510Q500 470 705 510Q690 520 670 512Q630 526 590 512Q545 528 500 512Q455 528 410 512Q370 526 330 512Q310 520 295 510Z"/><path d="M255 610Q500 570 745 610Q728 620 705 611Q660 626 610 611Q555 628 500 611Q445 628 390 611Q340 626 295 611Q272 620 255 610Z"/></g>
  ${lit ? '<rect width="1000" height="760" fill="#0b1033" opacity=".45" pointer-events="none"/>' : ''}`;
}

export function addAt(x, y) {
  const it = { id: Math.random().toString(36).slice(2, 10), k: tool, c: color, x, y, s: SIZE0[tool] || 1, r: 0, by: st.me };
  sel = it.id; mutate(d => { d.items.push(it); if (d.items.length > 300) d.items.shift(); });
}
export { shape };
let v3 = null, starting = false;
const canEdit = () => mode === 'ens' || meta().phase === 'play';
function treeList() {
  if (mode === 'ens') return [{ id: 'sapin', get: () => treeOf('sapin'), edit: true }];
  return [{ id: 'me', label: 'Toi', get: () => treeOf(keyOf('me')), edit: meta().phase === 'play' }, { id: 'other', label: partnerName() || 'L\'autre', get: () => treeOf(keyOf('other')), edit: false }];
}
/* ---------- Concours ---------- */
const escH = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clock = ms => { ms = Math.max(0, ms); const m = Math.floor(ms / 60000), s = Math.floor(ms % 60000 / 1000); return m + ':' + String(s).padStart(2, '0'); };
function saveMeta(fn) { const m = clone(meta()); fn(m); saveGame('sapinc', m); }
function startContest(min) {
  saveGame('sapinc-' + st.me, { items: [], lit: false }); saveGame('sapinc-' + other(), { items: [], lit: false });
  const hist = meta().hist || [];
  saveGame('sapinc', { phase: 'play', start: Date.now(), end: Date.now() + min * 60000, done: {}, votes: {}, hist });
  notify('game', `Concours de sapins : ${min} minutes pour faire le plus beau !`, { force: true });
}
const CRIT = [['b', 'Beauté'], ['o', 'Originalité'], ['l', 'Lumières']];
function contestUI() {
  const box = $('sapinContest'); if (!box) return;
  box.hidden = mode !== 'conc'; if (mode !== 'conc') return;
  const m = meta(), me = st.me, o = other(), pn = partnerName() || 'l\'autre';
  const mine = treeOf(keyOf('me')).items.length, theirs = treeOf(keyOf('other')).items.length;
  const pal = (m.hist || []).slice(-5).reverse().map(h => `<li>${new Date(h.at).toLocaleDateString('fr-FR')} : ${h.winner === me ? 'tu as gagné' : h.winner ? pn + ' a gagné' : 'égalité'} (${h.s[me] ?? 0} contre ${h.s[o] ?? 0})</li>`).join('');
  let html = '';
  if (!m.phase || m.phase === 'idle' || m.phase === 'done' && !m.res) {
    html = `<p>Chacun décore <b>son propre sapin</b>, et vous voyez celui de l'autre se remplir en direct. À la fin, chacun note le sapin de l'autre : le meilleur gagne.</p><div class="row"><b>Lancer un concours :</b><button data-cmin="15">15 min</button><button data-cmin="30">30 min</button><button data-cmin="60">1 h</button></div>`;
  } else if (m.phase === 'play') {
    const left = m.end - Date.now(), iDone = m.done?.[me];
    html = `<div class="cRow"><span class="cTime" data-left>${clock(left)}</span><span>Ton sapin : <b>${mine}</b> déco${mine > 1 ? 's' : ''}</span><span>${escH(pn)} : <b>${theirs}</b></span>${iDone ? `<span class="mute">Tu as fini${m.done?.[o] ? '' : `, en attente de ${escH(pn)}`}</span><button class="ghost" data-undone>Je continue</button>` : '<button data-cdone>J\'ai fini</button>'}</div>`;
  } else if (m.phase === 'vote') {
    const mv = m.votes?.[me];
    html = mv ? `<p>Ton vote est enregistré. En attente du vote de ${escH(pn)}…</p>` : `<p><b>Note le sapin de ${escH(pn)}</b> (à droite), de 1 à 10 :</p>${CRIT.map(([k, n]) => `<label class="cCrit">${n} <input type="range" min="1" max="10" value="5" data-crit="${k}"><b data-cv="${k}">5</b></label>`).join('')}<button data-cvote>Valider ma note</button>`;
  } else if (m.phase === 'done' && m.res) {
    const a = m.res.s[me] ?? 0, b = m.res.s[o] ?? 0, w = m.res.winner;
    html = `<div class="cWin">${w === me ? 'Tu as gagné le concours !' : w ? escH(pn) + ' a gagné le concours !' : 'Égalité parfaite !'}</div><p class="center">Ton sapin : <b>${a}/30</b> · Sapin de ${escH(pn)} : <b>${b}/30</b></p>${m.res.d ? `<div class="cDet">${CRIT.map(([k, n]) => `<span>${n} : ${m.res.d[me]?.[k] ?? '–'} / ${m.res.d[o]?.[k] ?? '–'}</span>`).join('')}</div>` : ''}<div class="row center"><button data-cnew>Nouveau concours</button></div>`;
  }
  box.innerHTML = html + (pal ? `<details class="cPal"><summary>Palmarès</summary><ul>${pal}</ul></details>` : '');
  box.querySelectorAll('[data-cmin]').forEach(b => b.onclick = () => startContest(+b.dataset.cmin));
  box.querySelector('[data-cdone]')?.addEventListener('click', () => saveMeta(x => { x.done = { ...(x.done || {}), [me]: 1 }; }));
  box.querySelector('[data-undone]')?.addEventListener('click', () => saveMeta(x => { if (x.done) delete x.done[me]; }));
  box.querySelectorAll('[data-crit]').forEach(i => i.oninput = () => box.querySelector(`[data-cv="${i.dataset.crit}"]`).textContent = i.value);
  box.querySelector('[data-cvote]')?.addEventListener('click', () => { const v = {}; box.querySelectorAll('[data-crit]').forEach(i => v[i.dataset.crit] = +i.value); saveMeta(x => { x.votes = { ...(x.votes || {}), [me]: v }; }); });
  box.querySelector('[data-cnew]')?.addEventListener('click', () => saveMeta(x => { x.phase = 'idle'; x.res = null; }));
}
function tick() {
  if (mode !== 'conc') return; const m = meta(), me = st.me, o = other();
  if (m.phase === 'play') {
    const el = document.querySelector('#sapinContest [data-left]'); if (el) el.textContent = clock(m.end - Date.now());
    if (Date.now() > m.end || (m.done?.[me] && m.done?.[o])) saveMeta(x => { if (x.phase === 'play') { x.phase = 'vote'; x.votes = {}; } });
  } else if (m.phase === 'vote' && m.votes?.[me] && m.votes?.[o] && !m.res) {
    const sum = v => (v?.b || 0) + (v?.o || 0) + (v?.l || 0);
    const s = { [me]: sum(m.votes[o]), [o]: sum(m.votes[me]) }; /* chacun reçoit la note donnée par l'autre */
    const winner = s[me] > s[o] ? me : s[o] > s[me] ? o : null;
    saveMeta(x => { if (x.res) return; x.phase = 'done'; x.res = { s, winner, d: { [me]: m.votes[o], [o]: m.votes[me] } }; x.hist = [...(x.hist || []), { at: Date.now(), winner, s }].slice(-20); });
  }
}
setInterval(tick, 1000);
let lastPhase = null;
onGame('sapinc', m => { if (m?.phase === 'done' && lastPhase && lastPhase !== 'done') { celebrate(10); navigator.vibrate?.([80, 60, 160]); } lastPhase = m?.phase; contestUI(); render(); });
function render() {
  contestUI();
  const d = data();
  $('sapinPanel')?.classList.toggle('locked', !canEdit());
  $('sapinLit').textContent = d.lit ? 'Éteindre les lumières' : 'Allumer les lumières';
  $('sapinSelBox').hidden = !sel || !d.items.some(i => i.id === sel);
  $('sapinCount').textContent = d.items.length ? d.items.length + ' décoration' + (d.items.length > 1 ? 's' : '') : 'Le sapin attend ses décorations.';
  v3?.refresh();
}
async function start3D() {
  if (v3 || starting || !$('sapin3dBox').offsetParent) return; starting = true;
  try {
    const m = await import('./sapin3d.js?v=58');
    v3 = await m.openSapin3D({ container: $('sapin3dBox'), shape, toast, trees: treeList,
      add: (tid, x, y) => { if (!canEdit()) return toast(meta().phase === 'vote' ? 'Place aux votes !' : 'Lance un concours pour décorer ton sapin.'); addAt(x, y); },
      move: (tid, id, x, y) => mutate(d => { const it = d.items.find(i => i.id === id); if (it) { it.x = x; it.y = y; } }),
      selected: () => sel, onSelect: id => { sel = id; render(); } });
    $('sapin3dBox').querySelector('.sapinLoad')?.remove();
    if (!v3) $('sapin3dBox').innerHTML = '<p class="mute center sapinLoad">La 3D n\'est pas disponible sur cet appareil.</p>';
  } catch (e) { console.error(e); $('sapin3dBox').innerHTML = `<p class="mute center sapinLoad">Le sapin n'a pas pu se charger (${String(e?.message || e).slice(0, 80)}). <button class="ghost small" onclick="location.reload()">Recharger</button></p>`; } finally { starting = false; }
}
function pt(e) { const svg = $('sapinSvg'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }

function palette() {
  $('sapinKinds').innerHTML = KINDS.map(([k, n]) => `<button class="sKind${tool === k ? ' on' : ''}" data-k="${k}" title="${n}"><svg viewBox="${k === 'guirlande' || k === 'perles' || k === 'ruban' ? '-115 -25 230 80' : '-28 -32 56 60'}">${shape(k, color, false)}</svg><span>${n}</span></button>`).join('');
  $('sapinColors').innerHTML = COLORS.map(([c, n]) => `<button class="sCol${c === color ? ' on' : ''}" data-c="${c}" title="${n}" aria-label="${n}" style="background:${c}"></button>`).join('');
  $('sapinColors').parentElement.style.opacity = KINDS.find(x => x[0] === tool)?.[2] ? 1 : .4;
}

export function initSapin() {
  if (!$('sapin3dBox')) return;
  palette(); render();
  $('sapinModes').onclick = e => { const b = e.target.closest('[data-sm]'); if (!b) return; mode = b.dataset.sm; sel = null; document.querySelectorAll('#sapinModes [data-sm]').forEach(x => x.classList.toggle('on', x === b)); render(); };
  onGame('*', (d, k) => { if (String(k).startsWith('sapinc-')) render(); });
  listen('game-open', k => k === 'sapin' && setTimeout(start3D, 50));
  new IntersectionObserver(es => es.some(e => e.isIntersecting) && start3D()).observe($('sapin3dBox'));
  addEventListener('hashchange', () => setTimeout(start3D, 150));
  if ($('sapin3dBox').offsetParent) start3D();
  onGame('sapin', render);
  $('sapinKinds').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; tool = b.dataset.k; palette(); };
  $('sapinColors').onclick = e => {
    const b = e.target.closest('[data-c]'); if (!b) return; color = b.dataset.c; palette();
    if (sel) mutate(d => { const it = d.items.find(i => i.id === sel); if (it && KINDS.find(x => x[0] === it.k)?.[2]) it.c = color; });
  };
  const edit = fn => sel && mutate(d => { const it = d.items.find(i => i.id === sel); if (it) fn(it, d); });
  $('sapinBig').onclick = () => edit(it => it.s = Math.min(4, +(((+it.s || 1) * 1.2).toFixed(2))));
  $('sapinSmall').onclick = () => edit(it => it.s = Math.max(.4, +(((+it.s || 1) / 1.2).toFixed(2))));
  $('sapinRot').onclick = () => edit(it => it.r = ((+it.r || 0) + 15) % 360);
  $('sapinFront').onclick = () => edit((it, d) => { d.items = d.items.filter(i => i !== it); d.items.push(it); });
  $('sapinDel').onclick = () => { if (!sel) return; const id = sel; sel = null; mutate(d => d.items = d.items.filter(i => i.id !== id)); };
  $('sapinLit').onclick = () => { const on = !data().lit; mutate(d => d.lit = on); if (on) celebrate(4); };
  $('sapinClear').onclick = () => { if (!data().items.length) return; if (confirm('Enlever toutes les décorations du sapin, pour vous deux ?')) { sel = null; mutate(d => d.items = []); toast('Le sapin est tout nu.'); } };
}
