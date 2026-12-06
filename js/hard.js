import { esc } from './core.js?v=43';
import { createSeries, obj, base, shade, paper, lock } from './series.js?v=43';

/* =========================================================
   Série 3 : « Chronos, les rouages perdus » — difficulté extrême.
   Les énigmes demandent de chercher hors du jeu (hiéroglyphes,
   numération égyptienne, Atbash, morse à l'oreille, Vigenère,
   chiffre des francs-maçons, binaire, tableau périodique…).
   Indices : 2 pistes par énigme, jamais la réponse. 3 erreurs = blocage.
   ========================================================= */
const H = { w: '\u{13171}', s: '\u{132F4}', i: '\u{131CB}', r: '\u{1308B}', one: '\u{133FA}', ten: '\u{13386}', hundred: '\u{13362}', eye: '\u{13080}' };
const egy = n => `<span class="hiero">${H.hundred.repeat(Math.floor(n / 100))}${H.ten.repeat(Math.floor(n % 100 / 10))}${H.one.repeat(n % 10)}</span>`;
const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };
let actx;
function playMorse(word, unit = 140) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.();
    let t = actx.currentTime + .2; const u = unit / 1000;
    for (const ch of word) {
      for (const sym of MORSE[ch]) {
        const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 680; o.type = 'sine';
        const d = sym === '.' ? u : 3 * u; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .005); g.gain.setValueAtTime(.25, t + d - .005); g.gain.linearRampToValueAtTime(0, t + d);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + .01); t += d + u;
      }
      t += 2 * u;
    }
  } catch (e) { }
}
// chiffre des francs-maçons : la case d'une grille de morpion, avec un point pour la seconde grille
function pigpen(word) {
  return `<div class="pigpen">${[...word].map(ch => {
    if (ch === ' ') return '<span class="pgSpace"></span>';
    const k = ch.charCodeAt(0) - 65, dot = k >= 9, cell = k % 9, r = Math.floor(cell / 3), c = cell % 3;
    const L = []; if (r > 0) L.push('M4 4H36'); if (r < 2) L.push('M4 36H36'); if (c > 0) L.push('M4 4V36'); if (c < 2) L.push('M36 4V36');
    return `<svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true"><path d="${L.join('')}" stroke="currentColor" stroke-width="3.5" fill="none" stroke-linecap="square"/>${dot ? '<circle cx="20" cy="20" r="4" fill="currentColor"/>' : ''}</svg>`;
  }).join('')}</div>`;
}
const lights = bits => `<span class="binLights">${[...bits].map(b => `<i class="${b === '1' ? 'on' : ''}"></i>`).join('')}</span>`;

const ITEMS = {
  scarabee: { name: 'Scarabée d\'or' }, ankh: { name: 'Croix ankh' },
  lanterne: { name: 'Lanterne violette' },
  rouage1: { name: 'Rouage I' }, rouage2: { name: 'Rouage II' }, rouage3: { name: 'Rouage III' }, rouage4: { name: 'Rouage IV' }, rouage5: { name: 'Rouage V' },
};
const ROUAGES = {
  rouage1: () => `<span class="hiero big">${H.ten.repeat(2)}${H.one.repeat(9)}</span>`,
  rouage2: () => '<span class="rg">XCVII</span>',
  rouage3: () => '<span class="rg braille">⠼⠊⠃</span>',
  rouage4: () => '<span class="rg mono">...-- .----</span>',
  rouage5: () => lights('10100111110'),
};
const DOCS = {
  palais: ['Porte du palais des Doges', 'Inscription : <b>OV NLG VHG OFMV</b>'],
  vigenere: ['Note de la salle radio', 'La clé du chiffre est le mot qui a ouvert la porte du palais des Doges.'],
};

const EPS = [
  { n: 1, title: 'Le tombeau', place: 'Égypte, vers 1250 av. J.-C.', frag: '',
    intro: 'Une machine à voyager dans le temps a été démontée, et ses cinq rouages cachés à cinq époques. Les gardiens ont laissé des épreuves que l\'on ne réussit pas sans chercher, apprendre et se tromper. Premier saut : un tombeau, sous le sable. Vous voilà séparés dans le noir.',
    outro: 'Premier rouage retrouvé. Il porte un nombre, écrit à la manière des scribes.',
    rooms: [
      { mode: 'split', a: 'Côté scribe', b: 'Côté offrandes', placesA: [{ id: 'scribe', name: 'Chambre du scribe' }, { id: 'couloir', name: 'Couloir des dieux', req: 'porte' }], placesB: [{ id: 'offrandes', name: 'Salle des offrandes' }, { id: 'puits', name: 'Le puits' }], need: ['porte', 'statues', 'balance'] },
      { mode: 'together', name: 'Chambre funéraire', intro: 'Deux passages se rejoignent : vous voilà réunis devant le sarcophage.', need: ['sarcophage'] },
    ] },
  { n: 2, title: 'La lanterne du Doge', place: 'Venise, 1513', frag: '',
    intro: 'Deuxième saut : Venise, au temps des maîtres verriers. Le Doge cache le second rouage dans son palais. Pour y entrer, il faut d\'abord trouver le bon gondolier… et pour cela, voir ce qui ne se voit pas.',
    outro: 'Deuxième rouage retrouvé, gravé à la romaine.',
    rooms: [{ mode: 'together', name: 'Venise', places: [{ id: 'atelier', name: 'Atelier du verrier' }, { id: 'canal', name: 'Grand Canal' }, { id: 'palais', name: 'Palais des Doges', req: 'gondoles' }], need: ['four', 'gondoles', 'porteP', 'lustres'] }] },
  { n: 3, title: 'La tour de fer', place: 'Paris, Exposition universelle de 1889', frag: '',
    intro: 'Troisième saut : Paris, 1889. L\'un de vous est au deuxième étage de la nouvelle tour, l\'autre dans l\'immense galerie des machines, de l\'autre côté du Champ-de-Mars. Un télégraphe crépite.',
    outro: 'Troisième rouage retrouvé. Ses points se lisent du bout des doigts.',
    rooms: [
      { mode: 'split', a: 'La tour', b: 'La galerie des machines', placesA: [{ id: 'etage', name: 'Deuxième étage' }], placesB: [{ id: 'galerie', name: 'Galerie des machines' }], need: ['machine', 'engrenages', 'ascenseur'] },
      { mode: 'together', name: 'Le sommet', intro: 'L\'ascenseur vous dépose au sommet, dans l\'appartement de l\'ingénieur. Un phonographe attend.', need: ['phonographe'] },
    ] },
  { n: 4, title: 'Le code', place: 'Angleterre, 1943', frag: '',
    intro: 'Quatrième saut : un manoir anglais, en pleine guerre, où l\'on casse les codes de l\'ennemi. Salle radio d\'un côté, bureau du décodage de l\'autre.',
    outro: 'Quatrième rouage retrouvé. Il bipe encore.',
    rooms: [
      { mode: 'split', a: 'Salle radio', b: 'Bureau du décodage', placesA: [{ id: 'radio', name: 'Salle radio' }], placesB: [{ id: 'bureau', name: 'Bureau du décodage' }], need: ['coffre4', 'enigma'] },
      { mode: 'together', name: 'La hutte', intro: 'Une baraque en bois au fond du parc. Un tableau noir couvert de signes étranges.', need: ['coffreH'] },
    ] },
  { n: 5, title: 'La station Chronos', place: 'Orbite terrestre, 2187', frag: '',
    intro: 'Dernier saut : la station où la machine a été construite. Tout y parle en deux états. Réunissez les cinq rouages, et la machine vous dira où elle veut vous emmener.',
    outro: 'La machine est réparée. Vous avez traversé le temps ensemble.',
    rooms: [{ mode: 'together', name: 'Station Chronos', places: [{ id: 'sas', name: 'Le sas' }, { id: 'labo', name: 'Le laboratoire', req: 'binaire' }, { id: 'salle', name: 'La salle de la machine', req: 'oxygene' }], need: ['binaire', 'oxygene', 'recycleur', 'machine5', 'cles'] }] },
];

const P = {
  porte: { type: 'text', ans: ['OSIRIS'], hints: ['Les signes du mur sont des hiéroglyphes qui valent chacun un son. Cherchez l\'« alphabet » hiéroglyphique (les signes unilitères).', 'De l\'autre côté, une stèle raconte l\'histoire de ce dieu. Les Égyptiens n\'écrivaient pas les voyelles.'] },
  statues: { type: 'wheels', alphas: [['N', 'E', 'S', 'O'], ['N', 'E', 'S', 'O'], ['N', 'E', 'S', 'O'], ['N', 'E', 'S', 'O']], labels: ['Râ', 'Anubis', 'Horus', 'Isis'], ans: ['E', 'O', 'S', 'N'], reward: { item: 'scarabee' }, hints: ['Chaque phrase du puits renvoie à un point cardinal : cherchez où naît le soleil, et sur quelle rive du Nil on enterrait les morts.', 'Le Nil ne coule pas dans le sens qu\'on croit : regardez où il se jette.'] },
  balance: { type: 'set', opts: ['Jarre au papyrus', 'Jarre à l\'ibis', 'Jarre au lotus', 'Jarre au chat', 'Jarre au crocodile'], ans: [0, 1, 2, 3], reward: { item: 'ankh' }, hints: ['Le registre du scribe donne le poids de chaque jarre. Cherchez comment les Égyptiens écrivaient les nombres.', 'Le trait vertical, l\'anse et la corde enroulée n\'ont pas la même valeur. Une seule combinaison de jarres égale la plume.'] },
  sarcophage: { type: 'code', len: 3, ans: '363', reward: { item: 'rouage1' }, hints: ['Le dieu faucon a un œil célèbre. Ne gardez que les panneaux qui le portent.', 'Il faut savoir lire les nombres égyptiens : la corde enroulée vaut beaucoup plus que l\'anse.'] },
  four: { type: 'wheels', alphas: Array(4).fill([...'0123456789']), labels: ['Cobalt', 'Or', 'Étain', 'Antimoine'], ans: ['2', '1', '4', '0'], reward: { item: 'lanterne' }, hints: ['La commande demande une couleur qui n\'est pas dans le livre. De quelles couleurs naît-elle ?', 'Additionnez les parts des deux recettes, sans rien ajouter.'] },
  gondoles: { type: 'text', ans: ['LUCA'], hints: ['C\'est une grille de logique : faites un tableau gondoliers × couleurs × destinations et éliminez.', 'Il manque une règle sur le tableau. Une lumière particulière la révèle peut-être.'] },
  porteP: { type: 'text', ans: ['LUNE'], hints: ['Le miroir de l\'atelier parle d\'un très vieux chiffre hébreu. Cherchez « Atbash ».', 'A devient Z, B devient Y… Le message dit lui-même quel est le mot.'] },
  lustres: { type: 'lights', size: 4, start: [0, 5, 6, 10, 15], reward: { item: 'rouage2' }, hints: ['Chaque lustre change aussi ses voisins. Travaillez ligne par ligne : allumez une ligne avec la ligne du dessous.', 'Cherchez la méthode « chasser les lumières » (light chasing) du jeu Lights Out.'] },
  machine: { type: 'text', ans: ['VAPEUR'], hints: ['La tour envoie un mot en code morse. Cherchez l\'alphabet morse.', 'Un bip court est un point, un bip long un trait. Un silence plus long sépare les lettres.'] },
  engrenages: { type: 'code', len: 2, ans: '60', hints: ['Le nombre de dents de chaque roue est dans le catalogue de la tour.', 'Quand deux roues s\'engrènent, les tours sont inversement proportionnels aux dents. Deux roues sur le même axe tournent ensemble.'] },
  ascenseur: { type: 'code', len: 4, ans: '0165', hints: ['La formule est sur le tableau de l\'ascenseur ; les chiffres de la tour sont affichés dans la galerie.', 'Les marches, moins cinq fois la hauteur. Le code a quatre chiffres.'] },
  phonographe: { type: 'seq', validate: true, keys: [['Do'], ['Ré'], ['Mi'], ['Fa'], ['Sol'], ['La'], ['Si']], ans: ['Mi', 'Sol', 'Sol', 'La', 'Sol', 'Fa', 'Mi', 'Ré'], reward: { item: 'rouage3' }, hints: ['Le cylindre se lit de gauche à droite, comme une partition. Chaque rangée est une note.', 'Plus la note est grave, plus la rangée est basse. Vous connaissez la première note : déduisez les autres.'] },
  coffre4: { type: 'code', len: 4, ans: '3729', hints: ['Le message est chiffré avec la méthode d\'un diplomate français du XVIe siècle. Cherchez « chiffre de Vigénère ».', 'La clé est un mot de quatre lettres trouvé à Venise. Votre carnet en garde la trace.'] },
  enigma: { type: 'wheels', alphas: [['I', 'II', 'III', 'IV', 'V'], ['I', 'II', 'III', 'IV', 'V'], ['I', 'II', 'III', 'IV', 'V'], [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']], labels: ['Rotor 1', 'Rotor 2', 'Rotor 3', 'Position 1', 'Position 2', 'Position 3'], ans: ['I', 'III', 'II', 'K', 'D', 'R'], hints: ['La feuille des clés du jour a été déchirée : chaque pièce en a une moitié.', 'Il faut aussi savoir quel jour on est.'] },
  coffreH: { type: 'text', ans: ['TURING'], reward: { item: 'rouage4' }, hints: ['Les signes du tableau noir forment un chiffre utilisé par les francs-maçons. Cherchez « chiffre des francs-maçons » ou « pigpen ».', 'Le message nomme un prénom. Cherchez qui portait ce prénom et travaillait sur Enigma.'] },
  binaire: { type: 'code', len: 4, ans: '1910', hints: ['Allumé, éteint : chaque rangée est un nombre en base 2.', 'Lisez chaque rangée de gauche à droite ; chaque nombre a deux chiffres.'] },
  oxygene: { type: 'jugs', caps: [8, 5, 3], start: [8, 0, 0], goal: [4, 4, 0], hints: ['C\'est une vieille énigme : les cruches de Bachet (ou de Poisson).', 'La petite cuve sert à mesurer. Il faut une dizaine de transvasements.'] },
  recycleur: { type: 'code', len: 6, ans: '267947', reward: { item: 'rouage5' }, hints: ['Ce sont des symboles d\'éléments chimiques.', 'Cherchez le numéro atomique de chacun dans le tableau périodique.'] },
  machine5: { type: 'text', ans: ['KHEOPS', 'CHEOPS', 'GIZEH', 'GIZA', 'PYRAMIDE'], contains: true, hints: ['Chaque rouage porte un nombre écrit à la manière de son époque : hiéroglyphes, chiffres romains, braille, morse, binaire.', 'Une fois les coordonnées complètes, cherchez-les sur une carte.'] },
  cles: { type: 'turn', hints: [] },
};

/* ---------- décors ---------- */
const torch = (x, y) => `<rect x="${x - 3}" y="${y}" width="6" height="26" fill="#5b3a24"/><path d="M${x} ${y - 22}q12 12 0 22q-12-10 0-22z" fill="#ff8a3c"/>`;
const sand = (w1, w2) => base(w1, w2, '#8a6a3a', `${Array.from({ length: 8 }, (_, r) => `<line x1="0" x2="800" y1="${40 * r + 30}" y2="${40 * r + 30}" stroke="#00000018"/>`).join('')}`);
const SCENES = {
  scribe: m => sand('#8a6a3a', '#4a3420') + torch(60, 120) + torch(740, 120) + `
    ${obj('mur', 'Le mur gravé', `<rect x="250" y="50" width="300" height="150" fill="#c9a06a" stroke="#6b4429" stroke-width="3"/><rect x="300" y="80" width="200" height="90" rx="40" fill="none" stroke="#3a2a1a" stroke-width="4"/><text x="400" y="140" text-anchor="middle" font-size="34" fill="#3a2a1a" class="hieroSvg">${H.w}${H.s}${H.i}${H.r}</text>`)}
    ${obj('porte', 'La porte de pierre', `<rect x="610" y="150" width="110" height="180" fill="#6b5030" stroke="#3a2a1a" stroke-width="4"/>${m.solved.porte ? '<rect x="620" y="160" width="90" height="170" fill="#140c06"/>' : ''}`)}
    ${obj('registre', 'Le registre du scribe', `<rect x="90" y="270" width="180" height="60" fill="#6b4429"/><rect x="110" y="250" width="140" height="26" fill="#e9dcc0" stroke="#8a7a5a"/>`)}` + shade,
  couloir: m => sand('#7a5a34', '#3a2a18') + torch(400, 90) + `
    ${obj('statues', 'Les quatre statues', ['#d4a64a', '#2a2a2a', '#4f7cff', '#b56cff'].map((c, i) => `<rect x="${110 + i * 170}" y="150" width="60" height="170" rx="8" fill="${c}" stroke="#2a1a10" stroke-width="3"/><circle cx="${140 + i * 170}" cy="132" r="24" fill="${c}" stroke="#2a1a10" stroke-width="3"/><rect x="${100 + i * 170}" y="318" width="80" height="14" fill="#5b4a33"/>`).join(''))}
    ${obj('fresque', 'La fresque du fleuve', `<rect x="40" y="40" width="720" height="60" fill="#c9a06a" stroke="#6b4429" stroke-width="2"/><path d="M60 80q60-30 120 0t120 0 120 0 120 0 120 0 120 0" stroke="#2a7aa8" stroke-width="6" fill="none"/>`)}` + shade,
  offrandes: m => sand('#8a6a3a', '#4a3420') + torch(740, 120) + `
    ${obj('balance', 'La balance', `<line x1="400" y1="110" x2="400" y2="320" stroke="#d4a64a" stroke-width="8"/><line x1="300" y1="130" x2="500" y2="130" stroke="#d4a64a" stroke-width="6"/><path d="M270 200h60l-30-70z M470 200h60l-30-70z" fill="none" stroke="#d4a64a" stroke-width="3"/><path d="M290 196h20M490 196h20" stroke="#d4a64a" stroke-width="6"/><path d="M500 190q4-30 12-40" stroke="#f3eee4" stroke-width="4" fill="none"/>`)}
    ${obj('jarres', 'Les jarres', ['#a8743a', '#8a5a2a', '#c98a4a', '#7a4a1a', '#b8865a'].map((c, i) => `<ellipse cx="${80 + i * 50}" cy="${300}" rx="20" ry="28" fill="${c}" stroke="#3a2a1a" stroke-width="2"/>`).join(''))}
    ${obj('stele', 'La stèle', `<path d="M600 330V170a50 50 0 0 1 100 0v160z" fill="#a89878" stroke="#3a2a1a" stroke-width="3"/>${[200, 230, 260, 290].map(y => `<line x1="615" x2="685" y1="${y}" y2="${y}" stroke="#3a2a1a" stroke-width="3" stroke-dasharray="5 4"/>`).join('')}`)}` + shade,
  puits: m => base('#3a2a18', '#140c06', '#2a1a10') + `
    ${obj('inscriptionP', 'L\'inscription du puits', `<ellipse cx="400" cy="330" rx="200" ry="50" fill="#140c06" stroke="#6b5030" stroke-width="8"/><rect x="250" y="80" width="300" height="140" fill="#8a7a5a" stroke="#3a2a1a" stroke-width="3"/>${[110, 140, 170, 200].map(y => `<line x1="270" x2="530" y1="${y}" y2="${y}" stroke="#3a2a1a" stroke-width="3" stroke-dasharray="7 5"/>`).join('')}`)}
    ${obj('corde', 'La corde', '<line x1="400" y1="0" x2="400" y2="320" stroke="#c9a06a" stroke-width="5"/>')}` + shade,
  funeraire: m => sand('#6b4a2a', '#2a1a10') + torch(60, 120) + torch(740, 120) + `
    ${obj('panneaux', 'Les quatre panneaux', [0, 1, 2, 3].map(i => `<rect x="${110 + i * 150}" y="50" width="130" height="110" fill="#c9a06a" stroke="#6b4429" stroke-width="3"/>`).join(''))}
    ${obj('sarcophage', 'Le sarcophage', `<path d="M260 330l20-120h240l20 120z" fill="#d4a64a" stroke="#6b4429" stroke-width="4"/><ellipse cx="400" cy="230" rx="40" ry="22" fill="#24304f"/><circle cx="350" cy="290" r="10" fill="#2a1a10"/><circle cx="450" cy="290" r="10" fill="#2a1a10"/>${m.solved.sarcophage ? '<path d="M280 210l30-50h180l30 50z" fill="#8a6a24"/>' : ''}`)}
    ${obj('inscriptionF', 'L\'inscription du linteau', '<rect x="250" y="176" width="300" height="24" fill="#8a6a3a"/>')}` + shade,
  atelier: m => base('#6b3a2a', '#2a1610', '#4a3020') + `
    ${obj('fourV', 'Le four du verrier', `<path d="M80 330V200a100 100 0 0 1 200 0v130z" fill="#6b5a4a" stroke="#2a1a10" stroke-width="4"/><path d="M140 330v-60a40 40 0 0 1 80 0v60z" fill="#ff8a3c"/>`)}
    ${obj('livre', 'Le livre de recettes', `<rect x="330" y="270" width="140" height="60" fill="#5b3a24"/><rect x="345" y="248" width="110" height="26" fill="#7a2034"/>`)}
    ${obj('commande', 'La commande du Doge', paper(500, 260, 5))}
    ${obj('miroir', 'Le miroir', `<rect x="560" y="60" width="160" height="180" rx="80" fill="#9fc3d6" stroke="#d4a64a" stroke-width="8"/>`)}` + shade,
  canal: m => base('#f2b46a', '#9fc3d6', '#2a7aa8', '<rect y="230" width="800" height="100" fill="#2a7aa8"/>') + `
    ${['#141414', '#e63946', '#2a9d8f', '#d4a64a'].map((c, i) => `<path d="M${60 + i * 180} 300q70 20 140 0l-10 14h-120z" fill="${c}" stroke="#000" stroke-width="2"/>`).join('')}
    ${obj('tableau', 'Le tableau des gondoliers', `<rect x="300" y="60" width="200" height="140" fill="#e9dcc0" stroke="#5b3a24" stroke-width="5"/>${[90, 110, 130, 150, 170].map(y => `<line x1="320" x2="480" y1="${y}" y2="${y}" stroke="#24304f" stroke-width="3"/>`).join('')}`)}
    ${obj('gondoles', 'Appeler un gondolier', `<rect x="600" y="140" width="40" height="190" fill="#e63946"/><rect x="600" y="160" width="40" height="20" fill="#fff"/><rect x="600" y="200" width="40" height="20" fill="#fff"/>`)}` + shade,
  palais: m => base('#e9dcc0', '#c9b896', '#a89878') + `
    ${obj('porteP', 'La porte du palais', `<path d="M320 330V170a80 80 0 0 1 160 0v160z" fill="${m.solved.porteP ? '#140c06' : '#5b3a24'}" stroke="#d4a64a" stroke-width="5"/><rect x="300" y="60" width="200" height="34" fill="#f3e6c4" stroke="#8a6a24"/><text x="400" y="84" text-anchor="middle" font-family="Georgia,serif" font-size="18" letter-spacing="2" fill="#3a2a1a">OV NLG VHG OFMV</text>`)}
    ${obj('lustres', 'Les lustres', [0, 1, 2, 3].map(i => `<line x1="${110 + i * 190}" x2="${110 + i * 190}" y1="0" y2="40" stroke="#5b3a24" stroke-width="2"/><path d="M${80 + i * 190} 40h60l-10 30h-40z" fill="${m.solved.lustres ? '#ffc93c' : '#8a7a5a'}"/>`).join(''))}` + shade,
  etage: m => base('#9fc3d6', '#e9dcc0', '#6b4a2a', `<path d="M0 330V200h800v130z" fill="#b8a888"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 70} 200l35 -60 35 60" stroke="#6b4a2a" stroke-width="4" fill="none"/>`).join('')}`) + `
    ${obj('telegraphe', 'Le télégraphe', `<rect x="90" y="260" width="160" height="70" fill="#5b3a24"/><rect x="120" y="236" width="100" height="26" rx="4" fill="#d4a64a" stroke="#2a1a10" stroke-width="2"/><circle cx="170" cy="230" r="8" fill="#2a1a10"/>`)}
    ${obj('catalogue', 'Le catalogue de l\'Exposition', paper(320, 280, -4))}
    ${obj('ascenseur', 'L\'ascenseur', `<rect x="560" y="90" width="140" height="240" fill="#3a3e48" stroke="#141414" stroke-width="4"/>${[0, 1, 2, 3, 4, 5].map(i => `<line x1="${575 + i * 22}" x2="${575 + i * 22}" y1="100" y2="320" stroke="#141414" stroke-width="3"/>`).join('')}`)}` + shade,
  galerie: m => base('#c9d4dc', '#8a9aa6', '#5a5a5a', `${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 100} 330V80q50-60 100 0" stroke="#4a5a6a" stroke-width="5" fill="none"/>`).join('')}`) + `
    ${obj('engrenages', 'Le train d\'engrenages', `${[[200, 220, 70, 'A'], [290, 165, 26, 'B'], [290, 165, 50, 'C'], [365, 125, 16, 'D']].map(([x, y, r, l]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#3a3e48" stroke-width="${l === 'B' ? 8 : 6}" stroke-dasharray="${l === 'C' ? '' : '6 4'}"/><text x="${x + (l === 'C' ? 38 : 0)}" y="${y + (l === 'C' ? -38 : 5)}" text-anchor="middle" font-size="16" font-weight="700" fill="#141414">${l}</text>`).join('')}<circle cx="290" cy="165" r="5" fill="#141414"/><rect x="150" y="300" width="160" height="30" fill="#3a3e48"/>`)}
    ${obj('machine', 'La machine à vapeur', `<rect x="460" y="150" width="200" height="180" rx="10" fill="#4a3a2a" stroke="#141414" stroke-width="4"/><rect x="520" y="60" width="40" height="90" fill="#3a3e48"/><circle cx="620" cy="250" r="40" fill="none" stroke="#d4a64a" stroke-width="8"/><rect x="480" y="180" width="80" height="30" fill="#24304f"/>`)}
    ${obj('affiche', 'L\'affiche de la tour', `<rect x="690" y="80" width="90" height="140" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/><path d="M735 100l-20 100h40z" fill="none" stroke="#6b4a2a" stroke-width="3"/>`)}` + shade,
  sommet: m => base('#6b4a2a', '#3a2614', '#5b3a24') + `
    <rect x="60" y="60" width="240" height="160" fill="#9fc3d6" stroke="#3a2614" stroke-width="6"/>
    ${obj('phonographe', 'Le phonographe', `<rect x="400" y="250" width="160" height="80" fill="#5b3a24" stroke="#2a1a10" stroke-width="3"/><path d="M480 250l60-120a60 60 0 0 1 60 60z" fill="#d4a64a" stroke="#2a1a10" stroke-width="3"/>`)}
    ${obj('cylindre', 'Le cylindre perforé', `<rect x="600" y="280" width="140" height="40" rx="18" fill="#c9a06a" stroke="#2a1a10" stroke-width="3"/>${Array.from({ length: 10 }, (_, i) => `<circle cx="${615 + i * 12}" cy="${292 + (i * 7) % 18}" r="2" fill="#2a1a10"/>`).join('')}`)}` + shade,
  radio: m => base('#4a4a3a', '#22221a', '#3a3426') + `
    ${obj('message', 'Le message intercepté', `<rect x="80" y="250" width="300" height="16" fill="#5b3a24"/>${paper(160, 210, -3)}<rect x="300" y="200" width="70" height="50" rx="4" fill="#3a3e48"/><circle cx="320" cy="225" r="10" fill="#141414"/><circle cx="350" cy="225" r="10" fill="#141414"/>`)}
    ${obj('calendrier', 'Le calendrier', `<rect x="420" y="70" width="110" height="130" fill="#f3e6c4" stroke="#8a6a24" stroke-width="3"/><rect x="420" y="70" width="110" height="28" fill="#7a2034"/>`)}
    ${obj('feuilleA', 'La demi-feuille de clés', paper(450, 280, 6))}
    ${obj('coffre4', 'Le coffre', `<rect x="610" y="200" width="140" height="130" fill="#4a4e58" stroke="#141414" stroke-width="4"/><circle cx="680" cy="265" r="24" fill="#2a2e38" stroke="#d4a64a" stroke-width="3"/>${m.solved.coffre4 ? '<rect x="620" y="210" width="120" height="110" fill="#111"/>' : ''}`)}` + shade,
  bureau: m => base('#3a3a4a', '#1e1e2a', '#3a3020') + `
    <rect x="150" y="250" width="500" height="18" fill="#6b4429"/>
    ${obj('enigma', 'La machine Enigma', `<rect x="300" y="200" width="200" height="56" rx="6" fill="#2a2a2a" stroke="#141414" stroke-width="3"/>${[0, 1, 2].map(i => `<rect x="${360 + i * 30}" y="186" width="20" height="20" rx="3" fill="#8a8a8a"/>`).join('')}${Array.from({ length: 9 }, (_, i) => `<circle cx="${320 + i * 20}" cy="236" r="6" fill="#e9e9e9"/>`).join('')}`)}
    ${obj('note', 'La note épinglée', paper(80, 90, -5))}
    ${obj('feuilleB', 'La demi-feuille de clés', paper(560, 200, 4))}
    ${obj('carte', 'La carte de l\'Atlantique', `<rect x="560" y="50" width="200" height="120" fill="#9fc3d6" stroke="#5b3a24" stroke-width="4"/><path d="M580 70q30 40 0 80M740 60q-30 50 0 100" stroke="#5f9a5a" stroke-width="10" fill="none"/>`)}` + shade,
  hutte: m => base('#6b5a4a', '#3a3026', '#4a3a2a') + `
    ${obj('tableauN', 'Le tableau noir', `<rect x="120" y="60" width="560" height="190" fill="#1e2a22" stroke="#6b4429" stroke-width="8"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${150 + i * 42} 130h26v26" stroke="#e9e9e9" stroke-width="3" fill="none"/>`).join('')}`)}
    ${obj('coffreH', 'Le coffre de la hutte', `<rect x="320" y="290" width="160" height="70" fill="#4a4e58" stroke="#d4a64a" stroke-width="3"/>${m.solved.coffreH ? '' : lock(400, 310)}`)}` + shade,
  sas: m => base('#1e2a3a', '#0e141e', '#2a2e38') + `
    ${obj('binaire', 'La porte du sas', `<rect x="290" y="80" width="220" height="250" rx="16" fill="#3a4a5a" stroke="#9fc3d6" stroke-width="4"/>${['10011', '01010'].map((b, r) => [...b].map((x, c) => `<circle cx="${345 + c * 28}" cy="${150 + r * 40}" r="10" fill="${x === '1' ? '#9fd3f0' : '#14202c'}" stroke="#9fc3d6" stroke-width="2"/>`).join('')).join('')}`)}
    ${obj('affiche5', 'Le panneau', `<rect x="590" y="110" width="150" height="90" fill="#14202c" stroke="#9fc3d6" stroke-width="2"/><text x="665" y="160" text-anchor="middle" font-size="14" fill="#9fd3f0" font-family="monospace">CHRONOS</text>`)}` + shade,
  labo: m => base('#e6eef2', '#c6d4dc', '#9aa6ae') + `
    ${obj('oxygene', 'Les cuves d\'oxygène', [[120, 120], [240, 90], [340, 60]].map(([x, h], i) => `<rect x="${x}" y="${330 - h * 1.6}" width="80" height="${h * 1.6}" rx="10" fill="#9fc3d6" stroke="#3a4a5a" stroke-width="4"/>`).join(''))}
    ${obj('tableauC', 'L\'écran du recycleur', `<rect x="480" y="70" width="240" height="120" rx="8" fill="#14202c"/><text x="600" y="140" text-anchor="middle" font-size="30" fill="#9fd3f0" font-family="monospace">Fe · Au · Ag</text>`)}
    ${obj('recycleur', 'Le recycleur', `<rect x="520" y="230" width="160" height="100" rx="8" fill="#3a4a5a" stroke="#141414" stroke-width="3"/>${m.solved.recycleur ? '<circle cx="600" cy="280" r="20" fill="#2a9d8f"/>' : '<circle cx="600" cy="280" r="20" fill="#e63946"/>'}`)}` + shade,
  salle: m => base('#0b1030', '#24305f', '#2a2a3a') + `
    ${obj('machine5', 'La machine', `<circle cx="400" cy="190" r="120" fill="none" stroke="#d4a64a" stroke-width="10" stroke-dasharray="20 10"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${400 + 80 * Math.cos(i * 1.2566 - 1.57)}" cy="${190 + 80 * Math.sin(i * 1.2566 - 1.57)}" r="22" fill="#14202c" stroke="#d4a64a" stroke-width="4"/>`).join('')}<circle cx="400" cy="190" r="30" fill="#9fd3f0"/>`)}
    ${obj('cles', 'Le pupitre de lancement', `<rect x="300" y="350" width="200" height="60" rx="8" fill="#3a4a5a" stroke="#9fc3d6" stroke-width="3"/><circle cx="360" cy="380" r="12" fill="#d4a64a"/><circle cx="440" cy="380" r="12" fill="#d4a64a"/>`)}` + shade,
};

