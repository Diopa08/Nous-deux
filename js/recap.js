import { sb, st, $, esc, toast, uid, partnerName, onGame, saveGame, signedUrls, onTable, loadTable, notify, celebrate } from './core.js?v=28';
import { zipSync } from './vendor/fflate.esm.js';

/* =========================================================
   Récap du mois : on télécharge les photos d'un mois terminé
   (ZIP, qualité d'origine). Quand vous l'avez téléchargé tous
   les deux, les originaux sont supprimés et il reste une miniature.
   ========================================================= */
export const isArchived = p => /\/t-[^/]+$/.test(p || '');
const monthOf = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const monthName = k => { const [y, m] = k.split('-'); const s = new Date(+y, +m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };
const key = k => 'recap-' + k;
const clean = s => String(s || '').normalize('NFC').replace(/[\\/:*?"<>|\n\r\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
const busy = {};

function pending() {
  const cur = monthOf(Date.now()), by = {};
  (st.rows.memories || []).forEach(m => { if (isArchived(m.path)) return; const k = monthOf(m.created_at); if (k < cur) (by[k] ||= []).push(m); });
  return Object.entries(by).sort(([a], [b]) => a.localeCompare(b));
}

async function fetchAll(rows, msg) {
  const urls = await signedUrls(rows.map(r => r.path)), out = {};
  let n = 0;
  for (const r of rows) {
    const res = await fetch(urls[r.path]); if (!res.ok) throw new Error('photo ' + r.path);
    out[r.id] = await res.blob(); msg(`Préparation… ${++n} / ${rows.length}`);
  }
  return out;
}

function zipName(r, i, used) {
  const d = new Date(r.created_at), ext = (r.path.split('.').pop() || 'jpg').toLowerCase();
  const base = `${d.toISOString().slice(0, 10)} ${String(i + 1).padStart(3, '0')}${r.caption ? ' ' + clean(r.caption) : ''}`;
  let name = `${base}.${ext}`, k = 2; while (used.has(name)) name = `${base} (${k++}).${ext}`; used.add(name); return name;
}

const blobs = {};   // photos déjà chargées pendant le téléchargement, réutilisées pour les miniatures
async function download(k, rows, msg) {
  const got = await fetchAll(rows, msg); blobs[k] = got;
  const files = {}, used = new Set();
  for (const [i, r] of rows.entries()) files[zipName(r, i, used)] = [new Uint8Array(await got[r.id].arrayBuffer()), { level: 0, mtime: new Date(r.created_at) }];
  msg('Création du fichier…');
  const zip = zipSync(files), url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
  const a = document.createElement('a'); a.href = url; a.download = `Nous deux - souvenirs ${k}.zip`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function thumb(blob) {
  const bmp = await createImageBitmap(blob), s = Math.min(1, 320 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .72));
}

// Remplace chaque original par une miniature, puis supprime l'original. Reprend là où ça s'est arrêté.
async function archive(k, msg) {
  if (busy[k]) return; busy[k] = true;
  try {
    const s = st.games[key(k)] || {};
    if (s.lock && s.lock.by !== st.me && Date.now() - s.lock.at < 10 * 60e3) return;
    await saveGame(key(k), { ...s, lock: { by: st.me, at: Date.now() } });
    await loadTable('memories');
    const rows = (st.rows.memories || []).filter(m => !isArchived(m.path) && monthOf(m.created_at) === k);
    const have = blobs[k] || {}, need = rows.filter(r => !have[r.id]);
    if (need.length) Object.assign(have, await fetchAll(need, msg));
    let n = 0;
    for (const r of rows) {
      const orig = r.path, t = await thumb(have[r.id]), path = `${st.couple.id}/t-${uid()}.jpg`;
      const up = await sb.storage.from('photos').upload(path, t, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      const { error } = await sb.from('memories').update({ path }).eq('id', r.id); if (error) { await sb.storage.from('photos').remove([path]); throw error; }
      await sb.storage.from('photos').remove([orig]);
      msg(`Allègement… ${++n} / ${rows.length}`);
    }
    delete blobs[k];
    const s2 = st.games[key(k)] || {}; delete s2.lock;
    await saveGame(key(k), { ...s2, done: Date.now() });
    await loadTable('memories');
    toast(`${monthName(k)} : les originaux sont supprimés, les miniatures restent.`);
  } catch (e) { console.error(e); toast('Allègement interrompu, il reprendra à la prochaine ouverture.'); }
  finally { busy[k] = false; }
}

function render() {
  const list = pending(), box = $('recapCard');
  box.hidden = !list.length; if (!list.length) return;
  const other = st.members.find(m => m.user_id !== st.me)?.user_id;
  $('recapList').innerHTML = list.map(([k, rows]) => {
    const s = st.games[key(k)] || {}, by = s.by || [], me = by.includes(st.me), him = other && by.includes(other);
    const state = me && him ? 'Allègement en cours…' : me ? `Tu l'as. En attente de ${esc(partnerName())}.` : him ? `${esc(partnerName())} l'a déjà. À toi !` : 'À télécharger par vous deux.';
    return `<div class="recapRow" data-k="${k}"><div><b>${monthName(k)}</b><span class="mute">${rows.length} photo${rows.length > 1 ? 's' : ''} · ${state}</span><span class="mute recapMsg"></span></div>
      ${me ? '' : `<button data-dl="${k}">Télécharger le ZIP</button><button class="ghost" data-ok="${k}" hidden>C'est bon, j'ai le fichier</button>`}</div>`;
  }).join('');
  // l'appareil qui a confirmé en dernier allège tout de suite ; sinon n'importe lequel reprend après 5 min
  list.forEach(([k]) => { const s = st.games[key(k)] || {}, by = s.by || []; if (other && by.includes(st.me) && by.includes(other) && !s.done && (s.closer === st.me || Date.now() - (s.bothAt || 0) > 5 * 60e3)) archive(k, t => setMsg(k, t)); });
}
const setMsg = (k, t) => { const el = document.querySelector(`.recapRow[data-k="${k}"] .recapMsg`); if (el) el.textContent = t ? ' · ' + t : ''; };

export function initRecap() {
  $('recapList').onclick = async e => {
    const dl = e.target.closest('[data-dl]'), ok = e.target.closest('[data-ok]');
    if (dl) {
      const k = dl.dataset.dl, rows = pending().find(([m]) => m === k)?.[1] || [];
      dl.disabled = true;
      try { await download(k, rows, t => setMsg(k, t)); setMsg(k, 'Vérifie que le fichier est bien enregistré, puis confirme.'); dl.nextElementSibling.hidden = false; dl.textContent = 'Télécharger à nouveau'; }
      catch (err) { console.error(err); toast('Téléchargement impossible, réessaie.'); setMsg(k, ''); }
      dl.disabled = false;
    }
    if (ok) {
      const k = ok.dataset.ok, s = st.games[key(k)] || {}, by = [...new Set([...(s.by || []), st.me])];
      const both = by.length >= 2;
      await saveGame(key(k), { ...s, by, ...(both ? { bothAt: Date.now(), closer: st.me } : {}) });
      notify('photo', `${monthName(k)} : j'ai téléchargé le récap, à toi !`, { force: true });
      if (by.length >= 2) celebrate(4);
      render();
    }
  };
  onTable('memories', render);
  onGame('*', (d, k) => { if (!k.startsWith('recap-')) return; if (d?.done) loadTable('memories'); else render(); });
  setInterval(() => { if (location.hash === '#souvenirs') render(); }, 60e3);
}
