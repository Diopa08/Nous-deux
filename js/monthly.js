import { st, esc } from './core.js?v=40';
import { createSeries, obj, base, shade, paper, lock } from './series.js?v=40';
import { points } from './season.js?v=40';

/* =========================================================
   L'escape du mois + événements spéciaux + salles secrètes.
   Calendrier préparé d'avance : chaque épisode s'ouvre à sa date.
   ========================================================= */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const fmtDay = s => { const [y, m, d] = s.split('-'); return `${+d === 1 ? '1er' : +d} ${MOIS[+m - 1]}${+y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const MORSE = { A: '.-', E: '.', M: '--', O: '---', R: '.-.', U: '..-' };
let actx;
function playMorse(word, unit = 150) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume?.(); let t = actx.currentTime + .2; const u = unit / 1000;
    for (const ch of word) { for (const s of MORSE[ch]) { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 700; const d = s === '.' ? u : 3 * u; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .005); g.gain.setValueAtTime(.25, t + d - .005); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + .01); t += d + u; } t += 2 * u; }
  } catch (e) { }
}
// date anniversaire du couple (Réglages, « ensemble depuis »)
function anniv() {
  const s = st.settings?.together; if (!s) return null;
  const [, m, d] = s.split('-'), t = today(), y = +t.slice(0, 4);
  let last = `${y}-${m}-${d}`; if (last > t) last = `${y - 1}-${m}-${d}`;
  const next = last === t ? t : `${+last.slice(0, 4) + 1}-${m}-${d}`;
  return { last, next };
}

/* petits éléments de décor cliquables */
const box = (id, label, x, y, w, h, fill, inner = '') => obj(id, label, `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="#00000066" stroke-width="3"/>${inner}`);
const note = (id, label, x, y, r = -5) => obj(id, label, paper(x, y, r));
const screen = (id, label, x, y, w, h, txt, c = '#9fd3f0') => obj(id, label, `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#14202c" stroke="#3a4a5a" stroke-width="3"/><text x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle" font-size="16" fill="${c}" font-family="monospace">${txt}</text>`);
const door = (id, label, x, open, c = '#6b4429') => obj(id, label, `<rect x="${x}" y="150" width="100" height="180" rx="4" fill="${open ? '#0b0b10' : c}" stroke="#2a1a10" stroke-width="4"/>${open ? '' : `<circle cx="${x + 82}" cy="245" r="5" fill="#d4a64a"/>`}`);
const win = (x, y, w, h, sky = '#24305f') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${sky}" stroke="#3a2a1a" stroke-width="6"/><line x1="${x + w / 2}" x2="${x + w / 2}" y1="${y}" y2="${y + h}" stroke="#3a2a1a" stroke-width="4"/>`;
const flake = (x, y, r) => `<g stroke="#fff" stroke-width="${r / 6}" stroke-linecap="round">${[0, 60, 120].map(a => `<line x1="${x - r * Math.cos(a * Math.PI / 180)}" y1="${y - r * Math.sin(a * Math.PI / 180)}" x2="${x + r * Math.cos(a * Math.PI / 180)}" y2="${y + r * Math.sin(a * Math.PI / 180)}"/>`).join('')}</g>`;

/* drapeaux du code international des signaux */
const FLAG = {
  H: '<rect width="30" height="40" fill="#fff"/><rect x="30" width="30" height="40" fill="#d32f2f"/>',
  E: '<rect width="60" height="20" fill="#1d3fa5"/><rect y="20" width="60" height="20" fill="#d32f2f"/>',
  L: '<rect width="60" height="40" fill="#141414"/><rect width="30" height="20" fill="#ffc93c"/><rect x="30" y="20" width="30" height="20" fill="#ffc93c"/>',
  I: '<rect width="60" height="40" fill="#ffc93c"/><circle cx="30" cy="20" r="11" fill="#141414"/>',
  C: '<rect width="60" height="40" fill="#1d3fa5"/><rect y="8" width="60" height="24" fill="#fff"/><rect y="16" width="60" height="8" fill="#d32f2f"/>',
};
const flags = w => `<div class="flags">${[...w].map(ch => `<svg viewBox="0 0 60 40" width="72" height="48" aria-hidden="true" style="border:1px solid #0003">${FLAG[ch]}</svg>`).join('')}</div>`;

const ITEMS = {};
const EPS = [
  { n: 1, badge: '12', from: '2026-12-01', title: 'Le chalet sous la neige', place: 'Les Alpes, décembre',
    intro: 'Une tempête de neige vous a bloqués dans un chalet de montagne. Le feu est éteint, la trappe de la cave est fermée, et il fait de plus en plus froid.',
    outro: 'Le chalet est réchauffé. Escape de décembre réussi !',
    rooms: [{ mode: 'together', name: 'Le chalet', places: [{ id: 'chalet', name: 'Le salon' }, { id: 'cave', name: 'La cave', req: 'trappe' }], need: ['cheminee', 'trappe', 'tonneau'] }] },
  { n: 2, badge: 'N', from: '2026-12-20', special: 'Noël', title: 'L\'atelier du Père Noël', place: 'Pôle Nord, 24 décembre',
    intro: 'Le 24 décembre, minuit approche. Les lutins sont en grève, et c\'est à vous deux de préparer la dernière tournée. L\'un dans l\'atelier des jouets, l\'autre au bureau des lettres.',
    outro: 'Le traîneau s\'envole. Joyeux Noël à vous deux !',
    rooms: [{ mode: 'split', a: 'L\'atelier des jouets', b: 'Le bureau des lettres', placesA: [{ id: 'atelierN', name: 'L\'atelier des jouets' }], placesB: [{ id: 'lettresN', name: 'Le bureau des lettres' }], need: ['jouet', 'sacs'] },
      { mode: 'together', name: 'Le traîneau', intro: 'Tout est prêt. Il ne reste qu\'à atteler les rennes, dans le bon ordre.', need: ['rennes'] }] },
  { n: 3, badge: 'A', anniversary: true, title: 'Notre jour', place: 'Chez vous deux',
    intro: 'Aujourd\'hui, c\'est votre anniversaire. Cet escape a été construit avec vos propres souvenirs : vous seuls pouvez le réussir.',
    outro: 'Joyeux anniversaire à vous deux.',
    rooms: [{ mode: 'together', name: 'Notre jour', places: [{ id: 'anniv', name: 'Notre salon' }], need: ['jours', 'chapitre', 'jetaime'] }] },
  { n: 4, badge: '1', from: '2027-01-01', title: 'Le phare', place: 'La côte bretonne, janvier',
    intro: 'Une nuit de tempête. Un bateau approche des rochers, et le phare est éteint. L\'un de vous est en haut, dans la lanterne ; l\'autre en bas, dans la salle des cartes.',
    outro: 'Le phare brille, le bateau est sauvé. Escape de janvier réussi !',
    rooms: [{ mode: 'split', a: 'La lanterne', b: 'La salle des cartes', placesA: [{ id: 'lanterne', name: 'La lanterne' }], placesB: [{ id: 'cartes', name: 'La salle des cartes' }], need: ['lentille', 'radio', 'maree'] }] },
  { n: 5, badge: '2', from: '2027-02-01', title: 'Le train de nuit', place: 'L\'Orient-Express, février',
    intro: 'Dans le wagon-restaurant d\'un train de nuit, une lettre anonyme a été glissée sous une tasse. Qui l\'a écrite ? Et pourquoi le contrôleur vous empêche-t-il de rejoindre vos couchettes ?',
    outro: 'Le mystère du train est résolu. Escape de février réussi !',
    rooms: [{ mode: 'together', name: 'Le train', places: [{ id: 'resto', name: 'Wagon-restaurant' }, { id: 'couchettes', name: 'Les couchettes', req: 'controleur' }], need: ['lettre', 'controleur', 'couchette'] }] },
  { n: 6, badge: 'V', from: '2027-02-07', special: 'Saint-Valentin', title: 'Les flèches de Cupidon', place: 'Un jardin, 14 février',
    intro: 'Cupidon a perdu son arc dans un jardin enchanté. Pour le lui rendre, il faut parler le langage des fleurs et jeter les bonnes pièces dans la fontaine.',
    outro: 'Cupidon retrouve son arc. Joyeuse Saint-Valentin !',
    rooms: [{ mode: 'split', a: 'La roseraie', b: 'La fontaine', placesA: [{ id: 'roseraie', name: 'La roseraie' }], placesB: [{ id: 'fontaine', name: 'La fontaine' }], need: ['bouquet', 'pieces'] },
      { mode: 'together', name: 'Le kiosque', intro: 'Vous voilà réunis sous le kiosque. L\'arc est là, retenu par deux rubans.', need: ['rubans'] }] },
  { n: 7, badge: '3', from: '2027-03-01', title: 'La serre', place: 'Un jardin botanique, mars',
    intro: 'Le printemps arrive, mais la serre se meurt. Il faut arroser juste, reconnaître les plantes par leur nom savant et compter comme la nature.',
    outro: 'La serre refleurit. Escape de mars réussi !',
    rooms: [{ mode: 'together', name: 'La serre', places: [{ id: 'serre', name: 'La serre' }, { id: 'laboB', name: 'Le laboratoire', req: 'arrosage' }], need: ['arrosage', 'latin', 'spirales'] }] },
  { n: 8, badge: '4', from: '2027-04-01', title: 'Le cirque', place: 'Sous le chapiteau, avril',
    intro: 'Ce soir, la grande représentation… mais le magicien a disparu. L\'un de vous est sur la piste, l\'autre dans les coulisses.',
    outro: 'Le spectacle peut commencer. Escape d\'avril réussi !',
    rooms: [{ mode: 'split', a: 'La piste', b: 'Les coulisses', placesA: [{ id: 'piste', name: 'La piste' }], placesB: [{ id: 'coulisses', name: 'Les coulisses' }], need: ['projecteurs', 'malle', 'billet'] }] },
  { n: 9, badge: '5', from: '2027-05-01', title: 'Le studio de radio', place: 'Une radio pirate, mai',
    intro: 'Une radio pirate émet un message d\'amour codé chaque nuit. Pour reprendre l\'antenne, il faut retrouver sa fréquence, comprendre ses bips et remettre sa playlist dans l\'ordre.',
    outro: 'Vous êtes à l\'antenne. Escape de mai réussi !',
    rooms: [{ mode: 'together', name: 'Le studio', places: [{ id: 'regie', name: 'La régie' }, { id: 'cabine', name: 'La cabine', req: 'frequence' }], need: ['frequence', 'bips', 'playlist'] }] },
  { n: 10, badge: '6', from: '2027-06-01', title: 'Le sous-marin', place: 'Sous l\'océan, juin',
    intro: 'Le sous-marin est coincé au fond. L\'un de vous est au poste de commande, l\'autre dans la salle des machines.',
    outro: 'Le sous-marin remonte à la surface. Escape de juin réussi !',
    rooms: [{ mode: 'split', a: 'Le poste de commande', b: 'La salle des machines', placesA: [{ id: 'commande', name: 'Le poste de commande' }], placesB: [{ id: 'machines', name: 'La salle des machines' }], need: ['periscope', 'vannes', 'profondeur'] }] },
  { n: 11, badge: '7', from: '2027-07-01', title: 'L\'île au trésor', place: 'Les Caraïbes, juillet',
    intro: 'Naufragés sur une île. Un vieux pirate y a caché un trésor, et sa carte est à moitié effacée.',
    outro: 'Le trésor est à vous. Escape de juillet réussi !',
    rooms: [{ mode: 'together', name: 'L\'île', places: [{ id: 'plage', name: 'La plage' }, { id: 'grotte', name: 'La grotte', req: 'pas' }], need: ['pas', 'polybe'] }] },
  { n: 12, badge: '8', from: '2027-08-01', title: 'Le musée de cire', place: 'Paris, août',
    intro: 'Enfermés la nuit dans un musée de cire. Les statues semblent vous regarder. L\'un dans la galerie, l\'autre dans l\'atelier du sculpteur.',
    outro: 'Vous sortez avant le lever du jour. Escape d\'août réussi !',
    rooms: [{ mode: 'split', a: 'La galerie', b: 'L\'atelier', placesA: [{ id: 'galerieC', name: 'La galerie des célébrités' }], placesB: [{ id: 'atelierC', name: 'L\'atelier du sculpteur' }], need: ['naissances', 'grevin', 'bougie'] }] },
  { n: 13, badge: '9', from: '2027-09-01', title: 'L\'observatoire', place: 'Une coupole en montagne, septembre',
    intro: 'Le télescope de l\'observatoire est déréglé, et l\'astronome a laissé des énigmes dans le ciel.',
    outro: 'Le ciel est à vous. Escape de septembre réussi !',
    rooms: [{ mode: 'together', name: 'L\'observatoire', places: [{ id: 'coupole', name: 'La coupole' }, { id: 'biblio', name: 'La bibliothèque' }], need: ['etoile', 'planetes', 'lunes'] }] },
  { n: 14, badge: '10', from: '2027-10-01', title: 'Le manoir hanté', place: 'Une nuit d\'octobre',
    intro: 'Halloween. Un fantôme hante le manoir et vous a séparés : l\'un au grenier, l\'autre dans la crypte.',
    outro: 'Le fantôme est apaisé. Escape d\'octobre réussi !',
    rooms: [{ mode: 'split', a: 'Le grenier', b: 'La crypte', placesA: [{ id: 'grenierH', name: 'Le grenier' }], placesB: [{ id: 'crypte', name: 'La crypte' }], need: ['fantome', 'bougies', 'portraits'] }] },
  { n: 15, badge: '11', from: '2027-11-01', title: 'Le casino', place: 'Monte-Carlo, novembre',
    intro: 'Un casino de luxe, et un coffre-fort qui ne s\'ouvre qu\'aux vrais joueurs. Les probabilités et les dés seront vos alliés.',
    outro: 'Le coffre est ouvert. Escape de novembre réussi !',
    rooms: [{ mode: 'together', name: 'Le casino', places: [{ id: 'jeux', name: 'La salle de jeux' }, { id: 'coffreC', name: 'Le coffre-fort', req: 'roulette' }], need: ['roulette', 'mains', 'des'] }] },
  { n: 16, badge: 'S1', bonus: 600, title: 'La salle secrète', place: 'Quelque part',
    intro: 'Vos cœurs ont ouvert une porte que personne d\'autre ne voit.',
    outro: 'Salle secrète résolue.',
    rooms: [{ mode: 'together', name: 'La salle secrète', places: [{ id: 'secret1', name: 'La salle secrète' }], need: ['sudoku', 'cles1', 'deux1'] }] },
  { n: 17, badge: 'S2', bonus: 1200, title: 'La salle des miroirs', place: 'De l\'autre côté',
    intro: 'Une seconde porte secrète. Ici, tout est à l\'envers.',
    outro: 'Vous avez traversé le miroir.',
    rooms: [{ mode: 'together', name: 'La salle des miroirs', places: [{ id: 'secret2', name: 'La salle des miroirs' }], need: ['miroirs', 'reflet', 'deux2'] }] },
];

const P = {
  cheminee: { type: 'seq', validate: true, keys: [['Été'], ['Hiver'], ['Automne'], ['Printemps']], ans: ['Hiver', 'Printemps', 'Été', 'Automne'], hints: ['Le poème dit de commencer par la saison où vous êtes.', 'Nous sommes en décembre. Ensuite, les saisons se suivent.', 'Hiver, printemps, été, automne.'] },
  trappe: { type: 'code', len: 3, ans: '257', hints: ['La fenêtre a des flocons de trois tailles.', 'Comptez-les : les grands, puis les moyens, puis les petits.', '2 grands, 5 moyens, 7 petits : 257.'] },
  tonneau: { type: 'text', ans: ['NEIGE'], hints: ['Le message de la cave est décalé dans l\'alphabet.', 'Le thermomètre indique de combien reculer chaque lettre.', 'Reculez de 3 : QHLJH devient NEIGE.'] },
  jouet: { type: 'wheels', alphas: [['Ours', 'Train', 'Poupée', 'Toupie'], ['Rouge', 'Vert', 'Bleu', 'Or'], ['Petit', 'Moyen', 'Grand']], labels: ['Jouet', 'Couleur', 'Taille'], ans: ['Ours', 'Rouge', 'Grand'], hints: ['La commande est dans une lettre, au bureau des lettres.', 'La lettre avec l\'étoile dorée est la bonne. Attention à l\'orthographe de l\'enfant.', 'Un ours, rouge, grand.'] },
  sacs: { type: 'code', len: 2, ans: '09', hints: ['La hotte attend le nombre de jouets prêts.', 'Les jouets prêts sont sur l\'étagère de l\'atelier.', '3 trains, 4 poupées, 2 ours : 09.'] },
  rennes: { type: 'seq', validate: true, keys: [['Blitzen'], ['Comet'], ['Cupid'], ['Dancer'], ['Dasher'], ['Donner'], ['Prancer'], ['Vixen']], ans: ['Dasher', 'Dancer', 'Prancer', 'Vixen', 'Comet', 'Cupid', 'Donner', 'Blitzen'], hints: ['L\'ordre vient d\'un célèbre poème américain de 1823.', 'Cherchez « A Visit from St. Nicholas » (ou « La nuit avant Noël »).', 'Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner, Blitzen.'] },
  jours: { type: 'text', ans: () => { const d0 = Date.parse(st.settings?.together || ''); if (!d0) return ['0']; const n = Math.floor((Date.now() - d0) / 864e5); return [n - 1, n, n + 1].map(String); }, hints: ['La date est dans Réglages, « Ensemble depuis ».', 'Comptez les jours entre cette date et aujourd\'hui.', 'Un calculateur de jours entre deux dates vous donnera la réponse exacte.'] },
  chapitre: { type: 'text', ans: () => [(st.rows.chapters || [])[0]?.title || 'NOUS'], hints: ['La réponse est dans votre livre.', 'C\'est le titre du tout premier chapitre.', 'Ouvrez l\'onglet Notre livre et lisez le titre du chapitre 1.'] },
  jetaime: { type: 'turn', hints: [] },
  lentille: { type: 'lights', start: [1, 3, 5, 7], hints: ['Chaque prisme allume ou éteint aussi ses voisins.', 'Essayez les quatre milieux des côtés.', 'Touchez le haut, la gauche, la droite et le bas (pas le centre).'] },
  radio: { type: 'text', ans: ['HELICE'], hints: ['Le bateau parle avec des drapeaux. Seule la lanterne les voit.', 'Cherchez le « code international des signaux » maritimes : chaque drapeau est une lettre.', 'H, E, L, I, C, E.'] },
  maree: { type: 'code', len: 4, ans: '1435', hints: ['La lanterne ne s\'allume qu\'à la marée haute du jour.', 'La table des marées est en haut ; la date du jour est sur le calendrier d\'en bas.', 'Le 12 janvier, pleine mer à 14 h 35 : 1435.'] },
  lettre: { type: 'text', ans: ['CHLOE'], hints: ['C\'est une petite grille de logique : passagers, boissons, places.', 'Placez d\'abord Bruno et le chocolat, puis essayez les deux places possibles pour Chloé.', 'Chloé buvait le café.'] },
  controleur: { type: 'code', len: 4, ans: '1427', hints: ['Les numéros du billet sont en chiffres romains.', 'XIV et XXVII.', '14 et 27 : 1427.'] },
  couchette: { type: 'word', len: 7, ans: 'ROMANCE', hints: ['Sept lettres brodées sur les oreillers.', 'Le mot a un rapport avec l\'amour… et avec ce train.', 'ROMANCE.'] },
  bouquet: { type: 'seq', validate: true, keys: [['Rouge', '#d32f2f'], ['Rose', '#f48fb1'], ['Jaune', '#fbc02d'], ['Blanche', '#bdbdbd'], ['Orange', '#fb8c00']], ans: ['Rouge', 'Jaune', 'Blanche'], hints: ['Le message de la fontaine parle le langage des fleurs.', 'Cherchez la signification des couleurs de roses.', 'Passion : rouge ; amitié : jaune ; pureté : blanche.'] },
  pieces: { type: 'set', opts: ['1 €', '2 €', '2 €', '5 €', '10 €', '20 €'], ans: [1, 2, 4], hints: ['Le vœu demande un total précis, avec un nombre précis de pièces.', '14 avec exactement trois pièces.', '10 + 2 + 2.'] },
  rubans: { type: 'turn', hints: [] },
  arrosage: { type: 'jugs', caps: [10, 7, 3], start: [10, 0, 0], goal: [5, 5, 0], hints: ['C\'est l\'énigme classique des trois cruches.', 'Utilisez la petite cuve comme mesure, encore et encore.', 'Une solution : 10→7, 7→3, 3→10, 7→3, 3→10, 7→3, 10→7, 7→3, 3→10.'] },
  latin: { type: 'pick', ans: 0, opts: ['Helianthus annuus', 'Rosa canina', 'Lavandula angustifolia', 'Bellis perennis'], wrong: 'Ce n\'est pas la bonne plante.', hints: ['Le carnet du botaniste parle de la fleur qui suit le soleil.', 'Cherchez le nom latin du tournesol.', 'Helianthus (helios = soleil, anthos = fleur).'] },
  spirales: { type: 'code', len: 2, ans: '55', hints: ['Les spirales du tournesol suivent une suite célèbre.', 'Chaque nombre est la somme des deux précédents : cherchez la suite de Fibonacci.', '21 + 34 = 55.'] },
  projecteurs: { type: 'seq', validate: true, keys: [['Lion'], ['Clown'], ['Jongleur'], ['Trapèze']], ans: ['Clown', 'Lion', 'Trapèze', 'Jongleur'], hints: ['Les projecteurs doivent suivre le programme du spectacle.', 'Le programme est affiché dans les coulisses.', 'Clown, lion, trapèze, jongleur.'] },
  malle: { type: 'code', len: 3, ans: '174', hints: ['Le carré du magicien est un carré magique.', 'Chaque ligne, colonne et diagonale fait 15.', 'Les cases vides, dans l\'ordre de lecture : 1, 7, 4.'] },
  billet: { type: 'text', ans: ['SECRET'], hints: ['C\'est une devinette.', 'On le garde mieux quand on n\'en parle à personne… et un magicien n\'en révèle jamais.', 'SECRET.'] },
  frequence: { type: 'code', len: 2, ans: '91', hints: ['La fréquence part de 88.', 'Ajoutez le nombre de vinyles rouges de la régie.', '88 + 3 = 91.'] },
  bips: { type: 'text', ans: ['AMOUR'], hints: ['Les bips sont du morse.', 'Cherchez l\'alphabet morse ; « plus lentement » aide.', 'AMOUR.'] },
  playlist: { type: 'seq', validate: true, keys: [['Je t\'aime… moi non plus'], ['La Vie en rose'], ['Ne me quitte pas'], ['L\'Hymne à l\'amour']], ans: ['La Vie en rose', 'L\'Hymne à l\'amour', 'Ne me quitte pas', 'Je t\'aime… moi non plus'], hints: ['La playlist va de la plus ancienne chanson à la plus récente.', 'Cherchez l\'année de sortie de chaque chanson.', 'La Vie en rose, L\'Hymne à l\'amour, Ne me quitte pas, Je t\'aime… moi non plus.'] },
  periscope: { type: 'pick', ans: 2, opts: ['Navire 1', 'Navire 2', 'Navire 3', 'Navire 4'], wrong: 'Ce n\'est pas le navire ami.', hints: ['Le carnet des signaux est dans la salle des machines.', 'Deux cheminées et un drapeau rayé.', 'Le navire 3.'] },
  vannes: { type: 'lights', start: [2, 4, 6], hints: ['Chaque vanne change aussi ses voisines.', 'Commencez par la diagonale.', 'Touchez le coin en haut à droite, le centre et le coin en bas à gauche.'] },
  profondeur: { type: 'code', len: 3, ans: '091', hints: ['Le profondimètre est en brasses ; la porte veut des mètres.', 'Cherchez combien mesure une brasse.', '50 brasses × 1,83 m ≈ 91 m : 091.'] },
  pas: { type: 'text', ans: ['D4'], hints: ['La carte est quadrillée : lettres en bas, chiffres sur le côté (1 en bas).', 'Partez du palmier et suivez chaque pas.', 'B2 → B6 → E6 → E4 → D4.'] },
  polybe: { type: 'text', ans: ['PERLE'], hints: ['Des paires de chiffres : chaque paire est une lettre.', 'Cherchez le « carré de Polybe » (5 × 5, I et J ensemble).', 'PERLE.'] },
  naissances: { type: 'seq', validate: true, keys: [['Einstein'], ['Marie Curie'], ['Mozart'], ['Napoléon']], ans: ['Mozart', 'Napoléon', 'Marie Curie', 'Einstein'], hints: ['Les statues doivent être rangées par date de naissance.', 'Cherchez l\'année de naissance de chacun.', 'Mozart (1756), Napoléon (1769), Marie Curie (1867), Einstein (1879).'] },
  grevin: { type: 'code', len: 4, ans: '1882', hints: ['L\'atelier demande l\'année d\'ouverture du musée.', 'C\'est le plus célèbre musée de cire de Paris : cherchez sa date d\'ouverture.', 'Le musée Grévin a ouvert en 1882.'] },
  bougie: { type: 'text', ans: ['BOUGIE', 'CHANDELLE'], hints: ['Une devinette de cire.', 'On l\'allume, elle pleure et rapetisse.', 'BOUGIE.'] },
  etoile: { type: 'pick', ans: 1, opts: ['Sirius', 'Régulus', 'Bételgeuse', 'Véga'], wrong: 'Le télescope ne vise pas la bonne étoile.', hints: ['L\'astronome veut l\'étoile la plus brillante d\'une constellation précise.', 'Cherchez l\'étoile principale (alpha) de la constellation du Lion.', 'Régulus.'] },
  planetes: { type: 'seq', validate: true, keys: [['Jupiter'], ['Mars'], ['Mercure'], ['Saturne'], ['Terre'], ['Vénus']], ans: ['Mercure', 'Vénus', 'Terre', 'Mars', 'Jupiter', 'Saturne'], hints: ['Les planètes doivent être alignées par distance au Soleil.', 'La plus proche du Soleil d\'abord.', 'Mercure, Vénus, Terre, Mars, Jupiter, Saturne.'] },
  lunes: { type: 'code', len: 5, ans: '21969', hints: ['Deux réponses collées : un nombre de lunes, puis une année.', 'Combien Mars a-t-elle de lunes ? En quelle année l\'homme a-t-il marché sur la Lune ?', '2 et 1969 : 21969.'] },
  fantome: { type: 'text', ans: ['FANTOME'], hints: ['La bougie clignote : courts et longs.', 'C\'est du morse, écrit en éclats de lumière.', 'FANTOME.'] },
  bougies: { type: 'code', len: 4, ans: '1374', hints: ['Les bougies portent des chiffres romains.', 'Le grenier dit dans quel ordre les lire.', 'XIII, VII, IV : 1374.'] },
  portraits: { type: 'pick', ans: 3, opts: ['Le baron', 'La comtesse', 'Le colonel', 'La cantatrice'], wrong: 'Ce portrait reste immobile.', hints: ['Le journal de la crypte décrit le fantôme.', 'Ni le baron ni le personnage à la cape, et il porte une bague.', 'La cantatrice.'] },
  roulette: { type: 'code', len: 3, ans: '666', hints: ['Le croupier veut la somme de tous les numéros de la roulette.', 'Une roulette européenne va de 0 à 36.', '0 + 1 + … + 36 = 666.'] },
  mains: { type: 'seq', validate: true, keys: [['Full'], ['Paire'], ['Quinte'], ['Carré'], ['Brelan'], ['Couleur'], ['Double paire']], ans: ['Paire', 'Double paire', 'Brelan', 'Quinte', 'Couleur', 'Full', 'Carré'], hints: ['Rangez les mains du poker de la plus faible à la plus forte.', 'Cherchez la hiérarchie des mains au poker.', 'Paire, double paire, brelan, quinte, couleur, full, carré.'] },
  des: { type: 'code', len: 2, ans: '11', hints: ['Il faut le total des faces cachées, celles posées sur la table.', 'Sur un dé, deux faces opposées font toujours 7.', '5 + 4 + 2 = 11.'] },
  sudoku: { type: 'wheels', alphas: Array(4).fill(['1', '2', '3', '4']), labels: ['a', 'b', 'c', 'd'], ans: ['2', '1', '3', '4'], hints: ['C\'est un sudoku de 4 × 4.', 'Chaque ligne, colonne et carré de 2 × 2 contient 1, 2, 3 et 4.', '2, 1, 3, 4.'] },
  cles1: { type: 'text', ans: ['PIANO'], hints: ['Une devinette.', 'Il a des touches… et des clés de sol.', 'PIANO.'] },
  deux1: { type: 'turn', hints: [] },
  miroirs: { type: 'lights', size: 4, start: [3, 5, 10, 12], hints: ['Chaque miroir change aussi ses voisins.', 'Allumez une ligne grâce à la ligne du dessous (méthode « light chasing »).', 'Commencez par les quatre miroirs qui forment une diagonale.'] },
  reflet: { type: 'text', ans: ['JETAIME'], hints: ['La phrase est écrite à l\'envers.', 'Lisez-la de droite à gauche.', 'JE T\'AIME.'] },
  deux2: { type: 'turn', hints: [] },
};

const SCENES = {
  chalet: m => base('#5a3a2a', '#2e1c14', '#4a3020') + win(520, 50, 220, 160, '#9fb4cc') + `
    ${obj('fenetre', 'La fenêtre givrée', `<rect x="520" y="50" width="220" height="160" fill="#ffffff22"/>${[[560, 90, 18], [690, 160, 18], [600, 80, 11], [650, 110, 11], [700, 80, 11], [560, 170, 11], [630, 180, 11], [585, 130, 6], [620, 140, 6], [670, 140, 6], [710, 120, 6], [540, 120, 6], [655, 70, 6], [720, 190, 6]].map(([x, y, r]) => flake(x, y, r)).join('')}`)}
    ${obj('cheminee', 'La cheminée', `<rect x="60" y="130" width="220" height="200" fill="#7a6a5a" stroke="#2a1a10" stroke-width="4"/><path d="M100 330v-90a70 60 0 0 1 140 0v90z" fill="#140c06"/>${m.solved.cheminee ? '<path d="M140 330q-10-40 30-70q0 30 20 40q10-20 6-34q24 30 4 64z" fill="#ff8a3c"/>' : '<rect x="120" y="300" width="100" height="16" rx="6" fill="#6b4429"/>'}`)}
    ${note('poeme', 'Le poème sur la cheminée', 300, 140, 4)}
    ${obj('trappe', 'La trappe', `<rect x="330" y="360" width="160" height="60" fill="#5b3a24" stroke="#2a1a10" stroke-width="3"/>${m.solved.trappe ? '<rect x="340" y="368" width="140" height="44" fill="#0b0b10"/>' : lock(410, 376)}`)}` + shade,
  cave: m => base('#3a3530', '#1e1b18', '#2a2420') + `
    ${obj('tonneau', 'Le tonneau', `<ellipse cx="200" cy="280" rx="80" ry="70" fill="#6b4429" stroke="#2a1a10" stroke-width="4"/><text x="200" y="290" text-anchor="middle" font-size="26" font-family="Georgia,serif" fill="#f3e6c4">QHLJH</text>`)}
    ${obj('thermo', 'Le thermomètre', `<rect x="520" y="80" width="30" height="180" rx="15" fill="#e9e9e9" stroke="#3a3a3a" stroke-width="3"/><circle cx="535" cy="270" r="22" fill="#d32f2f"/><rect x="528" y="190" width="14" height="80" fill="#d32f2f"/>`)}` + shade,
  atelierN: m => base('#7a2034', '#3a1018', '#5b3a24') + `
    ${obj('jouet', 'La machine à jouets', `<rect x="420" y="120" width="300" height="210" rx="12" fill="#2a6a5a" stroke="#141414" stroke-width="4"/>${[0, 1, 2].map(i => `<circle cx="${490 + i * 80}" cy="200" r="26" fill="#ffc93c" stroke="#141414" stroke-width="3"/>`).join('')}<rect x="470" y="260" width="200" height="40" fill="#141414"/>`)}
    ${obj('etagere', 'L\'étagère des jouets prêts', `<rect x="60" y="100" width="300" height="12" fill="#6b4429"/><rect x="60" y="200" width="300" height="12" fill="#6b4429"/>${[80, 140, 200].map(x => `<rect x="${x}" y="70" width="44" height="28" fill="#d32f2f"/><circle cx="${x + 10}" cy="100" r="6" fill="#141414"/><circle cx="${x + 34}" cy="100" r="6" fill="#141414"/>`).join('')}${[80, 130, 180, 230].map(x => `<circle cx="${x + 10}" cy="160" r="10" fill="#f3c9a8"/><path d="M${x} 200l10-30 10 30z" fill="#b56cff"/>`).join('')}${[280, 320].map(x => `<circle cx="${x}" cy="80" r="16" fill="#a8743a"/><circle cx="${x}" cy="62" r="9" fill="#a8743a"/>`).join('')}`)}` + shade,
  lettresN: m => base('#24304f', '#14182a', '#5b3a24') + `
    ${obj('lettres', 'Les lettres d\'enfants', `<rect x="100" y="250" width="400" height="18" fill="#6b4429"/>${[0, 1, 2, 3].map(i => `<g transform="rotate(${i * 7 - 10} ${170 + i * 90} 230)"><rect x="${140 + i * 90}" y="200" width="70" height="50" fill="#f3e6c4" stroke="#8a7a5a"/></g>`).join('')}<polygon points="420,195 425,207 438,207 428,215 432,228 420,220 408,228 412,215 402,207 415,207" fill="#ffc93c"/>`)}
    ${obj('sacs', 'La hotte', `<path d="M600 330q-40-120 60-160q100 40 60 160z" fill="#d32f2f" stroke="#141414" stroke-width="3"/><rect x="630" y="230" width="60" height="30" rx="4" fill="#ffc93c"/>`)}` + shade,
  traineau: m => base('#0b1030', '#24305f', '#e9eef4') + `
    ${obj('rennes', 'Les rennes', `<path d="M120 330q60-70 200-40l40 40z" fill="#d32f2f" stroke="#ffc93c" stroke-width="4"/>${[0, 1, 2, 3].map(i => `<ellipse cx="${440 + i * 90}" cy="300" rx="34" ry="18" fill="#8a5a3a"/><circle cx="${470 + i * 90}" cy="276" r="12" fill="#8a5a3a"/><path d="M${468 + i * 90} 264l-6-16m10 16 6-16" stroke="#5b3a24" stroke-width="3"/>`).join('')}`)}
    ${note('poemeN', 'Un vieux poème', 60, 120, -6)}` + shade,
  anniv: m => base('#7a2034', '#3a1018', '#5b3a24') + `
    ${obj('jours', 'Le calendrier', `<rect x="80" y="90" width="160" height="180" fill="#f3e6c4" stroke="#8a6a24" stroke-width="3"/><rect x="80" y="90" width="160" height="36" fill="#d32f2f"/>`)}
    ${obj('chapitre', 'Le livre ouvert', `<path d="M330 300l90-20 90 20v-110l-90-20-90 20z" fill="#f6eedb" stroke="#8a6a24" stroke-width="3"/><line x1="420" y1="170" x2="420" y2="280" stroke="#8a6a24" stroke-width="3"/>`)}
    ${obj('jetaime', 'Les deux bougies', `<rect x="590" y="220" width="24" height="90" fill="#f3e6c4"/><rect x="660" y="220" width="24" height="90" fill="#f3e6c4"/><ellipse cx="602" cy="210" rx="7" ry="13" fill="#ffc93c"/><ellipse cx="672" cy="210" rx="7" ry="13" fill="#ffc93c"/>`)}` + shade,
  lanterne: m => base('#24305f', '#0b1030', '#4a4a4a') + `
    ${obj('lentille', 'La lentille du phare', `<circle cx="400" cy="200" r="100" fill="${m.solved.lentille ? '#ffe08a' : '#3a4a5a'}" stroke="#d4a64a" stroke-width="8"/>${[0, 1, 2].map(i => `<line x1="${330 + i * 70}" y1="110" x2="${330 + i * 70}" y2="290" stroke="#d4a64a" stroke-width="3"/>`).join('')}`)}
    ${obj('bateau', 'Le bateau au loin', `<path d="M600 300h140l-20 20h-100z" fill="#5b3a24"/><line x1="670" y1="300" x2="670" y2="220" stroke="#5b3a24" stroke-width="4"/>${['#fff', '#1d3fa5', '#141414', '#ffc93c', '#1d3fa5', '#1d3fa5'].map((c, i) => `<rect x="675" y="${222 + i * 12}" width="16" height="10" fill="${c}"/>`).join('')}`)}
    ${obj('maree', 'La table des marées', paper(80, 270, -4))}` + shade,
  cartes: m => base('#5b4a33', '#2a2014', '#4a3020') + `
    ${obj('radio', 'La radio', `<rect x="90" y="220" width="200" height="110" rx="8" fill="#3a3e48" stroke="#141414" stroke-width="3"/><circle cx="150" cy="275" r="26" fill="#141414"/><rect x="200" y="250" width="70" height="20" fill="#9fd3f0"/>`)}
    ${obj('calendrierP', 'Le calendrier', `<rect x="380" y="80" width="120" height="140" fill="#f3e6c4" stroke="#8a6a24" stroke-width="3"/><rect x="380" y="80" width="120" height="30" fill="#1d3fa5"/>`)}
    ${obj('livreSignaux', 'Le livre des signaux', `<rect x="560" y="260" width="160" height="70" fill="#6b4429"/><rect x="580" y="240" width="120" height="26" fill="#1d3fa5"/>`)}` + shade,
  resto: m => base('#5a2a2a', '#2a1414', '#3a2a20') + `
    ${obj('passagers', 'Les passagers', [0, 1, 2].map(i => `<rect x="${120 + i * 200}" y="230" width="140" height="16" fill="#f3eee4"/><circle cx="${190 + i * 200}" cy="170" r="22" fill="#c99a72"/><path d="M${160 + i * 200} 240c4-30 14-45 30-45s26 15 30 45z" fill="${['#24304f', '#2a6a5a', '#7a2034'][i]}"/><text x="${190 + i * 200}" y="270" text-anchor="middle" font-size="16" fill="#f3e6c4">${i + 1}</text>`).join(''))}
    ${note('carnetT', 'Le carnet du serveur', 40, 300, -8)}
    ${obj('lettre', 'La lettre anonyme', paper(560, 300, 6))}
    ${obj('controleur', 'Le contrôleur', `<rect x="700" y="150" width="70" height="180" fill="#24304f"/><circle cx="735" cy="130" r="24" fill="#c99a72"/><rect x="712" y="104" width="46" height="12" fill="#141414"/>`)}` + shade,
  couchettes: m => base('#3a2a4a', '#1e1428', '#3a2a20') + `
    ${obj('couchette', 'Les oreillers brodés', [0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${60 + i * 100}" y="260" width="80" height="40" rx="12" fill="#f3eee4" stroke="#8a7a5a"/><text x="${100 + i * 100}" y="288" text-anchor="middle" font-size="20" font-family="Georgia,serif" fill="#7a2034">${'CENAMOR'[i]}</text>`).join(''))}` + shade,
  roseraie: m => base('#7ab36a', '#3a6a3a', '#5a4a2a') + `
    ${obj('bouquet', 'Les rosiers', ['#d32f2f', '#f48fb1', '#fbc02d', '#f3f3f3', '#fb8c00'].map((c, i) => `<line x1="${110 + i * 140}" x2="${110 + i * 140}" y1="330" y2="230" stroke="#2a5a2a" stroke-width="6"/><circle cx="${110 + i * 140}" cy="220" r="22" fill="${c}" stroke="#00000044"/>`).join(''))}
    ${note('carnetF', 'Le carnet du jardinier', 40, 60, -4)}` + shade,
  fontaine: m => base('#9fc3d6', '#6a8aa8', '#a89878') + `
    ${obj('pieces', 'La fontaine', `<ellipse cx="400" cy="330" rx="220" ry="50" fill="#4f9fd6" stroke="#8a8a8a" stroke-width="8"/><rect x="380" y="160" width="40" height="170" fill="#c9c9c9"/><path d="M400 160q-40-40-60 20M400 160q40-40 60 20" stroke="#9fd3f0" stroke-width="5" fill="none"/>`)}
    ${obj('voeu', 'La plaque du vœu', `<rect x="60" y="120" width="200" height="90" fill="#d4a64a" stroke="#6b4429" stroke-width="3"/>`)}
    ${obj('messageF', 'Le message de Cupidon', paper(600, 120, 6))}` + shade,
  kiosque: m => base('#f8c8d4', '#c88a9a', '#a87a6a') + `
    ${obj('rubans', 'L\'arc et ses rubans', `<path d="M300 300q100-200 200 0" stroke="#d4a64a" stroke-width="10" fill="none"/><line x1="300" y1="300" x2="500" y2="300" stroke="#f3e6c4" stroke-width="3"/><path d="M290 300l-20 30M510 300l20 30" stroke="#d32f2f" stroke-width="8"/>`)}` + shade,
  serre: m => base('#cfe8d0', '#8ab88c', '#7a6a4a') + `
    ${obj('arrosage', 'Les cuves d\'eau', [[100, 140], [200, 100], [290, 60]].map(([x, h]) => `<rect x="${x}" y="${330 - h * 1.4}" width="70" height="${h * 1.4}" rx="10" fill="#9fc3d6" stroke="#3a5a3a" stroke-width="4"/>`).join(''))}
    ${obj('plantes', 'Les plantes étiquetées', [0, 1, 2, 3].map(i => `<rect x="${420 + i * 90}" y="280" width="60" height="50" fill="#a8743a"/><path d="M${450 + i * 90} 280q-20-60 0-90q20 30 0 90" fill="#2a8a3a"/><rect x="${432 + i * 90}" y="296" width="36" height="14" fill="#f3e6c4"/>`).join(''))}
    ${obj('latin', 'Le tuyau d\'arrosage', '<path d="M420 120q100-50 200 0t140 40" stroke="#2a9d8f" stroke-width="10" fill="none"/>')}` + shade,
  laboB: m => base('#e6eef2', '#c6d4dc', '#9aa6ae') + `
    ${obj('tournesol', 'Le tournesol coupé', `<circle cx="250" cy="200" r="90" fill="#fbc02d"/><circle cx="250" cy="200" r="60" fill="#6b4429"/>${Array.from({ length: 40 }, (_, i) => `<circle cx="${250 + Math.sqrt(i) * 9 * Math.cos(i * 2.4)}" cy="${200 + Math.sqrt(i) * 9 * Math.sin(i * 2.4)}" r="2.5" fill="#3a2a1a"/>`).join('')}`)}
    ${note('carnetB', 'Le carnet du botaniste', 480, 120, 5)}
    ${obj('spirales', 'Le cadenas de la vitrine', `<rect x="520" y="260" width="180" height="70" fill="#3a4a5a" stroke="#141414" stroke-width="3"/>${m.solved.spirales ? '' : lock(610, 280)}`)}` + shade,
  piste: m => base('#7a2034', '#3a1018', '#c9a06a', '<path d="M0 0L400 120L800 0" fill="#ffc93c22"/>') + `
    ${obj('projecteurs', 'Les projecteurs', [0, 1, 2, 3].map(i => `<path d="M${120 + i * 180} 40l-30 50h60z" fill="#3a3a3a"/><circle cx="${120 + i * 180}" cy="90" r="12" fill="#ffc93c"/>`).join(''))}
    ${obj('billet', 'La billetterie', `<rect x="600" y="200" width="150" height="130" fill="#d32f2f" stroke="#141414" stroke-width="3"/><rect x="620" y="220" width="110" height="40" fill="#ffc93c"/>`)}
    <ellipse cx="320" cy="380" rx="260" ry="50" fill="#a8743a" stroke="#d32f2f" stroke-width="8"/>` + shade,
  coulisses: m => base('#3a2a2a', '#1e1414', '#3a2a20') + `
    ${obj('programme', 'Le programme', paper(80, 100, -4))}
    ${obj('malle', 'La malle du magicien', `<rect x="300" y="250" width="220" height="80" rx="6" fill="#24304f" stroke="#d4a64a" stroke-width="3"/>${m.solved.malle ? '' : lock(410, 272)}`)}
    ${obj('carreM', 'Le carré du magicien', `<rect x="560" y="80" width="150" height="150" fill="#141414" stroke="#d4a64a" stroke-width="3"/>${[0, 1, 2].map(i => `<line x1="${560 + (i + 1) * 50}" x2="${560 + (i + 1) * 50}" y1="80" y2="230" stroke="#d4a64a"/><line y1="${80 + (i + 1) * 50}" y2="${80 + (i + 1) * 50}" x1="560" x2="710" stroke="#d4a64a"/>`).join('')}`)}` + shade,
  regie: m => base('#2a2a3a', '#14141e', '#2a2a2a') + `
    ${obj('vinyles', 'Les vinyles', ['#141414', '#d32f2f', '#141414', '#d32f2f', '#1d3fa5', '#d32f2f', '#141414'].map((c, i) => `<circle cx="${90 + i * 60}" cy="140" r="26" fill="${c}" stroke="#555" stroke-width="2"/><circle cx="${90 + i * 60}" cy="140" r="6" fill="#ffc93c"/>`).join(''))}
    ${obj('frequence', 'Le tuner', `<rect x="300" y="250" width="240" height="80" rx="8" fill="#3a3e48" stroke="#141414" stroke-width="3"/><rect x="320" y="270" width="140" height="30" fill="#14202c"/><text x="390" y="292" text-anchor="middle" font-size="18" fill="#9fd3f0" font-family="monospace">88.0</text>`)}
    ${note('postitR', 'Le post-it', 600, 240, 6)}` + shade,
  cabine: m => base('#3a2a4a', '#1e1428', '#2a2a2a') + `
    ${obj('bips', 'Le micro qui bipe', `<rect x="140" y="150" width="40" height="80" rx="20" fill="#8a8a8a"/><line x1="160" y1="230" x2="160" y2="330" stroke="#555" stroke-width="6"/>`)}
    ${obj('playlist', 'La platine', `<rect x="420" y="250" width="240" height="80" fill="#3a2a20"/><circle cx="500" cy="240" r="40" fill="#141414"/><circle cx="500" cy="240" r="10" fill="#d32f2f"/>`)}` + shade,
  commande: m => base('#3a4a5a', '#1a2430', '#2a2e38') + `
    ${obj('periscope', 'Le périscope', `<rect x="380" y="40" width="40" height="200" fill="#5a6a7a"/><rect x="360" y="230" width="80" height="40" rx="8" fill="#3a4a5a"/>`)}
    ${obj('profondeur', 'La porte étanche', `<circle cx="650" cy="230" r="80" fill="#4a5a6a" stroke="#141414" stroke-width="6"/><circle cx="650" cy="230" r="20" fill="#d4a64a"/>`)}
    ${obj('jauge', 'Le profondimètre', `<circle cx="150" cy="200" r="60" fill="#e9e9e9" stroke="#141414" stroke-width="5"/><line x1="150" y1="200" x2="190" y2="170" stroke="#d32f2f" stroke-width="4"/>`)}` + shade,
  machines: m => base('#4a3a2a', '#2a2014', '#2a2a2a') + `
    ${obj('vannes', 'Les vannes', [0, 1, 2].map(i => `<circle cx="${200 + i * 150}" cy="200" r="40" fill="none" stroke="#d32f2f" stroke-width="10"/>`).join(''))}
    ${obj('carnetS', 'Le carnet des signaux', paper(600, 280, 5))}` + shade,
  plage: m => base('#9fd3f0', '#4fa8d6', '#f2d8a0', '<rect y="250" width="800" height="80" fill="#2a8ac8"/>') + `
    ${obj('pas', 'La carte au trésor', paper(320, 330, -6))}
    <path d="M120 330q10-120 30-180" stroke="#6b4429" stroke-width="12" fill="none"/><path d="M150 150q-50-10-80 20M150 150q50-20 80 10M150 150q0-40 30-60" stroke="#2a8a3a" stroke-width="10" fill="none"/>
    ${obj('bouteille', 'La bouteille à la mer', `<rect x="600" y="360" width="60" height="20" rx="8" fill="#5f9a5a" transform="rotate(-20 630 370)"/>`)}` + shade,
  grotte: m => base('#2a2420', '#14100c', '#2a2420') + `
    ${obj('polybe', 'Le coffre du pirate', `<rect x="300" y="260" width="200" height="80" rx="6" fill="#6b4429" stroke="#d4a64a" stroke-width="3"/>${m.solved.polybe ? '' : lock(400, 282)}`)}
    ${obj('paroi', 'La paroi gravée', `<rect x="120" y="80" width="560" height="110" fill="#4a4038"/><text x="400" y="145" text-anchor="middle" font-size="26" font-family="Georgia,serif" fill="#d4a64a">35 15 42 31 15</text>`)}` + shade,
  galerieC: m => base('#5a2a3a', '#2a141c', '#3a2a20') + `
    ${obj('naissances', 'Les quatre statues', [0, 1, 2, 3].map(i => `<rect x="${110 + i * 170}" y="300" width="80" height="30" fill="#8a8a8a"/><circle cx="${150 + i * 170}" cy="160" r="24" fill="#e0c9a8"/><path d="M${115 + i * 170} 300c4-60 18-110 35-110s31 50 35 110z" fill="${['#24304f', '#7a2034', '#2a2a2a', '#5b3a24'][i]}"/>`).join(''))}
    ${obj('etiquettes', 'Les étiquettes', paper(320, 350, 3))}` + shade,
  atelierC: m => base('#6b5a4a', '#3a3026', '#4a3a2a') + `
    ${obj('grevin', 'Le cadenas de l\'atelier', `<rect x="520" y="200" width="200" height="130" fill="#4a4e58" stroke="#141414" stroke-width="3"/>${m.solved.grevin ? '' : lock(620, 250)}`)}
    ${obj('bougie', 'La devinette sur l\'établi', paper(120, 280, -5))}
    ${obj('cire', 'Les pains de cire', [0, 1, 2].map(i => `<rect x="${300 + i * 60}" y="290" width="50" height="40" fill="#f3e6c4" stroke="#8a7a5a"/>`).join(''))}` + shade,
  coupole: m => base('#0b1030', '#24305f', '#2a2a3a', `${Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 800}" cy="${(i * 53) % 200}" r="${i % 5 ? 1 : 2}" fill="#fff"/>`).join('')}`) + `
    ${obj('etoile', 'Le télescope', `<rect x="330" y="160" width="220" height="44" rx="12" transform="rotate(-25 440 182)" fill="#b8863a" stroke="#141414" stroke-width="3"/><line x1="420" y1="210" x2="380" y2="330" stroke="#5b4a33" stroke-width="6"/><line x1="440" y1="210" x2="480" y2="330" stroke="#5b4a33" stroke-width="6"/>`)}
    ${obj('planetes', 'Le planétarium', [0, 1, 2, 3, 4, 5].map(i => `<circle cx="${80 + i * 40}" cy="300" r="${[6, 9, 10, 8, 18, 15][i]}" fill="${['#9a9a9a', '#e9c46a', '#4f7cff', '#d84315', '#d4a373', '#e9d8a6'][i]}"/>`).join(''))}` + shade,
  biblio: m => base('#4a3426', '#2a1c14', '#3a2a20') + `
    ${obj('lunes', 'Le coffret de l\'astronome', `<rect x="300" y="260" width="200" height="70" fill="#24304f" stroke="#d4a64a" stroke-width="3"/>${m.solved.lunes ? '' : lock(400, 280)}`)}
    ${obj('journalA', 'Le journal de l\'astronome', paper(560, 260, 5))}` + shade,
  grenierH: m => base('#3a3026', '#1e1814', '#3a2a20') + `
    ${obj('fantome', 'La bougie qui clignote', `<rect x="380" y="220" width="30" height="100" fill="#f3e6c4"/><ellipse cx="395" cy="205" rx="9" ry="16" fill="#ffc93c"/>`)}
    ${obj('noteG', 'Le mot griffonné', paper(120, 240, -6))}
    ${obj('portraits', 'Les quatre portraits', [0, 1, 2, 3].map(i => `<rect x="${500 + (i % 2) * 120}" y="${60 + Math.floor(i / 2) * 120}" width="100" height="100" fill="#d4a64a"/><rect x="${508 + (i % 2) * 120}" y="${68 + Math.floor(i / 2) * 120}" width="84" height="84" fill="#3b2f4a"/>`).join(''))}` + shade,
  crypte: m => base('#2a2a30', '#14141a', '#2a2a30') + `
    ${obj('bougies', 'Le cercueil aux bougies', `<path d="M300 330l20-80h160l20 80z" fill="#3a2a20" stroke="#141414" stroke-width="3"/>${['XIII', 'IV', 'VII'].map((n, i) => `<rect x="${320 + i * 60}" y="200" width="20" height="50" fill="#f3e6c4"/><text x="${330 + i * 60}" y="190" text-anchor="middle" font-size="14" fill="#f3e6c4" font-family="Georgia,serif">${n}</text>`).join('')}`)}
    ${obj('journalC', 'Le journal du gardien', paper(560, 260, 5))}` + shade,
  jeux: m => base('#2a5a3a', '#14301e', '#5a2a2a') + `
    ${obj('roulette', 'La roulette', `<circle cx="220" cy="240" r="100" fill="#141414" stroke="#d4a64a" stroke-width="8"/>${Array.from({ length: 18 }, (_, i) => `<line x1="220" y1="240" x2="${220 + 92 * Math.cos(i * .349)}" y2="${240 + 92 * Math.sin(i * .349)}" stroke="${i % 2 ? '#d32f2f' : '#3a3a3a'}" stroke-width="10"/>`).join('')}<circle cx="220" cy="240" r="30" fill="#d4a64a"/>`)}
    ${obj('mains', 'La table de poker', `<ellipse cx="560" cy="280" rx="180" ry="60" fill="#2a8a4a" stroke="#6b4429" stroke-width="10"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${490 + i * 30}" y="262" width="24" height="34" rx="3" fill="#fff" stroke="#141414"/>`).join('')}`)}` + shade,
  coffreC: m => base('#3a3a4a', '#1e1e2a', '#2a2a2a') + `
    ${obj('des', 'Le coffre et les trois dés', `<rect x="460" y="120" width="220" height="210" fill="#4a4e58" stroke="#d4a64a" stroke-width="4"/><circle cx="570" cy="220" r="40" fill="#2a2e38" stroke="#d4a64a" stroke-width="3"/>${[[150, 2], [230, 3], [310, 5]].map(([x, n]) => `<rect x="${x}" y="280" width="50" height="50" rx="8" fill="#fff" stroke="#141414" stroke-width="2"/><text x="${x + 25}" y="314" text-anchor="middle" font-size="24" font-weight="700" fill="#141414">${n}</text>`).join('')}`)}` + shade,
  secret1: m => base('#1a1a1a', '#000', '#141414') + `
    ${obj('sudoku', 'La grille au mur', `<rect x="300" y="60" width="200" height="200" fill="#f3e6c4" stroke="#d4a64a" stroke-width="4"/><line x1="400" y1="60" x2="400" y2="260" stroke="#141414" stroke-width="3"/><line x1="300" y1="160" x2="500" y2="160" stroke="#141414" stroke-width="3"/>`)}
    ${obj('cles1', 'Le coffret', `<rect x="120" y="280" width="140" height="50" fill="#6b4429"/>${m.solved.cles1 ? '' : lock(190, 292)}`)}
    ${obj('deux1', 'Les deux boutons', '<circle cx="600" cy="300" r="20" fill="#d32f2f"/><circle cx="680" cy="300" r="20" fill="#d32f2f"/>')}` + shade,
  secret2: m => base('#9fc3d6', '#6a8aa8', '#c9d4dc') + `
    ${obj('miroirs', 'Les seize miroirs', Array.from({ length: 16 }, (_, i) => `<rect x="${240 + (i % 4) * 82}" y="${40 + Math.floor(i / 4) * 64}" width="70" height="54" rx="6" fill="${m.solved.miroirs ? '#ffffff' : '#9fb4cc'}" stroke="#d4a64a" stroke-width="3"/>`).join(''))}
    ${obj('reflet', 'L\'inscription inversée', '<rect x="60" y="350" width="260" height="50" fill="#e9eef4" stroke="#8a8a8a"/><text x="190" y="384" text-anchor="middle" font-size="22" font-family="Georgia,serif" fill="#24304f">EMIA\'T EJ</text>')}
    ${obj('deux2', 'Les deux poignées', '<rect x="560" y="340" width="30" height="70" rx="10" fill="#d4a64a"/><rect x="640" y="340" width="30" height="70" rx="10" fill="#d4a64a"/>')}` + shade,
};
const ROOMSCENE = { '2.1': 'traineau', '6.1': 'kiosque' };
const OWNER = { jouet: 'a', sacs: 'b', lentille: 'a', radio: 'b', maree: 'a', bouquet: 'a', pieces: 'b', projecteurs: 'a', malle: 'b', billet: 'a', periscope: 'a', vannes: 'b', profondeur: 'a', naissances: 'a', grevin: 'b', bougie: 'b', fantome: 'a', bougies: 'b', portraits: 'a' };

