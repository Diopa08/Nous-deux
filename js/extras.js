import { sb, st, $, esc, fmt, toast, floatEmo, celebrate, nameOf, partner, partnerName, q, notify, listen, send, onTable, loadTable, signedUrls, localDay, recoveryMode } from './core.js?v=30';
import { VAPID_PUBLIC } from './config.js?v=30';

/* =========================================================
   Accueil : heures, humeurs, compteurs ; dates importantes ;
   lettres scellées ; PDF du livre ; notifications ; installation ;
   apparence ; compte (mot de passe, suppression)
   ========================================================= */
const myTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };
const me = () => st.members.find(m => m.user_id === st.me) || {};
const him = () => partner() || null;
const DAY = 86400000;
const LOCK = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const ago = t => { const m = Math.round((Date.now() - Date.parse(t)) / 60000); if (!t || isNaN(m)) return ''; if (m < 1) return 'à l\'instant'; if (m < 60) return `il y a ${m} min`; const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`; return `il y a ${Math.round(h / 24)} j`; };

/* ---------- Nos heures ---------- */
function clockOf(tz) {
  const d = new Date(), o = tz ? { timeZone: tz } : {};
  const time = d.toLocaleTimeString('fr-FR', { ...o, hour: '2-digit', minute: '2-digit' });
  const h = +d.toLocaleString('en-GB', { ...o, hour: '2-digit', hour12: false }) % 24;
  const off = (() => { try { const s = d.toLocaleString('en-US', { ...o, timeZoneName: 'shortOffset' }).split('GMT')[1] || '0'; const [hh, mm] = s.split(':'); return (+hh || 0) * 60 + Math.sign(+hh || 1) * (+mm || 0); } catch (e) { return 0; } })();
  const mood = h < 6 ? 'dort sûrement' : h < 9 ? 'se réveille' : h < 12 ? 'matinée' : h < 14 ? 'pause de midi' : h < 18 ? 'après-midi' : h < 21 ? 'soirée' : 'bientôt la nuit';
  return { time, h, off, mood };
}
function renderClocks() {
  const m = me(), p = him(), mine = clockOf(m.tz || myTz()), his = p ? clockOf(p.tz) : null;
  const card = (name, city, c, known) => `<div class="clock"><div class="n">${esc(name)}</div><div class="t">${c.time}</div><div class="s">${esc(city || '')}${city ? ' · ' : ''}${known ? c.mood : 'fuseau inconnu'}</div></div>`;
  $('clocks').innerHTML = card('Chez moi', m.city, mine, true) + (p ? card('Chez ' + (p.display_name || 'lui'), p.city, his, !!p.tz) : '<div class="clock"><div class="n">Chez ton cœur</div><div class="s">Il apparaîtra ici quand il aura rejoint votre espace.</div></div>');
  if (p && p.tz) { const d = (his.off - mine.off) / 60; $('clockNote').textContent = d === 0 ? 'Vous vivez à la même heure' : `Décalage de ${Math.abs(d)} h (${d > 0 ? 'il est en avance sur toi' : 'il est en retard sur toi'})`; }
  else $('clockNote').textContent = p ? 'Son heure s\'affichera dès qu\'il aura ouvert la nouvelle version de l\'app.' : '';
}

/* ---------- Humeurs ---------- */
const MOODS = ['😊', '🥰', '😂', '😌', '😴', '🥺', '😔', '😤', '🤒', '🤯', '💪', '🔥'];
let moodSel = '';
function renderMoods() {
  const show = (who, mem) => { const [e, t] = String(mem?.mood || '').split('|'); return `<div class="mood"><span class="e">${esc(e || '·')}</span><div><b>${esc(who)}</b><span>${e ? esc(t || '') + (t ? ' · ' : '') + ago(mem.mood_at) : 'Pas encore d\'humeur'}</span></div></div>`; };
  const p = him();
  $('moods').innerHTML = show('Moi', me()) + (p ? show(p.display_name || 'Lui', p) : '');
  const cur = String(me().mood || '').split('|')[0]; moodSel ||= cur;
  $('moodPick').innerHTML = MOODS.map(e => `<button data-m="${e}" class="${e === moodSel ? 'sel' : ''}" aria-label="Humeur ${e}">${e}</button>`).join('');
}

/* ---------- Compteurs (ensemble, série, prochaine date) ---------- */
let days = new Set();
async function loadDays() {
  const since = localDay(new Date(Date.now() - 400 * DAY));
  const { data } = await sb.from('activity_days').select('day').eq('couple_id', st.couple.id).gte('day', since);
  days = new Set((data || []).map(r => r.day)); renderStats();
}
function streaks() {
  let cur = 0, d = new Date(); if (!days.has(localDay(d))) d = new Date(Date.now() - DAY);
  while (days.has(localDay(d))) { cur++; d = new Date(d.getTime() - DAY); }
  const all = [...days].sort(); let best = 0, run = 0, prev = null;
  for (const x of all) { run = prev && (Date.parse(x) - Date.parse(prev)) === DAY ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  return { cur, best };
}
function nextOf(ev) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  let d = new Date(ev.day + 'T00:00:00');
  if (ev.yearly) { d.setFullYear(t.getFullYear()); if (d < t) d.setFullYear(t.getFullYear() + 1); }
  return { date: d, inDays: Math.round((d - t) / DAY), years: ev.yearly ? d.getFullYear() - +ev.day.slice(0, 4) : 0 };
}
function renderStats() {
  const S = st.settings, out = [];
  if (S.together) { const n = Math.floor((Date.now() - Date.parse(S.together + 'T00:00:00')) / DAY) + 1; if (n > 0) out.push(`<div class="stat"><b>${n.toLocaleString('fr-FR')}</b><span>jours ensemble</span></div>`); }
  const { cur, best } = streaks();
  out.push(`<div class="stat"><b>🔥 ${cur}</b><span>jour${cur > 1 ? 's' : ''} d'affilée à se parler ou jouer${best > cur ? ` · record ${best}` : ''}</span></div>`);
  const evs = (st.rows.events || []).map(e => ({ e, n: nextOf(e) })).filter(x => x.n.inDays >= 0).sort((a, b) => a.n.inDays - b.n.inDays);
  if (evs[0]) { const { e, n } = evs[0]; out.push(`<div class="stat${n.inDays === 0 ? ' today' : ''}"><b>${n.inDays === 0 ? esc(e.emoji) + ' Aujourd\'hui' : 'J-' + n.inDays}</b><span>${esc(e.title)}${n.years > 0 ? ` · ${n.years} an${n.years > 1 ? 's' : ''}` : ''}</span></div>`); }
  $('stats').innerHTML = out.join('');
}

