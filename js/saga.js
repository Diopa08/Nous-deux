import { st, $, esc, toast, celebrate, nameOf, partner, onGame, saveGame, listen, send, notify } from './core.js?v=31';

/* =========================================================
   Escape game, la série : « Les lettres d'Edmond »
   7 épisodes (villes et époques), chacun s'ouvre quand le précédent est fini.
   Objets gardés d'un épisode à l'autre, un fragment par épisode pour démasquer
   le voleur à la fin, records par épisode.
   ========================================================= */
const KEY = 'saga', REC = 'sagarec', NOTE = 'saganote', PENALTY = 60e3;
const g = k => st.games[k] || null;
const clone = o => JSON.parse(JSON.stringify(o || {}));
const other = () => partner()?.user_id || null;
const clock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* ---------- objets à garder (avec le chiffre gravé, utile au dernier épisode) ---------- */
const ITEMS = {
  loupe: { name: 'Loupe d\'horloger', d: 3, ep: 1 },
  boussole: { name: 'Boussole', d: 1, ep: 2 },
  masque: { name: 'Masque de carnaval', d: 4, ep: 3 },
  eventail: { name: 'Éventail', d: 1, ep: 4 },
  telegramme: { name: 'Télégramme', d: 5, ep: 5 },
  cle: { name: 'Clé de cabine', d: 9, ep: 6 },
};

/* ---------- les lettres retrouvées (lisibles dans le carnet) ---------- */
const LETTERS = {
  1: 'Ma Rose, le train file vers le sud et je compte les gares jusqu\'à Marseille. Là-bas m\'attend un bateau, l\'Alizé, qui m\'emmènera jusqu\'à Cotonou. Je garde ta photo contre mon cœur. — Edmond',
  2: 'Ma Rose, Cotonou sent le sel et les épices. Le marché ne dort jamais. Je repars bientôt pour Rio, où l\'on dit que le carnaval fait danser la ville entière. — Edmond',
  3: 'Ma Rose, j\'ai porté un masque, j\'ai dansé dans la rue, et à chaque pas je pensais à toi. Prochaine escale : Tokyo, et ses cerisiers. — Edmond',
  4: 'Ma Rose, ici on sert le thé avec une patience infinie. J\'apprends à attendre, comme tu m\'attends. Bientôt New York. — Edmond',
  5: 'Ma Rose, d\'en haut, New York ressemble à un ciel renversé. Je t\'envoie ce mot par le télégraphe : nuit. Parce que c\'est la nuit que tu me manques le plus. — Edmond',
  6: 'Ma Rose, je rentre. L\'Alizé me ramène vers toi. Mais un homme me suit depuis Paris, un horloger aux mains noires. Méfie-toi de lui. — Edmond',
};

/* ---------- épisodes ---------- */
const EPS = [
  { n: 1, title: 'Le train de Marseille', place: 'Paris', year: 1926, frag: 'N',
    intro: 'Dans la malle du grenier, sous la dernière lettre, vous trouvez un mot : « Mes sept lettres de voyage ont été volées. » La grande horloge se remet à sonner… et vous voilà à Paris, en 1926, gare de Lyon. Edmond vient de partir.',
    outro: 'Première lettre retrouvée. Elle parle d\'un bateau, l\'Alizé, et de Cotonou.',
    rooms: [{ mode: 'split', a: 'Le café de la gare', b: 'Le quai numéro 7', need: ['consigne', 'malle'] }, { mode: 'together', name: 'Le wagon-lit', need: ['valise'] }] },
  { n: 2, title: 'Le marché du port', place: 'Cotonou', year: 1928, frag: 'R',
    intro: 'L\'horloge sonne encore. Une odeur de sel, des voix, des couleurs : vous êtes au port de Cotonou, en 1928. Une caisse est arrivée avec l\'Alizé.',
    outro: 'Deuxième lettre retrouvée. Prochaine escale d\'Edmond : Rio.',
    rooms: [{ mode: 'together', name: 'Le marché du port', need: ['tamtam', 'caisse', 'capitainerie'] }] },
  { n: 3, title: 'Le carnaval', place: 'Rio de Janeiro', year: 1931, frag: 'E',
    intro: 'Des tambours, des plumes, la foule : Rio, en plein carnaval de 1931. La foule vous sépare aussitôt.',
    outro: 'Troisième lettre retrouvée. Edmond est parti pour Tokyo.',
    rooms: [{ mode: 'split', a: 'L\'atelier des costumes', b: 'La place du défilé', need: ['masques', 'kiosque'] }, { mode: 'together', name: 'Le belvédère', need: ['funiculaire'] }] },
  { n: 4, title: 'La maison de thé', place: 'Tokyo', year: 1934, frag: 'L',
    intro: 'Le silence, enfin. Une maison de thé à Tokyo, en 1934. Les lanternes sont éteintes.',
    outro: 'Quatrième lettre retrouvée. Cap sur New York.',
    rooms: [{ mode: 'together', name: 'La maison de thé', need: ['lanternes', 'paravent', 'tasses'] }] },
  { n: 5, title: 'Le télégraphe', place: 'New York', year: 1937, frag: 'O',
    intro: 'Klaxons et gratte-ciel : New York, 1937. L\'un de vous atterrit dans un bureau de télégraphe, l\'autre tout en haut d\'un immeuble.',
    outro: 'Cinquième lettre retrouvée. Edmond rentre en bateau…',
    rooms: [{ mode: 'split', a: 'Le bureau du télégraphe', b: 'Le toit de l\'immeuble', need: ['coffreNY', 'ecoute'] }] },
  { n: 6, title: 'L\'Alizé', place: 'En mer', year: 1939, frag: 'I',
    intro: 'Le pont tangue. Vous êtes à bord de l\'Alizé, en 1939, sur le chemin du retour. Ce soir, il y a un bal masqué.',
    outro: 'Sixième lettre retrouvée. Edmond y parle d\'un horloger qui le suit…',
    rooms: [{ mode: 'together', name: 'Le pont de l\'Alizé', need: ['bouees', 'table'] }] },
  { n: 7, title: 'Le Collectionneur', place: 'Le manoir', year: 1940, frag: '',
    intro: 'Retour au manoir. Quelqu\'un est là, dans le grand salon, et la grande horloge tourne à l\'envers. Le voleur des lettres est parmi les portraits.',
    outro: 'Les sept lettres sont rentrées à la maison. Edmond et Rose peuvent enfin se relire.',
    rooms: [{ mode: 'together', name: 'Le grand salon', need: ['accuse', 'coffre7', 'cles'] }] },
];

