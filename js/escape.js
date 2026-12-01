import { st, $, esc, toast, celebrate, nameOf, partner, onGame, saveGame, listen, send, notify } from './core.js?v=33';

/* =========================================================
   Escape game — Le manoir mystère
   Salles communes (même écran, en direct) et salles séparées
   (chacun ses indices : il faut se parler pour avancer).
   ========================================================= */
const KEY = 'escape', NOTE = 'escnote', REC = 'escrec', PENALTY = 120e3;
const g = k => st.games[k] || null;
const clone = o => JSON.parse(JSON.stringify(o || {}));
const other = () => partner()?.user_id || null;

const ROOMS = [
  { mode: 'together', name: 'Le hall', intro: 'La porte du manoir claque derrière vous. Le hall est plongé dans la pénombre, la grande horloge ne fait plus aucun bruit. Il faut trouver comment aller plus loin.' },
  { mode: 'split', a: 'La bibliothèque', b: 'Le salon', need: ['cadenas', 'piano'], intro: 'Un courant d\'air, deux portes qui se referment… vous voilà séparés. Chacun a ses propres indices : parlez-vous (appel ou chat) pour avancer.' },
  { mode: 'split', a: 'La cave', b: 'L\'observatoire', need: ['dalles', 'serrure'], intro: 'Un escalier descend, un autre monte. L\'un de vous arrive dans la cave, l\'autre tout en haut, sous la coupole de l\'observatoire.' },
  { mode: 'together', name: 'Le grenier', intro: 'Les deux escaliers mènent au même endroit : le grenier. Vous êtes enfin réunis. Quelque part ici dort la dernière lettre d\'Edmond.' },
];

const REWARD = {
  coffre: { item: 'Clé en laiton', l: 'R' },
  cadenas: { item: 'Moitié de médaillon', l: 'U' },
  piano: { item: 'Moitié de médaillon', l: 'O' },
  dalles: { item: 'Petite clé en fer', l: 'M' },
  serrure: { item: 'Lettre d\'Edmond', l: 'A' },
};

const HINTS = {
  coffre: ['Le couvercle parle de l\'heure de son départ. Quelque chose dans le hall indique une heure.', 'Regardez sous le tapis : on y apprend à quel moment de la journée il est parti.', 'L\'horloge indique 7 h 25, et il est parti le soir : 19 h 25. Le code est 1925.'],
  cadenas: ['Les quatre formes du cadenas ont chacune un chiffre, mais il n\'est pas ici.', 'Le vitrail du salon associe chaque forme à un chiffre romain. Dans le salon, on doit vous les lire ; ici, vous donnez l\'ordre des formes.', 'Triangle = III, cercle = VII, losange = I, carré = V. Le code est 3 7 1 5.'],
  piano: ['Le piano attend une mélodie précise de cinq notes.', 'La partition n\'est pas dans le salon : elle est dans le livre rouge de la bibliothèque.', 'Jouez : Mi, Sol, Do, Ré, Mi.'],
  dalles: ['Les dalles portent des lettres (colonnes) et des chiffres (rangées), comme une carte.', 'La carte des étoiles d\'Edmond est dans le télescope de l\'observatoire. Les étoiles indiquent les dalles à enfoncer.', 'Enfoncez A2, B4, C1, C3, D5, E2 et E4.'],
  serrure: ['Le coffret attend un mot de quatre lettres.', 'Le mot est gravé dans la cave, mais chiffré. La plaque de cuivre de l\'observatoire donne la règle pour le lire.', 'OH PRW HVW URVH, en reculant chaque lettre de trois : LE MOT EST ROSE.'],
  malle: ['Chaque énigme vous a donné une lettre gravée.', 'Les cinq lettres R, U, O, M, A forment un seul mot.', 'Le mot est AMOUR.'],
};

const SOL = { coffre: '1925', cadenas: '3715', piano: 'Mi,Sol,Do,Ré,Mi', dalles: 'A2,B4,C1,C3,D5,E2,E4', serrure: 'ROSE', malle: 'AMOUR' };