const series = createSeries({
  id: 'mensuel', KEY: 'mensuel', REC: 'mensrec', NOTE: 'mensnote', ITEMS, EPS, P, SCENES, ROOMSCENE, OWNER,
  hard: true, penalty: 5 * 60e3, lockMs: 3 * 60e3, mystery: true,
  title: 'L\'escape du mois',
  intro: 'Un nouvel escape s\'ouvre le 1er de chaque mois, et des épisodes spéciaux arrivent pour Noël, la Saint-Valentin et votre anniversaire. Des salles secrètes s\'ouvrent avec vos cœurs. Trois erreurs bloquent une énigme trois minutes.',
  gate: (e, d) => {
    const t = today();
    if (e.bonus) { const pts = points(); return pts >= e.bonus ? { open: true } : { open: false, note: `S'ouvre à ${e.bonus} cœurs (vous en avez ${pts})`, lockLabel: 'Secret' }; }
    if (e.anniversary) { const a = anniv(); if (!a) return { open: false, note: 'Indiquez votre date « Ensemble depuis » dans Réglages', lockLabel: 'Bientôt' }; return a.last >= '2026-12-01' ? { open: true, note: 'Anniversaire' } : { open: false, note: `S'ouvre le ${fmtDay(a.next)}`, lockLabel: 'Bientôt' }; }
    if (e.from > t) return { open: false, note: `S'ouvre le ${fmtDay(e.from)}`, lockLabel: 'Bientôt', hidden: e.from > addDays(t, 45) };
    return { open: true, note: e.special || '' };
  },
  objects: ({ S, has, modal, puzzle, ok, paper, turn }) => ({
    // Décembre
    fenetre: () => modal('La fenêtre givrée', '<p>Des flocons collés au carreau, de trois tailles différentes.</p>'),
    poeme: () => modal('Le poème', paper('« Les bûches portent les saisons. Brûle-les dans l\'ordre du temps, en commençant par celle où tu es. »')),
    cheminee: () => S.cheminee ? modal('La cheminée', ok('Le feu crépite. Sous la dernière bûche, un mot : « La trappe compte les flocons : les grands, puis les moyens, puis les petits. »')) : puzzle('cheminee', { title: 'Les bûches', html: '<p>Quatre bûches, chacune gravée d\'une saison.</p>' }),
    trappe: () => !S.cheminee ? modal('La trappe', '<p>Trop froid pour réfléchir. Allumez d\'abord le feu.</p>') : S.trappe ? modal('La trappe', ok('La trappe s\'ouvre sur la cave.')) : puzzle('trappe', { title: 'La trappe', html: '<p>Trois chiffres.</p>' }),
    tonneau: () => S.tonneau ? modal('Le tonneau', ok('Le tonneau s\'ouvre : du bois sec et une vieille couverture. Vous êtes sauvés.')) : puzzle('tonneau', { title: 'Le tonneau', html: '<div class="escStone">QHLJH</div><p>« Dis le mot, et je m\'ouvrirai. »</p>' }),
    thermo: () => modal('Le thermomètre', '<div class="escStone">−3 °C</div><p>Sous le thermomètre : « Quand il fait froid, les lettres reculent. »</p>'),
    // Noël
    etagere: () => modal('L\'étagère', '<p>Les jouets prêts à partir sont alignés sur l\'étagère.</p>'),
    jouet: () => S.jouet ? modal('La machine', ok('La machine fabrique le dernier jouet de la nuit.')) : puzzle('jouet', { title: 'La machine à jouets', html: '<p>Réglez la machine pour fabriquer le cadeau commandé.</p>' }),
    lettres: () => modal('Les lettres', paper('1. « Une poupée bleue s\'il te plaît. »<br>2. « Un train vert, le plus petit possible. »<br>3. <b>(étoile dorée)</b> « Cher Père Noël, je voudrais un nours tout rouje, grand comme papa. »<br>4. « Une toupie en or. »')),
    sacs: () => S.sacs ? modal('La hotte', ok('La hotte est prête.')) : puzzle('sacs', { title: 'La hotte', html: '<p>« Combien de jouets prêts ? » Deux chiffres.</p>' }),
    poemeN: () => modal('Un vieux poème', '<p>Une page arrachée d\'un livre anglais de 1823. On n\'y lit plus qu\'une phrase : « …and he whistled, and shouted, and called them by name… »</p>'),
    rennes: () => S.rennes ? modal('Les rennes', ok('Le traîneau décolle dans la nuit.')) : puzzle('rennes', { title: 'Atteler les rennes', html: '<p>Huit rennes, dans l\'ordre où le Père Noël les appelle.</p>' }),
    // Anniversaire
    jours: () => S.jours ? modal('Le calendrier', ok('Exact. Chaque jour compte.')) : puzzle('jours', { title: 'Le calendrier', html: '<p>« Depuis combien de jours êtes-vous ensemble ? »</p>' }),
    chapitre: () => S.chapitre ? modal('Le livre', ok('Tout a commencé là.')) : puzzle('chapitre', { title: 'Le livre ouvert', html: '<p>« Comment s\'appelle le premier chapitre de votre histoire ? »</p>' }),
    jetaime: () => (!S.jours || !S.chapitre) ? modal('Les deux bougies', '<p>Elles attendent que vous ayez répondu au calendrier et au livre.</p>') : turn('jetaime', 'Les deux bougies', '<p>Soufflez-les <b>en même temps</b>, et dites-vous je t\'aime.</p>'),
    // Janvier
    lentille: () => S.lentille ? modal('La lentille', ok('Tous les prismes sont alignés.')) : puzzle('lentille', { title: 'La lentille', html: '<p>Alignez tous les prismes.</p>' }),
    bateau: () => modal('Le bateau', `<p>Il hisse des drapeaux, de haut en bas :</p>${flags('HELICE')}`),
    maree: () => modal('La table des marées', '<table class="sagaBoard light"><tr><td>10 janvier</td><td>12:58</td></tr><tr><td>11 janvier</td><td>13:47</td></tr><tr><td>12 janvier</td><td>14:35</td></tr><tr><td>13 janvier</td><td>15:21</td></tr></table>', el => { const b = document.createElement('button'); b.className = 'escTry'; b.textContent = S.maree ? 'Lanterne allumée' : 'Allumer la lanterne'; b.disabled = !!S.maree; b.onclick = () => puzzle('maree', { title: 'Allumer la lanterne', html: '<p>« Seulement à l\'heure de la pleine mer du jour. » Quatre chiffres.</p>' }); el.append(b); }),
    radio: () => S.radio ? modal('La radio', ok('Le bateau répond : il a vu le phare.')) : puzzle('radio', { title: 'La radio', html: '<p>« Répétez le mot du bateau. »</p>' }),
    calendrierP: () => modal('Le calendrier', '<p>La page du jour : <b>mardi 12 janvier</b>.</p>'),
    livreSignaux: () => modal('Le livre des signaux', '<p>Les pages des drapeaux ont été arrachées. Il ne reste que la couverture : « Code international des signaux ».</p>'),
    // Février
    passagers: () => modal('Les passagers', '<p>Trois passagers à la table : places 1, 2 et 3.</p>'),
    carnetT: () => modal('Le carnet du serveur', paper('Alice, Bruno, Chloé. Un thé, un café, un chocolat.<br>– Bruno est à la place 2.<br>– Le chocolat est servi à la place 3.<br>– Le thé est juste à côté de Chloé.<br>– Alice ne boit jamais de café.')),
    lettre: () => S.lettre ? modal('La lettre', ok('Chloé rougit : « Elle était pour le contrôleur… »')) : puzzle('lettre', { title: 'La lettre anonyme', html: '<p>Elle était sous la tasse de café. Qui l\'a écrite ?</p>' }),
    controleur: () => !S.lettre ? modal('Le contrôleur', '<p>« Personne ne passe tant qu\'on ne sait pas qui a écrit cette lettre. »</p>') : S.controleur ? modal('Le contrôleur', ok('« Bonne nuit, messieurs-dames. »')) : puzzle('controleur', { title: 'Le contrôleur', html: '<p>« Votre billet : voiture XIV, place XXVII. Le code de la porte ? »</p>' }),
    couchette: () => S.couchette ? modal('Les oreillers', ok('Vous pouvez enfin dormir.')) : puzzle('couchette', { title: 'Les oreillers brodés', html: '<p>Sept lettres brodées, dans le désordre : C E N A M O R.</p>' }),
    // Saint-Valentin
    carnetF: () => modal('Le carnet du jardinier', '<p>« Ici, chaque rosier a sa couleur. » Le reste du carnet est illisible.</p>'),
    bouquet: () => S.bouquet ? modal('Le bouquet', ok('Le bouquet est parfait.')) : puzzle('bouquet', { title: 'Le bouquet', html: '<p>Cueillez les roses, dans l\'ordre demandé.</p>' }),
    messageF: () => modal('Le message de Cupidon', paper('« Offre-moi d\'abord la fleur de la passion, puis celle de l\'amitié, et enfin celle de la pureté. »')),
    voeu: () => modal('La plaque du vœu', paper('« Pour faire un vœu : trois pièces, pas une de plus, pour le jour des amoureux. »')),
    pieces: () => S.pieces ? modal('La fontaine', ok('L\'eau se met à briller.')) : puzzle('pieces', { title: 'La fontaine', html: '<p>Quelles pièces jeter ?</p>' }),
    rubans: () => turn('rubans', 'Les rubans', '<p>Tirez chacun sur un ruban <b>en même temps</b>.</p>'),
    // Mars
    arrosage: () => S.arrosage ? modal('Les cuves', ok('Les deux bacs ont exactement la même eau. La porte du laboratoire s\'ouvre.')) : puzzle('arrosage', { title: 'Les cuves', html: '<p>Répartissez l\'eau : 5 litres dans la grande cuve, 5 dans la moyenne.</p>' }),
    plantes: () => modal('Les plantes', '<p>Quatre plantes, quatre étiquettes en latin : Helianthus annuus, Rosa canina, Lavandula angustifolia, Bellis perennis.</p>'),
    latin: () => S.latin ? modal('Le tuyau', ok('La bonne plante boit enfin.')) : puzzle('latin', { title: 'Quelle plante arroser ?', html: '<p>Le carnet parle de « la fleur qui suit le soleil ».</p>' }),
    tournesol: () => modal('Le tournesol', '<p>Les graines forment des spirales. On en compte 21 dans un sens, 34 dans l\'autre… et une troisième série, plus large.</p>'),
    carnetB: () => modal('Le carnet du botaniste', paper('« La nature compte : 1, 1, 2, 3, 5, 8, 13, 21, 34… La vitrine s\'ouvre avec le nombre suivant. »')),
    spirales: () => S.spirales ? modal('La vitrine', ok('La vitrine s\'ouvre sur une graine dorée.')) : puzzle('spirales', { title: 'La vitrine', html: '<p>Deux chiffres.</p>' }),
    // Avril
    projecteurs: () => S.projecteurs ? modal('Les projecteurs', ok('La piste s\'illumine.')) : puzzle('projecteurs', { title: 'Les projecteurs', html: '<p>Éclairez les numéros dans l\'ordre du spectacle.</p>' }),
    billet: () => S.billet ? modal('La billetterie', ok('La caisse s\'ouvre.')) : puzzle('billet', { title: 'La billetterie', html: paper('« Je suis ce qu\'un magicien ne révèle jamais. On me garde mieux quand on n\'en parle à personne. »') }),
    programme: () => modal('Le programme', paper('Ce soir :<br>1. le clown<br>2. le lion<br>3. le trapèze<br>4. le jongleur')),
    carreM: () => modal('Le carré du magicien', '<table class="sagaBoard light magic"><tr><td>8</td><td>?</td><td>6</td></tr><tr><td>3</td><td>5</td><td>?</td></tr><tr><td>?</td><td>9</td><td>2</td></tr></table>'),
    malle: () => S.malle ? modal('La malle', ok('Le magicien sort de la malle, ravi : « Bravo ! »')) : puzzle('malle', { title: 'La malle du magicien', html: '<p>« Mes cases vides, dans l\'ordre. »</p>' }),
    // Mai
    vinyles: () => modal('Les vinyles', '<p>Une pile de disques de couleurs.</p>'),
    postitR: () => modal('Le post-it', paper('« Notre fréquence : 88, plus autant que de disques rouges. »')),
    frequence: () => S.frequence ? modal('Le tuner', ok('La radio capte l\'émission. La cabine s\'ouvre.')) : puzzle('frequence', { title: 'Le tuner', html: '<p>Deux chiffres.</p>' }),
    bips: () => S.bips ? modal('Le micro', ok('Le message d\'amour est déchiffré.')) : puzzle('bips', { title: 'Le micro qui bipe', html: '<p>Le micro diffuse un message.</p><div class="row" style="justify-content:center"><button type="button" data-play>Écouter</button><button type="button" class="ghost" data-slow>Plus lentement</button></div>', bind: el => { el.querySelector('[data-play]').onclick = () => playMorse('AMOUR', 150); el.querySelector('[data-slow]').onclick = () => playMorse('AMOUR', 280); } }),
    playlist: () => S.playlist ? modal('La platine', ok('La playlist est prête.')) : puzzle('playlist', { title: 'La playlist', html: '<p>« De la plus ancienne à la plus récente. »</p>' }),
    // Juin
    periscope: () => S.periscope ? modal('Le périscope', ok('Le navire ami vous répond.')) : puzzle('periscope', { title: 'Le périscope', html: '<div class="ships">' + [[1, 0], [2, 0], [2, 1], [3, 1]].map(([c, s], i) => `<div><svg viewBox="0 0 120 60" width="120"><path d="M10 45h100l-12 12H22z" fill="#3a4a5a"/>${Array.from({ length: c }, (_, k) => `<rect x="${40 + k * 18}" y="22" width="10" height="23" fill="#2a2e38"/>`).join('')}${s ? '<rect x="80" y="8" width="20" height="12" fill="#fff"/><rect x="80" y="12" width="20" height="4" fill="#d32f2f"/>' : '<rect x="80" y="8" width="20" height="12" fill="#d32f2f"/>'}<line x1="80" y1="8" x2="80" y2="45" stroke="#2a2e38" stroke-width="2"/></svg><span>Navire ${i + 1}</span></div>`).join('') + '</div><p>Lequel est le navire ami ?</p>' }),
    jauge: () => modal('Le profondimètre', '<div class="escStone">50 brasses</div>'),
    profondeur: () => S.profondeur ? modal('La porte étanche', ok('La porte s\'ouvre : la remontée commence.')) : puzzle('profondeur', { title: 'La porte étanche', html: '<p>« Profondeur actuelle, en mètres, arrondie. » Trois chiffres.</p>' }),
    vannes: () => S.vannes ? modal('Les vannes', ok('La pression est rétablie.')) : puzzle('vannes', { title: 'Les vannes', html: '<p>Ouvrez toutes les vannes.</p>' }),
    carnetS: () => modal('Le carnet des signaux', paper('« Notre navire ami a deux cheminées et un pavillon rayé. »')),
    // Juillet
    pas: () => S.pas ? modal('La carte', ok('Vous creusez en D4 : une clé rouillée. Elle ouvre la grotte.')) : puzzle('pas', { title: 'La carte au trésor', html: `${islandMap()}<p class="escPaper">« Depuis le palmier : 4 pas au nord, 3 à l'est, 2 au sud, 1 à l'ouest. »</p><p>Où creuser ?</p>` }),
    bouteille: () => modal('La bouteille', paper('« Le pirate écrivait ses secrets en chiffres, deux par lettre, dans un carré de 5 sur 5. »')),
    paroi: () => modal('La paroi', '<div class="escStone">35 15 42 31 15</div>'),
    polybe: () => S.polybe ? modal('Le coffre', ok('Le coffre déborde de perles et de pièces d\'or.')) : puzzle('polybe', { title: 'Le coffre du pirate', html: '<p>« Dis le nom de mon trésor. »</p>' }),
    // Août
    naissances: () => S.naissances ? modal('Les statues', ok('Les statues sont rangées. Une porte s\'entrouvre.')) : puzzle('naissances', { title: 'Les quatre statues', html: '<p>« Remettez-nous dans l\'ordre où nous sommes nés. »</p>' }),
    etiquettes: () => modal('Les étiquettes', '<p>Einstein, Marie Curie, Mozart, Napoléon. Aucune date.</p>'),
    grevin: () => S.grevin ? modal('Le cadenas', ok('L\'atelier est ouvert.')) : puzzle('grevin', { title: 'Le cadenas de l\'atelier', html: '<p>« L\'année où ce musée a ouvert ses portes. »</p>' }),
    bougie: () => S.bougie ? modal('La devinette', ok('Bien vu.')) : puzzle('bougie', { title: 'La devinette', html: paper('« Je suis faite de cire. On m\'allume, je pleure, et plus je vis, plus je rapetisse. »') }),
    cire: () => modal('La cire', '<p>Des pains de cire, prêts à être fondus.</p>'),
    // Septembre
    etoile: () => S.etoile ? modal('Le télescope', ok('Le télescope est pointé.')) : puzzle('etoile', { title: 'Le télescope', html: '<p>« Vise l\'étoile la plus brillante du Lion. »</p>' }),
    planetes: () => S.planetes ? modal('Le planétarium', ok('Les planètes tournent dans l\'ordre.')) : puzzle('planetes', { title: 'Le planétarium', html: '<p>« Remettez les planètes à leur place, en partant du Soleil. »</p>' }),
    journalA: () => modal('Le journal de l\'astronome', paper('« Mon coffret s\'ouvre avec les lunes de la planète rouge, suivies de l\'année du premier pas sur la nôtre. »')),
    lunes: () => S.lunes ? modal('Le coffret', ok('Dans le coffret, une carte du ciel signée de l\'astronome.')) : puzzle('lunes', { title: 'Le coffret', html: '<p>Cinq chiffres.</p>' }),
    // Octobre
    fantome: () => S.fantome ? modal('La bougie', ok('La flamme s\'apaise.')) : puzzle('fantome', { title: 'La bougie qui clignote', html: '<p>La flamme s\'allume et s\'éteint :</p><div class="escStone mono">..-. .- -. - --- -- .</div><p>Qui est là ?</p>' }),
    noteG: () => modal('Le mot griffonné', paper('« Les bougies du cercueil se lisent de la plus haute à la plus basse. Elles sont dans la crypte. »')),
    portraits: () => S.portraits ? modal('Les portraits', ok('La cantatrice vous sourit, puis s\'efface.')) : puzzle('portraits', { title: 'Les quatre portraits', html: '<p>Le baron (cape noire), la comtesse (cape rouge, bague), le colonel (uniforme), la cantatrice (robe, bague).</p><p>Lequel est le fantôme ?</p>' }),
    bougies: () => S.bougies ? modal('Le cercueil', ok('Le couvercle grince et s\'ouvre.')) : puzzle('bougies', { title: 'Le cercueil', html: '<p>Trois bougies : XIII (la plus haute), VII (moyenne), IV (la plus basse).</p><p>Quatre chiffres.</p>' }),
    journalC: () => modal('Le journal du gardien', paper('« Le fantôme ? Ce n\'est ni le baron, ni quelqu\'un qui porte une cape. Il a toujours une bague au doigt. »')),
    // Novembre
    roulette: () => S.roulette ? modal('La roulette', ok('Le croupier vous tend la clé du coffre-fort.')) : puzzle('roulette', { title: 'La roulette', html: '<p>Le croupier : « Le code de ma salle ? La somme de tous les numéros de ma roue. »</p>' }),
    mains: () => S.mains ? modal('La table de poker', ok('Le donneur hoche la tête.')) : puzzle('mains', { title: 'La table de poker', html: '<p>« Rangez les mains de la plus faible à la plus forte. »</p>' }),
    des: () => S.des ? modal('Le coffre-fort', ok('Le coffre-fort s\'ouvre : un jeton d\'or. Escape réussi.')) : puzzle('des', { title: 'Le coffre-fort', html: '<p>Trois dés posés sur la table montrent 2, 3 et 5. « Le total des faces que vous ne voyez pas, posées sur la table. »</p>' }),
    // Salles secrètes
    sudoku: () => S.sudoku ? modal('La grille', ok('La grille est complète.')) : puzzle('sudoku', { title: 'La grille', html: '<table class="sagaBoard light magic"><tr><td>1</td><td>a</td><td>3</td><td>4</td></tr><tr><td>3</td><td>4</td><td>b</td><td>2</td></tr><tr><td>2</td><td>1</td><td>4</td><td>c</td></tr><tr><td>d</td><td>3</td><td>2</td><td>1</td></tr></table>' }),
    cles1: () => S.cles1 ? modal('Le coffret', ok('Ouvert.')) : puzzle('cles1', { title: 'Le coffret', html: paper('« J\'ai des clés, mais je n\'ouvre aucune porte. J\'ai des touches, mais je ne suis pas un clavier. »') }),
    deux1: () => turn('deux1', 'Les deux boutons', '<p>Appuyez <b>en même temps</b>.</p>'),
    miroirs: () => S.miroirs ? modal('Les miroirs', ok('Tous les miroirs brillent.')) : puzzle('miroirs', { title: 'Les seize miroirs', html: '<p>Faites briller tous les miroirs.</p>' }),
    reflet: () => S.reflet ? modal('L\'inscription', ok('Vous aussi.')) : puzzle('reflet', { title: 'L\'inscription', html: '<div class="escStone">EMIA\'T EJ</div>' }),
    deux2: () => turn('deux2', 'Les deux poignées', '<p>Tirez <b>en même temps</b>.</p>'),
  }),
});
function addDays(s, n) { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function islandMap() {
  const L = 'ABCDEFGH'; let s = '<svg viewBox="0 0 300 300" style="width:100%;max-width:300px" role="img" aria-label="Carte quadrillée"><rect width="300" height="300" fill="#f2d8a0"/>';
  for (let i = 0; i < 8; i++) { s += `<text x="${45 + i * 32}" y="292" text-anchor="middle" font-size="14" fill="#5b3a24">${L[i]}</text><text x="14" y="${262 - i * 32}" text-anchor="middle" font-size="14" fill="#5b3a24">${i + 1}</text>`; }
  for (let i = 0; i <= 8; i++) s += `<line x1="${29 + i * 32}" x2="${29 + i * 32}" y1="10" y2="266" stroke="#8a6a3a55"/><line y1="${10 + i * 32}" y2="${10 + i * 32}" x1="29" x2="285" stroke="#8a6a3a55"/>`;
  s += '<circle cx="77" cy="234" r="9" fill="#2a8a3a"/><text x="77" y="222" text-anchor="middle" font-size="11" fill="#2a5a2a">palmier</text>';
  return s + '</svg>';
}
export const initMensuel = series.init;
export const mensuel = series;
