import { st, $, toast, saveGame, onGame, partner, partnerName, notify, celebrate } from './core.js?v=57';

/* =========================================================
   « Un petit quelque chose pour toi » : une surprise à offrir.
   Code secret → pluie de fleurs → lettre écrite à la main → votre bande-son → message final.
   ========================================================= */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const keyOf = id => 'surprise-' + id;
const mine = () => st.games[keyOf(st.me)] || null;
const theirs = () => { const p = partner(); return p ? st.games[keyOf(p.user_id)] || null : null; };
const myName = () => (st.members.find(m => m.user_id === st.me) || {}).display_name || 'Moi';
let fontOk = false;
function font() { if (fontOk) return; fontOk = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@500;700&family=Playfair+Display:ital,wght@0,600;1,500&display=swap'; document.head.append(l); }

/* ---------- lecture de la surprise ---------- */
export function play(s, { from = '', preview = false, onOpen } = {}) {
  font();
  const el = document.createElement('div'); el.className = 'surp';
  el.innerHTML = `<div class="surpTop"><span>${esc(s.title || 'Un petit quelque chose pour toi')}</span><button class="surpX" aria-label="Fermer">Fermer</button></div><div class="surpStage"></div>`;
  document.body.append(el); document.body.classList.add('v3dOpen');
  const stage = el.querySelector('.surpStage');
  let alive = true; const timers = [];
  const later = (f, ms) => timers.push(setTimeout(() => alive && f(), ms));
  const close = () => { alive = false; timers.forEach(clearTimeout); cancelAnimationFrame(raf); el.remove(); document.body.classList.remove('v3dOpen'); };
  el.querySelector('.surpX').onclick = close;
  let raf = 0;

  /* 1. le cadenas */
  function lock() {
    const need = String(s.code || '').replace(/\D/g, '');
    if (!need) return flowers();
    let typed = '';
    stage.className = 'surpStage surpLock';
    stage.innerHTML = `<div class="surpHeart"></div><div class="surpDots">${need.split('').map(() => '<i></i>').join('')}</div>${s.hint ? `<p class="surpHint">${esc(s.hint)}</p>` : ''}<div class="surpPad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'ok'].map(k => `<button data-k="${k}" class="${k === 'C' ? 'c' : k === 'ok' ? 'ok' : ''}" aria-label="${k === 'ok' ? 'Valider' : k === 'C' ? 'Effacer' : k}">${k === 'ok' ? '<span class="surpMini"></span>' : k}</button>`).join('')}</div>`;
    const dots = [...stage.querySelectorAll('.surpDots i')];
    const show = () => dots.forEach((d, i) => d.classList.toggle('on', i < typed.length));
    const check = () => {
      if (typed === need) { navigator.vibrate?.([30, 40, 30]); stage.querySelector('.surpHeart').classList.add('beat'); later(flowers, 700); onOpen?.(); }
      else { stage.querySelector('.surpDots').classList.add('bad'); navigator.vibrate?.(120); later(() => { typed = ''; show(); stage.querySelector('.surpDots')?.classList.remove('bad'); }, 500); }
    };
    stage.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k;
      if (k === 'C') typed = typed.slice(0, -1); else if (k === 'ok') return check(); else if (typed.length < need.length) typed += k;
      show(); if (typed.length === need.length) later(check, 250);
    });
  }

  /* 2. la pluie de fleurs */
  function flowers() {
    stage.className = 'surpStage surpFlowers'; stage.innerHTML = '<canvas></canvas>';
    const c = stage.querySelector('canvas'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.width = stage.clientWidth * dpr, H = c.height = stage.clientHeight * dpr;
    const PAL = [['#f6a6b8', '#e0607e'], ['#f9d77a', '#e3a92b'], ['#9fd3c7', '#3e9c88'], ['#b9a5e8', '#7357c4'], ['#f4f1ec', '#cfc7bb'], ['#f08a5d', '#c9502a'], ['#e63946', '#9d1b2a'], ['#8ec5ff', '#3a78c9']];
    const fl = []; const n = Math.round(W * H / (dpr * dpr) / 2600);
    for (let i = 0; i < n; i++) fl.push({ x: Math.random() * W, y: Math.random() * H, r: (28 + Math.random() * 34) * dpr, t0: Math.random() * 2200, p: PAL[i % PAL.length], k: 5 + (i % 4), rot: Math.random() * 6 });
    fl.sort((a, b) => a.t0 - b.t0);
    const t0 = performance.now();
    const draw = now => {
      const t = now - t0; x.clearRect(0, 0, W, H);
      fl.forEach(f => {
        const g = Math.max(0, Math.min(1, (t - f.t0) / 900)); if (!g) return; const e = 1 - Math.pow(1 - g, 3), R = f.r * e;
        x.save(); x.translate(f.x, f.y); x.rotate(f.rot + e * .6);
        for (let L = 0; L < 3; L++) { const rr = R * (1 - L * .28); for (let i = 0; i < f.k; i++) { x.rotate(Math.PI * 2 / f.k); const gr = x.createRadialGradient(0, -rr * .5, 1, 0, -rr * .5, rr * .7); gr.addColorStop(0, L % 2 ? f.p[1] : f.p[0]); gr.addColorStop(1, L % 2 ? f.p[0] : f.p[1]); x.fillStyle = gr; x.beginPath(); x.ellipse(0, -rr * .5, rr * .42, rr * .55, 0, 0, Math.PI * 2); x.fill(); } x.rotate(.3); }
        x.fillStyle = '#f2c94c'; x.beginPath(); x.arc(0, 0, R * .14, 0, 7); x.fill(); x.fillStyle = '#6b8e23'; x.beginPath(); x.arc(0, 0, R * .07, 0, 7); x.fill();
        x.restore();
      });
      if (t < 4200) raf = requestAnimationFrame(draw); else { stage.classList.add('fade'); later(letter, 900); }
    };
    raf = requestAnimationFrame(draw);
  }

  /* 3. la lettre, écrite à la main */
  function letter() {
    const txt = String(s.letter || '').trim(); if (!txt) return songs();
    stage.className = 'surpStage surpRed';
    stage.innerHTML = `<div class="surpCard"><div class="surpHand" data-hand></div></div><button class="surpNext" hidden>Continuer</button>`;
    const h = stage.querySelector('[data-hand]'), parts = txt.split(/\n/);
    let i = 0; const full = parts.join('\n');
    const type = () => {
      if (!alive) return; i++;
      h.innerHTML = esc(full.slice(0, i)).replace(/\n/g, '<br>') + '<span class="surpCaret"></span>';
      h.parentElement.scrollTop = h.parentElement.scrollHeight;
      if (i < full.length) later(type, /[.,!?…]/.test(full[i - 1]) ? 260 : 38 + Math.random() * 40); else { h.querySelector('.surpCaret')?.remove(); stage.querySelector('.surpNext').hidden = false; }
    };
    stage.onclick = e => { if (e.target.closest('.surpNext')) return; if (i < full.length) { i = full.length - 1; } };
    stage.querySelector('.surpNext').onclick = songs;
    later(type, 500);
  }

  /* 4. notre bande-son */
  function songs() {
    const L = (s.songs || []).filter(x => x && (x.t || x.u)); if (!L.length) return final();
    stage.className = 'surpStage surpRed surpSongs';
    const cover = (t, i) => { const hues = [350, 20, 200, 280, 140, 40]; const h = hues[i % hues.length]; return `<div class="surpCover" style="background:linear-gradient(135deg,hsl(${h} 70% 55%),hsl(${(h + 40) % 360} 60% 28%))">${esc((t || '♪').trim().slice(0, 1).toUpperCase())}</div>`; };
    stage.innerHTML = `<h2 class="surpH">${esc(s.songsTitle || 'Notre bande-son')}</h2><p class="surpSub">LA MUSIQUE DE NOUS</p><div class="surpList">${L.map((x, i) => `<div class="surpSong" style="animation-delay:${i * .15}s">${cover(x.t, i)}<div><b>${esc(x.t || 'Sans titre')}</b><span>${esc(x.a || '')}</span>${x.n ? `<em>${esc(x.n)}</em>` : ''}</div>${/^https?:\/\//.test(x.u || '') ? `<a href="${esc(x.u)}" target="_blank" rel="noopener" aria-label="Écouter ${esc(x.t)}">Écouter</a>` : ''}</div>`).join('')}</div><button class="surpNext">Continuer</button>`;
    stage.querySelector('.surpNext').onclick = final;
  }

  /* 5. le message final, sous une pluie de cœurs */
  function final() {
    stage.className = 'surpStage surpRed surpEnd';
    stage.innerHTML = `<canvas></canvas><div class="surpBig" data-big></div><p class="surpFrom">${esc(from ? '— ' + from : '')}</p><div class="surpEndBtns" hidden><button data-again>Revoir depuis le début</button></div>`;
    const c = stage.querySelector('canvas'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    const W = c.width = stage.clientWidth * dpr, H = c.height = stage.clientHeight * dpr;
    const hs = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H - H, s: (8 + Math.random() * 16) * dpr, v: (20 + Math.random() * 50) * dpr, w: Math.random() * 6, a: .35 + Math.random() * .6 }));
    const heart = (px, py, sz) => { x.beginPath(); x.moveTo(px, py + sz * .3); x.bezierCurveTo(px, py, px - sz * .5, py, px - sz * .5, py + sz * .3); x.bezierCurveTo(px - sz * .5, py + sz * .6, px, py + sz * .8, px, py + sz); x.bezierCurveTo(px, py + sz * .8, px + sz * .5, py + sz * .6, px + sz * .5, py + sz * .3); x.bezierCurveTo(px + sz * .5, py, px, py, px, py + sz * .3); x.fill(); };
    let last = performance.now();
    const draw = now => { const dt = (now - last) / 1000; last = now; x.clearRect(0, 0, W, H); hs.forEach(h => { h.y += h.v * dt; h.x += Math.sin(now / 900 + h.w) * .4; if (h.y > H + 20) { h.y = -20; h.x = Math.random() * W; } x.fillStyle = `rgba(255,${60 + h.w * 10 | 0},${80 + h.w * 8 | 0},${h.a})`; heart(h.x, h.y, h.s); }); raf = requestAnimationFrame(draw); };
    raf = requestAnimationFrame(draw);
    const msg = String(s.final || 'Je t\'aime').trim(), big = stage.querySelector('[data-big]'); let i = 0;
    const type = () => { i++; big.innerHTML = esc(msg.slice(0, i)) + '<span class="surpCaret"></span>'; if (i < msg.length) later(type, 140); else { big.querySelector('.surpCaret')?.remove(); celebrate(6); navigator.vibrate?.([60, 40, 60]); stage.querySelector('.surpEndBtns').hidden = false; } };
    later(type, 800);
    stage.querySelector('[data-again]').onclick = () => { cancelAnimationFrame(raf); lock(); };
  }
  lock();
  return { close };
}