/* ---------- petits dessins ---------- */
function shape(t, s = 40, fill = '#d4a64a') {
  const h = s / 2;
  const d = { triangle: `<polygon points="${h},3 ${s - 3},${s - 4} 3,${s - 4}"/>`, cercle: `<circle cx="${h}" cy="${h}" r="${h - 3}"/>`, carre: `<rect x="4" y="4" width="${s - 8}" height="${s - 8}"/>`, losange: `<polygon points="${h},2 ${s - 2},${h} ${h},${s - 2} 2,${h}"/>`, etoile: `<polygon points="${h},2 ${h + 5},${h - 5} ${s - 2},${h} ${h + 5},${h + 5} ${h},${s - 2} ${h - 5},${h + 5} 2,${h} ${h - 5},${h - 5}"/>` }[t];
  return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><g fill="${fill}" stroke="#2a1a10" stroke-width="2">${d}</g></svg>`;
}
const chev = up => `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function clockSvg(size = 220) {
  const c = 110, num = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  const p = (a, r) => [c + r * Math.sin(a * Math.PI / 180), c - r * Math.cos(a * Math.PI / 180)];
  const [hx, hy] = p(222.5, 50), [mx, my] = p(150, 78);
  return `<svg width="${size}" height="${size}" viewBox="0 0 220 220" role="img" aria-label="Horloge arrêtée à sept heures vingt-cinq"><circle cx="110" cy="110" r="104" fill="#f3e6c4" stroke="#d4a64a" stroke-width="8"/>${num.map((n, i) => { const [x, y] = p(i * 30, 82); return `<text x="${x}" y="${y + 5}" text-anchor="middle" font-family="Georgia,serif" font-size="15" fill="#3b2a1a">${n}</text>`; }).join('')}<line x1="110" y1="110" x2="${hx}" y2="${hy}" stroke="#2a1a10" stroke-width="6" stroke-linecap="round"/><line x1="110" y1="110" x2="${mx}" y2="${my}" stroke="#2a1a10" stroke-width="3.5" stroke-linecap="round"/><circle cx="110" cy="110" r="6" fill="#d4a64a"/></svg>`;
}

function staffSvg() {
  // Portée : la ligne du bas est Mi (y=110), chaque demi-interligne = 7px
  const notes = [['Mi', 110], ['Sol', 96], ['Do', 131], ['Ré', 117], ['Mi', 110]];
  return `<svg viewBox="0 0 340 170" style="width:100%;max-width:420px" role="img" aria-label="Partition : Mi, Sol, Do, Ré, Mi"><rect width="340" height="170" rx="8" fill="#f6eedb"/>${[0, 1, 2, 3, 4].map(i => `<line x1="20" x2="320" y1="${54 + i * 14}" y2="${54 + i * 14}" stroke="#5b4a33" stroke-width="1.4"/>`).join('')}
  ${notes.map(([n, y], i) => { const x = 70 + i * 55; return `${y >= 124 ? `<line x1="${x - 14}" x2="${x + 14}" y1="124" y2="124" stroke="#5b4a33" stroke-width="1.4"/>` : ''}<ellipse cx="${x}" cy="${y}" rx="9" ry="6.5" transform="rotate(-20 ${x} ${y})" fill="#2a1a10"/><line x1="${x + 8}" x2="${x + 8}" y1="${y}" y2="${y - 42}" stroke="#2a1a10" stroke-width="2"/><text x="${x}" y="158" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="14" fill="#5b4a33">${n}</text>`; }).join('')}</svg>`;
}

function vitrailSvg() {
  const cells = [['cercle', 'VII', '#4f7cff'], ['carre', 'V', '#e63946'], ['etoile', 'IX', '#ffc93c'], ['triangle', 'III', '#2a9d8f'], ['losange', 'I', '#b56cff']];
  return `<div class="escVitrail">${cells.map(([s, n, c]) => `<div>${shape(s, 54, c)}<b>${n}</b></div>`).join('')}</div>`;
}

const STARS = ['A2', 'B4', 'C1', 'C3', 'D5', 'E2', 'E4'];
function starChart() {
  const L = 'ABCDE', cell = 50, o = 34;
  let s = `<svg viewBox="0 0 ${o + cell * 5 + 10} ${o + cell * 5 + 10}" style="width:100%;max-width:340px" role="img" aria-label="Carte des étoiles d'Edmond"><rect width="100%" height="100%" rx="10" fill="#0b1030"/>`;
  for (let i = 0; i < 40; i++) s += `<circle cx="${(i * 73) % 290 + 8}" cy="${(i * 131) % 290 + 8}" r="${i % 3 ? .8 : 1.3}" fill="#ffffff55"/>`;
  for (let i = 0; i < 5; i++) {
    s += `<text x="${o + cell * i + cell / 2}" y="22" text-anchor="middle" font-size="15" fill="#d4a64a" font-family="Georgia,serif">${L[i]}</text>`;
    s += `<text x="16" y="${o + cell * i + cell / 2 + 5}" text-anchor="middle" font-size="15" fill="#d4a64a" font-family="Georgia,serif">${i + 1}</text>`;
  }
  for (let i = 0; i <= 5; i++) s += `<line x1="${o + cell * i}" x2="${o + cell * i}" y1="${o}" y2="${o + cell * 5}" stroke="#ffffff22"/><line y1="${o + cell * i}" y2="${o + cell * i}" x1="${o}" x2="${o + cell * 5}" stroke="#ffffff22"/>`;
  STARS.forEach(k => { const x = o + L.indexOf(k[0]) * cell + cell / 2, y = o + (+k[1] - 1) * cell + cell / 2; s += `<polygon transform="translate(${x} ${y})" points="0,-14 4,-4 14,0 4,4 0,14 -4,4 -14,0 -4,-4" fill="#fff6c8"/>`; });
  return s + '</svg>';
}

/* ---------- décors des salles (SVG 800×450) ---------- */
const obj = (id, label, inner) => `<g class="eo" data-o="${id}" tabindex="0" role="button" aria-label="${esc(label)}">${inner}</g>`;
function base(w1, w2, floor) {
  return `<defs><linearGradient id="ew" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w1}"/><stop offset="1" stop-color="${w2}"/></linearGradient><radialGradient id="elight" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#ffd98a" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>
  <rect width="800" height="330" fill="url(#ew)"/>${Array.from({ length: 20 }, (_, i) => `<rect x="${i * 40 + 18}" y="0" width="4" height="330" fill="#ffffff08"/>`).join('')}
  <rect y="322" width="800" height="10" fill="#1a110b"/><rect y="330" width="800" height="120" fill="${floor}"/>${[350, 375, 405, 440].map(y => `<line x1="0" x2="800" y1="${y}" y2="${y}" stroke="#00000033"/>`).join('')}`;
}
const shade = '<rect width="800" height="450" fill="url(#elight)" pointer-events="none"/>';

function sceneHall(m) {
  const open = !!m.solved.coffre, note = !!(m.seen || {}).tapis;
  return base('#3a2c4f', '#22192f', '#4a3426') + `
  <rect x="210" y="70" width="84" height="130" rx="40" fill="#141c3a" stroke="#5b4a33" stroke-width="6"/><circle cx="268" cy="104" r="12" fill="#f3e6c4"/><line x1="252" x2="252" y1="74" y2="198" stroke="#5b4a33" stroke-width="4"/><line x1="214" x2="290" y1="140" y2="140" stroke="#5b4a33" stroke-width="4"/>
  ${obj('horloge', 'La grande horloge', `<rect x="82" y="58" width="86" height="28" rx="4" fill="#6b4429"/><rect x="88" y="80" width="74" height="292" rx="6" fill="#5b3a24" stroke="#2a1a10" stroke-width="3"/><circle cx="125" cy="135" r="30" fill="#f3e6c4" stroke="#d4a64a" stroke-width="4"/><line x1="125" y1="135" x2="112.8" y2="148.3" stroke="#2a1a10" stroke-width="4" stroke-linecap="round"/><line x1="125" y1="135" x2="137.5" y2="156.7" stroke="#2a1a10" stroke-width="2.5" stroke-linecap="round"/><rect x="105" y="190" width="40" height="140" rx="4" fill="#2a1a10"/><line x1="125" y1="195" x2="125" y2="292" stroke="#d4a64a" stroke-width="2"/><circle cx="125" cy="298" r="11" fill="#d4a64a"/>`)}
  ${obj('portrait', 'Le portrait', `<rect x="330" y="56" width="140" height="172" fill="#d4a64a" stroke="#8a6a24" stroke-width="3"/><rect x="342" y="68" width="116" height="148" fill="#3b2f4a"/><path d="M352 216c4-30 18-42 30-42s24 10 28 42z" fill="#24304f"/><circle cx="381" cy="140" r="17" fill="#e0bf98"/><path d="M394 216c4-34 16-46 28-46s24 12 26 46z" fill="#7a2034"/><circle cx="421" cy="134" r="16" fill="#c99a72"/><path d="M405 128c2-14 30-14 32 2c-6-6-24-8-32-2z" fill="#2a1a10"/>`)}
  <rect x="510" y="250" width="34" height="80" fill="#3b2a1a"/><rect x="502" y="242" width="50" height="10" fill="#5b3a24"/><rect x="522" y="214" width="10" height="28" fill="#f3e6c4"/><ellipse cx="527" cy="208" rx="5" ry="9" fill="#ffc93c"/>
  ${obj('coffre', 'Le coffre', open ? `<rect x="560" y="300" width="120" height="66" rx="6" fill="#6b4429" stroke="#d4a64a" stroke-width="3"/><path d="M560 300l14-46h92l14 46z" fill="#4a2f1c" stroke="#d4a64a" stroke-width="3"/><rect x="574" y="300" width="92" height="12" fill="#1a110b"/>` : `<rect x="560" y="300" width="120" height="66" rx="6" fill="#6b4429" stroke="#d4a64a" stroke-width="3"/><path d="M560 300q60-40 120 0z" fill="#7b5030" stroke="#d4a64a" stroke-width="3"/><circle cx="620" cy="330" r="12" fill="#d4a64a" stroke="#2a1a10" stroke-width="2"/><line x1="620" y1="322" x2="620" y2="330" stroke="#2a1a10" stroke-width="2"/>`)}
  ${obj('porte', 'La porte', `<path d="M700 330V150a40 40 0 0 1 80 0v180z" fill="${m.room > 0 ? '#0b0b14' : '#4a2f1c'}" stroke="#d4a64a" stroke-width="4"/>${m.room > 0 ? '' : '<line x1="740" y1="112" x2="740" y2="330" stroke="#2a1a10" stroke-width="2"/><circle cx="728" cy="240" r="5" fill="#d4a64a"/><rect x="725" y="252" width="6" height="12" rx="2" fill="#1a110b"/>'}`)}
  ${obj('tapis', 'Le tapis', `<ellipse cx="400" cy="393" rx="180" ry="36" fill="#8c2333" stroke="#d4a64a" stroke-width="3"/><ellipse cx="400" cy="393" rx="140" ry="24" fill="none" stroke="#d4a64a" stroke-width="1.5" stroke-dasharray="6 5"/>${note ? '<path d="M540 380l30-8 6 22-30 6z" fill="#f3e6c4"/>' : '<path d="M562 384q14-6 18 4" fill="none" stroke="#d4a64a" stroke-width="2"/>'}`)}` + shade;
}

function sceneLib(m) {
  const books = []; const cols = ['#7a2034', '#24304f', '#2a6a5a', '#6b4429', '#5b3a6b', '#8a6a24'];
  [70, 140, 210].forEach((y, r) => { let x = 52; for (let i = 0; i < 12; i++) { const w = 14 + (i * 7 + r * 5) % 10; if (!(r === 1 && i === 5)) books.push(`<rect x="${x}" y="${y + (i % 3) * 4}" width="${w}" height="${62 - (i % 3) * 4}" fill="${cols[(i + r) % 6]}" stroke="#00000044"/>`); else books.push(`@RED@${x}`); x += w + 3; } });
  let shelf = books.join(''); const rx = +shelf.match(/@RED@(\d+)/)[1]; shelf = shelf.replace(/@RED@\d+/, '');
  const open = !!m.solved.cadenas;
  return base('#2c3a2e', '#18221a', '#3e2c20') + `
  <rect x="40" y="50" width="290" height="280" fill="#3b2a1a" stroke="#1a110b" stroke-width="4"/>${[132, 202, 272].map(y => `<rect x="40" y="${y}" width="290" height="8" fill="#5b3a24"/>`).join('')}${shelf}
  ${obj('livre', 'Le livre rouge', `<rect x="${rx}" y="140" width="20" height="62" fill="#d32f45" stroke="#ffc93c" stroke-width="2"/><rect x="${rx + 3}" y="150" width="14" height="4" fill="#ffc93c"/>`)}
  ${obj('cadenas', 'La vitrine verrouillée', `<rect x="380" y="110" width="130" height="220" fill="#5b3a24" stroke="#d4a64a" stroke-width="3"/><rect x="392" y="122" width="106" height="196" fill="#9fc3d633"/><rect x="404" y="160" width="80" height="50" rx="4" fill="#1a110b88"/>${open ? '' : `<path d="M432 232v-12a13 13 0 0 1 26 0v12" fill="none" stroke="#c9ccd6" stroke-width="5"/><rect x="424" y="230" width="42" height="34" rx="5" fill="#d4a64a" stroke="#2a1a10" stroke-width="2"/>`}`)}
  ${obj('lettreA', 'La lettre sur le bureau', `<rect x="560" y="262" width="190" height="16" fill="#6b4429"/><rect x="570" y="278" width="14" height="52" fill="#4a2f1c"/><rect x="726" y="278" width="14" height="52" fill="#4a2f1c"/><path d="M612 262l6-22 54 8-4 16z" fill="#f3e6c4"/><line x1="626" y1="248" x2="660" y2="253" stroke="#8a7a5a"/>`)}
  <circle cx="680" cy="170" r="40" fill="#2a6a8a" stroke="#d4a64a" stroke-width="3"/><path d="M660 150q20 10 10 30t20 20" fill="none" stroke="#5f9a5a" stroke-width="8"/><rect x="676" y="210" width="8" height="52" fill="#d4a64a"/>` + shade;
}

function sceneSalon(m) {
  const open = !!m.solved.piano;
  return base('#4a2030', '#2a121c', '#3e2c20') + `
  ${obj('vitrail', 'Le vitrail', `<path d="M380 230V110a60 60 0 0 1 120 0v120z" fill="#1a110b" stroke="#d4a64a" stroke-width="4"/><path d="M386 226V112a54 54 0 0 1 108 0v114z" fill="#24304f"/><circle cx="420" cy="110" r="13" fill="#4f7cff"/><rect x="448" y="98" width="24" height="24" fill="#e63946"/><polygon points="420,150 434,176 406,176" fill="#2a9d8f"/><polygon points="462,146 476,162 462,178 448,162" fill="#b56cff"/><polygon points="440,190 444,200 454,203 444,206 440,216 436,206 426,203 436,200" fill="#ffc93c"/>`)}
  ${obj('piano', 'Le piano', `<rect x="60" y="190" width="270" height="110" rx="6" fill="#141018" stroke="#3a3440" stroke-width="3"/>${open ? '<path d="M64 190l20-46h230l12 46z" fill="#221c28" stroke="#3a3440" stroke-width="3"/>' : ''}<rect x="74" y="238" width="242" height="30" fill="#f3eee4"/>${Array.from({ length: 13 }, (_, i) => `<line x1="${74 + i * 18.6}" x2="${74 + i * 18.6}" y1="238" y2="268" stroke="#999"/>`).join('')}${[1, 2, 4, 5, 6, 8, 9, 11].map(i => `<rect x="${74 + i * 18.6 - 5}" y="238" width="10" height="18" fill="#141018"/>`).join('')}<rect x="80" y="300" width="12" height="30" fill="#141018"/><rect x="298" y="300" width="12" height="30" fill="#141018"/>`)}
  ${obj('cheminee', 'La cheminée', `<rect x="560" y="150" width="200" height="180" fill="#6b5a4a" stroke="#2a1a10" stroke-width="3"/><rect x="548" y="140" width="224" height="16" fill="#8a7a6a"/><path d="M600 330V230a60 50 0 0 1 120 0v100z" fill="#1a110b"/><path d="M640 330q-10-40 20-70q-4 30 14 40q10-20 6-34q24 30 4 64z" fill="#ff8a3c"/><path d="M652 330q0-24 14-36q0 20 12 24q4 8-4 12z" fill="#ffc93c"/>`)}
  ${obj('coussin', 'Le fauteuil', `<rect x="408" y="262" width="130" height="58" rx="14" fill="#2a6a5a"/><rect x="408" y="230" width="22" height="90" rx="10" fill="#24564a"/><rect x="516" y="230" width="22" height="90" rx="10" fill="#24564a"/><rect x="440" y="250" width="40" height="22" rx="8" fill="#ffc93c"/>`)}` + shade;
}

function sceneCave(m) {
  const done = !!m.solved.dalles, L = 'ABCDE';
  let tiles = '';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const y0 = 340 + r * 20, y1 = y0 + 20, k = 1 + r * .08, cx = 400, x0 = cx + (c - 2.5) * 52 * (1 + r * .06), x1 = cx + (c - 1.5) * 52 * (1 + r * .06), x2 = cx + (c - 1.5) * 52 * (1 + (r + 1) * .06), x3 = cx + (c - 2.5) * 52 * (1 + (r + 1) * .06);
    const pressed = done && STARS.includes(L[c] + (r + 1));
    tiles += `<polygon points="${x0},${y0} ${x1},${y0} ${x2},${y1} ${x3},${y1}" fill="${pressed ? '#3a3226' : '#6a5e50'}" stroke="#2a221a" stroke-width="${k}"/>`;
  }
  return base('#3a3530', '#1e1b18', '#2a2420') + `
  ${Array.from({ length: 6 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<rect x="${c * 92 - (r % 2) * 46}" y="${r * 55}" width="90" height="53" fill="none" stroke="#00000044"/>`).join('')).join('')}
  ${obj('inscription', 'L\'inscription gravée', `<rect x="290" y="80" width="230" height="110" fill="#5a524a" stroke="#2a221a" stroke-width="4"/><text x="405" y="128" text-anchor="middle" font-family="Georgia,serif" font-size="22" letter-spacing="3" fill="#2a221a">OH PRW HVW</text><text x="405" y="162" text-anchor="middle" font-family="Georgia,serif" font-size="22" letter-spacing="3" fill="#2a221a">URVH</text>`)}
  ${obj('tonneaux', 'Les tonneaux', `<ellipse cx="90" cy="280" rx="48" ry="56" fill="#6b4429" stroke="#2a1a10" stroke-width="3"/><ellipse cx="90" cy="280" rx="30" ry="36" fill="none" stroke="#2a1a10" stroke-width="3"/><ellipse cx="190" cy="290" rx="44" ry="50" fill="#5b3a24" stroke="#2a1a10" stroke-width="3"/><ellipse cx="190" cy="290" rx="26" ry="30" fill="none" stroke="#2a1a10" stroke-width="3"/>`)}
  ${obj('bouteilles', 'Les bouteilles', `<rect x="600" y="80" width="160" height="240" fill="#3b2a1a" stroke="#1a110b" stroke-width="4"/>${Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => `<circle cx="${622 + c * 38}" cy="${108 + r * 56}" r="14" fill="${(r + c) % 3 ? '#1f3a2a' : '#4a1a24'}" stroke="#000"/>`).join('')).join('')}`)}
  ${obj('dalles', 'Les dalles du sol', tiles)}` + shade;
}

function sceneObs(m) {
  const open = !!m.solved.serrure;
  return base('#141c3a', '#0b1028', '#2a2a3a') + `
  <path d="M200 0h400l-60 120h-280z" fill="#060a1e"/>${Array.from({ length: 26 }, (_, i) => `<circle cx="${270 + (i * 53) % 260}" cy="${10 + (i * 37) % 100}" r="${i % 4 ? 1 : 2}" fill="#fff"/>`).join('')}
  ${obj('telescope', 'Le télescope', `<rect x="380" y="150" width="210" height="44" rx="12" transform="rotate(-28 485 172)" fill="#b8863a" stroke="#2a1a10" stroke-width="3"/><circle cx="398" cy="225" r="10" fill="#d4a64a"/><line x1="430" y1="200" x2="380" y2="330" stroke="#5b4a33" stroke-width="6"/><line x1="440" y1="200" x2="440" y2="330" stroke="#5b4a33" stroke-width="6"/><line x1="450" y1="200" x2="500" y2="330" stroke="#5b4a33" stroke-width="6"/>`)}
  ${obj('plaque', 'La plaque de cuivre', `<rect x="60" y="130" width="150" height="80" rx="6" fill="#b87333" stroke="#6b3a14" stroke-width="3"/>${[150, 166, 182, 196].map(y => `<line x1="76" x2="194" y1="${y}" y2="${y}" stroke="#6b3a1488" stroke-width="3"/>`).join('')}`)}
  ${obj('carte', 'La carte du ciel', `<rect x="600" y="70" width="160" height="120" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/>${[[630, 100], [660, 120], [700, 95], [730, 150], [650, 165], [690, 140]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#24304f"/>`).join('')}<path d="M630 100L660 120L700 95M660 120L690 140L730 150M690 140L650 165" stroke="#24304f88" fill="none"/>`)}
  ${obj('serrure', 'Le coffret', `<rect x="610" y="270" width="120" height="60" rx="5" fill="#5b3a24" stroke="#d4a64a" stroke-width="3"/>${open ? '<path d="M610 270l10-34h100l10 34z" fill="#4a2f1c" stroke="#d4a64a" stroke-width="3"/>' : '<rect x="650" y="290" width="40" height="18" rx="3" fill="#d4a64a"/>'}<rect x="600" y="330" width="140" height="8" fill="#3b2a1a"/>`)}` + shade;
}

