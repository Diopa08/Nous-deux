import { sb, st, $, esc, toast, celebrate, onGame, saveGame, listen, dispatch, notify, uploadPhoto, partnerName } from './core.js?v=43';

/* =========================================================
   Défis : mission de la semaine, cœurs (points), récompenses
   à débloquer et trophées. Tout est calculé à partir de ce que
   vous avez déjà fait dans l'app.
   ========================================================= */
const g = k => st.games[k] || {};
const WEEK0 = Date.parse('2026-11-30T00:00:00');   // un lundi

// 52 missions, une par semaine (le cycle recommence après un an)
export const MISSIONS = [
  ['Le même dîner', 'Cuisinez le même plat chacun chez vous, en appel vidéo, et mangez ensemble.', 'photo'],
  ['Photobooth à thème', 'Faites un photobooth en choisissant le cadre « Pellicule » et prenez la pose la plus sérieuse possible.', 'photo'],
  ['Lettre pour plus tard', 'Écrivez chacun une lettre scellée qui s\'ouvrira dans un mois.', 'ok'],
  ['Le film du dimanche', 'Regardez un film ensemble en partage d\'écran, du début à la fin.', 'ok'],
  ['Le puzzle chrono', 'Terminez un puzzle d\'au moins 48 pièces, ensemble.', 'ok'],
  ['Trois souvenirs', 'Ajoutez chacun un souvenir photo d\'un moment de votre histoire que l\'autre a oublié.', 'photo'],
  ['Le chapitre', 'Écrivez ensemble un nouveau chapitre de votre livre.', 'ok'],
  ['Le dessin à l\'aveugle', 'Faites le dessin à deux en mode devinettes, 5 manches.', 'ok'],
  ['La balade virtuelle', 'Faites-vous visiter votre quartier en appel vidéo, en marchant.', 'photo'],
  ['La playlist', 'Envoyez-vous chacun 5 chansons qui vous font penser à l\'autre, et écoutez-les.', 'ok'],
  ['Le quiz', 'Faites un quiz sur l\'autre : au moins 8 bonnes réponses chacun.', 'ok'],
  ['Le réveil', 'Appelez l\'autre pour le réveiller, un matin de la semaine.', 'ok'],
  ['Le même livre', 'Choisissez un livre ou un article et lisez-en le même passage, puis parlez-en.', 'ok'],
  ['La photo du ciel', 'Photographiez le ciel au même moment, chacun chez vous.', 'photo'],
  ['Mots doux', 'Écrivez-vous au moins un mot doux chaque jour de la semaine.', 'ok'],
  ['Le rendez-vous habillé', 'Habillez-vous comme pour un vrai rendez-vous, pour un appel.', 'photo'],
  ['La bataille navale', 'Faites trois parties de bataille navale : le perdant choisit le prochain film.', 'ok'],
  ['Le plan de retrouvailles', 'Écrivez ensemble le programme idéal de votre première journée de retrouvailles.', 'ok'],
  ['Le dessin à reproduire', 'Reproduisez un modèle au dessin et obtenez plus de 70 % de ressemblance.', 'ok'],
  ['Le petit-déjeuner', 'Prenez votre petit-déjeuner ensemble en appel.', 'photo'],
  ['Les 36 questions', 'Posez-vous 10 des « 36 questions pour tomber amoureux » (cherchez-les).', 'ok'],
  ['Le colis surprise', 'Préparez ou envoyez une petite surprise à l\'autre (même virtuelle).', 'ok'],
  ['L\'escape', 'Terminez un épisode d\'escape game ensemble.', 'ok'],
  ['La recette de famille', 'Apprenez-vous une recette de votre famille.', 'photo'],
  ['Le karaoké', 'Chantez chacun une chanson à l\'autre en appel.', 'ok'],
  ['La lettre manuscrite', 'Écrivez une lettre à la main, prenez-la en photo et ajoutez-la aux souvenirs.', 'photo'],
  ['Le jeu de la semaine', 'Faites au moins une partie de chaque jeu de société (Puissance 4, pendu, memory).', 'ok'],
  ['La séance de sport', 'Faites une séance de sport ensemble en appel.', 'ok'],
  ['Le vieux souvenir', 'Retrouvez votre plus vieille photo ensemble et racontez ce jour-là.', 'photo'],
  ['La météo du cœur', 'Mettez à jour votre humeur chaque jour de la semaine.', 'ok'],
  ['Le dîner aux chandelles', 'Dînez à la bougie, chacun chez soi, en appel.', 'photo'],
  ['Le défi photo', 'Envoyez une photo de quelque chose de rouge, de rond et de doux.', 'photo'],
  ['Les rêves', 'Racontez-vous chacun trois rêves pour votre avenir à deux.', 'ok'],
  ['Le documentaire', 'Regardez un documentaire ensemble et apprenez trois choses.', 'ok'],
  ['Le message vocal', 'Envoyez-vous un message vocal de plus d\'une minute.', 'ok'],
  ['Le jardin', 'Plantez chacun une graine ou une plante, et suivez-la ensemble.', 'photo'],
  ['La danse', 'Dansez ensemble sur la même chanson, en appel.', 'ok'],
  ['Le carnet de voyage', 'Choisissez ensemble la destination de votre prochain voyage et notez-la dans Dates.', 'ok'],
  ['Le compliment', 'Dites chaque jour à l\'autre une chose que vous admirez chez lui ou chez elle.', 'ok'],
  ['Le photobooth GIF', 'Faites un GIF au photobooth et gardez-le dans vos souvenirs.', 'photo'],
  ['Le jeu de rôle', 'Faites une partie de « Qui de nous deux » et une de « Tu préfères ».', 'ok'],
  ['La soirée sans écran', 'Un appel sans rien d\'autre : téléphone posé, juste vous deux.', 'ok'],
  ['Le chapitre illustré', 'Ajoutez une photo à un chapitre de votre livre.', 'ok'],
  ['Le défi du rire', 'Faites rire l\'autre en moins de 30 secondes, chacun votre tour.', 'ok'],
  ['La liste à deux', 'Écrivez ensemble 10 choses à faire avant la fin de l\'année.', 'ok'],
  ['Le puzzle course', 'Faites une course au puzzle : le perdant écrit un mot doux.', 'ok'],
  ['La recette inventée', 'Inventez une recette ensemble avec ce que vous avez chacun dans votre frigo.', 'photo'],
  ['Le mime', 'Faites 10 mimes en appel.', 'ok'],
  ['La lettre au futur', 'Écrivez une lettre scellée qui s\'ouvrira dans un an.', 'ok'],
  ['Le lever du soleil', 'Regardez un lever ou un coucher de soleil, en même temps.', 'photo'],
  ['Le bilan', 'Relisez votre livre et dites-vous ce que vous avez préféré cette année.', 'ok'],
  ['La surprise finale', 'Préparez pour l\'autre une surprise à découvrir dans l\'app (un chapitre, une lettre, un souvenir).', 'ok'],
];
const pad = n => String(n).padStart(2, '0');
export function weekIndex(t = Date.now()) { return Math.max(0, Math.floor((t - WEEK0) / (7 * 864e5))); }
const weekKey = i => 'w' + i;
export const mission = (i = weekIndex()) => MISSIONS[i % MISSIONS.length];
function weekRange(i) { const a = new Date(WEEK0 + i * 7 * 864e5), b = new Date(WEEK0 + (i * 7 + 6) * 864e5); const f = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); return `du ${f(a)} au ${f(b)}`; }