/* ---------- énigmes ---------- */
const P = {
  consigne: { type: 'code', ans: '1450', len: 4, reward: { item: 'loupe' }, hints: ['La consigne s\'ouvre avec l\'heure d\'un train.', 'Le mot d\'Edmond dit qu\'il part pour Marseille. Les horaires sont affichés sur le quai.', 'Le train pour Marseille part à 14 h 50 : 1450.'] },
  malle: { type: 'word', ans: 'ETOILE', len: 6, hints: ['L\'affiche du quai dit que le mot est au café.', 'Au café, le miroir montre un mot… à l\'envers.', 'Le mot est ETOILE.'] },
  valise: { type: 'code', ans: '1912', len: 4, reward: { letter: 1 }, hints: ['L\'inscription sur la valise est minuscule.', 'Avec la loupe trouvée au café, on lit des chiffres romains : XIX, puis XII.', 'XIX = 19 et XII = 12 : 1912.'] },
  tamtam: { type: 'seq', ans: ['Grave', 'Grave', 'Aigu', 'Grave', 'Aigu'], keys: [['Grave', '#7a3b1c'], ['Aigu', '#d4a64a']], reward: { item: 'boussole' }, hints: ['Le rythme est caché dans un motif du marché.', 'Sur le tissu, les grands ronds sont graves, les petits sont aigus.', 'Grave, grave, aigu, grave, aigu.'] },
  caisse: { type: 'word', ans: 'ALIZE', len: 5, hints: ['La caisse attend un nom de cinq lettres.', 'Le nom du bateau qui a apporté la caisse est dans la première lettre (carnet).', 'ALIZE.'] },
  capitainerie: { type: 'code', ans: '352', len: 3, reward: { letter: 2 }, hints: ['La plaque dit : pirogues, paniers, puis voiles.', 'Comptez ce que vous voyez dans le marché.', '3 pirogues, 5 paniers, 2 voiles : 352.'] },
  masques: { type: 'seq', ans: ['Vert', 'Jaune', 'Bleu', 'Rouge'], keys: [['Rouge', '#e63946'], ['Vert', '#2a9d8f'], ['Bleu', '#4f7cff'], ['Jaune', '#ffc93c']], reward: { item: 'masque' }, hints: ['Les masques doivent être portés dans l\'ordre du défilé.', 'Celui qui est sur la place voit passer les chars, dans l\'ordre.', 'Vert, jaune, bleu, rouge.'] },
  kiosque: { type: 'code', ans: '749', len: 3, hints: ['Le kiosque attend les mesures du costume du roi.', 'Le patron du costume du roi Momo est à l\'atelier.', 'Taille 7, épaules 4, longueur 9 : 749.'] },
  funiculaire: { type: 'seq', ans: ['Nord', 'Est', 'Est', 'Sud'], keys: [['Nord'], ['Est'], ['Sud'], ['Ouest']], reward: { letter: 3 }, hints: ['La carte indique un chemin, mais sans le nord on ne peut pas la lire.', 'Avec la boussole de Cotonou, la carte devient lisible.', 'Nord, est, est, sud.'] },
  lanternes: { type: 'lights', reward: { item: 'eventail' }, hints: ['Chaque lanterne allume ou éteint aussi ses voisines (haut, bas, gauche, droite).', 'Commencez par les coins.', 'Touchez le coin en haut à gauche, le centre, et le coin en bas à droite.'] },
  paravent: { type: 'word', ans: 'SAKURA', len: 6, hints: ['Le mot est écrit sur une étiquette, trop petite pour vos yeux.', 'Avec la loupe, lisez l\'étiquette accrochée à la branche du cerisier.', 'SAKURA.'] },
  tasses: { type: 'seq', ans: ['Tasse B', 'Tasse D', 'Tasse A', 'Tasse C'], keys: [['Tasse A'], ['Tasse B'], ['Tasse C'], ['Tasse D']], reward: { letter: 4 }, hints: ['Le maître de thé sert toujours de la plus petite à la plus grande.', 'Regardez bien la taille des tasses sur le plateau.', 'B, D, A, C.'] },
  coffreNY: { type: 'code', ans: '428', len: 3, reward: { item: 'telegramme' }, hints: ['Le coffre attend le numéro d\'une rue puis celui d\'une avenue.', 'Sur le toit, les panneaux indiquent les rues… mais il faut savoir où est le nord.', '42e rue au nord, 8e avenue à l\'ouest : 428.'] },
  ecoute: { type: 'word', ans: 'NUIT', len: 4, reward: { letter: 5 }, hints: ['Le poste radio attend un mot de quatre lettres.', 'Le message en points et traits est au télégraphe ; le tableau pour le lire est sur le toit.', 'NUIT.'] },
  bouees: { type: 'code', ans: '9472', len: 4, reward: { item: 'cle' }, hints: ['La plaque dit : « de la poupe à la proue ».', 'La proue est l\'avant pointu du bateau, la poupe est l\'arrière.', 'Lues de l\'arrière vers l\'avant : 9472.'] },
  table: { type: 'pick', ans: 4, opts: ['Place 1', 'Place 2', 'Place 3', 'Place 4', 'Place 5', 'Place 6'], reward: { letter: 6 }, hints: ['Placez d\'abord le capitaine et la dame en rouge.', 'La dame en rouge est en face du capitaine, place 4. Le musicien est donc place 3.', 'Edmond ne peut être ni en 2, ni en 6 : place 5.'] },
  accuse: { type: 'pick', ans: 2, opts: ['Victor, le majordome', 'Albertine, la cousine', 'Léon Lenoir, l\'horloger', 'Marguerite, la gouvernante'], hints: ['Les fragments du carnet forment un nom.', 'N, R, E, L, O, I… et la sixième lettre d\'Edmond parle d\'un horloger.', 'LENOIR, l\'horloger.'] },
  coffre7: { type: 'code', ans: '314159', len: 6, hints: ['Vos objets de voyage portent chacun un chiffre gravé.', 'Dans l\'ordre du voyage : loupe, boussole, masque, éventail, télégramme, clé.', '3, 1, 4, 1, 5, 9 : 314159.'] },
  cles: { type: 'turn', hints: [] },
};