/* ---------- Dates importantes ---------- */
function renderEvents() {
  const evs = (st.rows.events || []).map(e => ({ e, n: nextOf(e) })).sort((a, b) => (a.n.inDays < 0) - (b.n.inDays < 0) || a.n.inDays - b.n.inDays);
  $('events').innerHTML = evs.length ? evs.map(({ e, n }) => `<div class="ev${n.inDays === 0 ? ' today' : ''}"><span class="e">${esc(e.emoji)}</span><div><b>${esc(e.title)}</b><span>${n.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${e.yearly ? ' · tous les ans' : ''}${n.years > 0 ? ` · ${n.years} an${n.years > 1 ? 's' : ''}` : ''}</span></div><span class="d">${n.inDays === 0 ? 'Aujourd\'hui' : n.inDays > 0 ? 'J-' + n.inDays : 'Passé'}</span><button class="x" data-del="events:${esc(e.id)}" aria-label="Supprimer">✕</button></div>`).join('')
    : '<p class="mute">Ajoutez vos dates : le jour où vous vous êtes dit oui, vos anniversaires, les retrouvailles…</p>';
  renderStats();
}

/* ---------- Lettres scellées ---------- */
let letters = { mine: [], open: [], sealed: [] };
async function loadLetters() {
  if (!st.couple) return;
  const [mine, open, sealed] = await Promise.all([
    sb.from('letters').select('*').eq('couple_id', st.couple.id).eq('author', st.me).order('open_at'),
    sb.from('letters').select('*').eq('couple_id', st.couple.id).neq('author', st.me).order('open_at', { ascending: false }),
    sb.rpc('sealed_letters'),
  ]);
  letters = { mine: mine.data || [], open: open.data || [], sealed: sealed.data || [] };
  renderLetters();
}
const until = t => { const ms = Date.parse(t) - Date.now(); if (ms <= 0) return 'maintenant'; const d = Math.floor(ms / DAY), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60; return d ? `dans ${d} j ${h} h` : h ? `dans ${h} h ${m} min` : `dans ${m} min`; };
function env(l, kind) {
  const date = new Date(l.open_at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const sub = kind === 'sealed' ? `S'ouvre ${until(l.open_at)}` : kind === 'open' ? (l.opened_at ? 'Lue le ' + new Date(l.opened_at).toLocaleDateString('fr-FR') : 'Prête à être ouverte !') : (Date.parse(l.open_at) > Date.now() ? 'Scellée jusqu\'au ' + date : l.opened_at ? '✓ Lue le ' + new Date(l.opened_at).toLocaleDateString('fr-FR') : 'Peut être ouverte depuis le ' + date);
  const locked = kind === 'sealed' || (kind === 'mine' && Date.parse(l.open_at) > Date.now());
  return `<button class="env ${locked ? 'locked' : 'open'}" data-l="${esc(l.id)}" data-k="${kind}"><span class="seal">${locked ? LOCK : '♥'}</span><span class="cap"><b>${esc(l.title)}</b>${esc(sub)}</span></button>`;
}
function renderLetters() {
  const { mine, open, sealed } = letters;
  $('lForMe').innerHTML = [...open.filter(l => !l.opened_at).map(l => env(l, 'open')), ...sealed.map(l => env(l, 'sealed')), ...open.filter(l => l.opened_at).map(l => env(l, 'open'))].join('') || '<p class="mute">Aucune lettre pour toi pour l\'instant.</p>';
  $('lMine').innerHTML = mine.map(l => env(l, 'mine')).join('') || '<p class="mute">Tu n\'as pas encore écrit de lettre.</p>';
  const ready = open.filter(l => !l.opened_at).length;
  const a = document.querySelector('#nav a[href="#lettres"]'); if (a) a.textContent = ready ? `Lettres (${ready})` : 'Lettres';
}
function presets() {
  const S = st.settings, list = [['Dans 1 semaine', Date.now() + 7 * DAY], ['Dans 1 mois', Date.now() + 30 * DAY]];
  if (S.reunion && Date.parse(S.reunion) > Date.now()) list.push(['Nos retrouvailles', Date.parse(S.reunion)]);
  if (S.together) { const t = new Date(S.together + 'T09:00:00'), n = new Date(); t.setFullYear(n.getFullYear()); if (t < n) t.setFullYear(n.getFullYear() + 1); list.push(['Notre anniversaire', +t]); }
  $('lPresets').innerHTML = list.map(([l, t]) => `<button type="button" data-t="${t}">${esc(l)}</button>`).join('');
}
const toLocalInput = ms => { const d = new Date(ms); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

/* ---------- Livre en PDF ---------- */
async function exportBook() {
  const ch = st.rows.chapters || [], S = st.settings;
  if (!ch.length) return toast('Écrivez d\'abord un chapitre.');
  $('bkPdf').disabled = true; $('bkPdf').textContent = 'Préparation…';
  const urls = await signedUrls([S.cover || '', ...ch.map(c => c.photo_path || '')].filter(Boolean));
  const names = st.members.map(m => m.display_name).filter(Boolean).join(' & ');
  const paras = b => String(b || '').split(/\n\s*\n/).filter(p => p.trim()).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
  $('printBook').innerHTML = `<section class="pcover"><h1>${esc(S.bookTitle || 'Le livre de notre histoire')}</h1>${S.cover && urls[S.cover] ? `<img src="${esc(urls[S.cover])}" alt="">` : ''}<div>${esc(names)}</div><div style="font-size:10pt;color:#777;margin-top:4mm">${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</div></section>
    <section class="ptoc"><h2>Sommaire</h2><ol>${ch.map(c => `<li>${esc(c.title || 'Sans titre')}${c.when_text ? ` — <i>${esc(c.when_text)}</i>` : ''}</li>`).join('')}</ol></section>
    ${ch.map((c, i) => `<section class="pch"><div class="w">Chapitre ${i + 1}${c.when_text ? ' · ' + esc(c.when_text) : ''}</div><h2>${esc(c.title || 'Sans titre')}</h2>${c.photo_path && urls[c.photo_path] ? `<img src="${esc(urls[c.photo_path])}" alt="">` : ''}${paras(c.body)}</section>`).join('')}
    <section class="pend">… à suivre</section>`;
  await Promise.all([...$('printBook').querySelectorAll('img')].map(im => im.decode().catch(() => { })));
  $('bkPdf').disabled = false; $('bkPdf').textContent = 'PDF';
  toast('Choisis « Enregistrer en PDF » comme imprimante');
  setTimeout(() => window.print(), 300);
}

/* ---------- Notifications push ---------- */
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))); };
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
async function saveSub(sub) {
  const j = sub.toJSON();
  const { error } = await sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: st.me, couple_id: st.couple.id });
  if (error) throw error;
}
async function pushStatus() {
  if (!pushSupported()) { $('pushBtn').hidden = true; $('pushInfo').textContent = isIOS && !standalone ? 'Sur iPhone, installe d\'abord l\'app (bouton Partager → « Sur l\'écran d\'accueil »), puis ouvre-la depuis l\'icône pour activer les notifications.' : 'Ce navigateur ne gère pas les notifications. Essaie avec Chrome, Edge ou Firefox.'; return; }
  const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
  if (Notification.permission === 'denied') { $('pushInfo').textContent = 'Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur (cadenas à côté de l\'adresse).'; $('pushBtn').hidden = true; return; }
  if (sub && Notification.permission === 'granted') { try { await saveSub(sub); } catch (e) { } $('pushInfo').textContent = '✓ Notifications activées sur cet appareil. Tu seras prévenu·e des appels, mots doux, lettres, jeux et dates importantes.'; $('pushBtn').hidden = true; $('pushTest').hidden = false; return; }
  $('pushBtn').hidden = false; $('pushTest').hidden = true;
}
async function enablePush() {
  try {
    const perm = await Notification.requestPermission(); if (perm !== 'granted') return pushStatus();
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
    await saveSub(sub); toast('Notifications activées'); pushStatus();
  } catch (e) { console.error(e); toast('Impossible d\'activer les notifications sur cet appareil.'); }
}