/* ---------- les cœurs ---------- */
const doneCount = k => Object.keys(g(k).done || {}).length;
const nohintCount = k => Object.keys(g(k).nohint || {}).length;
export function pointsDetail() {
  const w = Object.values(g('weekly').w || {}).filter(x => x.done).length;
  return [
    ['Défis de la semaine', w, 50],
    ['Escapes du mois et spéciaux', doneCount('mensuel'), 100],
    ['…sans indice', nohintCount('mensuel'), 50],
    ['Épisodes de Chronos', doneCount('chronos'), 150],
    ['…sans indice', nohintCount('chronos'), 100],
    ['Épisodes des lettres d\'Edmond', doneCount('saga'), 40],
    ['Épisodes de l\'enquête', doneCount('enquete'), 40],
    ['Manoir mystère', g('escrec').best ? 1 : 0, 80],
  ];
}
export const points = () => pointsDetail().reduce((s, [, n, v]) => s + n * v, 0);

/* ---------- récompenses ---------- */
export const REWARDS = [
  [100, 'pal-bonbon', 'Palette « Bonbon »', 'Réglages, couleurs'],
  [200, 'frame-vintage', 'Cadre photobooth « Vintage »', 'Photobooth'],
  [300, 'stickers-2', 'Stickers supplémentaires', 'Photobooth'],
  [400, 'pal-foret', 'Palette « Forêt »', 'Réglages, couleurs'],
  [500, 'frame-neon', 'Cadre photobooth « Néon »', 'Photobooth'],
  [600, 'secret-1', 'Escape secret : la salle secrète', 'Défis, escape du mois'],
  [800, 'frame-confettis', 'Cadre photobooth « Confettis »', 'Photobooth'],
  [1000, 'pal-or', 'Palette « Or »', 'Réglages, couleurs'],
  [1200, 'secret-2', 'Escape secret : la salle des miroirs', 'Défis, escape du mois'],
  [1500, 'font-cursive', 'Écriture « Plume »', 'Réglages, écriture'],
];
export const unlocked = key => { const r = REWARDS.find(x => x[1] === key); return !r || points() >= r[0]; };
export const EXTRA_PALS = {
  bonbon: { n: 'Bonbon', key: 'pal-bonbon', bg: ['#fff5fb', '#26132a'], card: ['#ffffff', '#341a3a'], ink: ['#4a1f4f', '#fbe9fb'], mute: ['#8a5a8f', '#c99acb'], a: ['#ff5fa2', '#ff8fc2'], b: ['#7b5cff', '#b9a8ff'], line: ['#f3d9ef', '#4a2a50'] },
  foret: { n: 'Forêt', key: 'pal-foret', bg: ['#f3f7f0', '#0e1a12'], card: ['#ffffff', '#16261b'], ink: ['#1d3324', '#e6f2e8'], mute: ['#5a7562', '#9dbfa6'], a: ['#d9822b', '#f0a85a'], b: ['#2f6b3f', '#7cc48f'], line: ['#dbe6d6', '#243a2a'] },
  or: { n: 'Or', key: 'pal-or', bg: ['#fbf7ee', '#14110a'], card: ['#ffffff', '#1f1a10'], ink: ['#2a2210', '#f6eedb'], mute: ['#7a6a46', '#c9b98e'], a: ['#b8860b', '#e6b84a'], b: ['#5a3e8a', '#b9a0e6'], line: ['#eadfc4', '#3a3020'] },
};
export const EXTRA_FONTS = { plume: ['"Dancing Script", cursive', 1.05, 'Plume', 'font-cursive'] };
export const STICKERS_2 = ['🦋', '🌸', '🍀', '🌈', '☀️', '🎁', '💌', '🥂', '🎶', '📸', '🏖️', '🌍'];