const OWNER = { porte: 'a', statues: 'a', balance: 'b', machine: 'b', engrenages: 'b', ascenseur: 'a', coffre4: 'a', enigma: 'b' };

const series = createSeries({
  id: 'chronos', KEY: 'chronos', REC: 'chrrec', NOTE: 'chrnote', ITEMS, EPS, P, SCENES, ROOMSCENE: { '1.1': 'funeraire', '3.1': 'sommet', '4.1': 'hutte' }, OWNER, DOCS,
  hard: true, penalty: 10 * 60e3, lockMs: 5 * 60e3,
  title: 'Chronos, les rouages perdus',
  intro: 'Difficulté extrême. Cinq épisodes longs, chacun d\'une à plusieurs heures. Il faudra chercher sur internet, apprendre des écritures et des codes anciens, combiner ce que chacun voit, vous tromper et recommencer. Trois erreurs bloquent une énigme cinq minutes. Les indices coûtent dix minutes et ne donnent jamais la réponse.',
  carnet: o => {
    const r = Object.keys(ROUAGES).filter(k => o.items.has(k));
    return r.length ? `<p><b>Rouages</b></p><div class="rouages">${r.map((k, i) => `<div><span class="mute">${ITEMS[k].name}</span>${ROUAGES[k]()}</div>`).join('')}</div>` : '';
  },
  objects: ({ S, has, modal, puzzle, ok, paper, turn, addDoc }) => ({
    // ---------- Épisode 1 ----------
    mur: () => modal('Le mur gravé', `<div class="hieroWall">${H.w} ${H.s} ${H.i} ${H.r}</div><p>Au-dessus de la porte, un cartouche entoure ces quatre signes. Une phrase en dessous : « Seul celui qui prononce mon nom franchira ce seuil. »</p>`),
    porte: () => S.porte ? modal('La porte', ok('La porte de pierre a glissé. Un couloir s\'ouvre.')) : puzzle('porte', { title: 'La porte de pierre', html: '<p>« Prononce le nom du maître de ces lieux. »</p>' }),
    registre: () => modal('Le registre du scribe', `<table class="sagaBoard light"><tr><td>Jarre au papyrus</td><td>${egy(4)}</td></tr><tr><td>Jarre à l'ibis</td><td>${egy(7)}</td></tr><tr><td>Jarre au lotus</td><td>${egy(13)}</td></tr><tr><td>Jarre au chat</td><td>${egy(25)}</td></tr><tr><td>Jarre au crocodile</td><td>${egy(31)}</td></tr></table><p class="mute">Le poids des offrandes, en deben.</p>`),
    statues: () => S.statues ? modal('Les statues', ok('Les quatre dieux regardent enfin là où ils doivent. Un scarabée d\'or tombe d\'une niche.')) : puzzle('statues', { title: 'Les quatre statues', html: '<p>Chaque statue pivote sur son socle. Vers où chaque dieu doit-il regarder ?</p>' }),
    fresque: () => modal('La fresque du fleuve', '<p>Le grand fleuve est peint d\'un bout à l\'autre du couloir. Une phrase l\'accompagne : « Le fleuve naît loin des hommes et meurt dans la grande mer. »</p>'),
    stele: () => modal('La stèle', paper('« Le maître de ces lieux fut tué par son frère, découpé, puis rassemblé par son épouse. Depuis, il pèse les cœurs des morts. »')),
    jarres: () => modal('Les jarres', '<p>Cinq jarres scellées, chacune ornée d\'un dessin : un papyrus, un ibis, un lotus, un chat, un crocodile. Aucune inscription de poids.</p>'),
    balance: () => S.balance ? modal('La balance', ok('Le fléau s\'équilibre. Une croix ankh glisse hors du socle.')) : puzzle('balance', { title: 'La balance de Maât', html: `<p>Sur un plateau, la plume. Son poids est gravé sur le socle :</p><div class="hieroLine">${egy(49)}</div><p>Posez sur l'autre plateau les jarres qui l'équilibrent exactement.</p>` }),
    inscriptionP: () => modal('L\'inscription du puits', paper('Râ regarde le lieu de sa naissance.<br>Anubis regarde la rive où reposent les morts.<br>Horus regarde vers la source du fleuve.<br>Isis garde la direction qui reste.')),
    corde: () => modal('La corde', '<p>Elle descend dans le noir. On entend de l\'eau, très loin.</p>'),
    panneaux: () => modal('Les quatre panneaux', `<div class="panels">${[[122, 1], [45, 0], [210, 1], [31, 1]].map(([n, e]) => `<div>${e ? `<span class="hiero eye">${H.eye}</span>` : '<span class="hiero eye" style="opacity:.15">—</span>'}${egy(n)}</div>`).join('')}</div>`),
    inscriptionF: () => modal('Le linteau', paper('« Additionne ce que regarde l\'œil du dieu faucon. »')),
    sarcophage: () => !(has('scarabee') && has('ankh')) ? modal('Le sarcophage', '<p>Deux empreintes creusées dans le couvercle : l\'une a la forme d\'un scarabée, l\'autre d\'une croix bouclée. Il manque quelque chose.</p>') : S.sarcophage ? modal('Le sarcophage', ok('Le couvercle se soulève. Dans les bandelettes : le premier rouage.')) : puzzle('sarcophage', { title: 'Le sarcophage', html: '<p>Le scarabée et la croix ankh s\'enfoncent dans leurs empreintes. Trois molettes apparaissent.</p>' }),
    // ---------- Épisode 2 ----------
    fourV: () => S.four ? modal('Le four', ok('Le verre sort violet comme la nuit. Le verrier en fait une lanterne et vous la donne.')) : puzzle('four', { title: 'Le four du verrier', html: '<p>Combien de parts de chaque minerai faut-il jeter dans le four ?</p>' }),
    livre: () => modal('Le livre de recettes', paper('Bleu de Venise : 2 parts de cobalt, 1 part d\'étain.<br>Rouge rubis : 1 part d\'or, 3 parts d\'étain.<br>Jaune de Naples : 2 parts d\'antimoine, 1 part d\'étain.<br>Blanc de lait : 4 parts d\'étain.')),
    commande: () => modal('La commande du Doge', paper('« Pour ma lanterne : un verre couleur de nuit profonde, que l\'on obtient en mariant à parts égales le sang et le ciel de vos recettes. Rien de plus. »')),
    miroir: () => modal('Le miroir', '<p>Gravé dans le cadre : « Ici comme chez les anciens scribes hébreux, la première lettre épouse la dernière. »</p>'),
    tableau: () => modal('Le tableau des gondoliers', paper('Marco, Luca, Paolo et Nino ont chacun une gondole (noire, rouge, verte, dorée) et une destination (Palais, Église, Marché, Arsenal).<br>1. La gondole noire ne va ni au Palais ni à l\'Arsenal.<br>2. Luca conduit la gondole rouge.<br>3. Paolo va au Marché.<br>4. La gondole verte va à l\'Arsenal.<br>5. Nino ne conduit pas la gondole noire.<br>6. Marco ne va pas à l\'Église.' + (has('lanterne') ? '<br><i>À la lumière violette, une septième ligne apparaît : 7. La gondole dorée ne va pas au Palais.</i>' : '<br><span class="mute">Une ligne semble avoir été effacée…</span>'))),
    gondoles: () => S.gondoles ? modal('Le gondolier', ok('Le gondolier vous fait signe : direction le palais des Doges.')) : puzzle('gondoles', { title: 'Appeler un gondolier', html: '<p>Qui appelez-vous pour aller au Palais ?</p>' }),
    porteP: () => { addDoc('palais'); return S.porteP ? modal('La porte du palais', ok('La porte s\'ouvre sur une salle aux seize lustres éteints.')) : puzzle('porteP', { title: 'La porte du palais', html: '<p>Au-dessus de la porte :</p><div class="escStone">OV NLG VHG OFMV</div><p>Un garde : « Le mot de passe ? »</p>' }); },
    lustres: () => !S.porteP ? modal('Les lustres', '<p>La porte est fermée.</p>') : S.lustres ? modal('Les lustres', ok('Les seize lustres brillent. Au centre de la salle, un coffret s\'ouvre : le deuxième rouage.')) : puzzle('lustres', { title: 'Les seize lustres', html: '<p>Allumez tous les lustres. Chacun change aussi ses voisins.</p>' }),
    // ---------- Épisode 3 ----------
    telegraphe: () => modal('Le télégraphe', '<p>La tour transmet un mot à la galerie des machines. Écoutez-le.</p><div class="row" style="justify-content:center"><button data-play>Écouter</button><button class="ghost" data-slow>Plus lentement</button></div>', el => { el.querySelector('[data-play]').onclick = () => playMorse('VAPEUR', 140); el.querySelector('[data-slow]').onclick = () => playMorse('VAPEUR', 260); }),
    catalogue: () => modal('Le catalogue de l\'Exposition', paper('Galerie des machines, stand n° 12 : la sirène à vapeur.<br>Roue A (manivelle) : 60 dents<br>Roue B : 15 dents<br>Roue C : 40 dents<br>Roue D (sirène) : 8 dents')),
    ascenseur: () => S.ascenseur ? modal('L\'ascenseur', ok('L\'ascenseur s\'ébranle vers le sommet.')) : puzzle('ascenseur', { title: 'L\'ascenseur', html: paper('Code d\'accès au sommet : le nombre de marches de la tour, moins cinq fois sa hauteur en mètres.') }),
    machine: () => S.machine ? modal('La machine à vapeur', ok('La machine siffle et se met en marche.')) : puzzle('machine', { title: 'La machine à vapeur', html: '<p>« Pour démarrer, entrez le mot que télégraphie la tour. »</p>' }),
    engrenages: () => S.engrenages ? modal('Les engrenages', ok('La sirène hurle : tout le Champ-de-Mars se retourne.')) : puzzle('engrenages', { title: 'Le train d\'engrenages', html: '<p>A s\'engrène avec B. B et C sont fixées sur le même axe. C s\'engrène avec D.</p><p>« Combien de tours fait la roue D quand on tourne la manivelle A de 3 tours ? »</p>' }),
    affiche: () => modal('L\'affiche de la tour', paper('La tour de 300 mètres<br>1 665 marches<br>18 038 pièces de fer<br>2 500 000 rivets')),
    cylindre: () => modal('Le cylindre perforé', `<p>Sept rangées, huit colonnes. Une étiquette : « La première note de la mélodie est un Mi. »</p>${roll()}`),
    phonographe: () => S.phonographe ? modal('Le phonographe', ok('La mélodie résonne. Dans le pavillon, le troisième rouage.')) : puzzle('phonographe', { title: 'Le phonographe', html: '<p>Rejouez la mélodie du cylindre, puis validez.</p>' }),
    // ---------- Épisode 4 ----------
    message: () => modal('Le message intercepté', '<div class="escStone" style="font-size:20px">NISJCY GVZCF WPJG HPOK RPOS</div>'),
    calendrier: () => modal('Le calendrier', '<p>La page du jour : <b>mardi 29 juin 1943</b>.</p>'),
    feuilleA: () => modal('La demi-feuille de clés', '<table class="sagaBoard light"><tr><td>Jour</td><td>Rotors</td></tr><tr><td>28</td><td>III · I · II</td></tr><tr><td>29</td><td>I · III · II</td></tr><tr><td>30</td><td>II · V · IV</td></tr></table>'),
    coffre4: () => S.coffre4 ? modal('Le coffre', ok('Le coffre est ouvert. Dedans, une clé de la hutte.')) : puzzle('coffre4', { title: 'Le coffre de la salle radio', html: '<p>Quatre chiffres.</p>' }),
    note: () => { addDoc('vigenere'); return modal('La note épinglée', paper('« Messages du jour : chiffre du diplomate. La clé est le mot qui a ouvert la porte du palais des Doges. »')); },
    feuilleB: () => modal('La demi-feuille de clés', '<table class="sagaBoard light"><tr><td>Jour</td><td>Positions</td></tr><tr><td>28</td><td>Q · E · V</td></tr><tr><td>29</td><td>K · D · R</td></tr><tr><td>30</td><td>M · A · X</td></tr></table>'),
    enigma: () => S.enigma ? modal('La machine Enigma', ok('La machine est réglée sur la clé du jour. La porte de la hutte se déverrouille.')) : puzzle('enigma', { title: 'La machine Enigma', html: '<p>Réglez l\'ordre des rotors et leurs positions de départ selon la clé du jour.</p>' }),
    carte: () => modal('La carte', '<p>Des convois, des sous-marins, des épingles rouges. Rien qui ressemble à un code.</p>'),
    tableauN: () => modal('Le tableau noir', pigpen('DEMANDE A ALAN')),
    coffreH: () => S.coffreH ? modal('Le coffre de la hutte', ok('Le coffre s\'ouvre sur le quatrième rouage, qui bipe doucement.')) : puzzle('coffreH', { title: 'Le coffre de la hutte', html: '<p>« Son nom de famille ? »</p>' }),
    // ---------- Épisode 5 ----------
    binaire: () => S.binaire ? modal('Le sas', ok('Le sas s\'ouvre en sifflant.')) : puzzle('binaire', { title: 'La porte du sas', html: `<div class="binRows">${lights('10011')}${lights('01010')}</div><p>Quatre chiffres.</p>` }),
    affiche5: () => modal('Le panneau', '<p>« Station Chronos. Ici, tout parle en deux états : allumé, éteint. »</p>'),
    oxygene: () => S.oxygene ? modal('Les cuves', ok('L\'oxygène est réparti. La porte de la salle de la machine s\'ouvre.')) : puzzle('oxygene', { title: 'Les cuves d\'oxygène', html: '<p>Répartissez l\'oxygène : 4 litres dans la grande cuve, 4 litres dans la moyenne.</p>' }),
    tableauC: () => modal('L\'écran du recycleur', '<div class="escStone">Fe · Au · Ag</div><p>« Code de redémarrage : le numéro de chacun. »</p>'),
    recycleur: () => S.recycleur ? modal('Le recycleur', ok('Le recycleur redémarre et recrache le cinquième rouage.')) : puzzle('recycleur', { title: 'Le recycleur', html: '<p>Six chiffres.</p>' }),
    machine5: () => {
      const all = ['rouage1', 'rouage2', 'rouage3', 'rouage4', 'rouage5'].every(k => has(k));
      if (!all) return modal('La machine', '<p>Cinq emplacements. Il faut les cinq rouages.</p>');
      return S.machine5 ? modal('La machine', ok('Les coordonnées sont verrouillées. Il ne reste qu\'à lancer la machine, ensemble.')) : puzzle('machine5', { title: 'La machine', html: `<p>Les cinq rouages s'emboîtent. L'écran affiche :</p><div class="escStone" style="font-size:18px">Latitude ① , ② ③ Nord<br>Longitude ④ , ⑤ Est</div><div class="rouages">${Object.keys(ROUAGES).map((k, i) => `<div><span class="mute">${'①②③④⑤'[i]}</span>${ROUAGES[k]()}</div>`).join('')}</div><p>« Où voulez-vous aller ? »</p>` });
    },
    cles: () => !S.machine5 ? modal('Le pupitre', '<p>La machine n\'a pas encore de destination.</p>') : turn('cles', 'Le pupitre de lancement', '<p>Deux leviers. Abaissez-les <b>en même temps</b> (à 3 secondes près).</p>'),
  }),
});
function roll() {
  const notes = [2, 4, 4, 5, 4, 3, 2, 1];
  let s = '<svg viewBox="0 0 300 170" style="width:100%;max-width:420px" role="img" aria-label="Cylindre perforé"><rect width="300" height="170" rx="10" fill="#c9a06a"/>';
  for (let r = 0; r < 7; r++) s += `<line x1="14" x2="286" y1="${150 - r * 20}" y2="${150 - r * 20}" stroke="#8a6a3a" stroke-width="1"/>`;
  notes.forEach((n, c) => s += `<rect x="${24 + c * 33}" y="${144 - n * 20}" width="18" height="12" rx="5" fill="#2a1a10"/>`);
  return s + '</svg>';
}
export const initChronos = series.init;