/* ---------- carte : créer / ouvrir ---------- */
export function initSurprise() {
  const W = $('surpriseWrap'); if (!W) return;
  const blank = () => ({ title: 'Un petit quelque chose pour toi', code: '', hint: '', letter: '', songsTitle: 'Notre bande-son', songs: [{}, {}, {}], final: 'Je t\'aime' });
  let draft = null;
  const render = () => {
    const t = theirs(), m = mine(), pn = partnerName();
    const d = draft || { ...blank(), ...(m || {}) }; draft = d;
    while ((d.songs || []).length < 3) d.songs.push({});
    W.innerHTML = `<div class="surpBox">
      ${t?.sent ? `<div class="surpGot"><div><b>${esc(pn)} t'a préparé une surprise</b><span class="mute">${esc(t.title || '')}${t.openedAt ? ' · déjà ouverte' : ''}</span></div><button data-open>Ouvrir</button></div>` : `<p class="mute">${esc(pn)} ne t'a pas encore envoyé de surprise.</p>`}
      <h3>Préparer une surprise pour ${esc(pn)}</h3>
      <p class="mute">${esc(pn)} devra d'abord taper un code secret, puis verra s'ouvrir une pluie de fleurs, ta lettre écrite à la main, votre bande-son et un dernier message sous une pluie de cœurs.</p>
      <label>Titre<input data-f="title" maxlength="60" value="${esc(d.title)}"></label>
      <div class="surpRow"><label>Code secret (chiffres)<input data-f="code" inputmode="numeric" maxlength="8" placeholder="ex. 181221" value="${esc(d.code)}"></label><label>Indice pour le code<input data-f="hint" maxlength="80" placeholder="ex. le jour où tout a commencé" value="${esc(d.hint)}"></label></div>
      <label>Ta lettre<textarea data-f="letter" rows="7" maxlength="4000" placeholder="Mon amour,&#10;je t'écris ceci parce que…">${esc(d.letter)}</textarea></label>
      <label>Titre de la playlist<input data-f="songsTitle" maxlength="40" value="${esc(d.songsTitle)}"></label>
      <div class="surpSongsEd">${d.songs.map((x, i) => `<div class="surpSongEd"><input data-s="${i}" data-k="t" placeholder="Titre" maxlength="60" value="${esc(x.t || '')}"><input data-s="${i}" data-k="a" placeholder="Artiste" maxlength="60" value="${esc(x.a || '')}"><input data-s="${i}" data-k="u" placeholder="Lien YouTube ou Spotify (facultatif)" maxlength="300" value="${esc(x.u || '')}"><input data-s="${i}" data-k="n" placeholder="Pourquoi cette chanson ? (facultatif)" maxlength="90" value="${esc(x.n || '')}"></div>`).join('')}</div>
      ${d.songs.length < 8 ? '<button class="ghost small" data-addsong>Ajouter une chanson</button>' : ''}
      <label>Message final<input data-f="final" maxlength="60" value="${esc(d.final)}"></label>
      <div class="row"><button class="ghost" data-preview>Aperçu</button><button data-send>${m?.sent ? 'Mettre à jour la surprise' : 'Envoyer à ' + esc(pn)}</button></div>
      ${m?.sent ? `<p class="mute">${m.openedAt ? `${esc(pn)} l'a ouverte le ${new Date(m.openedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : `Envoyée. ${esc(pn)} ne l'a pas encore ouverte.`}</p>` : ''}
    </div>`;
    W.querySelectorAll('[data-f]').forEach(i => i.oninput = () => { d[i.dataset.f] = i.dataset.f === 'code' ? i.value.replace(/\D/g, '') : i.value; if (i.dataset.f === 'code') i.value = d.code; });
    W.querySelectorAll('[data-s]').forEach(i => i.oninput = () => { d.songs[+i.dataset.s][i.dataset.k] = i.value; });
    W.querySelector('[data-addsong]')?.addEventListener('click', () => { d.songs.push({}); render(); });
    W.querySelector('[data-preview]').onclick = () => play(clean(d), { from: myName(), preview: true });
    W.querySelector('[data-send]').onclick = () => {
      const c = clean(d);
      if (c.code && c.code.length < 4) return toast('Le code doit avoir au moins 4 chiffres.');
      if (!c.letter.trim()) return toast('Écris au moins quelques mots dans la lettre.');
      saveGame(keyOf(st.me), { ...c, sent: Date.now(), openedAt: 0 });
      notify('note', 'Je t\'ai préparé une surprise… va dans Jeux, « Une surprise ».', { force: true });
      toast('Surprise envoyée à ' + pn); draft = null; document.activeElement?.blur(); setTimeout(render, 50);
    };
    W.querySelector('[data-open]')?.addEventListener('click', () => {
      const s = theirs(); if (!s) return;
      play(s, { from: partnerName(), onOpen: () => { if (!s.openedAt) { saveGame(keyOf(partner().user_id), { ...s, openedAt: Date.now() }); notify('note', 'J\'ai ouvert ta surprise…', { force: true }); } } });
    });
  };
  const clean = d => ({ title: (d.title || '').slice(0, 60), code: String(d.code || '').replace(/\D/g, '').slice(0, 8), hint: (d.hint || '').slice(0, 80), letter: (d.letter || '').slice(0, 4000), songsTitle: (d.songsTitle || '').slice(0, 40), songs: (d.songs || []).filter(x => x.t || x.u).map(x => ({ t: (x.t || '').slice(0, 60), a: (x.a || '').slice(0, 60), u: /^https?:\/\//.test(x.u || '') ? x.u.slice(0, 300) : '', n: (x.n || '').slice(0, 90) })).slice(0, 8), final: (d.final || 'Je t\'aime').slice(0, 60) });
  render();
  onGame('*', (x, k) => { if (String(k).startsWith('surprise-') && !W.contains(document.activeElement)) { if (k === keyOf(st.me)) draft = null; render(); } });
}