/* ---------- dessins ---------- */
const obj = (id, label, inner) => `<g class="eo" data-o="${id}" tabindex="0" role="button" aria-label="${esc(label)}">${inner}</g>`;
function base(w1, w2, floor, extra = '') {
  return `<defs><linearGradient id="sw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w1}"/><stop offset="1" stop-color="${w2}"/></linearGradient><radialGradient id="sl" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#ffd98a" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>
  <rect width="800" height="330" fill="url(#sw)"/>${extra}<rect y="322" width="800" height="10" fill="#1a110b"/><rect y="330" width="800" height="120" fill="${floor}"/>${[350, 375, 405, 440].map(y => `<line x1="0" x2="800" y1="${y}" y2="${y}" stroke="#00000033"/>`).join('')}`;
}
const shade = '<rect width="800" height="450" fill="url(#sl)" pointer-events="none"/>';
const paper = (x, y, r = -6) => `<g transform="rotate(${r} ${x + 30} ${y + 20})"><rect x="${x}" y="${y}" width="60" height="40" fill="#f3e6c4" stroke="#8a7a5a"/><line x1="${x + 8}" x2="${x + 50}" y1="${y + 14}" y2="${y + 14}" stroke="#8a7a5a"/><line x1="${x + 8}" x2="${x + 44}" y1="${y + 24}" y2="${y + 24}" stroke="#8a7a5a"/></g>`;
const lock = (x, y) => `<path d="M${x - 9} ${y}v-8a9 9 0 0 1 18 0v8" fill="none" stroke="#c9ccd6" stroke-width="4"/><rect x="${x - 14}" y="${y}" width="28" height="22" rx="4" fill="#d4a64a" stroke="#2a1a10" stroke-width="2"/>`;
const sym = (t, s = 40, fill = '#d4a64a') => { const h = s / 2; const d = { cercle: `<circle cx="${h}" cy="${h}" r="${h - 3}"/>`, petit: `<circle cx="${h}" cy="${h}" r="${h / 2.4}"/>` }[t]; return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><g fill="${fill}">${d}</g></svg>`; };

const SCENES = {
  // Épisode 1
  cafe: m => base('#5a3a2a', '#2e1c14', '#3a2a20') + `
    <rect x="40" y="230" width="300" height="100" fill="#6b4429" stroke="#2a1a10" stroke-width="3"/><rect x="30" y="222" width="320" height="12" fill="#8a5a34"/>${[80, 150, 220, 290].map(x => `<rect x="${x}" y="206" width="18" height="16" rx="3" fill="#f3eee4"/>`).join('')}
    ${obj('noteE', 'Le mot sur le comptoir', paper(250, 186, 4))}
    ${obj('miroir', 'Le miroir', `<ellipse cx="200" cy="110" rx="80" ry="70" fill="#9fc3d6" stroke="#d4a64a" stroke-width="8"/><text x="200" y="120" text-anchor="middle" font-family="Georgia,serif" font-size="26" fill="#24304f" transform="translate(400 0) scale(-1 1)" opacity=".75">ETOILE</text>`)}
    ${obj('consigne', 'La consigne', `<rect x="470" y="90" width="260" height="232" fill="#6a6e78" stroke="#2a2e38" stroke-width="3"/>${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<rect x="${480 + c * 62}" y="${100 + r * 74}" width="54" height="66" fill="#80858f" stroke="#2a2e38"/><text x="${507 + c * 62}" y="${124 + r * 74}" text-anchor="middle" font-size="12" fill="#1a1a1a">${r * 4 + c + 1}</text>`).join('')).join('')}${m.solved.consigne ? '<rect x="604" y="174" width="54" height="66" fill="#1a1a1a"/>' : lock(631, 200)}`)}` + shade,
  quai: m => base('#3a4250', '#1e232c', '#4a4a4a', '<rect x="0" y="40" width="800" height="18" fill="#2a2e38"/>') + `
    <rect x="0" y="150" width="800" height="150" fill="#24304f"/>${[40, 200, 360, 520, 680].map(x => `<rect x="${x}" y="175" width="100" height="60" rx="6" fill="#ffd98a" opacity=".5"/>`).join('')}<rect x="0" y="290" width="800" height="14" fill="#141a2a"/>
    ${obj('tableau', 'Le tableau des départs', `<rect x="250" y="64" width="300" height="74" fill="#141414" stroke="#d4a64a" stroke-width="3"/>${[0, 1, 2, 3].map(i => `<rect x="262" y="${74 + i * 15}" width="276" height="10" fill="#ffc93c" opacity=".35"/>`).join('')}`)}
    ${obj('malle', 'La malle du contrôleur', m.solved.malle ? `<rect x="560" y="320" width="150" height="70" rx="6" fill="#5b3a24" stroke="#d4a64a" stroke-width="3"/><path d="M560 320l16-40h118l16 40z" fill="#4a2f1c" stroke="#d4a64a" stroke-width="3"/>` : `<rect x="560" y="320" width="150" height="70" rx="6" fill="#5b3a24" stroke="#d4a64a" stroke-width="3"/><path d="M560 320q75-40 150 0z" fill="#6b4429" stroke="#d4a64a" stroke-width="3"/>${lock(635, 338)}`)}
    ${obj('affiche', 'L\'affiche', `<rect x="70" y="330" width="90" height="110" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/><circle cx="115" cy="370" r="20" fill="#e63946"/><rect x="85" y="404" width="60" height="6" fill="#24304f"/><rect x="85" y="416" width="44" height="6" fill="#24304f"/>`)}` + shade,
  wagon: m => base('#4a2a30', '#2a161a', '#3a2620') + `
    ${obj('fenetre', 'La fenêtre', `<rect x="90" y="60" width="240" height="150" rx="16" fill="#9fc3d6" stroke="#d4a64a" stroke-width="6"/><path d="M96 180q60-50 120-10t108-30v70H96z" fill="#5f9a5a"/><circle cx="280" cy="96" r="16" fill="#ffd98a"/>`)}
    <rect x="380" y="220" width="380" height="110" rx="10" fill="#7a2034"/><rect x="380" y="200" width="380" height="30" rx="10" fill="#8c2a40"/>
    ${obj('valise', 'La valise', `<rect x="140" y="300" width="170" height="110" rx="10" fill="#8a6a3a" stroke="#2a1a10" stroke-width="3"/><rect x="200" y="288" width="50" height="16" rx="6" fill="none" stroke="#2a1a10" stroke-width="5"/>${m.solved.valise ? '' : lock(225, 340)}<circle cx="290" cy="395" r="3" fill="#2a1a10"/>`)}
    ${obj('couchette', 'La couchette', `<rect x="420" y="250" width="120" height="30" rx="10" fill="#f3eee4"/>${paper(600, 236, 8)}`)}` + shade,
  // Épisode 2
  marche: m => base('#f2b46a', '#e08a4a', '#c9a06a', '<rect y="200" width="800" height="130" fill="#2a7aa8"/><path d="M0 210q100-14 200 0t200 0 200 0 200 0" stroke="#9fd3f0" fill="none" stroke-width="3"/>') + `
    ${[[60, 240], [200, 262], [330, 236]].map(([x, y]) => `<path d="M${x} ${y}h110l-14 22h-82z" fill="#6b4429"/>`).join('')}
    ${[[80, 160, 230], [360, 180, 230]].map(([x, h, y]) => `<line x1="${x}" x2="${x}" y1="${y}" y2="${y - h + 60}" stroke="#3a2a20" stroke-width="4"/><path d="M${x} ${y - h + 64}l50 40h-50z" fill="#f3eee4"/>`).join('')}
    ${[440, 500, 560, 620, 680].map(x => `<ellipse cx="${x}" cy="372" rx="24" ry="14" fill="#a8743a" stroke="#6b4429" stroke-width="2"/><path d="M${x - 22} 368q22-26 44 0" fill="none" stroke="#6b4429" stroke-width="3"/>`).join('')}
    ${obj('tissu', 'Le tissu wax', `<rect x="430" y="60" width="300" height="110" fill="#1d3fa5" stroke="#ffc93c" stroke-width="4"/>${[[470, 115, 22], [530, 115, 22], [590, 115, 10], [650, 115, 22], [700, 115, 10]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffc93c"/>`).join('')}`)}
    ${obj('tamtam', 'Les tam-tams', `<rect x="40" y="350" width="60" height="80" rx="8" fill="#7a3b1c" stroke="#2a1a10" stroke-width="3"/><ellipse cx="70" cy="350" rx="30" ry="9" fill="#e9dcc0"/><rect x="110" y="370" width="44" height="60" rx="8" fill="#d4a64a" stroke="#2a1a10" stroke-width="3"/><ellipse cx="132" cy="370" rx="22" ry="7" fill="#e9dcc0"/>`)}
    ${obj('caisse', 'La caisse de l\'Alizé', `<rect x="200" y="350" width="140" height="80" fill="#a8845a" stroke="#6b5030" stroke-width="3"/><line x1="200" y1="350" x2="340" y2="430" stroke="#6b5030" stroke-width="3"/>${m.solved.caisse ? '' : lock(270, 380)}`)}
    ${obj('capitainerie', 'La porte de la capitainerie', `<rect x="740" y="190" width="56" height="140" fill="#f3eee4" stroke="#5b3a24" stroke-width="3"/><rect x="748" y="206" width="40" height="18" fill="#5b3a24"/>${m.solved.capitainerie ? '' : lock(768, 270)}`)}` + shade,
  // Épisode 3
  atelier: m => base('#6b2a5a', '#3a1630', '#4a3426') + `
    ${obj('patron', 'Le patron du costume', `<rect x="60" y="80" width="200" height="150" fill="#f3e6c4" stroke="#8a7a5a" stroke-width="3"/><path d="M110 110h100l-14 90h-72z" fill="none" stroke="#7a2034" stroke-width="3" stroke-dasharray="6 4"/>`)}
    ${obj('masques', 'Les masques', `<rect x="320" y="70" width="320" height="130" fill="#3a1630" stroke="#d4a64a" stroke-width="3"/>${['#e63946', '#2a9d8f', '#4f7cff', '#ffc93c'].map((c, i) => `<path d="M${350 + i * 75} 120q25-24 50 0q-6 30-25 30t-25-30z" fill="${c}"/><circle cx="${364 + i * 75}" cy="124" r="5" fill="#3a1630"/><circle cx="${386 + i * 75}" cy="124" r="5" fill="#3a1630"/>`).join('')}`)}
    ${obj('mannequinR', 'Le mannequin', `<ellipse cx="700" cy="230" rx="34" ry="60" fill="#e9dcc0"/><rect x="696" y="288" width="8" height="40" fill="#5b3a24"/><path d="M670 200q30-40 60 0" fill="#ffc93c"/>`)}` + shade,
  place: m => base('#2a9d8f', '#1d6f65', '#c9a06a') + `
    ${obj('chars', 'Le défilé', `${['#2a9d8f', '#ffc93c', '#4f7cff', '#e63946'].map((c, i) => `<rect x="${40 + i * 140}" y="220" width="120" height="70" rx="10" fill="${c}" stroke="#fff" stroke-width="3"/><circle cx="${70 + i * 140}" cy="295" r="12" fill="#2a1a10"/><circle cx="${130 + i * 140}" cy="295" r="12" fill="#2a1a10"/><path d="M${60 + i * 140} 220q40-50 80 0" fill="${c}" opacity=".7"/>`).join('')}<path d="M10 260h20M600 260h30l-10-8m10 8-10 8" stroke="#fff" stroke-width="4" fill="none"/>`)}
    ${obj('kiosque', 'Le kiosque', `<rect x="640" y="160" width="130" height="170" fill="#e63946" stroke="#2a1a10" stroke-width="3"/><path d="M630 160l75-50 75 50z" fill="#ffc93c"/>${m.solved.kiosque ? '<rect x="670" y="220" width="70" height="110" fill="#1a110b"/>' : lock(705, 250)}`)}
    ${obj('danseuse', 'La danseuse', `<circle cx="200" cy="380" r="14" fill="#c99a72"/><path d="M180 446l20-50 20 50z" fill="#b56cff"/><path d="M186 370q14-40 28 0" fill="#ffc93c"/>`)}` + shade,
  belvedere: m => base('#4f8fd6', '#9fc3d6', '#7a8a6a', '<path d="M0 320l120-140 80 60 120-170 140 180 100-60 240 130z" fill="#2a6a4a"/>') + `
    ${obj('carte', 'La carte', `<rect x="90" y="340" width="150" height="90" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/><path d="M110 410l30-30 30 10 30-30" stroke="#7a2034" stroke-width="3" fill="none" stroke-dasharray="5 4"/>`)}
    ${obj('funiculaire', 'Le funiculaire', `<line x1="420" y1="430" x2="760" y2="160" stroke="#3a2a20" stroke-width="5"/><rect x="560" y="268" width="80" height="50" rx="8" fill="#e63946" stroke="#2a1a10" stroke-width="3" transform="rotate(-38 600 293)"/>`)}` + shade,
  // Épisode 4
  the: m => base('#e9dcc0', '#c9b896', '#8a6a3a') + `
    ${obj('lanternes', 'Les lanternes', `<line x1="40" y1="30" x2="380" y2="30" stroke="#3a2a20" stroke-width="3"/>${[0, 1, 2].map(i => `<line x1="${100 + i * 110}" x2="${100 + i * 110}" y1="30" y2="70" stroke="#3a2a20" stroke-width="2"/><ellipse cx="${100 + i * 110}" cy="100" rx="30" ry="36" fill="${m.solved.lanternes ? '#ffc93c' : '#7a2034'}" stroke="#3a2a20" stroke-width="3"/>`).join('')}`)}
    ${obj('paravent', 'Le paravent', `${[0, 1, 2, 3].map(i => `<rect x="${430 + i * 80}" y="80" width="76" height="240" fill="#f6eedb" stroke="#3a2a20" stroke-width="4"/>`).join('')}<path d="M450 280q60-90 140-40t160-60" stroke="#3a2a20" fill="none" stroke-width="3"/>${m.solved.paravent ? '' : lock(590, 210)}`)}
    ${obj('branche', 'La branche de cerisier', `<path d="M20 200q80-40 150-10" stroke="#5b3a24" stroke-width="6" fill="none"/>${[[60, 186], [100, 176], [140, 188], [160, 180]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#ffb7c5"/>`).join('')}<rect x="120" y="196" width="12" height="16" fill="#f3e6c4" stroke="#8a7a5a"/>`)}
    ${obj('tasses', 'Le plateau de thé', `<rect x="140" y="370" width="300" height="50" rx="8" fill="#3a2a20"/>${[['A', 30], ['B', 16], ['C', 38], ['D', 22]].map(([l, r], i) => `<ellipse cx="${190 + i * 68}" cy="${380 - r / 3}" rx="${r}" ry="${r * .55}" fill="#e9dcc0" stroke="#5b3a24" stroke-width="2"/><text x="${190 + i * 68}" y="412" text-anchor="middle" font-size="13" fill="#f3e6c4" font-family="Georgia,serif">${l}</text>`).join('')}`)}` + shade,
  // Épisode 5
  telegraphe: m => base('#4a4030', '#2a2418', '#3a2e22') + `
    <rect x="80" y="260" width="400" height="16" fill="#6b4429"/><rect x="100" y="276" width="14" height="54" fill="#4a2f1c"/><rect x="446" y="276" width="14" height="54" fill="#4a2f1c"/>
    ${obj('morse', 'Le télégramme', `<rect x="150" y="222" width="160" height="40" fill="#f3e6c4" stroke="#8a7a5a"/><text x="230" y="248" text-anchor="middle" font-size="16" fill="#2a1a10" font-family="monospace">-. ..- .. -</text>`)}
    <rect x="340" y="234" width="80" height="26" rx="4" fill="#2a2a2a"/><rect x="370" y="222" width="30" height="8" fill="#d4a64a"/>
    ${obj('coffreNY', 'Le coffre du télégraphiste', `<rect x="560" y="200" width="160" height="130" fill="#4a4e58" stroke="#1a1e28" stroke-width="4"/><circle cx="640" cy="265" r="26" fill="#2a2e38" stroke="#d4a64a" stroke-width="3"/>${m.solved.coffreNY ? '<rect x="570" y="210" width="140" height="110" fill="#111"/>' : ''}`)}
    ${obj('horaire', 'L\'affiche du bureau', `<rect x="560" y="60" width="160" height="100" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/><path d="M580 130h120M580 110h90M580 90h110" stroke="#24304f" stroke-width="4"/>`)}` + shade,
  toit: m => base('#0b1030', '#24305f', '#3a3a44', `${Array.from({ length: 14 }, (_, i) => `<rect x="${i * 58}" y="${130 + (i * 37) % 90}" width="50" height="${200 - (i * 37) % 90}" fill="#141a3a"/>`).join('')}${Array.from({ length: 60 }, (_, i) => `<rect x="${(i * 53) % 790}" y="${150 + (i * 29) % 160}" width="4" height="6" fill="#ffd98a" opacity=".6"/>`).join('')}`) + `
    ${obj('panneaux', 'Les panneaux de rue', `<line x1="120" y1="440" x2="120" y2="300" stroke="#c9ccd6" stroke-width="6"/><rect x="60" y="300" width="120" height="26" fill="#2a9d8f"/><rect x="80" y="334" width="120" height="26" fill="#2a9d8f"/>`)}
    ${obj('tableMorse', 'Le tableau du radio', `<rect x="300" y="300" width="180" height="130" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/>${Array.from({ length: 6 }, (_, i) => `<line x1="316" x2="464" y1="${322 + i * 18}" y2="${322 + i * 18}" stroke="#24304f" stroke-dasharray="2 4 8 4"/>`).join('')}`)}
    ${obj('ecoute', 'Le poste radio', `<rect x="560" y="330" width="170" height="100" rx="8" fill="#6b4429" stroke="#2a1a10" stroke-width="3"/><circle cx="610" cy="380" r="26" fill="#2a1a10"/><rect x="650" y="360" width="60" height="16" fill="#ffc93c" opacity=".7"/><line x1="700" y1="330" x2="740" y2="250" stroke="#c9ccd6" stroke-width="4"/>`)}` + shade,
  // Épisode 6
  pont: m => base('#4f8fd6', '#9fc3d6', '#b8946a', '<rect y="230" width="800" height="100" fill="#1d4f8a"/>') + `
    <path d="M40 330l60-110h640v110z" fill="#f3eee4" stroke="#2a1a10" stroke-width="3"/><path d="M40 330l60-110" stroke="#2a1a10" stroke-width="6"/><text x="70" y="214" font-size="14" fill="#fff" font-family="Georgia,serif">PROUE</text><text x="690" y="214" font-size="14" fill="#fff" font-family="Georgia,serif">POUPE</text>
    <rect x="340" y="120" width="60" height="100" fill="#e63946"/><rect x="340" y="120" width="60" height="18" fill="#141414"/>
    ${obj('bouees', 'Les bouées', `${[['II', 180], ['VII', 300], ['IV', 470], ['IX', 600]].map(([n, x]) => `<circle cx="${x}" cy="275" r="26" fill="none" stroke="#e63946" stroke-width="12"/><circle cx="${x}" cy="275" r="26" fill="none" stroke="#fff" stroke-width="12" stroke-dasharray="10 10"/><text x="${x}" y="281" text-anchor="middle" font-size="15" font-weight="700" fill="#24304f" font-family="Georgia,serif">${n}</text>`).join('')}`)}
    ${obj('cabine', 'La porte de la cabine', `<rect x="680" y="250" width="50" height="78" fill="#6b4429" stroke="#2a1a10" stroke-width="3"/><circle cx="720" cy="292" r="4" fill="#d4a64a"/>`)}
    ${obj('salon', 'Le salon du bal masqué', `<rect x="440" y="350" width="300" height="80" fill="#24304f" stroke="#d4a64a" stroke-width="3"/><text x="590" y="397" text-anchor="middle" font-size="18" fill="#ffc93c" font-family="Georgia,serif">BAL MASQUÉ</text>`)}
    ${obj('table', 'Le plan de table', `<rect x="80" y="360" width="200" height="70" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/><circle cx="180" cy="395" r="24" fill="none" stroke="#24304f" stroke-width="2"/>`)}` + shade,
  // Épisode 7
  salon7: m => base('#3a2c4f', '#22192f', '#4a3426') + `
    ${obj('accuse', 'Les portraits', `${[['#24304f', '#e0bf98'], ['#7a2034', '#c99a72'], ['#2a1a10', '#d8b48a'], ['#2a6a5a', '#b8865a']].map(([c, s], i) => `<rect x="${60 + i * 120}" y="60" width="96" height="120" fill="#d4a64a" stroke="#8a6a24" stroke-width="3"/><rect x="${68 + i * 120}" y="68" width="80" height="104" fill="#3b2f4a"/><path d="M${78 + i * 120} 172c4-26 14-36 30-36s26 10 30 36z" fill="${c}"/><circle cx="${108 + i * 120}" cy="112" r="15" fill="${s}"/><text x="${108 + i * 120}" y="198" text-anchor="middle" font-size="13" fill="#f3e6c4" font-family="Georgia,serif">${['Victor', 'Albertine', 'Lenoir', 'Marguerite'][i]}</text>`).join('')}`)}
    ${obj('coffre7', 'Le coffre du voleur', `<rect x="560" y="250" width="150" height="80" fill="#4a4e58" stroke="#d4a64a" stroke-width="3"/>${m.solved.coffre7 ? '<rect x="570" y="260" width="130" height="60" fill="#111"/>' : '<circle cx="635" cy="290" r="20" fill="#2a2e38" stroke="#d4a64a" stroke-width="3"/>'}`)}
    ${obj('cles', 'La grande horloge', `<rect x="590" y="40" width="80" height="196" rx="6" fill="#5b3a24" stroke="#2a1a10" stroke-width="3"/><circle cx="630" cy="90" r="28" fill="#f3e6c4" stroke="#d4a64a" stroke-width="4"/><line x1="630" y1="90" x2="612" y2="80" stroke="#2a1a10" stroke-width="3"/><line x1="630" y1="90" x2="642" y2="108" stroke="#2a1a10" stroke-width="2"/>`)}` + shade,
};
const ROOMSCENE = { '1.0.a': 'cafe', '1.0.b': 'quai', '1.1': 'wagon', '2.0': 'marche', '3.0.a': 'atelier', '3.0.b': 'place', '3.1': 'belvedere', '4.0': 'the', '5.0.a': 'telegraphe', '5.0.b': 'toit', '6.0': 'pont', '7.0': 'salon7' };

/* ---------- état ---------- */
let local = { key: '', room: -1, mine: {}, hints: {}, press: {}, lastTurn: {}, open: null, sig: '' };
function data() { const d = clone(g(KEY)); d.done ||= {}; return d; }
function rolesFresh() { const ids = [st.me, other()].filter(Boolean).sort(); return { a: ids[0], b: ids[1] || null }; }
const cur = () => data().cur || null;
const side = c => c.a === st.me ? 'a' : c.b === st.me ? 'b' : 'a';
const unlocked = d => { let n = 1; while (d.done[n]) n++; return Math.min(n, EPS.length); };
function owned(d, c) {
  const items = new Set(), letters = new Set(), frags = [];
  for (const e of EPS) if (d.done[e.n]) { if (e.frag) frags.push([e.n, e.frag]); }
  for (const [pid, p] of Object.entries(P)) {
    const ep = EPS.find(e => e.rooms.some(r => r.need.includes(pid)));
    const got = d.done[ep.n] || (c && c.ep === ep.n && c.solved?.[pid]);
    if (got && p.reward?.item) items.add(p.reward.item);
    if (got && p.reward?.letter) letters.add(p.reward.letter);
  }
  return { items, letters, frags };
}
const has = (it) => { const d = data(); return owned(d, d.cur).items.has(it); };
const penalty = c => Object.values(c.hints || {}).reduce((s, n) => s + n, 0) * PENALTY;
const elapsed = c => Math.max(0, ((c.end || Date.now()) - c.start) + penalty(c));

function save(fn) { const d = data(); fn(d); return saveGame(KEY, d); }

function solve(pid) {
  local.mine[pid] = 1;
  save(d => {
    const c = d.cur; if (!c || c.solved[pid]) return;
    c.solved[pid] = Date.now();
    advance(d);
  });
  const r = P[pid].reward;
  if (r?.item) toast(`Trouvé : ${ITEMS[r.item].name} (gravé d'un ${ITEMS[r.item].d})`);
  if (r?.letter) toast(`Lettre n° ${r.letter} retrouvée ! (dans le carnet)`);
}
function advance(d) {
  const c = d.cur, ep = EPS[c.ep - 1];
  while (ep.rooms[c.room] && ep.rooms[c.room].need.every(p => c.solved[p])) {
    if (c.room < ep.rooms.length - 1) c.room++;
    else { finish(d); return; }
  }
}
function finish(d) {
  const c = d.cur; if (!c || c.end) return;
  c.end = Date.now(); const t = elapsed(c);
  d.done[c.ep] = d.done[c.ep] ? Math.min(d.done[c.ep], t) : t;
  d.last = { ep: c.ep, time: t, at: c.end };
  d.cur = null;
}
function reconcile() {
  const d = data(), c = d.cur; if (!c) return;
  const lost = Object.keys(local.mine).filter(p => !c.solved?.[p]);
  const hl = Object.entries(local.hints).some(([p, n]) => (c.hints?.[p] || 0) < n);
  if (!lost.length && !hl) return;
  save(x => { const y = x.cur; if (!y || y.ep !== c.ep) return; lost.forEach(p => y.solved[p] ||= Date.now()); Object.entries(local.hints).forEach(([p, n]) => y.hints[p] = Math.max(y.hints[p] || 0, n)); advance(x); });
}

/* ---------- interface des énigmes ---------- */
const chev = up => `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DIG = '0123456789', ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function modal(title, html, bind) { $('sagaModalBody').innerHTML = `<h3 class="escH">${esc(title)}</h3>${html}`; $('sagaModal').hidden = false; bind && bind($('sagaModalBody')); }
function closeModal() { $('sagaModal').hidden = true; local.open = null; }
const shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
const ok = t => `<p class="escOk">${t}</p>`;

function hintBlock(pid) {
  const c = cur(), n = c?.hints?.[pid] || 0, list = P[pid].hints;
  if (!list.length) return '';
  return `<div class="escHints">${list.slice(0, n).map((h, i) => `<p class="escHint"><b>Indice ${i + 1}</b> ${esc(h)}</p>`).join('')}${n < list.length ? `<button class="ghost small" data-hint="${pid}">${n ? 'Un autre indice' : 'Un indice'} (+1 min)</button>` : ''}</div>`;
}
function puzzle(pid, intro, re) {
  const p = P[pid];
  let ui = '';
  if (p.type === 'code' || p.type === 'word') { const A = p.type === 'code' ? DIG : ABC; ui = `<div class="escLock">${Array.from({ length: p.len }, (_, i) => `<div class="escWheel"><button class="ghost" data-up aria-label="Monter">${chev(true)}</button><b data-v="0">${A[0]}</b><button class="ghost" data-dn aria-label="Descendre">${chev(false)}</button></div>`).join('')}</div><button class="escTry">Essayer</button>`; }
  if (p.type === 'seq') ui = `<div class="sagaKeys">${p.keys.map(([k, c]) => `<button data-k="${esc(k)}" ${c ? `style="background:${c};color:#fff;border-color:${c}"` : 'class="ghost"'}>${esc(k)}</button>`).join('')}</div><p class="escPlayed" data-played>&nbsp;</p>`;
  if (p.type === 'pick') ui = `<div class="sagaPick">${p.opts.map((o, i) => `<button class="ghost" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
  if (p.type === 'lights') ui = `<div class="sagaLights">${Array.from({ length: 9 }, (_, i) => `<button data-l="${i}" aria-label="Lanterne ${i + 1}"></button>`).join('')}</div><button class="ghost small" data-reset>Recommencer</button>`;
  modal(intro.title, `${intro.html || ''}${ui}${hintBlock(pid)}`, el => {
    const win = () => { solve(pid); celebrate(4); setTimeout(re, 400); };
    if (p.type === 'code' || p.type === 'word') {
      const A = p.type === 'code' ? DIG : ABC;
      el.querySelectorAll('.escWheel').forEach(w => { const v = w.querySelector('b'); const set = d => { const i = (+v.dataset.v + d + A.length) % A.length; v.dataset.v = i; v.textContent = A[i]; }; w.querySelector('[data-up]').onclick = () => set(1); w.querySelector('[data-dn]').onclick = () => set(-1); });
      el.querySelector('.escTry').onclick = () => { const val = [...el.querySelectorAll('.escWheel b')].map(b => b.textContent).join(''); if (val === p.ans) win(); else { shake(el.querySelector('.escLock')); toast('Ça ne s\'ouvre pas…'); } };
    }
    if (p.type === 'seq') {
      let seq = [];
      el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { seq = [...seq, b.dataset.k].slice(-p.ans.length); el.querySelector('[data-played]').textContent = seq.join(' · '); tone(b.dataset.k); if (seq.join('|') === p.ans.join('|')) win(); });
    }
    if (p.type === 'pick') el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { if (+b.dataset.i === p.ans) win(); else { shake(b); toast(pid === 'accuse' ? 'Ce n\'est pas cette personne…' : 'Ce n\'est pas la bonne place.'); } });
    if (p.type === 'lights') {
      const start = () => { const s = Array(9).fill(true);[0, 4, 8].forEach(i => tog(s, i)); return s; };
      let s = start();
      const draw = () => el.querySelectorAll('[data-l]').forEach((b, i) => b.classList.toggle('on', s[i]));
      el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { tog(s, +b.dataset.l); draw(); if (s.every(Boolean)) win(); });
      el.querySelector('[data-reset]').onclick = () => { s = start(); draw(); };
      draw();
    }
    el.querySelectorAll('[data-hint]').forEach(b => b.onclick = () => { local.hints[pid] = (cur()?.hints?.[pid] || 0) + 1; save(d => { if (d.cur) d.cur.hints[pid] = Math.max(d.cur.hints[pid] || 0, local.hints[pid]); }).then(re); });
  });
}
function tog(s, i) { const r = Math.floor(i / 3), c = i % 3;[[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([y, x]) => { if (y >= 0 && y < 3 && x >= 0 && x < 3) s[y * 3 + x] = !s[y * 3 + x]; }); }
let actx;
function tone(k) {
  const f = { Grave: 140, Aigu: 520, Rouge: 330, Vert: 392, Bleu: 440, Jaune: 494, Nord: 523, Est: 587, Sud: 659, Ouest: 698 }[k] || 440;
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), v = actx.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(.22, actx.currentTime); v.gain.exponentialRampToValueAtTime(.001, actx.currentTime + .6); o.connect(v).connect(actx.destination); o.start(); o.stop(actx.currentTime + .6); } catch (e) { }
}

const paperBox = t => `<div class="escPaper">${t}</div>`;
const morseTable = () => { const M = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' }; return `<div class="sagaMorse">${Object.entries(M).map(([k, v]) => `<span><b>${k}</b> ${v}</span>`).join('')}</div>`; };

function openObj(id, quiet) {
  const d = data(), c = d.cur; if (!c) return;
  local.open = id; local.sig = sig(id, c); if (!quiet) send('saga-look', { o: id, ep: c.ep, room: c.room });
  const S = c.solved, re = () => openObj(id, true), loupe = has('loupe'), boussole = has('boussole'), masque = has('masque');
  const T = {
    // Épisode 1
    noteE: () => modal('Le mot sur le comptoir', paperBox('« Je pars pour Marseille. Ce que je t\'ai laissé est dans la consigne : elle s\'ouvre à l\'heure de mon train. — E. »')),
    miroir: () => modal('Le miroir', `<div class="sagaMirror"><span>ETOILE</span></div><p class="mute">Quelqu'un a écrit sur le miroir avec de la buée.</p>`),
    consigne: () => S.consigne ? modal('La consigne', ok('Casier ouvert. Dedans : une loupe d\'horloger, gravée d\'un 3.')) : puzzle('consigne', { title: 'La consigne', html: '<p>Le casier numéro 7 est fermé par un cadenas à quatre chiffres.</p>' }, re),
    tableau: () => modal('Le tableau des départs', `<table class="sagaBoard"><tr><td>Lyon</td><td>08:15</td></tr><tr><td>Lille</td><td>09:05</td></tr><tr><td>Marseille</td><td>14:50</td></tr><tr><td>Bordeaux</td><td>17:20</td></tr></table>`),
    affiche: () => modal('L\'affiche', paperBox('« Voyageurs ! Le mot de passe de la malle du contrôleur est gardé au café de la gare. Les miroirs, eux, écrivent toujours à l\'envers. »')),
    malle: () => S.malle ? modal('La malle', ok('La malle est ouverte. Dedans : un billet pour le wagon-lit.')) : puzzle('malle', { title: 'La malle du contrôleur', html: '<p>Un cadenas à six lettres.</p>' }, re),
    fenetre: () => modal('La fenêtre', '<p>La campagne défile. Le train file vers le sud.</p>'),
    couchette: () => modal('La couchette', paperBox('Un mot glissé sous l\'oreiller : « Ma valise ne s\'ouvre qu\'avec l\'année gravée dessus. Il faut de bons yeux. »')),
    valise: () => S.valise ? modal('La valise', ok('La valise est ouverte : la première lettre d\'Edmond ! Elle est dans le carnet.')) : puzzle('valise', { title: 'La valise', html: loupe ? '<p>Avec la loupe, on lit l\'inscription gravée près de la serrure :</p><div class="escStone">XIX · XII</div>' : '<p>Une inscription minuscule, illisible à l\'œil nu.</p>' }, re),
    // Épisode 2
    tissu: () => modal('Le tissu wax', `<div class="sagaRow">${[1, 1, 0, 1, 0].map(b => sym(b ? 'cercle' : 'petit', 48, '#ffc93c')).join('')}</div><p class="mute">Le marchand de tissus fredonne en tapant du pied.</p>`),
    tamtam: () => S.tamtam ? modal('Les tam-tams', ok('Le crieur applaudit et vous offre une boussole, gravée d\'un 1.')) : puzzle('tamtam', { title: 'Les tam-tams', html: '<p>Le crieur : « Joue-moi le rythme du marché, et je te donne un trésor. »</p>' }, re),
    caisse: () => S.caisse ? modal('La caisse', ok('La caisse est ouverte. Dedans : la clé de la capitainerie et un mot : « Pirogues, paniers, puis voiles. »')) : puzzle('caisse', { title: 'La caisse', html: '<p>Une caisse arrivée par bateau, fermée par un nom de cinq lettres : « le nom de celui qui m\'a portée ».</p>' }, re),
    capitainerie: () => !S.caisse ? modal('La capitainerie', '<p>Fermée. La clé doit être quelque part au marché.</p>') : S.capitainerie ? modal('La capitainerie', ok('Dans le registre du port : la deuxième lettre d\'Edmond !')) : puzzle('capitainerie', { title: 'La capitainerie', html: '<p>Un cadenas à trois chiffres. La plaque : « Pirogues, paniers, puis voiles. »</p>' }, re),
    // Épisode 3
    patron: () => modal('Le patron du costume', paperBox('Costume du roi Momo<br>Tour de taille : 7<br>Épaules : 4<br>Longueur : 9') + '<p class="mute">Une note : « le kiosque de la place garde la suite ».</p>'),
    masques: () => S.masques ? modal('Les masques', ok('Derrière les masques, un compartiment secret. Vous gardez un masque de carnaval, gravé d\'un 4.')) : puzzle('masques', { title: 'Les masques', html: '<p>Une inscription : « Portez-nous dans l\'ordre du défilé. »</p>' }, re),
    mannequinR: () => modal('Le mannequin', '<p>Une étiquette : « Le défilé ne passe que sur la place. »</p>'),
    chars: () => modal('Le défilé', '<p>Les chars passent devant vous, de gauche à droite : le premier est vert, puis jaune, puis bleu, et le dernier est rouge.</p>'),
    kiosque: () => S.kiosque ? modal('Le kiosque', ok('Le kiosque est ouvert. Dedans, un plan : rendez-vous au belvédère.')) : puzzle('kiosque', { title: 'Le kiosque', html: '<p>Trois chiffres : « les mesures du roi ».</p>' }, re),
    danseuse: () => modal('La danseuse', '<p>« Le roi Momo a fait faire son costume à l\'atelier, juste derrière. »</p>'),
    carte: () => modal('La carte', boussole ? '<p>Avec la boussole, la carte devient claire. Depuis la gare du funiculaire : un pas au <b>nord</b>, deux à l\'<b>est</b>, puis un au <b>sud</b>.</p>' : '<p>Une carte annotée, mais impossible de savoir où est le nord.</p>'),
    funiculaire: () => S.funiculaire ? modal('Le funiculaire', ok('Le funiculaire vous mène au sommet : la troisième lettre d\'Edmond y était cachée.')) : puzzle('funiculaire', { title: 'Le funiculaire', html: '<p>Le levier du funiculaire se déplace dans quatre directions.</p>' }, re),
    // Épisode 4
    lanternes: () => S.lanternes ? modal('Les lanternes', ok('Toutes les lanternes brillent. Sous la dernière : un éventail, gravé d\'un 1.')) : puzzle('lanternes', { title: 'Les lanternes', html: '<p>Allumez toutes les lanternes.</p>' }, re),
    branche: () => modal('La branche de cerisier', loupe ? '<p>Avec la loupe, on lit l\'étiquette :</p><div class="escStone">SAKURA</div>' : '<p>Une minuscule étiquette pend à la branche. Impossible de la lire à l\'œil nu.</p>'),
    paravent: () => S.paravent ? modal('Le paravent', ok('Le paravent s\'ouvre sur le plateau de thé.')) : puzzle('paravent', { title: 'Le paravent', html: '<p>Un loquet à six lettres : « le nom de la fleur ».</p>' }, re),
    tasses: () => !S.paravent ? modal('Le plateau de thé', '<p>Le paravent cache encore le maître de thé.</p>') : S.tasses ? modal('Le plateau de thé', ok('Le maître de thé sourit et vous tend la quatrième lettre d\'Edmond.')) : puzzle('tasses', { title: 'Le plateau de thé', html: '<p>Le maître de thé : « Servez les tasses dans le bon ordre. »</p>' }, re),
    // Épisode 5
    morse: () => modal('Le télégramme', '<div class="escStone">-. ..- .. -</div><p class="mute">Des points et des traits. Le télégraphiste a emporté son tableau de lecture sur le toit.</p>'),
    horaire: () => modal('L\'affiche du bureau', paperBox('« Coffre du télégraphiste : la rue au nord, puis l\'avenue à l\'ouest. On voit toute la ville depuis le toit. »')),
    coffreNY: () => S.coffreNY ? modal('Le coffre', ok('Le coffre est ouvert : un télégramme numéroté 5. Vous le gardez.')) : puzzle('coffreNY', { title: 'Le coffre du télégraphiste', html: '<p>Trois chiffres.</p>' }, re),
    panneaux: () => modal('Les panneaux de rue', boussole ? '<p>Avec la boussole :</p><table class="sagaBoard"><tr><td>Au nord</td><td>42e rue</td></tr><tr><td>Au sud</td><td>34e rue</td></tr><tr><td>À l\'est</td><td>5e avenue</td></tr><tr><td>À l\'ouest</td><td>8e avenue</td></tr></table>' : '<p>Quatre panneaux : 42e rue, 34e rue, 5e avenue, 8e avenue. Mais lequel est au nord ?</p>'),
    tableMorse: () => modal('Le tableau du radio', morseTable()),
    ecoute: () => S.ecoute ? modal('Le poste radio', ok('Le poste grésille… et lit la cinquième lettre d\'Edmond.')) : puzzle('ecoute', { title: 'Le poste radio', html: '<p>« Mot de passe ? » Quatre lettres.</p>' }, re),
    // Épisode 6
    bouees: () => S.bouees ? modal('Les bouées', ok('Derrière la dernière bouée, une clé de cabine, gravée d\'un 9.')) : puzzle('bouees', { title: 'Le cadenas des bouées', html: '<p>Une plaque : « Lisez nos numéros de la poupe à la proue. »</p>' }, re),
    cabine: () => modal('La cabine', has('cle') ? '<p>La clé ouvre la cabine. Sur la couchette, un carton d\'invitation : « Le bal masqué a lieu au salon. Le plan de table est près de la porte. »</p>' : '<p>Fermée à clé.</p>'),
    salon: () => modal('Le salon', masque ? '<p>Grâce au masque de Rio, on vous laisse entrer. Edmond s\'est assis à table, mais où ?</p>' : '<p>« Pas de masque, pas de bal ! »</p>'),
    table: () => !masque ? modal('Le plan de table', '<p>Le plan de table est dans le salon, réservé aux invités masqués.</p>') : S.table ? modal('Le plan de table', ok('Sous la place 5 : la sixième lettre d\'Edmond !')) : puzzle('table', { title: 'Le plan de table', html: paperBox('Six places autour d\'une table ronde, numérotées dans le sens des aiguilles d\'une montre.<br>– Le capitaine est à la place 1.<br>– La dame en rouge est en face du capitaine.<br>– Le musicien est juste à gauche de la dame en rouge (le numéro juste avant).<br>– Edmond n\'est assis à côté ni du capitaine, ni du musicien.') + '<p>Où est assis Edmond ?</p>' }, re),
    // Épisode 7
    accuse: () => { const fr = owned(d, c).frags.map(f => f[1]).join(' · '); return S.accuse ? modal('Les portraits', ok('Lenoir, l\'horloger. Il baisse les yeux : « Je voulais seulement savoir ce qu\'on écrit quand on aime comme ça. »')) : puzzle('accuse', { title: 'Qui a volé les lettres ?', html: `<p>Vos fragments : <b>${esc(fr || '—')}</b></p>` }, re); },
    coffre7: () => !S.accuse ? modal('Le coffre', '<p>Il faut d\'abord savoir à qui il appartient.</p>') : S.coffre7 ? modal('Le coffre', ok('Les sept lettres sont là. Il ne reste qu\'à arrêter l\'horloge.')) : puzzle('coffre7', { title: 'Le coffre du voleur', html: '<p>Six chiffres : « Les souvenirs de votre voyage, dans l\'ordre. »</p>' }, re),
    cles: () => {
      if (!S.coffre7) return modal('La grande horloge', '<p>Elle tourne à l\'envers. Elle a deux serrures.</p>');
      const t = c.turn || {}, mine = t[st.me] || 0;
      modal('La grande horloge', `<p>Deux serrures, deux clés. Tournez-les <b>en même temps</b> (à 3 secondes près) pour arrêter l'horloge et ramener les lettres.</p><button class="escTry" id="sagaTurn">Tourner ma clé</button><p class="mute" id="sagaTurnMsg">${mine ? 'Tu as tourné ta clé. Recommencez ensemble si ça n\'a pas marché.' : ''}</p>`, el => el.querySelector('#sagaTurn').onclick = () => {
        local.press[st.me] = Date.now();
        save(x => { if (!x.cur) return; x.cur.turn ||= {}; x.cur.turn[st.me] = (x.cur.turn[st.me] || 0) + 1; local.lastTurn[st.me] = x.cur.turn[st.me]; });
        el.querySelector('#sagaTurnMsg').textContent = 'Clé tournée… à ' + (nameOf(other()) || 'ton cœur') + ' !'; checkTurn();
      });
    },
  };
  (T[id] || (() => { }))();
}
const sig = (id, c) => [!!c.solved?.[id], c.hints?.[id] || 0, Object.keys(c.solved || {}).filter(p => P[p]?.reward?.item || p === 'paravent' || p === 'caisse' || p === 'accuse' || p === 'coffre7').length].join('|');

function checkTurn() {
  const c = cur(); if (!c || c.ep !== 7) return;
  const t = c.turn || {}, o = c.a === st.me ? c.b : c.a;
  if ((t[o] || 0) !== (local.lastTurn[o] || 0)) { local.lastTurn[o] = t[o] || 0; if (t[o]) local.press[o] = Date.now(); }
  const a = local.press[st.me], b = local.press[o];
  if (a && b && Math.abs(a - b) <= 3000) { local.press = {}; setTimeout(() => solve('cles'), 0); }
}

/* ---------- écrans ---------- */
function carnet(d, c) {
  const o = owned(d, c);
  return `<details class="escNotes"><summary>Carnet d'enquête</summary>
    <p><b>Objets</b> ${[...o.items].map(i => `<span class="escItem"><b>${ITEMS[i].d}</b>${esc(ITEMS[i].name)}</span>`).join(' ') || '<span class="mute">aucun</span>'}</p>
    <p><b>Fragments</b> ${o.frags.map(([n, f]) => `<span class="escItem"><b>${f}</b>Épisode ${n}</span>`).join(' ') || '<span class="mute">aucun</span>'}</p>
    ${[...o.letters].sort().map(n => `<p class="escPaper"><b>Lettre ${n}</b><br>${esc(LETTERS[n])}</p>`).join('')}
    <textarea id="sagaNote" rows="3" placeholder="Vos notes communes…"></textarea></details>`;
}

function menu(d) {
  const r = g(REC) || {}, u = unlocked(d), roles = d.roles && [d.roles.a, d.roles.b].includes(st.me) ? d.roles : rolesFresh(), p = other();
  const last = d.last && Date.now() - d.last.at < 10 * 60e3 ? EPS[d.last.ep - 1] : null;
  $('sagaWrap').innerHTML = `<div class="escIntro"><h3>Les lettres d'Edmond</h3><p>Les sept lettres de voyage d'Edmond ont été volées. Une grande horloge vous emmène, épisode après épisode, dans les villes et les années où il les a écrites. Chaque épisode dure 15 à 20 minutes, et le suivant s'ouvre dès que vous avez fini le précédent.</p></div>
    ${last ? `<div class="sagaDone">${esc(last.outro)} <b>Temps : ${clock(d.last.time)}</b></div>` : ''}
    ${p ? `<div class="escRoles"><div><span class="mute">Joueur 1</span><b>${esc(nameOf(roles.a))}</b></div><button class="ghost small" id="sagaSwap">Échanger</button><div><span class="mute">Joueur 2</span><b>${esc(nameOf(roles.b))}</b></div></div><p class="mute" style="text-align:center;margin-top:-6px">Dans les épisodes séparés, le joueur 1 et le joueur 2 n'arrivent pas au même endroit.</p>` : '<p class="mute">Il faut que ton cœur ait rejoint votre espace pour jouer.</p>'}
    <div class="sagaEps">${EPS.map(e => { const done = d.done[e.n], open = e.n <= u; const split = e.rooms.some(x => x.mode === 'split');
      return `<div class="sagaEp ${done ? 'done' : open ? 'open' : 'lock'}"><span class="sagaNum">${e.n}</span><div><b>${esc(e.title)}</b><span class="mute">${esc(e.place)}, ${e.year} · ${split ? 'séparés puis ensemble' : 'ensemble'}${r[e.n] ? ' · record ' + clock(r[e.n]) : ''}</span></div>${open && p ? `<button ${done ? 'class="ghost"' : ''} data-ep="${e.n}">${done ? 'Rejouer' : 'Jouer'}</button>` : `<span class="mute">${open ? '' : 'Verrouillé'}</span>`}</div>`; }).join('')}</div>
    ${carnet(d, null)}`;
  bindNote();
  if (!p) return;
  $('sagaSwap').onclick = () => save(x => { x.roles = { a: roles.b, b: roles.a }; });
  $('sagaWrap').querySelectorAll('[data-ep]').forEach(b => b.onclick = () => {
    const n = +b.dataset.ep;
    save(x => { x.roles = roles; x.cur = { ep: n, a: roles.a, b: roles.b, room: 0, start: Date.now(), end: 0, solved: {}, hints: {}, turn: {} }; });
    notify('game', `Escape game : épisode ${n}, ${EPS[n - 1].title}`, { force: true });
  });
}

function play(d) {
  const c = d.cur, ep = EPS[c.ep - 1], R = ep.rooms[c.room], sd = side(c);
  const sceneKey = `${c.ep}.${c.room}${R.mode === 'split' ? '.' + sd : ''}`, name = R.mode === 'split' ? R[sd] : R.name;
  let split = '';
  if (R.mode === 'split') { const o = sd === 'a' ? 'b' : 'a'; const st2 = k => R.need.filter(p => P[p] && splitOwner(c.ep, p) === k).every(p => c.solved[p]) ? 'résolu' : 'en cours';
    split = `<div class="escSplit"><span><b>Toi</b> · ${esc(R[sd])} · ${st2(sd)}</span><span><b>${esc(nameOf(c[o]))}</b> · ${esc(R[o])} · ${st2(o)}</span></div>`; }
  $('sagaWrap').innerHTML = `<div class="escBar"><div><span class="mute">Épisode ${ep.n} / 7 · ${esc(ep.place)}, ${ep.year} · ${R.mode === 'together' ? 'ensemble' : 'séparés'}</span><b>${esc(name)}</b></div><div class="escTime" id="sagaTime">${clock(elapsed(c))}</div></div>${split}
    <div class="escScene"><svg viewBox="0 0 800 450" role="group" aria-label="${esc(name)}">${SCENES[ROOMSCENE[sceneKey]](c)}</svg><div class="escLook" id="sagaLook" hidden></div></div>
    ${carnet(d, c)}
    <div class="row escFoot"><button class="ghost small" id="sagaStory">Relire l'histoire</button><button class="ghost small" id="sagaQuit">Quitter l'épisode</button></div>`;
  $('sagaWrap').querySelectorAll('.eo').forEach(e => { e.onclick = () => openObj(e.dataset.o); e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openObj(e.dataset.o); } }; });
  $('sagaStory').onclick = () => modal(ep.title, `<p>${esc(ep.intro)}</p>`);
  $('sagaQuit').onclick = () => { if (confirm('Quitter cet épisode ? Votre progression dans l\'épisode sera perdue.')) save(x => { x.cur = null; }); };
  bindNote();
}
// dans une salle séparée, quelle énigme appartient à quel joueur
const OWNER = { consigne: 'a', malle: 'b', masques: 'a', kiosque: 'b', coffreNY: 'a', ecoute: 'b' };
const splitOwner = (n, p) => OWNER[p];

function bindNote() {
  const t = $('sagaNote'); if (!t) return; t.value = g(NOTE)?.text || '';
  let tm; t.oninput = () => { clearTimeout(tm); tm = setTimeout(() => saveGame(NOTE, { text: t.value.slice(0, 2000) }), 600); };
}

function render() {
  const d = data();
  if (document.activeElement?.id === 'sagaNote') { clearTimeout(render.t); render.t = setTimeout(render, 1500); return; }
  if (!d.cur) { local.key = ''; closeModal(); return menu(d); }
  const k = `${d.cur.ep}.${d.cur.start}.${d.cur.room}`;
  const opened = !$('sagaModal').hidden ? local.open : null;
  play(d);
  if (local.key !== k) {
    const fresh = !local.key.startsWith(`${d.cur.ep}.${d.cur.start}.`);
    local.key = k;
    const ep = EPS[d.cur.ep - 1];
    if (fresh && Date.now() - d.cur.start < 8000) modal(`Épisode ${ep.n} · ${ep.title}`, `<p>${esc(ep.intro)}</p>`);
    else if (!fresh) modal(ep.rooms[d.cur.room].mode === 'split' ? ep.rooms[d.cur.room][side(d.cur)] : ep.rooms[d.cur.room].name, `<p>${d.cur.room ? 'Une nouvelle porte s\'ouvre. Vous voilà réunis.' : ''}</p>`);
  } else if (opened && sig(opened, d.cur) !== local.sig) openObj(opened, true);
}

export function initSaga() {
  $('sagaClose').onclick = closeModal;
  $('sagaModal').onclick = e => { if (e.target.id === 'sagaModal') closeModal(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sagaModal').hidden) closeModal(); });
  let prev = '';
  onGame(KEY, d => {
    const c = d?.cur, k = c ? c.ep + '.' + c.start : '';
    if (k !== prev) { if (!c && prev && d?.last && Date.now() - d.last.at < 60e3) { celebrate(8); const r = clone(g(REC)); if (!r[d.last.ep] || d.last.time < r[d.last.ep]) { r[d.last.ep] = d.last.time; saveGame(REC, r); } } local = { key: '', room: -1, mine: {}, hints: {}, press: {}, lastTurn: { ...(c?.turn || {}) }, open: null, sig: '' }; }
    prev = k;
    setTimeout(reconcile, 0); render(); checkTurn();
  });
  onGame(NOTE, n => { const t = $('sagaNote'); if (t && document.activeElement !== t) t.value = n?.text || ''; });
  onGame(REC, () => { if (!cur()) render(); });
  listen('members', render); listen('booted', () => { prev = cur() ? cur().ep + '.' + cur().start : ''; local.lastTurn = { ...(cur()?.turn || {}) }; render(); });
  listen('saga-look', p => {
    const c = cur(), el = $('sagaLook'); if (!c || !el || p.ep !== c.ep || p.room !== c.room || EPS[c.ep - 1].rooms[c.room].mode !== 'together') return;
    const lab = document.querySelector(`#sagaWrap .eo[data-o="${p.o}"]`)?.getAttribute('aria-label') || '';
    el.textContent = `${nameOf(p.from)} examine : ${lab.toLowerCase()}`; el.hidden = false; clearTimeout(el.t); el.t = setTimeout(() => el.hidden = true, 4000);
  });
  setInterval(() => { const c = cur(), t = $('sagaTime'); if (c && t) t.textContent = clock(elapsed(c)); }, 1000);
  render();
}
