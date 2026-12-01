import { esc } from './core.js?v=36';
import { createSeries, obj, base, shade, paper, lock } from './series.js?v=36';

/* =========================================================
   Série 2 : « L'affaire du Cœur de Ouidah » — enquête policière
   7 épisodes. Chaque épisode donne un indice sur le voleur ;
   à la fin, on le reconnaît parmi six suspects.
   ========================================================= */
const ITEMS = {
  lampe: { name: 'Lampe UV', ep: 1 },
  badge: { name: 'Badge du laboratoire', ep: 2 },
  carnet: { name: 'Carnet de Marc', ep: 3 },
  moulage: { name: 'Moulage d\'empreinte', ep: 4 },
  usb: { name: 'Clé USB', ep: 5 },
};

const EPS = [
  { n: 1, title: 'Le musée', place: 'Cotonou, la nuit du vol', frag: 'Le voleur est gaucher.',
    intro: 'Cette nuit, le Cœur de Ouidah, un diamant bleu, a disparu du musée. Vous êtes les deux enquêteurs chargés de l\'affaire. L\'un de vous examine la salle du diamant, l\'autre file au poste de sécurité.',
    outro: 'Sur la vidéo, le voleur tape le code de la vitrine de la main gauche. Premier indice : il est gaucher.',
    rooms: [{ mode: 'split', a: 'La salle du diamant', b: 'Le poste de sécurité', need: ['video', 'vitrine'] }] },
  { n: 2, title: 'Le commissariat', place: 'Le lendemain matin', frag: 'Le voleur ne porte pas de lunettes.',
    intro: 'Trois témoins attendent au commissariat. L\'un d\'eux ment. Et le dossier du vol est enfermé dans le casier du commissaire.',
    outro: 'Le témoin menteur avoue : il a vu le voleur de près, sans lunettes.',
    rooms: [{ mode: 'together', name: 'La salle d\'interrogatoire', need: ['temoins', 'casier', 'ordi'] }] },
  { n: 3, title: 'L\'appartement', place: 'Chez Marc, le livreur', frag: 'Le voleur porte un chapeau.',
    intro: 'Marc, le livreur du musée, a disparu. Vous fouillez son appartement : l\'un dans le salon, l\'autre dans le bureau.',
    outro: 'Un ticket de pressing : « chapeau en feutre, à récupérer ». Le voleur portait un chapeau.',
    rooms: [{ mode: 'split', a: 'Le salon', b: 'Le bureau', need: ['coffreM', 'tiroir'] }] },
  { n: 4, title: 'La filature', place: 'Le marché de nuit', frag: 'Le voleur chausse du 42.',
    intro: 'Grâce au carnet de Marc, vous savez où le voleur doit retrouver un acheteur. Il faut le suivre dans les ruelles du marché de nuit, sans le perdre.',
    outro: 'Il vous a échappé, mais il a laissé une empreinte de chaussure : pointure 42.',
    rooms: [{ mode: 'together', name: 'Les ruelles du marché', need: ['plan', 'porte'] }] },
  { n: 5, title: 'Le laboratoire', place: 'La police scientifique', frag: 'Le voleur travaille au musée.',
    intro: 'Direction le laboratoire, avec le moulage de l\'empreinte. Il faudra un badge pour entrer.',
    outro: 'Les empreintes correspondent à la fiche d\'un employé du musée.',
    rooms: [{ mode: 'together', name: 'Le laboratoire', need: ['fioles', 'microscope', 'empreintes'] }] },
  { n: 6, title: 'Le port', place: 'Le port de Cotonou', frag: 'Le voleur travaille de nuit.',
    intro: 'Le diamant doit quitter le pays ce soir, dans un conteneur. L\'un de vous est sur les quais, l\'autre à la capitainerie.',
    outro: 'Dans le conteneur, une fiche de pointage : le voleur a quitté son poste de nuit pour venir ici.',
    rooms: [{ mode: 'split', a: 'Les quais', b: 'La capitainerie', need: ['conteneur', 'grue'] }] },
  { n: 7, title: 'La confrontation', place: 'Le bureau du commissaire', frag: '',
    intro: 'Les six suspects sont réunis. Avec vos six indices, vous pouvez désigner le voleur. Puis il faudra récupérer le diamant.',
    outro: 'Affaire résolue ! Le Cœur de Ouidah retrouve sa vitrine.',
    rooms: [{ mode: 'together', name: 'Le bureau du commissaire', need: ['suspects', 'usb', 'menottes'] }] },
];