function sceneAttic(m) {
  const open = !!m.solved.malle;
  return base('#4a3a2a', '#2a2018', '#4a3828') + `
  <path d="M0 0L400 -60L800 0V40L400 -20L0 40z" fill="#2a1a10"/><rect x="0" y="40" width="800" height="16" fill="#5b3a24"/><rect x="120" y="0" width="16" height="330" fill="#5b3a24"/><rect x="664" y="0" width="16" height="330" fill="#5b3a24"/>
  <path d="M360 70h80l-10 70h-60z" fill="#9fc3d6" stroke="#5b3a24" stroke-width="5"/><line x1="400" y1="70" x2="400" y2="140" stroke="#5b3a24" stroke-width="4"/>
  ${obj('cartons', 'Les cartons', `<rect x="160" y="250" width="100" height="80" fill="#a8845a" stroke="#6b5030" stroke-width="2"/><rect x="180" y="190" width="80" height="60" fill="#b8946a" stroke="#6b5030" stroke-width="2"/><line x1="160" y1="270" x2="260" y2="270" stroke="#6b5030"/><rect x="186" y="210" width="40" height="14" fill="#f3e6c4"/>`)}
  ${obj('mannequin', 'Le mannequin', `<ellipse cx="560" cy="200" rx="34" ry="56" fill="#e9dcc0" stroke="#8a7a5a" stroke-width="2"/><rect x="556" y="254" width="8" height="60" fill="#5b3a24"/><path d="M530 330l30-20 30 20z" fill="#5b3a24"/><path d="M528 190q32 20 64 0" fill="none" stroke="#7a2034" stroke-width="6"/>`)}
  ${obj('malle', 'La malle', `<rect x="300" y="280" width="200" height="70" rx="6" fill="#24304f" stroke="#d4a64a" stroke-width="3"/>${open ? '<path d="M300 280l16-50h168l16 50z" fill="#1a2440" stroke="#d4a64a" stroke-width="3"/><rect x="380" y="262" width="40" height="20" rx="4" fill="#d4a64a"/>' : '<path d="M300 280q100-50 200 0z" fill="#2c3a5f" stroke="#d4a64a" stroke-width="3"/><rect x="384" y="290" width="32" height="24" rx="3" fill="#d4a64a" stroke="#2a1a10" stroke-width="2"/>'}<line x1="340" y1="280" x2="340" y2="350" stroke="#d4a64a" stroke-width="3"/><line x1="460" y1="280" x2="460" y2="350" stroke="#d4a64a" stroke-width="3"/>`)}` + shade;
}

