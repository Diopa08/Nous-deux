import { sb, $ } from './core.js?v=45';

/* =========================================================
   Conditions d'utilisation (à accepter) + visite guidée au premier lancement
   ========================================================= */
export const CGU_V = '2026-12-01';

export const CGU_HTML = `
<p class="mute">Version du 1er décembre 2026</p>
<h4>1. Ce qu'est « Nous deux »</h4>
<p>« Nous deux » est un petit site personnel, gratuit et sans publicité, fait pour les couples à distance : appels, livre de votre histoire, mots doux, souvenirs, jeux. Ce n'est pas une entreprise ni un service commercial.</p>
<h4>2. Gratuit, donc avec des compromis</h4>
<p>Le site tourne sur des offres gratuites, dont les limites sont <b>partagées par tous les couples</b> inscrits :</p>
<ul>
<li><b>Photos</b> : environ 1 Go d'espace au total. Les photos sont réduites à l'envoi.</li>
<li><b>Transfert</b> : environ 5 Go de photos affichées ou téléchargées par mois, pour tout le monde.</li>
<li><b>Connexions</b> : environ 200 appareils connectés en même temps.</li>
<li><b>Appels vidéo</b> : ils passent directement d'un appareil à l'autre. Sur certains réseaux (4G, réseaux d'entreprise), il faut un relais : chaque couple ajoute le sien, gratuit, dans Réglages → Appels vidéo (la marche à suivre y est expliquée). La qualité dépend de votre connexion.</li>
<li><b>Notifications</b> : elles peuvent arriver en retard ou pas du tout. Une app web ne peut pas sonner comme un vrai appel quand elle est fermée.</li>
<li><b>Disponibilité</b> : le site peut être lent, en maintenance ou en panne, sans préavis. Il peut évoluer, ou fermer un jour.</li>
</ul>
<h4>3. Ce qu'on vous demande pour que tout reste fluide</h4>
<ul>
<li>Chaque mois, <b>téléchargez le récap de vos souvenirs</b> (onglet Souvenirs). Une fois téléchargé par vous deux, les originaux sont supprimés et une miniature reste : c'est ce qui libère de la place pour tout le monde.</li>
<li>N'envoyez que les photos qui comptent, pas des rafales.</li>
<li>Raccrochez les appels quand vous avez fini, et activez l'<b>économie de données</b> (Réglages) si votre connexion est faible.</li>
<li>Un compte par personne, un espace par couple.</li>
</ul>
<h4>4. Vos données</h4>
<ul>
<li>Ce que vous écrivez et envoyez n'est visible que par les deux membres de votre espace.</li>
<li>Les données sont hébergées chez Supabase (base de données et fichiers) ; le site lui-même est hébergé sur GitHub Pages. Rien n'est vendu ni utilisé pour de la publicité.</li>
<li><b>Il n'y a pas de sauvegarde garantie.</b> Gardez une copie de ce qui compte pour vous (récap des photos, export du livre en PDF).</li>
<li>Vous pouvez supprimer votre compte à tout moment dans Réglages. Si vous êtes la dernière personne de votre espace, tout son contenu est supprimé.</li>
</ul>
<h4>5. Respect</h4>
<ul>
<li>N'envoyez que des contenus légaux, et seulement ceux que vous avez le droit de partager.</li>
<li>Pas de contenus impliquant des mineurs, pas de harcèlement, pas de photos d'autres personnes sans leur accord.</li>
<li>Gardez votre mot de passe pour vous.</li>
</ul>
<h4>6. Responsabilité</h4>
<p>Le site est fourni tel quel, sans garantie. La personne qui l'a créé ne peut pas être tenue responsable d'une perte de données, d'une panne ou d'un appel coupé. Un compte qui ne respecte pas ces règles peut être supprimé.</p>
<p>Ces conditions peuvent changer. Si c'est le cas, elles vous seront présentées à nouveau.</p>`;