const P = {
  video: { type: 'code', ans: '2247', len: 4, hints: ['L\'ordinateur demande l\'heure exacte de la coupure d\'alarme.', 'Le boîtier d\'alarme est dans la salle du diamant.', '22 h 47 : 2247.'] },
  vitrine: { type: 'seq', ans: ['Bleu', 'Bleu', 'Rouge', 'Vert'], keys: [['Rouge', '#e63946'], ['Vert', '#2a9d8f'], ['Bleu', '#4f7cff'], ['Jaune', '#ffc93c']], reward: { item: 'lampe' }, hints: ['Le voleur a ouvert le compartiment caché avec un code de couleurs.', 'La vidéo du poste de sécurité montre les touches qu\'il a pressées.', 'Bleu, bleu, rouge, vert.'] },
  temoins: { type: 'pick', ans: 2, wrong: 'Ce témoin dit la vérité.', opts: ['Témoin 1, Ada', 'Témoin 2, Bruno', 'Témoin 3, Céline'], hints: ['Deux témoignages se contredisent.', 'Le ticket de caisse sur la table prouve que l\'un des deux était bien au café.', 'Ada était au café avec Céline : c\'est Céline qui ment.'] },
  casier: { type: 'code', ans: '1804', len: 4, reward: { item: 'badge' }, hints: ['Le casier s\'ouvre avec une date.', 'Le tableau blanc indique la date du vol.', 'Le 18 avril : 1804.'] },
  ordi: { type: 'word', ans: 'RIKO', len: 4, hints: ['Le mot de passe est une affaire personnelle du commissaire.', 'Le commissaire a écrit : « le nom de mon chien ». Regardez la photo sur le bureau.', 'RIKO.'] },
  coffreM: { type: 'code', ans: '2019', len: 4, reward: { item: 'carnet' }, hints: ['Le coffre du salon s\'ouvre avec une année.', 'Le message à l\'encre invisible est dans le bureau ; il faut la lampe UV.', 'L\'année de naissance du chat Minou : 2019.'] },
  tiroir: { type: 'word', ans: 'OMBRE', len: 5, hints: ['Le tiroir attend un mot de cinq lettres.', 'Le post-it du bureau parle du disque sur la platine du salon.', 'OMBRE.'] },
  plan: { type: 'seq', ans: ['Tout droit', 'Gauche', 'Gauche', 'Droite'], keys: [['Gauche'], ['Tout droit'], ['Droite']], hints: ['Le chemin du rendez-vous est dans le carnet de Marc.', 'Ouvrez le carnet d\'enquête : le carnet de Marc décrit l\'itinéraire.', 'Tout droit, gauche, gauche, droite.'] },
  porte: { type: 'pick', ans: 1, wrong: 'Pas de traces ici…', opts: ['Porte 1', 'Porte 2', 'Porte 3', 'Porte 4'], reward: { item: 'moulage' }, hints: ['Lisez les remarques du marchand de beignets.', 'La porte bleue est condamnée, et le voleur cherchait une porte éclairée.', 'Les fenêtres allumées sont au-dessus des portes 2 et 4. La 4 est bleue : porte 2.'] },
  fioles: { type: 'seq', ans: ['Bleu', 'Jaune', 'Rouge'], keys: [['Rouge', '#e63946'], ['Bleu', '#4f7cff'], ['Jaune', '#ffc93c'], ['Vert', '#2a9d8f']], hints: ['Le protocole est affiché au mur.', 'Couleur du ciel, puis du soleil, puis de la tache.', 'Bleu, jaune, rouge.'] },
  microscope: { type: 'word', ans: 'FEUTRE', len: 6, hints: ['Sous le microscope, des lettres sont mélangées.', 'C\'est la matière d\'un chapeau.', 'FEUTRE.'] },
  empreintes: { type: 'pick', ans: 2, wrong: 'Ce n\'est pas la même empreinte.', opts: ['Fiche A : arc simple', 'Fiche B : spirale', 'Fiche C : boucle et deux deltas', 'Fiche D : boucle et un delta'], reward: { item: 'usb' }, hints: ['Comparez avec le moulage trouvé au marché.', 'La description du moulage est dans le carnet d\'enquête.', 'Boucle et deux deltas : fiche C.'] },
  conteneur: { type: 'pick', ans: 3, wrong: 'Rien d\'intéressant dans celui-là.', opts: ['Conteneur rouge', 'Conteneur bleu', 'Conteneur jaune', 'Conteneur vert', 'Conteneur gris'], hints: ['Il faut savoir quel conteneur part pour Lyon.', 'Le registre de la capitainerie l\'indique.', 'Le conteneur pour Lyon est le vert.'] },
  grue: { type: 'code', ans: '703', len: 3, hints: ['Le pupitre demande le numéro de la grue à arrêter.', 'Le numéro est peint sur la grue, visible depuis les quais.', 'Grue 703.'] },
  suspects: { type: 'pick', ans: 0, wrong: 'Un de vos indices ne colle pas avec cette personne.', opts: [], hints: ['Prenez vos six indices un par un et éliminez les suspects.', 'Gaucher, sans lunettes, avec un chapeau : il n\'en reste que deux.', 'Pointure 42 : c\'est Paul, le gardien de nuit.'] },
  usb: { type: 'word', ans: 'OUIDAH', len: 6, hints: ['La clé USB du laboratoire est protégée par un mot de passe.', 'Le mot de passe est le nom du diamant, sans « Cœur de ».', 'OUIDAH.'] },
  menottes: { type: 'turn', hints: [] },
};
// les suspects : chaque indice en élimine
const SUSPECTS = [
  ['Paul', 'gardien de nuit', 'gaucher', 'sans lunettes', 'chapeau', '42'],
  ['Inès', 'conservatrice', 'gauchère', 'lunettes', 'sans chapeau', '38'],
  ['Marc', 'livreur', 'gaucher', 'sans lunettes', 'chapeau', '44'],
  ['Sika', 'photographe', 'droitière', 'sans lunettes', 'chapeau', '42'],
  ['Hervé', 'collectionneur', 'gaucher', 'sans lunettes', 'sans chapeau', '42'],
  ['Clara', 'guide du musée', 'droitière', 'lunettes', 'chapeau', '39'],
];
P.suspects.opts = SUSPECTS.map(s => `<b>${s[0]}</b>, ${s[1]} · ${s[2]}, ${s[3]}, ${s[4]}, pointure ${s[5]}`);
const OWNER = { video: 'b', vitrine: 'a', coffreM: 'a', tiroir: 'b', conteneur: 'a', grue: 'b' };