/* ---------- logique ---------- */
let local = { room: -1, mine: {}, hints: {}, press: {}, lastTurn: {}, open: null };
// Même répartition des rôles sur les deux appareils tant que personne n'a rien choisi
const fresh = () => { const ids = [st.me, other()].filter(Boolean).sort(); return { phase: 'lobby', a: ids[0], b: ids[1] || null }; };
const side = m => m.a === st.me ? 'a' : m.b === st.me ? 'b' : null;
function roomName(m, r = m.room) { const R = ROOMS[r]; return R.mode === 'together' ? R.name : R[side(m) || 'a']; }
function penalty(m) { return Object.values(m.hints || {}).reduce((s, n) => s + n, 0) * PENALTY; }
function elapsed(m) { return Math.max(0, ((m.phase === 'won' ? m.end : Date.now()) - m.start) + penalty(m)); }
const clock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function save(fn) { const m = clone(g(KEY) || fresh()); fn(m); return saveGame(KEY, m); }

function solve(pid) {
  local.mine[pid] = 1;
  save(m => {
    m.solved ||= {}; if (m.solved[pid]) return;
    m.solved[pid] = Date.now();
    const R = ROOMS[m.room];
    if (R.need && R.need.every(p => m.solved[p])) m.room++;
  });
  if (REWARD[pid]) toast(`Trouvé : ${REWARD[pid].item} (gravée d'un ${REWARD[pid].l})`);
}