/* ---------- Installation (PWA) ---------- */
let installEvt = null;
function installStatus() {
  if (standalone) { $('installInfo').textContent = '✓ L\'app est installée sur cet appareil.'; $('installBtn').hidden = true; return; }
  if (installEvt) { $('installInfo').textContent = 'Ajoute « Nous deux » sur ton écran d\'accueil : elle s\'ouvrira en plein écran, comme une vraie app.'; $('installBtn').hidden = false; return; }
  $('installBtn').hidden = true;
  $('installInfo').textContent = isIOS ? 'Sur iPhone (Safari) : touche le bouton Partager puis « Sur l\'écran d\'accueil ».' : 'Dans le menu du navigateur (⋮), choisis « Installer l\'application » ou « Ajouter à l\'écran d\'accueil ».';
}

/* ---------- Apparence ---------- */
export function applyTheme() { let t = ''; try { t = localStorage.getItem('nd-theme') || ''; } catch (e) { } if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme();

/* ---------- Mot de passe oublié ---------- */
function showRecover() { ['auth', 'onboard', 'app'].forEach(id => $(id).hidden = true); $('recover').hidden = false; }
if (recoveryMode) showRecover();
sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') showRecover(); });

export function initExtras() {
  // service worker
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.view) location.hash = e.data.view; });

  // mot de passe oublié
  $('aForgot').onclick = async () => {
    const email = $('aEmail').value.trim(), m = $('aMsg');
    if (!/^\S+@\S+\.\S+$/.test(email)) { m.className = 'formmsg'; m.textContent = 'Écris d\'abord ton adresse email dans le champ ci-dessus.'; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    m.className = 'formmsg' + (error ? '' : ' info');
    m.textContent = error ? (/rate|limit/i.test(error.message) ? 'Trop de demandes, réessaie dans une heure.' : error.message) : 'Si un compte existe, un email avec un lien vient d\'être envoyé. Ouvre-le sur cet appareil.';
  };
  $('recForm').onsubmit = async e => {
    e.preventDefault(); const a = $('rPass').value, b = $('rPass2').value, m = $('rMsg');
    if (a.length < 6) return m.textContent = '6 caractères minimum.'; if (a !== b) return m.textContent = 'Les deux mots de passe ne sont pas identiques.';
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return m.textContent = error.message;
    m.className = 'formmsg info'; m.textContent = 'Mot de passe changé ✓'; setTimeout(() => { location.hash = ''; location.reload(); }, 1200);
  };

  // compte
  $('cPassBtn').onclick = async () => {
    const a = $('cPass').value, b = $('cPass2').value;
    if (a.length < 6) return $('cMsg2').textContent = '6 caractères minimum.'; if (a !== b) return $('cMsg2').textContent = 'Les deux mots de passe ne sont pas identiques.';
    const { error } = await sb.auth.updateUser({ password: a }); $('cMsg2').textContent = error ? error.message : 'Mot de passe changé ✓'; if (!error) { $('cPass').value = $('cPass2').value = ''; }
  };
  $('delBtn').onclick = async () => {
    if ($('delConfirm').value.trim().toUpperCase() !== 'SUPPRIMER') return toast('Écris SUPPRIMER pour confirmer.');
    $('delBtn').disabled = true;
    try {
      if (st.members.length <= 1) {   // dernière personne : on efface aussi les photos de l'espace
        const folder = st.couple.id;
        for (let i = 0; i < 50; i++) { const { data } = await sb.storage.from('photos').list(folder, { limit: 100 }); if (!data?.length) break; await sb.storage.from('photos').remove(data.map(f => folder + '/' + f.name)); }
      }
      const reg = await navigator.serviceWorker?.getRegistration(); const sub = await reg?.pushManager?.getSubscription(); await sub?.unsubscribe();
      const { error } = await sb.rpc('delete_my_account'); if (error) throw error;
      await sb.auth.signOut().catch(() => { }); try { localStorage.clear(); } catch (e) { }
      alert('Ton compte a été supprimé.'); location.hash = ''; location.reload();
    } catch (e) { console.error(e); toast('Suppression impossible : ' + (e.message || '')); $('delBtn').disabled = false; }
  };

  // apparence et économie de données
  try { $('themeSel').value = localStorage.getItem('nd-theme') || ''; $('ecoChk').checked = localStorage.getItem('nd-eco') === '1'; } catch (e) { }
  $('themeSel').onchange = () => { try { localStorage.setItem('nd-theme', $('themeSel').value); } catch (e) { } applyTheme(); };
  $('ecoChk').onchange = () => { try { localStorage.setItem('nd-eco', $('ecoChk').checked ? '1' : '0'); } catch (e) { } import('./call.js?v=30').then(m => m.applyEco?.()); toast($('ecoChk').checked ? 'Économie de données activée' : 'Qualité normale'); };

  // installation
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; installStatus(); });
  addEventListener('appinstalled', () => { installEvt = null; $('installInfo').textContent = '✓ L\'app est installée.'; $('installBtn').hidden = true; });
  $('installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => { }); installEvt = null; installStatus(); };
  installStatus();

  // notifications
  $('pushBtn').onclick = enablePush;
  $('pushTest').onclick = async () => { const reg = await navigator.serviceWorker.ready; reg.showNotification('Nous deux', { body: 'Les notifications marchent sur cet appareil', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png' }); };

  // humeurs
  $('moodPick').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; moodSel = b.dataset.m; renderMoods(); };
  $('moodSave').onclick = async () => {
    if (!moodSel) return toast('Choisis un emoji'); const txt = $('moodText').value.trim().slice(0, 60);
    await q(sb.from('members').update({ mood: moodSel + (txt ? '|' + txt : ''), mood_at: new Date().toISOString() }).eq('user_id', st.me));
    const m = st.members.find(x => x.user_id === st.me); if (m) { m.mood = moodSel + (txt ? '|' + txt : ''); m.mood_at = new Date().toISOString(); }
    $('moodText').value = ''; renderMoods(); toast('Humeur partagée'); notify('mood', moodSel + (txt ? ' ' + txt : ''));
  };

  // dates importantes
  onTable('events', renderEvents);
  $('eAdd').onclick = async () => {
    const title = $('eTitle').value.trim(), day = $('eDay').value; if (!title || !day) return toast('Titre et date nécessaires');
    await q(sb.from('events').insert({ couple_id: st.couple.id, title, day, emoji: $('eEmoji').value, yearly: $('eYearly').checked }));
    $('eTitle').value = ''; $('eDay').value = ''; loadTable('events'); toast('Date ajoutée');
  };

  // lettres
  $('lPresets').onclick = e => { const b = e.target.closest('[data-t]'); if (b) $('lWhen').value = toLocalInput(+b.dataset.t); };
  $('lSend').onclick = async () => {
    const title = $('lTitle').value.trim(), body = $('lBody').value.trim(), w = $('lWhen').value;
    if (!title || !body) return $('lMsg').textContent = 'Écris un titre et ta lettre.'; if (!w || Date.parse(w) <= Date.now()) return $('lMsg').textContent = 'Choisis une date dans le futur.';
    $('lSend').disabled = true;
    try { await q(sb.from('letters').insert({ couple_id: st.couple.id, title, body, open_at: new Date(w).toISOString() })); $('lTitle').value = $('lBody').value = $('lWhen').value = ''; $('lMsg').textContent = 'Lettre scellée !'; celebrate(); notify('letter', `« ${title} » — à ouvrir le ${new Date(w).toLocaleDateString('fr-FR')}`, { force: true }); send('letter-new', {}); loadLetters(); } catch (e) { }
    $('lSend').disabled = false;
  };
  const openLetter = async id => {
    const l = [...letters.open, ...letters.mine].find(x => x.id === id); if (!l) return;
    $('lRead').innerHTML = `<h3>${esc(l.title)}</h3><div class="mute" style="font:14px 'DM Sans'">${l.author === st.me ? 'Ta lettre' : 'De ' + esc(nameOf(l.author))} · écrite le ${new Date(l.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</div><div style="margin-top:14px">${esc(l.body)}</div>`;
    $('lReadCard').hidden = false; $('lReadCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (l.author !== st.me && !l.opened_at) { celebrate(); await sb.from('letters').update({ opened_at: new Date().toISOString() }).eq('id', l.id); loadLetters(); }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('.env[data-l]'); if (!b) return;
    if (b.dataset.k === 'sealed') { const l = letters.sealed.find(x => x.id === b.dataset.l); return toast('Encore un peu de patience : elle s\'ouvre ' + until(l?.open_at)); }
    if (b.dataset.k === 'mine') { const l = letters.mine.find(x => x.id === b.dataset.l); if (l && Date.parse(l.open_at) > Date.now()) { if (confirm('Relire ta lettre ? (OK)\nPour la supprimer, choisis Annuler puis confirme.')) return openLetter(l.id); if (confirm('Supprimer définitivement cette lettre ?')) { sb.from('letters').delete().eq('id', l.id).then(loadLetters); } return; } }
    openLetter(b.dataset.l);
  });
  $('lClose').onclick = () => { $('lReadCard').hidden = true; };
  listen('letter-new', loadLetters);
  setInterval(() => { if (location.hash === '#lettres') { if (letters.sealed.some(l => Date.parse(l.open_at) <= Date.now())) loadLetters(); else renderLetters(); } }, 30000);

  // livre en PDF
  $('bkPdf').onclick = exportBook;

  // rafraîchissements
  listen('members', () => { renderClocks(); renderMoods(); renderStats(); presets(); });
  listen('active-day', d => { days.add(d); renderStats(); });
  listen('settings', () => { renderStats(); presets(); });
  listen('view', v => { if (v === 'lettres') { loadLetters(); presets(); } if (v === 'style') { pushStatus(); installStatus(); } if (v === 'nous') { renderClocks(); renderStats(); } });
  setInterval(renderClocks, 20000);
  listen('booted', async () => {
    const tz = myTz(); if (tz && me().tz !== tz) { await sb.from('members').update({ tz }).eq('user_id', st.me); const m = st.members.find(x => x.user_id === st.me); if (m) m.tz = tz; }
    renderClocks(); renderMoods(); loadDays(); loadLetters(); presets(); if (pushSupported()) pushStatus().catch(() => { });
  });
}