/* ---------- décors ---------- */
const SCENES = {
  salle: m => base('#2a2a3a', '#14141e', '#3a3a44') + `
    <rect x="300" y="40" width="200" height="16" fill="#ffffff22"/><path d="M330 56l-40 260h220l-40-260z" fill="#ffffff08"/>
    ${obj('vitrine', 'La vitrine vide', `<rect x="320" y="200" width="160" height="120" fill="#5a5a6a" stroke="#1a1a24" stroke-width="3"/><rect x="330" y="120" width="140" height="82" fill="#9fc3d633" stroke="#c9ccd6" stroke-width="3"/><rect x="380" y="258" width="40" height="30" rx="3" fill="#1a1a24"/>${['#e63946', '#2a9d8f', '#4f7cff', '#ffc93c'].map((c, i) => `<rect x="${384 + (i % 2) * 18}" y="${262 + Math.floor(i / 2) * 13}" width="14" height="9" fill="${c}"/>`).join('')}`)}
    ${obj('alarme', 'Le boîtier d\'alarme', `<rect x="90" y="120" width="100" height="80" rx="6" fill="#d8d8e0" stroke="#1a1a24" stroke-width="3"/><rect x="104" y="136" width="72" height="26" fill="#141414"/><text x="140" y="155" text-anchor="middle" font-family="monospace" font-size="16" fill="#e63946">--:--</text><circle cx="140" cy="182" r="7" fill="#e63946"/>`)}
    ${obj('registre', 'Le registre des visites', `<rect x="590" y="260" width="140" height="70" fill="#5b3a24"/><rect x="606" y="244" width="108" height="24" fill="#f3e6c4" stroke="#8a7a5a"/>`)}
    ${obj('cartel', 'Le cartel du diamant', `<rect x="350" y="340" width="100" height="40" fill="#e9dcc0" stroke="#8a6a24" stroke-width="2"/>`)}` + shade,
  securite: m => base('#1e2a3a', '#0e141e', '#2a2e38') + `
    ${obj('video', 'Les écrans de surveillance', `${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${200 + c * 140}" y="${50 + r * 90}" width="128" height="80" fill="${m.solved.video && r === 1 && c === 1 ? '#2a4a6a' : '#0b1a2a'}" stroke="#4a5a6a" stroke-width="3"/>`).join('')).join('')}`)}
    <rect x="150" y="320" width="500" height="20" fill="#3a3e48"/>
    ${obj('postit', 'Le post-it du gardien', paper(560, 284, 6))}
    ${obj('cafe', 'La tasse de café', `<rect x="230" y="296" width="26" height="26" rx="4" fill="#f3eee4"/><path d="M256 302q10 0 10 8t-10 8" fill="none" stroke="#f3eee4" stroke-width="3"/>`)}` + shade,
  interro: m => base('#3a3a30', '#22221a', '#3a342a') + `
    ${obj('tableauB', 'Le tableau blanc', `<rect x="40" y="60" width="240" height="160" fill="#f6f6f2" stroke="#8a8a8a" stroke-width="4"/><path d="M60 90h120M60 120h160M60 150h90" stroke="#24304f" stroke-width="4"/><circle cx="230" cy="170" r="24" fill="none" stroke="#e63946" stroke-width="4"/>`)}
    ${obj('temoins', 'Les trois témoins', `${['#7a2034', '#2a6a5a', '#b56cff'].map((c, i) => `<circle cx="${380 + i * 90}" cy="200" r="22" fill="#c99a72"/><path d="M${350 + i * 90} 290c4-40 16-62 30-62s26 22 30 62z" fill="${c}"/><text x="${380 + i * 90}" y="312" text-anchor="middle" font-size="14" fill="#f3e6c4" font-family="Georgia,serif">${i + 1}</text>`).join('')}`)}
    <rect x="300" y="330" width="320" height="18" fill="#5b3a24"/>
    ${obj('ticket', 'Le ticket de caisse', paper(330, 300, -10))}
    ${obj('casier', 'Le casier', `<rect x="680" y="100" width="90" height="230" fill="#6a6e78" stroke="#2a2e38" stroke-width="3"/>${m.solved.casier ? '<rect x="690" y="110" width="70" height="210" fill="#111"/>' : lock(725, 200)}`)}
    ${obj('ordi', 'L\'ordinateur du commissaire', `<rect x="470" y="356" width="120" height="76" rx="4" fill="#2a2a2a"/><rect x="478" y="364" width="104" height="60" fill="${m.solved.ordi ? '#2a6a5a' : '#24304f'}"/>`)}
    ${obj('photo', 'La photo sur le bureau', `<rect x="620" y="370" width="50" height="60" fill="#d4a64a" stroke="#5b3a24" stroke-width="3"/><circle cx="645" cy="400" r="13" fill="#a8743a"/>`)}` + shade,
  salonM: m => base('#4a5a6a', '#2a3440', '#5a4030') + `
    ${obj('chat', 'La photo du chat', `<rect x="80" y="70" width="110" height="90" fill="#d4a64a" stroke="#5b3a24" stroke-width="4"/><circle cx="135" cy="118" r="22" fill="#8a8a8a"/><path d="M118 100l4-14 8 10M152 100l-4-14-8 10" fill="#8a8a8a"/>`)}
    ${obj('coffreM', 'Le tableau du salon', `<rect x="300" y="60" width="200" height="150" fill="#2a6a8a" stroke="#d4a64a" stroke-width="6"/><path d="M310 180q50-70 90-30t90-40v90H310z" fill="#5f9a5a"/>${m.solved.coffreM ? '<rect x="370" y="100" width="60" height="60" fill="#111"/>' : ''}`)}
    ${obj('platine', 'La platine', `<rect x="560" y="250" width="170" height="80" fill="#3a2a20"/><rect x="570" y="232" width="150" height="20" fill="#2a2a2a"/><circle cx="625" cy="242" r="30" fill="#141414"/><circle cx="625" cy="242" r="9" fill="#e63946"/>`)}
    <rect x="60" y="250" width="220" height="80" rx="16" fill="#7a2034"/>` + shade,
  bureauM: m => base('#3a3a4a', '#1e1e2a', '#4a3a2a') + `
    <rect x="200" y="250" width="400" height="18" fill="#6b4429"/><rect x="220" y="268" width="14" height="62" fill="#4a2f1c"/><rect x="566" y="268" width="14" height="62" fill="#4a2f1c"/>
    ${obj('feuille', 'La feuille blanche', `<rect x="260" y="226" width="90" height="26" fill="#f6f6f2" stroke="#c9ccd6"/>`)}
    ${obj('postitM', 'Le post-it', paper(420, 210, 4))}
    ${obj('tiroir', 'Le tiroir fermé', `<rect x="460" y="270" width="110" height="40" fill="#5b3a24" stroke="#2a1a10" stroke-width="2"/>${m.solved.tiroir ? '' : lock(515, 280)}`)}
    ${obj('agenda', 'Le calendrier', `<rect x="620" y="70" width="120" height="140" fill="#f3e6c4" stroke="#8a6a24" stroke-width="3"/><rect x="620" y="70" width="120" height="30" fill="#e63946"/>`)}` + shade,
  ruelles: m => base('#141a3a', '#0b1028', '#3a3430', `${[60, 250, 440, 630].map((x, i) => `<rect x="${x}" y="80" width="150" height="250" fill="#2a2a3a"/><rect x="${x + 50}" y="110" width="50" height="40" fill="${i === 1 || i === 3 ? '#ffd98a' : '#1a1a2a'}"/>`).join('')}`) + `
    ${obj('porte', 'Les portes', `${[0, 1, 2, 3].map(i => `<rect x="${95 + i * 190}" y="230" width="80" height="100" fill="${i === 3 ? '#1d3fa5' : '#6b4429'}" stroke="#2a1a10" stroke-width="3"/><text x="${135 + i * 190}" y="222" text-anchor="middle" font-size="16" fill="#f3e6c4" font-family="Georgia,serif">${i + 1}</text>`).join('')}`)}
    ${obj('plan', 'Le panneau du marché', `<rect x="20" y="360" width="140" height="70" fill="#e9dcc0" stroke="#8a6a24" stroke-width="3"/><path d="M40 410l30-24 30 10 40-20" stroke="#7a2034" stroke-width="3" fill="none"/>`)}
    ${obj('beignets', 'Le marchand de beignets', `<rect x="560" y="370" width="200" height="60" fill="#a8743a"/>${[600, 640, 680, 720].map(x => `<circle cx="${x}" cy="365" r="12" fill="#d4a64a"/>`).join('')}`)}` + shade,
  labo: m => base('#e6eef2', '#c6d4dc', '#9aa6ae') + `
    ${obj('protocole', 'Le protocole au mur', `<rect x="40" y="50" width="200" height="130" fill="#fff" stroke="#4a5a6a" stroke-width="3"/><path d="M60 80h150M60 105h120M60 130h140M60 155h90" stroke="#24304f" stroke-width="4"/>`)}
    ${obj('fioles', 'Les fioles', `<rect x="280" y="300" width="240" height="20" fill="#4a5a6a"/>${['#e63946', '#4f7cff', '#ffc93c', '#2a9d8f'].map((c, i) => `<path d="M${300 + i * 56} 230h20v20l16 40h-52l16-40z" fill="${c}" stroke="#2a2e38" stroke-width="2"/>`).join('')}`)}
    ${obj('microscope', 'Le microscope', `<rect x="590" y="300" width="100" height="20" fill="#2a2e38"/><rect x="630" y="200" width="20" height="100" fill="#4a5a6a"/><rect x="620" y="180" width="40" height="30" rx="6" fill="#2a2e38"/>`)}
    ${obj('empreintes', 'L\'ordinateur des empreintes', `<rect x="300" y="60" width="200" height="140" rx="6" fill="#2a2a2a"/><rect x="312" y="72" width="176" height="110" fill="#24304f"/>${[0, 1, 2].map(i => `<path d="M${350 + i * 50} 130m-14 0a14 18 0 1 1 28 0" fill="none" stroke="#9fc3d6" stroke-width="3"/>`).join('')}`)}` + shade,
  quais: m => base('#6a8aa8', '#3a5a7a', '#5a5a5a', '<rect y="250" width="800" height="80" fill="#1d4f8a"/>') + `
    ${obj('conteneur', 'Les conteneurs', `${['#e63946', '#4f7cff', '#ffc93c', '#2a9d8f', '#8a8a8a'].map((c, i) => `<rect x="${40 + i * 150}" y="${i % 2 ? 300 : 340}" width="130" height="70" fill="${c}" stroke="#2a2e38" stroke-width="3"/>${[1, 2, 3, 4].map(k => `<line x1="${40 + i * 150 + k * 26}" x2="${40 + i * 150 + k * 26}" y1="${i % 2 ? 304 : 344}" y2="${i % 2 ? 366 : 406}" stroke="#00000033" stroke-width="3"/>`).join('')}`).join('')}`)}
    ${obj('grueA', 'La grue', `<rect x="620" y="40" width="20" height="260" fill="#ffc93c" stroke="#2a2e38" stroke-width="2"/><rect x="420" y="40" width="300" height="16" fill="#ffc93c" stroke="#2a2e38" stroke-width="2"/><text x="630" y="140" text-anchor="middle" font-size="16" font-weight="700" fill="#2a2e38" font-family="Georgia,serif" transform="rotate(90 630 140)">703</text><line x1="460" y1="56" x2="460" y2="200" stroke="#2a2e38" stroke-width="2"/>`)}` + shade,
  capit: m => base('#4a5a6a', '#2a3440', '#4a3a2a') + `
    <rect x="80" y="60" width="300" height="160" fill="#9fc3d6" stroke="#5b3a24" stroke-width="6"/><rect x="250" y="100" width="12" height="120" fill="#ffc93c"/>
    ${obj('registreP', 'Le registre des départs', `<rect x="440" y="250" width="200" height="80" fill="#6b4429"/><rect x="460" y="230" width="160" height="30" fill="#f3e6c4" stroke="#8a7a5a"/>`)}
    ${obj('grue', 'Le pupitre de commande', `<rect x="90" y="270" width="200" height="60" fill="#3a3e48" stroke="#1a1e28" stroke-width="3"/>${[0, 1, 2, 3].map(i => `<circle cx="${120 + i * 45}" cy="300" r="10" fill="${m.solved.grue ? '#2a9d8f' : '#e63946'}"/>`).join('')}`)}
    ${obj('jumelles', 'Les jumelles', `<rect x="680" y="300" width="70" height="30" rx="8" fill="#2a2a2a"/>`)}` + shade,
  bureauC: m => base('#3a2c2a', '#1e1614', '#4a3426') + `
    ${obj('suspects', 'Les six suspects', `${[0, 1, 2, 3, 4, 5].map(i => `<circle cx="${80 + i * 128}" cy="160" r="22" fill="${['#8a5a3a', '#c99a72', '#a8743a', '#6b4429', '#d8b48a', '#b8865a'][i]}"/><path d="M${50 + i * 128} 250c4-40 16-62 30-62s26 22 30 62z" fill="${['#24304f', '#7a2034', '#2a6a5a', '#b56cff', '#4a4a4a', '#e63946'][i]}"/>${[1, 5].includes(i) ? `<rect x="${58 + i * 128}" y="128" width="44" height="10" fill="#141414"/>` : ''}<text x="${80 + i * 128}" y="272" text-anchor="middle" font-size="14" fill="#f3e6c4" font-family="Georgia,serif">${['Paul', 'Inès', 'Marc', 'Sika', 'Hervé', 'Clara'][i]}</text>`).join('')}`)}
    ${obj('usb', 'L\'ordinateur', `<rect x="140" y="350" width="140" height="80" rx="4" fill="#2a2a2a"/><rect x="150" y="358" width="120" height="60" fill="${m.solved.usb ? '#2a6a5a' : '#24304f'}"/>`)}
    ${obj('menottes', 'Le coffre de Paul', `<rect x="520" y="340" width="160" height="90" fill="#4a4e58" stroke="#d4a64a" stroke-width="3"/>${m.solved.menottes ? '<rect x="530" y="350" width="140" height="70" fill="#111"/><polygon points="600,370 614,385 600,405 586,385" fill="#4f7cff"/>' : '<circle cx="570" cy="385" r="12" fill="#2a2e38" stroke="#d4a64a" stroke-width="3"/><circle cx="630" cy="385" r="12" fill="#2a2e38" stroke="#d4a64a" stroke-width="3"/>'}`)}` + shade,
};
const ROOMSCENE = { '1.0.a': 'salle', '1.0.b': 'securite', '2.0': 'interro', '3.0.a': 'salonM', '3.0.b': 'bureauM', '4.0': 'ruelles', '5.0': 'labo', '6.0.a': 'quais', '6.0.b': 'capit', '7.0': 'bureauC' };

const series = createSeries({
  id: 'enquete', KEY: 'enquete', REC: 'enqrec', NOTE: 'enqnote', ITEMS, EPS, P, SCENES, ROOMSCENE, OWNER,
  title: 'L\'affaire du Cœur de Ouidah',
  intro: 'Un diamant bleu a été volé au musée. Vous êtes les deux enquêteurs. Chaque épisode dure 15 à 20 minutes et vous donne un indice sur le voleur ; le suivant s\'ouvre dès que vous avez fini le précédent. Au dernier épisode, il faudra le désigner parmi six suspects.',
  turnLabel: 'Tourner ma clé',
  carnet: o => {
    const ep = EPS.filter(e => o.frags.some(f => f[0] === e.n));
    return `<p><b>Indices sur le voleur</b></p>${ep.length ? `<ul class="enqClues">${ep.map(e => `<li>${esc(e.frag)}</li>`).join('')}</ul>` : '<p class="mute">Aucun pour l\'instant.</p>'}
      ${o.items.has('carnet') ? '<p class="escPaper"><b>Carnet de Marc</b><br>« Rendez-vous de l\'acheteur : depuis l\'entrée du marché, tout droit, puis à gauche, encore à gauche, et enfin à droite. »</p>' : ''}
      ${o.items.has('moulage') ? '<p class="escPaper"><b>Moulage</b><br>Semelle pointure 42. Sur le bord, une trace de doigt : une boucle et deux deltas.</p>' : ''}`;
  },
  objects: ({ S, has, modal, puzzle, ok, paper, owned, turn }) => {
    const lampe = has('lampe');
    return {
      // Épisode 1
      alarme: () => modal('Le boîtier d\'alarme', '<div class="escStone">COUPURE · 22:47</div><p class="mute">L\'écran a gardé l\'heure exacte où l\'alarme a été coupée.</p>'),
      registre: () => modal('Le registre des visites', paper('Dernière signature : « livraison, Marc », 18 h 30. Personne après.')),
      cartel: () => modal('Le cartel', paper('« Le Cœur de Ouidah. Diamant bleu. Prêt exceptionnel. »')),
      vitrine: () => S.vitrine ? modal('La vitrine', ok('Le compartiment caché s\'ouvre : le voleur y a oublié une lampe UV. Vous la gardez.')) : puzzle('vitrine', { title: 'La vitrine', html: '<p>Sous la vitrine, un compartiment caché avec quatre touches de couleur.</p>' }),
      video: () => !S.video ? puzzle('video', { title: 'L\'ordinateur de sécurité', html: '<p>« Pour revoir l\'enregistrement, entrez l\'heure de la coupure d\'alarme. »</p>' }) : modal('L\'enregistrement', '<p>Sur la vidéo, une silhouette s\'approche de la vitrine et appuie, <b>de la main gauche</b>, sur des touches de couleur :</p><div class="sagaRow">' + ['#4f7cff', '#4f7cff', '#e63946', '#2a9d8f'].map(c => `<span style="width:40px;height:40px;border-radius:8px;background:${c};display:inline-block"></span>`).join('') + '</div>'),
      postit: () => modal('Le post-it du gardien', paper('« Penser à noter l\'heure de toute coupure d\'alarme. — Paul »')),
      cafe: () => modal('La tasse de café', '<p>Encore tiède. Le gardien de nuit n\'est pas loin.</p>'),
      // Épisode 2
      tableauB: () => modal('Le tableau blanc', paper('Affaire du Cœur de Ouidah<br>Date du vol : 18 avril<br>Coupure d\'alarme : 22 h 47')),
      ticket: () => modal('Le ticket de caisse', paper('Café du Port · 2 cafés · 22:41')),
      temoins: () => S.temoins ? modal('Les témoins', ok('Céline avoue : « J\'avais peur. Je l\'ai vu de près, il ne portait pas de lunettes. »')) : puzzle('temoins', { title: 'Qui ment ?', html: paper('1. Ada : « À 22 h 45, j\'étais au café avec Céline. »<br>2. Bruno : « Je dormais, seul chez moi. »<br>3. Céline : « À 22 h 45, j\'étais chez moi. Je n\'ai vu personne. »') }),
      casier: () => S.casier ? modal('Le casier', ok('Dans le casier : le dossier du vol et un badge du laboratoire.')) : puzzle('casier', { title: 'Le casier du commissaire', html: '<p>Une étiquette : « date du vol, jour puis mois ».</p>' }),
      photo: () => modal('La photo', '<p>Le commissaire et son chien. Sur le collier, on lit : <b>RIKO</b>.</p>'),
      ordi: () => S.ordi ? modal('L\'ordinateur', ok('Le dossier s\'ouvre : l\'adresse de Marc, le livreur.')) : puzzle('ordi', { title: 'L\'ordinateur du commissaire', html: '<p>Rappel du mot de passe : « le nom de mon chien ».</p>' }),
      // Épisode 3
      chat: () => modal('La photo du chat', '<p>Au dos : « Minou, né en 2019 ».</p>'),
      coffreM: () => S.coffreM ? modal('Le coffre', ok('Derrière le tableau, le coffre est ouvert : le carnet de Marc ! Il est dans le carnet d\'enquête.')) : puzzle('coffreM', { title: 'Le coffre derrière le tableau', html: '<p>Un coffre à quatre chiffres.</p>' }),
      platine: () => modal('La platine', '<p>Un disque est resté sur la platine. Son titre : <b>OMBRE</b>.</p>'),
      feuille: () => modal('La feuille blanche', lampe ? '<p>À la lampe UV, une écriture apparaît :</p><div class="escStone">COFFRE DU SALON : ANNÉE DE MINOU</div>' : '<p>Une feuille blanche. Vraiment blanche ?</p>'),
      postitM: () => modal('Le post-it', paper('« Tiroir : le titre du disque sur la platine. »')),
      tiroir: () => S.tiroir ? modal('Le tiroir', ok('Dans le tiroir, un ticket de pressing : « chapeau en feutre, à récupérer ».')) : puzzle('tiroir', { title: 'Le tiroir', html: '<p>Une serrure à cinq lettres.</p>' }),
      agenda: () => modal('Le calendrier', '<p>Une date entourée, avec un mot : « marché de nuit ».</p>'),
      // Épisode 4
      plan: () => S.plan ? modal('Le chemin', ok('Vous arrivez devant quatre portes. Le voleur est entré dans l\'une d\'elles.')) : puzzle('plan', { title: 'Suivre le voleur', html: has('carnet') ? '<p>Suivez l\'itinéraire du carnet de Marc.</p>' : '<p>Il vous faudrait l\'itinéraire.</p>' }),
      beignets: () => modal('Le marchand de beignets', paper('« La porte bleue ? Elle est condamnée depuis des années. Le monsieur cherchait une porte avec de la lumière au-dessus. »')),
      porte: () => !S.plan ? modal('Les portes', '<p>Suivez d\'abord le voleur jusqu\'ici.</p>') : S.porte ? modal('La porte 2', ok('Derrière la porte 2 : une empreinte de chaussure, pointure 42. Vous en faites un moulage.')) : puzzle('porte', { title: 'Quelle porte ?', html: '<p>Le voleur est entré par l\'une de ces portes.</p>' }),
      // Épisode 5
      protocole: () => modal('Le protocole', has('badge') ? paper('Révélateur de traces :<br>1. la couleur du ciel<br>2. la couleur du soleil<br>3. la couleur de la tache') + '<p class="mute">La tache sur le moulage est rouge.</p>' : '<p>Il faut un badge pour entrer.</p>'),
      fioles: () => !has('badge') ? modal('Les fioles', '<p>Il faut un badge pour entrer.</p>') : S.fioles ? modal('Les fioles', ok('La trace se révèle : des fibres sont prêtes pour le microscope.')) : puzzle('fioles', { title: 'Les fioles', html: '<p>Versez les fioles dans le bon ordre.</p>' }),
      microscope: () => !S.fioles ? modal('Le microscope', '<p>Il faut d\'abord révéler la trace.</p>') : S.microscope ? modal('Le microscope', ok('Fibres de feutre, comme le chapeau du ticket de pressing.')) : puzzle('microscope', { title: 'Le microscope', html: '<div class="escStone">E · R · F · T · U · E</div><p>Des fibres… de quelle matière ?</p>' }),
      empreintes: () => S.empreintes ? modal('L\'ordinateur', ok('Correspondance trouvée : un employé du musée. La fiche est copiée sur une clé USB.')) : puzzle('empreintes', { title: 'Comparer les empreintes', html: '<p>Laquelle correspond au moulage ?</p>' }),
      // Épisode 6
      registreP: () => modal('Le registre des départs', '<table class="sagaBoard"><tr><td>Rouge</td><td>Dakar</td></tr><tr><td>Bleu</td><td>Abidjan</td></tr><tr><td>Jaune</td><td>Lomé</td></tr><tr><td>Vert</td><td>Lyon</td></tr><tr><td>Gris</td><td>Lagos</td></tr></table><p class="mute">Une note au crayon : « le colis précieux part pour Lyon ».</p>'),
      grue: () => S.grue ? modal('Le pupitre', ok('La grue est arrêtée : le conteneur ne partira pas.')) : puzzle('grue', { title: 'Le pupitre de commande', html: '<p>« Numéro de la grue à arrêter ? » On ne voit pas la grue d\'ici.</p>' }),
      jumelles: () => modal('Les jumelles', '<p>Le brouillard cache les quais. Impossible de lire les numéros d\'ici.</p>'),
      conteneur: () => S.conteneur ? modal('Le conteneur vert', ok('Dans le conteneur : une fiche de pointage. Le voleur a quitté son poste de nuit pour venir ici.')) : puzzle('conteneur', { title: 'Quel conteneur ouvrir ?', html: '<p>Cinq conteneurs. Un seul contient le diamant.</p>' }),
      grueA: () => modal('La grue', '<p>Une grande grue jaune. Son numéro est peint sur le mât : <b>703</b>.</p>'),
      // Épisode 7
      suspects: () => S.suspects ? modal('Les suspects', ok('Paul, le gardien de nuit, baisse la tête. « Je voulais juste le tenir une fois dans ma main. »')) : puzzle('suspects', { title: 'Qui est le voleur ?', html: `<p>Vos indices :</p><ul class="enqClues">${owned().frags.map(f => `<li>${esc(f[1])}</li>`).join('')}</ul>` }),
      usb: () => !S.suspects ? modal('L\'ordinateur', '<p>Désignez d\'abord le voleur.</p>') : S.usb ? modal('L\'ordinateur', ok('Le fichier contient le code du coffre de Paul. Il a deux serrures.')) : puzzle('usb', { title: 'La clé USB', html: '<p>« Mot de passe : le nom du diamant. »</p>' }),
      menottes: () => !S.usb ? modal('Le coffre de Paul', '<p>Il vous faut le fichier de la clé USB.</p>') : turn('menottes', 'Le coffre de Paul', '<p>Deux serrures, deux clés : tournez-les <b>en même temps</b> (à 3 secondes près).</p>'),
    };
  },
});
export const initEnquete = series.init;