// Si deux sauvegardes se croisent, on remet ce que j'ai résolu ou les indices que j'ai pris
function reconcile(m) {
  if (m.phase !== 'play') return;
  const lost = Object.keys(local.mine).filter(p => !m.solved?.[p]);
  const hintLost = Object.entries(local.hints).some(([p, n]) => (m.hints?.[p] || 0) < n);
  if (!lost.length && !hintLost) return;
  save(x => {
    x.solved ||= {}; x.hints ||= {};
    lost.forEach(p => x.solved[p] = x.solved[p] || Date.now());
    Object.entries(local.hints).forEach(([p, n]) => x.hints[p] = Math.max(x.hints[p] || 0, n));
    while (ROOMS[x.room]?.need && ROOMS[x.room].need.every(p => x.solved[p])) x.room++;
  });
}

/* ---------- interface ---------- */
function modal(title, html, bind) {
  $('escModalBody').innerHTML = `<h3 class="escH">${esc(title)}</h3>${html}`;
  $('escModal').hidden = false; bind && bind($('escModalBody'));
}
function closeModal() { $('escModal').hidden = true; local.open = null; }

function hintBlock(pid) {
  const m = g(KEY), n = m.hints?.[pid] || 0, list = HINTS[pid] || [];
  return `<div class="escHints">${list.slice(0, n).map((h, i) => `<p class="escHint"><b>Indice ${i + 1}</b> ${esc(h)}</p>`).join('')}${n < list.length ? `<button class="ghost small" data-hint="${pid}">${n ? 'Un autre indice' : 'Un indice'} (+2 min)</button>` : ''}</div>`;
}
function bindHint(el, reopen) {
  el.querySelectorAll('[data-hint]').forEach(b => b.onclick = () => {
    const pid = b.dataset.hint; local.hints[pid] = (g(KEY).hints?.[pid] || 0) + 1;
    save(m => { m.hints ||= {}; m.hints[pid] = Math.max(m.hints[pid] || 0, local.hints[pid]); }).then(reopen);
  });
}

function lockUI(len, alphabet, labels = []) {
  return `<div class="escLock">${Array.from({ length: len }, (_, i) => `<div class="escWheel" data-i="${i}">${labels[i] || ''}<button class="ghost" data-up aria-label="Monter">${chev(true)}</button><b data-v="0">${alphabet[0]}</b><button class="ghost" data-dn aria-label="Descendre">${chev(false)}</button></div>`).join('')}</div><button class="escTry">Essayer</button>`;
}
function bindLock(el, alphabet, answer, onOk) {
  el.querySelectorAll('.escWheel').forEach(w => {
    const v = w.querySelector('b'); const set = d => { const i = (+v.dataset.v + d + alphabet.length) % alphabet.length; v.dataset.v = i; v.textContent = alphabet[i]; };
    w.querySelector('[data-up]').onclick = () => set(1); w.querySelector('[data-dn]').onclick = () => set(-1);
  });
  el.querySelector('.escTry').onclick = () => {
    const val = [...el.querySelectorAll('.escWheel b')].map(b => b.textContent).join('');
    if (val === answer) onOk(); else { const l = el.querySelector('.escLock'); l.classList.remove('shake'); void l.offsetWidth; l.classList.add('shake'); toast('Ça ne s\'ouvre pas…'); }
  };
}
const DIG = '0123456789', ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const solvedMsg = t => `<p class="escOk">${t}</p>`;