/* ---------- trophées ---------- */
function weekStreak() { const w = g('weekly').w || {}; let n = 0, i = weekIndex(); if (!w[weekKey(i)]?.done) i--; while (i >= 0 && w[weekKey(i)]?.done) { n++; i--; } return n; }
const BADGES = [
  ['Premier défi', 'Réussir un défi de la semaine', () => pointsDetail()[0][1] >= 1],
  ['Un mois de défis', '4 semaines d\'affilée', () => weekStreak() >= 4],
  ['Dix défis', '10 défis de la semaine', () => pointsDetail()[0][1] >= 10],
  ['Vingt-cinq défis', '25 défis de la semaine', () => pointsDetail()[0][1] >= 25],
  ['Premier escape du mois', 'Finir un escape du mois', () => doneCount('mensuel') >= 1],
  ['Six mois d\'escapes', '6 escapes du mois', () => doneCount('mensuel') >= 6],
  ['Sans filet', 'Finir un épisode sans indice', () => ['mensuel', 'chronos', 'saga', 'enquete'].some(k => nohintCount(k) > 0)],
  ['Les lettres d\'Edmond', 'Finir la série d\'Edmond', () => doneCount('saga') >= 7],
  ['Détectives', 'Finir l\'enquête du Cœur de Ouidah', () => doneCount('enquete') >= 7],
  ['Maîtres du temps', 'Finir Chronos', () => doneCount('chronos') >= 5],
  ['Noël', 'Finir l\'escape de Noël', () => !!g('mensuel').done?.[2]],
  ['Saint-Valentin', 'Finir l\'escape de la Saint-Valentin', () => !!g('mensuel').done?.[6]],
  ['Notre jour', 'Finir l\'escape de votre anniversaire', () => !!g('mensuel').done?.[3]],
  ['500 cœurs', 'Atteindre 500 cœurs', () => points() >= 500],
  ['1000 cœurs', 'Atteindre 1000 cœurs', () => points() >= 1000],
];
const medal = (on, i) => `<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true"><path d="M16 2h6l4 12h-6zM32 2h-6l-4 12h6z" fill="${on ? 'var(--b)' : 'var(--line)'}"/><circle cx="24" cy="30" r="15" fill="${on ? 'var(--a)' : 'var(--line)'}"/><circle cx="24" cy="30" r="10" fill="none" stroke="${on ? '#fff' : 'var(--mute)'}" stroke-width="2" opacity=".7"/><text x="24" y="35" text-anchor="middle" font-size="13" font-weight="700" fill="${on ? '#fff' : 'var(--mute)'}" font-family="Georgia,serif">${i + 1}</text></svg>`;