const STEPS = [
  [null, 'Bienvenue dans « Nous deux »', 'Votre petit coin à vous deux, malgré les kilomètres. Voici en une minute à quoi sert chaque onglet.'],
  ['nous', 'Nous', 'La page d\'accueil : le compte à rebours jusqu\'aux retrouvailles, vos deux heures locales, vos humeurs du jour, votre série de jours et le dernier mot doux.'],
  ['appel', 'Appel', 'Les appels vidéo. Vous pouvez partager votre écran avec le son pour regarder un film ensemble, passer en mode ciné avec chat et réactions, et faire des photos de photobooth. Pendant l\'appel, une petite fenêtre vous suit partout et se déplace où vous voulez.'],
  ['livre', 'Notre livre', 'Écrivez l\'histoire de votre couple, chapitre par chapitre, avec une photo par chapitre. Vous pouvez le lire comme un livre et l\'exporter en PDF.'],
  ['mots', 'Mots doux', 'Des petits messages tendres, gardés pour toujours. Le dernier s\'affiche sur la page Nous.'],
  ['lettres', 'Lettres', 'Des lettres scellées : vous choisissez la date à laquelle l\'autre pourra l\'ouvrir. Avant, elle reste fermée.'],
  ['souvenirs', 'Souvenirs', 'Vos photos à deux. Chaque mois terminé, téléchargez le récap : quand vous l\'avez fait tous les deux, les originaux sont supprimés pour libérer de la place, et une miniature reste.'],
  ['jeux', 'Jeux', 'Des jeux à deux, en direct : puzzle, dessin, escape games en plusieurs épisodes, Puissance 4, bataille navale, quiz… Beaucoup se jouent pendant l\'appel.'],
  ['dates', 'Dates', 'Vos dates importantes (anniversaires, retrouvailles…). Vous recevez un rappel le jour J.'],
  ['style', 'Réglages', 'Vos dates, vos villes, les couleurs et l\'écriture du site, les notifications, le thème clair ou sombre, l\'économie de données, votre compte et la boîte à suggestions pour donner votre avis. Vous pouvez y revoir ce guide et les conditions d\'utilisation.'],
  [null, 'C\'est parti', 'Pensez à activer les notifications dans Réglages, sur chacun de vos appareils, pour ne rater ni un appel ni un mot doux.'],
];

let user = null, step = 0;

function showCgu(mustAccept) {
  $('cguBody').innerHTML = CGU_HTML;
  $('cguModal').hidden = false; $('cguBody').scrollTop = 0;
  $('cguOk').hidden = !mustAccept; $('cguClose').hidden = mustAccept;
  $('cguOk').disabled = mustAccept; $('cguHint').hidden = !mustAccept;
  if (mustAccept) {
    const check = () => { const b = $('cguBody'); if (b.scrollTop + b.clientHeight >= b.scrollHeight - 30) { $('cguOk').disabled = false; $('cguHint').hidden = true; } };
    $('cguBody').onscroll = check; setTimeout(check, 50);
  }
}

function showStep() {
  const [view, title, text] = STEPS[step];
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('tourHi', !!view && a.getAttribute('href') === '#' + view));
  if (view) { location.hash = view; document.querySelector(`#nav a[href="#${view}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
  $('tourBody').innerHTML = `<p class="mute">${step + 1} / ${STEPS.length}</p><h3 class="escH">${title}</h3><p>${text}</p>`;
  $('tourPrev').hidden = step === 0; $('tourNext').textContent = step === STEPS.length - 1 ? 'Terminer' : 'Suivant';
  $('tourModal').hidden = false;
}
function endTour() {
  $('tourModal').hidden = true; document.querySelectorAll('#nav a').forEach(a => a.classList.remove('tourHi'));
  location.hash = 'nous';
  try { localStorage.setItem('nd-tour-' + (user?.id || ''), '1'); } catch (e) { }
  if (user && !user.user_metadata?.tour) sb.auth.updateUser({ data: { tour: 1 } }).catch(() => { });
}
export function startTour() { step = 0; showStep(); }

// Appelé au démarrage, une fois connecté et dans l'espace
// inApp : la visite ne se lance qu'une fois l'espace du couple créé ou rejoint
export function afterBoot(u, inApp) {
  user = u;
  const needCgu = u.user_metadata?.cgu !== CGU_V && !afterBoot.accepted;
  let seen = false; try { seen = !!localStorage.getItem('nd-tour-' + u.id); } catch (e) { }
  const needTour = inApp && !u.user_metadata?.tour && !seen && !afterBoot.toured;
  if (needCgu) { if ($('cguModal').hidden) showCgu(true); afterBoot.tour = needTour; }
  else if (needTour) { afterBoot.toured = true; startTour(); }
}

export function initGuide() {
  $('cguOk').onclick = async () => {
    $('cguOk').disabled = true;
    const { error } = await sb.auth.updateUser({ data: { cgu: CGU_V } });
    if (error) { $('cguOk').disabled = false; return; }
    $('cguModal').hidden = true; afterBoot.accepted = true;
    if (afterBoot.tour) { afterBoot.toured = true; startTour(); }
  };
  $('cguClose').onclick = () => $('cguModal').hidden = true;
  $('tourNext').onclick = () => { if (step < STEPS.length - 1) { step++; showStep(); } else endTour(); };
  $('tourPrev').onclick = () => { if (step > 0) { step--; showStep(); } };
  $('tourSkip').onclick = endTour;
  document.addEventListener('click', e => {
    if (e.target.closest('[data-cgu]')) { e.preventDefault(); showCgu(false); }
    if (e.target.closest('[data-tour]')) { e.preventDefault(); startTour(); }
  });
}