let audio;
function tone(f) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), v = audio.createGain(); o.type = 'triangle'; o.frequency.value = f;
    v.gain.setValueAtTime(.25, audio.currentTime); v.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .9);
    o.connect(v).connect(audio.destination); o.start(); o.stop(audio.currentTime + .9);
  } catch (e) { }
}

const sig = (id, m) => [!!m.solved?.[id], m.hints?.[id] || 0, id === 'malle' ? !!m.solved?.malle : ''].join('|');
function openObj(id, quiet) {
  const m = g(KEY); if (!m || m.phase !== 'play') return;
  local.open = id; local.sig = sig(id, m); if (!quiet) send('esc-look', { o: id, room: m.room });
  const re = () => openObj(id, true), S = m.solved || {};
  const T = {
    horloge: () => modal('La grande horloge', `<div class="escCenter">${clockSvg()}</div><p>Le balancier ne bouge plus. Les aiguilles se sont figées.</p>`),
    portrait: () => modal('Le portrait', '<p>Edmond et Rose. Lui est parti travailler de l\'autre côté de l\'océan ; elle l\'a attendu ici, en lui écrivant chaque jour.</p><p class="mute">Sous le cadre, une plaque : « La distance n\'est qu\'un couloir entre deux portes. »</p>'),
    tapis: () => { if (!(m.seen || {}).tapis) save(x => { x.seen ||= {}; x.seen.tapis = 1; }); modal('Sous le tapis', '<div class="escPaper">« Edmond est parti un soir. Depuis, toutes les horloges du manoir se sont arrêtées à cette heure-là. »</div>'); },
    coffre: () => S.coffre ? modal('Le coffre', solvedMsg('Le coffre est ouvert. Vous y avez trouvé une clé en laiton, gravée d\'un R.')) :
      modal('Le coffre', `<p>Une serrure à quatre chiffres. Sur le couvercle : « L'heure de son départ ».</p>${lockUI(4, DIG)}${hintBlock('coffre')}`, el => { bindLock(el, DIG, SOL.coffre, () => { solve('coffre'); celebrate(4); re(); }); bindHint(el, re); }),
    porte: () => !S.coffre ? modal('La porte', '<p>Fermée à clé. Il faut trouver la clé quelque part dans le hall.</p>') :
      modal('La porte', '<p>La clé en laiton entre parfaitement dans la serrure.</p><button class="escTry" id="escGo">Ouvrir la porte</button>', el => el.querySelector('#escGo').onclick = () => { closeModal(); save(x => { if (x.room === 0) x.room = 1; }); }),
    livre: () => modal('Le livre rouge', `<p>Un recueil de musique. Une page est cornée, annotée de la main d'Edmond : « La mélodie de Rose ».</p><div class="escCenter">${staffSvg()}</div>`),
    lettreA: () => modal('La lettre sur le bureau', '<div class="escPaper">« Mon Edmond, dans le salon, le soleil traverse le vitrail et chaque forme colore le tapis de son chiffre. Je les connais par cœur, comme tes lettres. — Rose »</div>'),
    cadenas: () => S.cadenas ? modal('La vitrine', solvedMsg('La vitrine est ouverte. Vous y avez trouvé une moitié de médaillon, gravée d\'un U.')) :
      modal('La vitrine verrouillée', `<p>Un cadenas à quatre molettes, chacune marquée d'une forme.</p>${lockUI(4, DIG, ['triangle', 'cercle', 'losange', 'carre'].map(s => shape(s, 34)))}${hintBlock('cadenas')}`, el => { bindLock(el, DIG, SOL.cadenas, () => { solve('cadenas'); celebrate(4); re(); }); bindHint(el, re); }),
    vitrail: () => modal('Le vitrail', `<p>La lumière traverse cinq formes colorées, chacune marquée d'un chiffre romain.</p>${vitrailSvg()}`),
    cheminee: () => modal('La cheminée', '<p>Gravé au-dessus du feu : « Ce qui est fermé s\'ouvre en musique. »</p>'),
    coussin: () => modal('Le fauteuil', '<div class="escPaper">Un billet glissé sous le coussin : « Edmond jouait toujours la même mélodie pour Rose. Il ne l\'a jamais sue par cœur : la partition dormait à la bibliothèque. »</div>'),
    piano: () => {
      if (S.piano) return modal('Le piano', solvedMsg('Le couvercle s\'est soulevé tout seul. Dedans : une moitié de médaillon, gravée d\'un O.'));
      const N = [['Do', 261.6], ['Ré', 293.7], ['Mi', 329.6], ['Fa', 349.2], ['Sol', 392], ['La', 440], ['Si', 493.9]];
      modal('Le piano', `<p>Le couvercle refuse de s'ouvrir. Peut-être faut-il jouer le bon air.</p><div class="escPiano">${N.map(([n]) => `<button data-n="${n}">${n}</button>`).join('')}</div><p class="escPlayed" id="escPlayed">&nbsp;</p>${hintBlock('piano')}`, el => {
        let seq = [];
        el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
          tone(N.find(x => x[0] === b.dataset.n)[1]); seq = [...seq, b.dataset.n].slice(-5);
          el.querySelector('#escPlayed').textContent = seq.join(' · ');
          if (seq.join(',') === SOL.piano) { solve('piano'); celebrate(4); setTimeout(re, 600); }
        });
        bindHint(el, re);
      });
    },
    inscription: () => modal('L\'inscription gravée', '<div class="escStone">OH PRW HVW URVH</div><p class="mute">Les lettres semblent avoir été mélangées exprès.</p>'),
    tonneaux: () => modal('Les tonneaux', '<p>Sur un tonneau, à la craie : « Les étoiles se lisent comme une carte : une lettre, un chiffre. »</p>'),
    bouteilles: () => modal('Les bouteilles', '<p>De vieilles bouteilles poussiéreuses. Rien d\'autre, à part une odeur de bouchon.</p>'),
    dalles: () => {
      if (S.dalles) return modal('Les dalles', solvedMsg('Un déclic sous vos pieds : une petite clé en fer, gravée d\'un M, est apparue.'));
      const L = 'ABCDE', on = new Set();
      modal('Les dalles du sol', `<p>Vingt-cinq dalles, marquées de lettres et de chiffres. Certaines semblent pouvoir s'enfoncer.</p><div class="escGrid"><span></span>${[...L].map(c => `<span>${c}</span>`).join('')}${[1, 2, 3, 4, 5].map(r => `<span>${r}</span>${[...L].map(c => `<button data-k="${c}${r}" aria-label="Dalle ${c}${r}"></button>`).join('')}`).join('')}</div><button class="escTry">Valider</button> <button class="ghost small" id="escClr">Tout relever</button>${hintBlock('dalles')}`, el => {
        el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; on.has(k) ? on.delete(k) : on.add(k); b.classList.toggle('on', on.has(k)); });
        el.querySelector('#escClr').onclick = () => { on.clear(); el.querySelectorAll('[data-k]').forEach(b => b.classList.remove('on')); };
        el.querySelector('.escTry').onclick = () => { if ([...on].sort().join(',') === SOL.dalles) { solve('dalles'); celebrate(4); re(); } else { const gr = el.querySelector('.escGrid'); gr.classList.remove('shake'); void gr.offsetWidth; gr.classList.add('shake'); toast('Rien ne se passe…'); } };
        bindHint(el, re);
      });
    },
    telescope: () => modal('Le télescope', `<p>Dans l'oculaire, Edmond a fixé sa propre carte : sept étoiles sur une grille.</p><div class="escCenter">${starChart()}</div>`),
    plaque: () => modal('La plaque de cuivre', '<div class="escPaper">« Pour lire mes mots secrets, recule chaque lettre de trois pas dans l\'alphabet : D devient A, E devient B… »</div>'),
    carte: () => modal('La carte du ciel', '<p>Une belle carte des constellations… mais rien n\'y est annoté. La carte d\'Edmond doit être ailleurs.</p>'),
    serrure: () => S.serrure ? modal('Le coffret', solvedMsg('Le coffret est ouvert. Dedans : une lettre d\'Edmond, cachetée d\'un A.')) :
      modal('Le coffret', `<p>Un coffret fermé par un mot de quatre lettres.</p>${lockUI(4, ABC)}${hintBlock('serrure')}`, el => { bindLock(el, ABC, SOL.serrure, () => { solve('serrure'); celebrate(4); re(); }); bindHint(el, re); }),
    cartons: () => modal('Les cartons', '<p>Sur l\'étiquette : « Les lettres gravées ne forment qu\'un seul mot. »</p>'),
    mannequin: () => modal('Le mannequin', '<p>Il porte l\'écharpe rouge de Rose, celle du portrait.</p>'),
    malle: () => {
      if (!S.malle) return modal('La malle', `<p>Une grande malle, fermée par cinq molettes de lettres.</p>${lockUI(5, ABC)}${hintBlock('malle')}`, el => { bindLock(el, ABC, SOL.malle, () => { solve('malle'); celebrate(6); re(); }); bindHint(el, re); });
      const t = m.turn || {}, mine = t[st.me] || 0;
      modal('La boîte à musique', `<p>Dans la malle, une boîte à musique avec <b>deux serrures</b>. Une clé pour chacun de vous : il faut les tourner <b>en même temps</b> (à 3 secondes près).</p><button class="escTry" id="escTurn">Tourner ma clé</button><p class="mute" id="escTurnMsg">${mine ? 'Tu as tourné ta clé. Recommencez ensemble si ça n\'a pas marché.' : ''}</p>`, el => el.querySelector('#escTurn').onclick = () => {
        local.press[st.me] = Date.now();
        save(x => { x.turn ||= {}; x.turn[st.me] = (x.turn[st.me] || 0) + 1; local.lastTurn[st.me] = x.turn[st.me]; });
        el.querySelector('#escTurnMsg').textContent = 'Clé tournée… à ' + (nameOf(other()) || 'ton cœur') + ' !';
        checkTurn();
      });
    },
  };
  (T[id] || (() => { }))();
}