/* ---------- affichage ---------- */
function renderHead() {
  const p = points(), next = REWARDS.find(r => r[0] > p), prev = [...REWARDS].reverse().find(r => r[0] <= p)?.[0] || 0;
  const pct = next ? Math.round((p - prev) / (next[0] - prev) * 100) : 100;
  $('ptsBox').innerHTML = `<div class="ptsBig"><b>${p}</b><span>cœurs</span></div><div class="ptsBar"><i style="width:${pct}%"></i></div><p class="mute">${next ? `Prochaine récompense à ${next[0]} cœurs : <b>${esc(next[2])}</b>` : 'Toutes les récompenses sont débloquées.'}</p>
    <details><summary>Comment gagner des cœurs</summary><table class="ptsTable">${pointsDetail().map(([l, n, v]) => `<tr><td>${esc(l)}</td><td>${v} chacun</td><td><b>${n * v}</b></td></tr>`).join('')}</table></details>`;
  const n = $('nousPts'); if (n) n.innerHTML = `<b>${p}</b> cœurs · ${BADGES.filter(b => b[2]()).length} trophée${BADGES.filter(b => b[2]()).length > 1 ? 's' : ''} · défi de la semaine : ${weekState().done ? 'réussi' : 'en cours'}`;
}
function weekState() { return (g('weekly').w || {})[weekKey(weekIndex())] || {}; }
function renderWeek() {
  const i = weekIndex(), [title, text, proof] = mission(i), s = weekState(), by = s.by || [], me = by.includes(st.me), other = st.members.find(m => m.user_id !== st.me)?.user_id;
  $('weekBox').innerHTML = `<p class="mute">Semaine ${weekRange(i)}</p><h3 class="weekTitle">${esc(title)}</h3><p>${esc(text)}</p>
    ${proof === 'photo' ? '<p class="mute">Preuve demandée : une photo, ajoutée à vos souvenirs.</p>' : ''}
    <div class="weekWho"><span class="${me ? 'on' : ''}">Toi ${me ? ': fait' : ': à faire'}</span><span class="${other && by.includes(other) ? 'on' : ''}">${esc(partnerName())} ${other && by.includes(other) ? ': fait' : ': à faire'}</span></div>
    ${s.done ? '<p class="escOk">Défi réussi : +50 cœurs.</p>' : me ? '' : proof === 'photo' ? `<label class="btnFile">Ajouter la photo et valider<input type="file" accept="image/*" id="weekPhoto" hidden></label>` : '<button id="weekDone">C\'est fait</button>'}`;
  $('weekDone') && ($('weekDone').onclick = () => validate());
  $('weekPhoto') && ($('weekPhoto').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const path = await uploadPhoto(f); await sb.from('memories').insert({ couple_id: st.couple.id, path, caption: `Défi : ${title}` }); validate(); }
    catch (err) { console.error(err); toast('Envoi impossible, réessaie.'); }
  });
}
async function validate() {
  const i = weekIndex(), k = weekKey(i), w = JSON.parse(JSON.stringify(g('weekly'))); w.w ||= {};
  const s = w.w[k] ||= { by: [] }; if (!s.by.includes(st.me)) s.by.push(st.me);
  const both = st.members.length >= 2 && st.members.every(m => s.by.includes(m.user_id));
  if (both && !s.done) s.done = Date.now();
  await saveGame('weekly', w);
  if (both) { celebrate(8); toast('Défi de la semaine réussi : +50 cœurs !'); } else notify('game', `${mission(i)[0]} : j'ai fait ma part du défi de la semaine, à toi !`, { force: true });
}
function renderRewards() {
  const p = points();
  $('rewardsBox').innerHTML = REWARDS.map(([n, , label, where]) => `<div class="rew ${p >= n ? 'on' : ''}"><span class="rewPts">${n}</span><div><b>${esc(label)}</b><span class="mute">${p >= n ? 'Débloqué · ' + esc(where) : `Encore ${n - p} cœurs`}</span></div></div>`).join('');
}
function renderBadges() {
  $('badgesBox').innerHTML = BADGES.map(([n, d, f], i) => { const on = f(); return `<div class="badge ${on ? 'on' : ''}" title="${esc(d)}">${medal(on, i)}<b>${esc(n)}</b><span class="mute">${esc(d)}</span></div>`; }).join('');
}
let lastPts = null;
export function renderSeason() {
  if (!$('ptsBox')) return;
  renderHead(); renderWeek(); renderRewards(); renderBadges();
  const p = points();
  if (lastPts !== null && p > lastPts) { const r = REWARDS.find(x => x[0] > lastPts && x[0] <= p); if (r) { celebrate(10); toast(`Récompense débloquée : ${r[2]} !`); } }
  if (p !== lastPts) dispatch('rewards');
  lastPts = p;
}

export function initSeason() {
  ['weekly', 'mensuel', 'chronos', 'saga', 'enquete', 'escrec'].forEach(k => onGame(k, renderSeason));
  listen('members', renderSeason); listen('booted', renderSeason);
  listen('view', v => { if (v === 'defis' || v === 'nous') renderSeason(); });
}
