import { sb, st, $, esc, fmt, toast, nameOf, listen } from './core.js?v=37';

/* =========================================================
   Boîte à suggestions : chacun envoie son avis ;
   l'administratrice du site voit et traite tout ce qui arrive.
   ========================================================= */
const KINDS = { idee: 'Idée', probleme: 'Problème', avis: 'Avis' };
const STATUS = { nouveau: 'Envoyée', lu: 'Lue', fait: 'Prise en compte' };
const heart = on => `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4 6.9 4c2.2 0 3.7 1.2 5.1 3 1.4-1.8 2.9-3 5.1-3C21 4 23.2 8.2 21.6 11.8 19.5 16.4 12 21 12 21z" fill="${on ? 'var(--a)' : 'none'}" stroke="var(--a)" stroke-width="1.8"/></svg>`;
let rating = 0, admin = false;

function drawRating() {
  $('sugRate').innerHTML = [1, 2, 3, 4, 5].map(n => `<button type="button" class="sugHeart" data-r="${n}" aria-label="${n} sur 5" aria-pressed="${n <= rating}">${heart(n <= rating)}</button>`).join('');
}

async function loadMine() {
  const { data } = await sb.from('suggestions').select('*').eq('user_id', st.me).order('created_at', { ascending: false }).limit(20);
  $('sugMine').innerHTML = (data || []).length ? `<p class="mute" style="margin:14px 0 6px">Tes suggestions</p>` + data.map(s => `<div class="sugItem"><div><b>${KINDS[s.kind]}</b> <span class="mute">· ${esc(fmt(s.created_at))} · ${STATUS[s.status] || 'Envoyée'}</span></div><p>${esc(s.body)}</p></div>`).join('') : '';
}

async function loadUsers() {
  const { data: s } = await sb.rpc('admin_stats'); if (!s) return;
  $('sugUsers').innerHTML = `<p><b>${s.users}</b> comptes · <b>${s.couples}</b> espaces · <b>${s.week}</b> nouveaux cette semaine</p>` +
    `<details><summary>Dernières inscriptions</summary>${(s.recent || []).map(r => `<p class="mute" style="margin:4px 0">${esc(fmt(r.created_at))} · ${r.display_name ? esc(r.display_name) : 'pas encore dans un espace'}</p>`).join('')}</details>`;
}
async function loadAdmin() {
  loadUsers();
  const f = $('sugFilter').value;
  let q = sb.from('suggestions').select('*').order('created_at', { ascending: false }).limit(200);
  if (f) q = q.eq('status', f);
  const { data } = await q;
  const rows = data || [];
  const avg = rows.filter(r => r.rating).map(r => r.rating), mean = avg.length ? (avg.reduce((a, b) => a + b, 0) / avg.length).toFixed(1) : '—';
  $('sugAdminStats').textContent = `${rows.length} suggestion${rows.length > 1 ? 's' : ''} · note moyenne ${mean} / 5`;
  $('sugAdminList').innerHTML = rows.length ? rows.map(s => `<div class="sugItem ${s.status}"><div><b>${KINDS[s.kind]}</b>${s.rating ? ` · ${s.rating}/5` : ''} <span class="mute">· ${esc(s.author_name || 'Anonyme')} · ${esc(fmt(s.created_at))}</span></div><p>${esc(s.body)}</p>
    <div class="row" style="margin-top:4px">${['nouveau', 'lu', 'fait'].map(k => `<button class="${s.status === k ? '' : 'ghost '}small" data-st="${k}" data-id="${s.id}">${STATUS[k]}</button>`).join('')}<button class="x small" data-del="${s.id}">Supprimer</button></div></div>`).join('') : '<p class="mute">Rien pour l\'instant.</p>';
  const n = rows.filter(r => r.status === 'nouveau').length;
  $('sugAdminCount').textContent = f === '' && n ? `${n} nouvelle${n > 1 ? 's' : ''}` : '';
}

export function initSuggest() {
  drawRating();
  $('sugRate').onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; rating = +b.dataset.r === rating ? 0 : +b.dataset.r; drawRating(); };
  $('sugSend').onclick = async () => {
    const body = $('sugBody').value.trim();
    if (!body) return $('sugMsg').textContent = 'Écris ta suggestion.';
    $('sugSend').disabled = true;
    const { error } = await sb.from('suggestions').insert({ kind: $('sugKind').value, rating: rating || null, body: body.slice(0, 2000), author_name: (st.members.find(m => m.user_id === st.me)?.display_name || '').slice(0, 60) });
    $('sugSend').disabled = false;
    if (error) { console.error(error); return $('sugMsg').textContent = 'Envoi impossible, réessaie.'; }
    $('sugBody').value = ''; rating = 0; drawRating(); $('sugMsg').textContent = 'Merci ! Ta suggestion a bien été envoyée.';
    loadMine(); if (admin) loadAdmin();
  };
  $('sugFilter').onchange = loadAdmin;
  $('sugAdminList').onclick = async e => {
    const s = e.target.closest('[data-st]'), d = e.target.closest('[data-del]');
    if (s) { await sb.from('suggestions').update({ status: s.dataset.st }).eq('id', s.dataset.id); loadAdmin(); }
    if (d && confirm('Supprimer cette suggestion ?')) { await sb.from('suggestions').delete().eq('id', d.dataset.del); loadAdmin(); }
  };
  listen('booted', async () => {
    loadMine();
    const { data } = await sb.rpc('is_admin');
    admin = !!data; $('sugAdmin').hidden = !admin;
    if (admin) loadAdmin();
  });
  listen('view', v => { if (v === 'style') { loadMine(); if (admin) loadAdmin(); } });
}