function checkTurn() {
  const m = g(KEY); if (!m || m.phase !== 'play') return;
  const t = m.turn || {}, o = m.a === st.me ? m.b : m.a;
  if ((t[o] || 0) !== (local.lastTurn[o] || 0)) { local.lastTurn[o] = t[o] || 0; if (t[o]) local.press[o] = Date.now(); }
  const a = local.press[st.me], b = local.press[o];
  if (a && b && Math.abs(a - b) <= 3000) {
    local.press = {};
    setTimeout(() => save(x => { if (x.phase !== 'play') return; x.phase = 'won'; x.end = Date.now(); }).then(() => {
      const w = g(KEY), time = elapsed(w), r = g(REC);
      if (!r || !r.best || time < r.best) saveGame(REC, { best: time, at: Date.now() });
    }), 0);
  }
}

function lobby(m) {
  const r = g(REC), p = other();
  if (!m.a || !m.b || ![m.a, m.b].includes(st.me)) { const f = fresh(); m = { ...m, a: f.a, b: f.b }; }
  $('escWrap').innerHTML = `<div class="escIntro"><svg viewBox="0 0 240 120" class="escLogo" aria-hidden="true"><path d="M30 110V50L120 10l90 40v60z" fill="#24304f" stroke="#d4a64a" stroke-width="3"/><rect x="104" y="64" width="32" height="46" rx="16" fill="#d4a64a"/><rect x="50" y="60" width="26" height="22" fill="#ffc93c"/><rect x="164" y="60" width="26" height="22" fill="#2a1a10"/><circle cx="120" cy="38" r="9" fill="#ffc93c"/></svg>
    <h3>Le manoir mystère</h3>
    <p>Edmond et Rose se sont aimés à distance, il y a longtemps. On dit que la dernière lettre d'Edmond est cachée quelque part dans leur manoir. À vous deux de la retrouver.</p>
    <ul class="escRules"><li>Quatre salles, de 20 à 30 minutes.</li><li>Certaines se jouent <b>ensemble</b>, sur le même écran. Dans d'autres, vous êtes <b>séparés</b> et chacun a ses indices : il faudra se parler.</li><li>Chaque indice demandé ajoute 2 minutes au chrono.</li></ul>
    ${p ? `<div class="escRoles"><div><span class="mute">Bibliothèque puis cave</span><b>${esc(nameOf(m.a))}</b></div><button class="ghost small" id="escSwap">Échanger</button><div><span class="mute">Salon puis observatoire</span><b>${esc(nameOf(m.b))}</b></div></div>
    <button class="wide" id="escStart">Entrer dans le manoir</button>` : '<p class="mute">Il faut que ton cœur ait rejoint votre espace pour jouer.</p>'}
    ${r?.best ? `<p class="mute escRec">Votre record : ${clock(r.best)}</p>` : ''}</div>`;
  if (!p) return;
  $('escSwap').onclick = () => save(x => { const a = m.a, b = m.b; x.a = b; x.b = a; });
  $('escStart').onclick = () => {
    save(x => Object.assign(x, { phase: 'play', a: m.a, b: m.b, room: 0, start: Date.now(), end: 0, solved: {}, hints: {}, seen: {}, turn: {} }));
    saveGame(NOTE, { text: '' });
    notify('game', 'Escape game : le manoir mystère vous attend', { force: true });
  };
}

function won(m) {
  const r = g(REC);
  $('escWrap').innerHTML = `<div class="escIntro escWin"><h3>Vous avez retrouvé la lettre</h3>
    <div class="escPaper">« Ma Rose, chaque kilomètre entre nous n'était qu'un couloir. Au bout, il y avait toujours toi. Je rentre. — Edmond »</div>
    <p>Temps : <b>${clock(elapsed(m))}</b>${Object.values(m.hints || {}).reduce((s, n) => s + n, 0) ? ` <span class="mute">(dont ${clock(penalty(m))} d'indices)</span>` : ''}</p>
    ${r?.best ? `<p class="mute">Votre record : ${clock(r.best)}</p>` : ''}
    <button class="wide" id="escAgain">Rejouer</button></div>`;
  $('escAgain').onclick = () => save(x => { const a = x.a, b = x.b; Object.keys(x).forEach(k => delete x[k]); Object.assign(x, { phase: 'lobby', a, b }); });
}

function play(m) {
  const R = ROOMS[m.room], sd = side(m), S = m.solved || {};
  const scene = R.mode === 'together' ? [sceneHall, , , sceneAttic][m.room] : (m.room === 1 ? (sd === 'b' ? sceneSalon : sceneLib) : (sd === 'b' ? sceneObs : sceneCave));
  const inv = Object.keys(REWARD).filter(p => S[p]).map(p => `<span class="escItem"><b>${REWARD[p].l}</b>${esc(REWARD[p].item)}</span>`).join('');
  let split = '';
  if (R.mode === 'split') {
    const o = sd === 'b' ? 'a' : 'b', mineP = R.need[sd === 'b' ? 1 : 0], hisP = R.need[sd === 'b' ? 0 : 1];
    split = `<div class="escSplit"><span><b>Toi</b> · ${esc(R[sd || 'a'])} · ${S[mineP] ? 'résolu' : 'en cours'}</span><span><b>${esc(nameOf(m[o]))}</b> · ${esc(R[o])} · ${S[hisP] ? 'résolu' : 'en cours'}</span></div>`;
  }
  $('escWrap').innerHTML = `<div class="escBar"><div><span class="mute">Salle ${m.room + 1} / 4 · ${R.mode === 'together' ? 'ensemble' : 'séparés'}</span><b>${esc(roomName(m))}</b></div><div class="escTime" id="escTime">${clock(elapsed(m))}</div></div>
    ${split}
    <div class="escScene"><svg viewBox="0 0 800 450" role="group" aria-label="${esc(roomName(m))}">${scene(m)}</svg><div class="escLook" id="escLook" hidden></div></div>
    <div class="escInv">${inv || '<span class="mute">Inventaire vide</span>'}</div>
    <details class="escNotes"><summary>Carnet commun</summary><textarea id="escNote" rows="4" placeholder="Notez ici ce que vous trouvez, vous le voyez tous les deux…"></textarea></details>
    <div class="row escFoot"><button class="ghost small" id="escStory">Relire l'histoire de la salle</button><button class="ghost small" id="escQuit">Abandonner</button></div>`;
  $('escWrap').querySelectorAll('.eo').forEach(e => { e.onclick = () => openObj(e.dataset.o); e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openObj(e.dataset.o); } }; });
  const note = $('escNote'); note.value = g(NOTE)?.text || '';
  let tm; note.oninput = () => { clearTimeout(tm); tm = setTimeout(() => saveGame(NOTE, { text: note.value.slice(0, 2000), by: st.me }), 600); };
  $('escStory').onclick = () => modal(roomName(m), `<p>${esc(R.intro)}</p>`);
  $('escQuit').onclick = () => { if (confirm('Abandonner la partie en cours ?')) save(x => { x.phase = 'lobby'; }); };
}

function render() {
  const m = g(KEY) || fresh();
  if (m.phase === 'play' && !ROOMS[m.room]) m.room = ROOMS.length - 1;
  if (m.phase !== 'play') { local.room = -1; closeModal(); return m.phase === 'won' ? won(m) : lobby(m); }
  const focused = document.activeElement?.id === 'escNote';
  if (focused) { // ne pas casser la saisie du carnet : on met à jour le reste plus tard
    clearTimeout(render.t); render.t = setTimeout(render, 1500); return;
  }
  play(m);
  if (local.room !== m.room) {
    const first = local.room === -1 && m.room === 0 && Date.now() - m.start > 5000;
    local.room = m.room;
    if (!first) modal(roomName(m), `<p>${esc(ROOMS[m.room].intro)}</p>`);
  } else if (local.open && !$('escModal').hidden && sig(local.open, m) !== local.sig) openObj(local.open, true);
}

export function initEscape() {
  $('escClose').onclick = closeModal;
  $('escModal').onclick = e => { if (e.target.id === 'escModal') closeModal(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('escModal').hidden) closeModal(); });
  let prevPhase = '';
  onGame(KEY, m => {
    if (m?.phase === 'won' && prevPhase === 'play') celebrate(10);
    if (m?.phase === 'play' && prevPhase !== 'play') { local = { room: -1, mine: {}, hints: {}, press: {}, lastTurn: { ...(m.turn || {}) }, open: null, won: null }; }
    prevPhase = m?.phase || '';
    if (m?.phase === 'won') local.won = { start: m.start, end: m.end };
    // une sauvegarde arrivée en retard ne doit pas annuler la victoire
    if (m?.phase === 'play' && local.won?.start === m.start) { const w = local.won; setTimeout(() => save(x => { if (x.start === w.start) { x.phase = 'won'; x.end = w.end; } }), 0); return; }
    setTimeout(() => reconcile(g(KEY) || {}), 0); render(); checkTurn();
  });
  onGame(NOTE, n => { const t = $('escNote'); if (t && document.activeElement !== t) t.value = n?.text || ''; });
  onGame(REC, () => { const m = g(KEY); if (!m || m.phase !== 'play') render(); });
  listen('members', render); listen('booted', () => { prevPhase = g(KEY)?.phase || ''; local.lastTurn = { ...(g(KEY)?.turn || {}) }; render(); });
  listen('esc-look', p => {
    const m = g(KEY), el = $('escLook'); if (!m || !el || p.room !== m.room || ROOMS[m.room].mode !== 'together') return;
    const lab = document.querySelector(`.eo[data-o="${p.o}"]`)?.getAttribute('aria-label') || '';
    el.textContent = `${nameOf(p.from)} examine : ${lab.toLowerCase()}`; el.hidden = false;
    clearTimeout(el.t); el.t = setTimeout(() => el.hidden = true, 4000);
  });
  setInterval(() => { const m = g(KEY), t = $('escTime'); if (m?.phase === 'play' && t) t.textContent = clock(elapsed(m)); }, 1000);
  render();
}
