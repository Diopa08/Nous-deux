import { st, $, esc, toast, celebrate, nameOf, partner, onGame, saveGame, listen, send, notify } from './core.js?v=46';

/* =========================================================
   Moteur commun des séries d'escape games.
   Chaque série fournit ses épisodes, énigmes, objets et décors ;
   le moteur gère les salles (ensemble ou séparés), la synchro,
   les indices, le chrono, le carnet et les records.
   ========================================================= */
const clone = o => JSON.parse(JSON.stringify(o || {}));
const clock = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const other = () => partner()?.user_id || null;
const chev = up => `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="${up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DIG = '0123456789', ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* petits outils de dessin partagés */
export const obj = (id, label, inner) => `<g class="eo" data-o="${id}" tabindex="0" role="button" aria-label="${esc(label)}">${inner}</g>`;
export function base(w1, w2, floor, extra = '') {
  return `<defs><linearGradient id="sw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${w1}"/><stop offset="1" stop-color="${w2}"/></linearGradient><radialGradient id="sl" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#ffd98a" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>
  <rect width="800" height="330" fill="url(#sw)"/>${extra}<rect y="322" width="800" height="10" fill="#1a110b"/><rect y="330" width="800" height="120" fill="${floor}"/>${[350, 375, 405, 440].map(y => `<line x1="0" x2="800" y1="${y}" y2="${y}" stroke="#00000033"/>`).join('')}`;
}
export const shade = '<rect width="800" height="450" fill="url(#sl)" pointer-events="none"/>';
export const paper = (x, y, r = -6) => `<g transform="rotate(${r} ${x + 30} ${y + 20})"><rect x="${x}" y="${y}" width="60" height="40" fill="#f3e6c4" stroke="#8a7a5a"/><line x1="${x + 8}" x2="${x + 50}" y1="${y + 14}" y2="${y + 14}" stroke="#8a7a5a"/><line x1="${x + 8}" x2="${x + 44}" y1="${y + 24}" y2="${y + 24}" stroke="#8a7a5a"/></g>`;
export const lock = (x, y) => `<path d="M${x - 9} ${y}v-8a9 9 0 0 1 18 0v8" fill="none" stroke="#c9ccd6" stroke-width="4"/><rect x="${x - 14}" y="${y}" width="28" height="22" rx="4" fill="#d4a64a" stroke="#2a1a10" stroke-width="2"/>`;
export const sym = (t, s = 40, fill = '#d4a64a') => { const h = s / 2; const d = { cercle: `<circle cx="${h}" cy="${h}" r="${h - 3}"/>`, petit: `<circle cx="${h}" cy="${h}" r="${h / 2.4}"/>` }[t]; return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><g fill="${fill}">${d}</g></svg>`; };

let actx;
function tone(k) {
  let h = 0; for (const ch of String(k)) h = (h * 31 + ch.charCodeAt(0)) % 997;
  const f = { Grave: 140, Aigu: 520 }[k] || 300 + (h % 12) * 40;
  try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), v = actx.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(.22, actx.currentTime); v.gain.exponentialRampToValueAtTime(.001, actx.currentTime + .6); o.connect(v).connect(actx.destination); o.start(); o.stop(actx.currentTime + .6); } catch (e) { }
}
function tog(s, i) { const r = Math.floor(i / 3), c = i % 3;[[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([y, x]) => { if (y >= 0 && y < 3 && x >= 0 && x < 3) s[y * 3 + x] = !s[y * 3 + x]; }); }

export function createSeries(cfg) {
  const { id, KEY, REC, NOTE, ITEMS, EPS, P, SCENES, ROOMSCENE, OWNER = {} } = cfg;
  const PENALTY = cfg.penalty || 60e3;
  const g = k => st.games[k] || null;
  const $$ = s => $(id + s);
  let local = { key: '', mine: {}, hints: {}, press: {}, lastTurn: {}, open: null, sig: '', place: {} };

  const data = () => { const d = clone(g(KEY)); d.done ||= {}; return d; };
  const rolesFresh = () => { const ids = [st.me, other()].filter(Boolean).sort(); return { a: ids[0], b: ids[1] || null }; };
  const cur = () => data().cur || null;
  const side = c => c.b === st.me ? 'b' : 'a';
  const unlocked = d => { let n = 1; while (d.done[n]) n++; return Math.min(n, EPS.length); };
  const epOf = pid => EPS.find(e => e.rooms.some(r => r.need.includes(pid)));
  function owned(d, c) {
    const items = new Set(), letters = new Set(), frags = [];
    for (const e of EPS) if (d.done[e.n] && e.frag) frags.push([e.n, e.frag]);
    for (const [pid, p] of Object.entries(P)) {
      const ep = epOf(pid); if (!ep) continue;
      const got = d.done[ep.n] || (c && c.ep === ep.n && c.solved?.[pid]);
      if (got && p.reward?.item) items.add(p.reward.item);
      if (got && p.reward?.letter) letters.add(p.reward.letter);
    }
    return { items, letters, frags };
  }
  const has = it => { const d = data(); return owned(d, d.cur).items.has(it); };
  const penalty = c => Object.values(c.hints || {}).reduce((s, n) => s + n, 0) * PENALTY;
  const elapsed = c => Math.max(0, ((c.end || Date.now()) - c.start) + penalty(c));
  const save = fn => { const d = data(); fn(d); return saveGame(KEY, d); };

  function solve(pid) {
    local.mine[pid] = 1;
    save(d => { const c = d.cur; if (!c || c.solved[pid]) return; c.solved[pid] = Date.now(); advance(d); });
    const r = P[pid].reward;
    if (r?.item) toast(`Trouvé : ${ITEMS[r.item].name}${ITEMS[r.item].d != null ? ` (gravé d'un ${ITEMS[r.item].d})` : ''}`);
    if (r?.letter && cfg.letterToast) toast(cfg.letterToast(r.letter));
  }
  function advance(d) {
    const c = d.cur, ep = EPS[c.ep - 1];
    while (ep.rooms[c.room] && ep.rooms[c.room].need.every(p => c.solved[p])) {
      if (c.room < ep.rooms.length - 1) c.room++; else { finish(d); return; }
    }
  }
  function finish(d) {
    const c = d.cur; if (!c || c.end) return;
    c.end = Date.now(); const t = elapsed(c);
    d.done[c.ep] = d.done[c.ep] ? Math.min(d.done[c.ep], t) : t;
    d.docs ||= {}; Object.keys(c.docs || {}).forEach(k => d.docs[k] = 1);
    if (!penalty(c)) { d.nohint ||= {}; d.nohint[c.ep] = 1; }
    d.last = { ep: c.ep, time: t, at: c.end }; d.cur = null;
  }
  function reconcile() {
    const d = data(), c = d.cur; if (!c) return;
    const lost = Object.keys(local.mine).filter(p => !c.solved?.[p]);
    const hl = Object.entries(local.hints).some(([p, n]) => (c.hints?.[p] || 0) < n);
    if (!lost.length && !hl) return;
    save(x => { const y = x.cur; if (!y || y.ep !== c.ep) return; lost.forEach(p => y.solved[p] ||= Date.now()); Object.entries(local.hints).forEach(([p, n]) => y.hints[p] = Math.max(y.hints[p] || 0, n)); advance(x); });
  }

  /* --- fenêtres et énigmes --- */
  function modal(title, html, bind) { $$('ModalBody').innerHTML = `<h3 class="escH">${esc(title)}</h3>${html}`; $$('Modal').hidden = false; bind && bind($$('ModalBody')); }
  function closeModal() { $$('Modal').hidden = true; local.open = null; }
  const shake = el => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
  const ok = t => `<p class="escOk">${t}</p>`;
  const paperBox = t => `<div class="escPaper">${t}</div>`;
  function hintBlock(pid) {
    const c = cur(), n = c?.hints?.[pid] || 0, list = P[pid].hints || [];
    if (!list.length) return '';
    return `<div class="escHints">${list.slice(0, n).map((h, i) => `<p class="escHint"><b>Indice ${i + 1}</b> ${esc(h)}</p>`).join('')}${n < list.length ? `<button class="ghost small" data-hint="${pid}">${n ? 'Un autre indice' : 'Un indice'} (+${PENALTY / 60e3} min)</button>` : ''}</div>`;
  }
  // réponse libre : on ignore majuscules, accents, espaces et ponctuation
  const norm = v => String(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const lockedUntil = pid => cur()?.lock?.[pid] || 0;
  function fail(pid, el, msg) {
    toast(msg || P[pid].wrong || 'Ce n\'est pas ça…');
    if (!cfg.hard) return;
    // mode difficile : 3 erreurs = énigme bloquée quelques minutes, pour les deux joueurs
    save(d => { const c = d.cur; if (!c) return; c.fails ||= {}; c.lock ||= {}; c.fails[pid] = (c.fails[pid] || 0) + 1; if (c.fails[pid] % 3 === 0) c.lock[pid] = Date.now() + (cfg.lockMs || 5 * 60e3); });
  }
  function puzzle(pid, intro, re) {
    const p = P[pid]; let ui = '';
    const until = lockedUntil(pid);
    if (until > Date.now()) {
      modal(intro.title, `${intro.html || ''}<p class="escLocked">Trop d'erreurs : cette énigme est bloquée encore <b data-left>${Math.ceil((until - Date.now()) / 1000)}</b> s. Profitez-en pour chercher.</p>${hintBlock(pid)}`, el => {
        const t = setInterval(() => { const left = Math.ceil((until - Date.now()) / 1000); const b = el.querySelector('[data-left]'); if (!b || left <= 0) { clearInterval(t); if (b && local.open) re(); return; } b.textContent = left; }, 1000);
        el.querySelectorAll('[data-hint]').forEach(b => b.onclick = () => takeHint(pid, re));
      });
      return;
    }
    const fails = cur()?.fails?.[pid] || 0;
    const wheel = A => `<div class="escWheel"><button class="ghost" data-up aria-label="Monter">${chev(true)}</button><b data-v="0">${esc(A[0])}</b><button class="ghost" data-dn aria-label="Descendre">${chev(false)}</button></div>`;
    if (p.type === 'code' || p.type === 'word') { const A = p.type === 'code' ? DIG : ABC; ui = `<div class="escLock">${Array.from({ length: p.len }, () => wheel(A)).join('')}</div><button class="escTry">Essayer</button>`; }
    if (p.type === 'wheels') ui = `<div class="escLock">${p.alphas.map((A, i) => `<div class="wheelLab">${p.labels?.[i] ? `<span>${p.labels[i]}</span>` : ''}${wheel(A)}</div>`).join('')}</div><button class="escTry">Essayer</button>`;
    if (p.type === 'text') ui = `<div class="row textAns"><input data-ans maxlength="80" autocomplete="off" autocapitalize="characters" placeholder="${esc(p.placeholder || 'Ta réponse')}"><button class="escTry">Essayer</button></div>`;
    if (p.type === 'seq') ui = `<div class="sagaKeys">${p.keys.map(([k, c]) => `<button data-k="${esc(k)}" ${c ? `style="background:${c};color:#fff;border-color:${c}"` : 'class="ghost"'}>${esc(k)}</button>`).join('')}</div><p class="escPlayed" data-played>&nbsp;</p>${p.validate ? '<div class="row" style="justify-content:center"><button class="ghost small" data-clear>Effacer</button><button class="escTry" style="margin:0">Valider</button></div>' : ''}`;
    if (p.type === 'pick') ui = `<div class="sagaPick">${p.opts.map((o, i) => `<button class="ghost" data-i="${i}">${o}</button>`).join('')}</div>`;
    if (p.type === 'set') ui = `<div class="sagaSet">${p.opts.map((o, i) => `<button class="ghost" data-s="${i}" aria-pressed="false">${o}</button>`).join('')}</div><button class="escTry">Valider</button>`;
    if (p.type === 'lights') { const n = p.size || 3; ui = `<div class="sagaLights" style="grid-template-columns:repeat(${n},${n > 3 ? 52 : 64}px)">${Array.from({ length: n * n }, (_, i) => `<button data-l="${i}" aria-label="Lumière ${i + 1}" style="${n > 3 ? 'width:52px;height:52px' : ''}"></button>`).join('')}</div><p class="mute" style="text-align:center" data-moves></p><button class="ghost small" data-reset>Recommencer</button>`; }
    if (p.type === 'jugs') ui = `<div class="jugs">${p.caps.map((c, i) => `<div class="jug" data-j="${i}"><div class="jugIn"><div class="jugW"></div></div><b></b><span class="mute">${c} L</span></div>`).join('')}</div><p class="mute" style="text-align:center">Touche une cuve puis une autre pour verser la première dans la seconde.</p><button class="ghost small" data-reset>Recommencer</button>`;
    modal(intro.title, `${intro.html || ''}${ui}${cfg.hard ? `<p class="mute" data-err>${fails % 3 ? `Erreurs : ${fails % 3} / 3 avant blocage.` : ''}</p>` : ''}${hintBlock(pid)}`, el => {
      const win = () => { solve(pid); celebrate(4); setTimeout(re, 400); };
      let f = fails;
      const bad = (node, msg) => { if (node) shake(node); fail(pid, el, msg); f++; if (!cfg.hard) return; if (f % 3 === 0) setTimeout(re, 700); else { const e = el.querySelector('[data-err]'); if (e) e.textContent = `Erreurs : ${f % 3} / 3 avant blocage.`; } };
      const bindWheels = alphas => el.querySelectorAll('.escWheel').forEach((w, i) => { const A = alphas[i], v = w.querySelector('b'); const set = d => { const k = (+v.dataset.v + d + A.length) % A.length; v.dataset.v = k; v.textContent = A[k]; }; w.querySelector('[data-up]').onclick = () => set(1); w.querySelector('[data-dn]').onclick = () => set(-1); });
      const vals = () => [...el.querySelectorAll('.escWheel b')].map(b => b.textContent);
      if (p.type === 'code' || p.type === 'word') { const A = p.type === 'code' ? DIG : ABC; bindWheels(Array(p.len).fill(A)); el.querySelector('.escTry').onclick = () => vals().join('') === p.ans ? win() : bad(el.querySelector('.escLock'), 'Ça ne s\'ouvre pas…'); }
      if (p.type === 'wheels') { bindWheels(p.alphas); el.querySelector('.escTry').onclick = () => vals().join(',') === p.ans.join(',') ? win() : bad(el.querySelector('.escLock'), 'Ça ne s\'ouvre pas…'); }
      if (p.type === 'text') {
        const inp = el.querySelector('[data-ans]'), go = () => { const v = norm(inp.value); if (!v) return; ([].concat(typeof p.ans === 'function' ? p.ans() : p.ans)).some(a => p.contains ? v.includes(norm(a)) : v === norm(a)) ? win() : bad(inp.parentNode); };
        el.querySelector('.escTry').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); }; setTimeout(() => inp.focus(), 50);
      }
      if (p.type === 'seq') {
        let seq = []; const show = () => el.querySelector('[data-played]').textContent = seq.join(' · ') || ' ';
        el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { seq = [...seq, b.dataset.k].slice(-(p.validate ? 30 : p.ans.length)); show(); tone(b.dataset.k); if (!p.validate && seq.join('|') === p.ans.join('|')) win(); });
        if (p.validate) { el.querySelector('[data-clear]').onclick = () => { seq = []; show(); }; el.querySelector('.escTry').onclick = () => seq.join('|') === p.ans.join('|') ? win() : bad(el.querySelector('.sagaKeys')); }
      }
      if (p.type === 'pick') el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => +b.dataset.i === p.ans ? win() : bad(b));
      if (p.type === 'set') {
        el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
        el.querySelector('.escTry').onclick = () => { const on = [...el.querySelectorAll('[data-s]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => +b.dataset.s).sort().join(','); on === [...p.ans].sort().join(',') ? win() : bad(el.querySelector('.sagaSet')); };
      }
      if (p.type === 'lights') {
        const n = p.size || 3, tg = (s, i) => { const r = Math.floor(i / n), c = i % n;[[r, c], [r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([y, x]) => { if (y >= 0 && y < n && x >= 0 && x < n) s[y * n + x] = !s[y * n + x]; }); };
        const start = () => { const s = Array(n * n).fill(true); (p.start || [0, 4, 8]).forEach(i => tg(s, i)); return s; };
        let s = start(), moves = 0; const draw = () => { el.querySelectorAll('[data-l]').forEach((b, i) => b.classList.toggle('on', s[i])); el.querySelector('[data-moves]').textContent = moves ? `${moves} coup${moves > 1 ? 's' : ''}` : ''; };
        el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { tg(s, +b.dataset.l); moves++; draw(); if (s.every(Boolean)) win(); });
        el.querySelector('[data-reset]').onclick = () => { s = start(); moves = 0; draw(); }; draw();
      }
      if (p.type === 'jugs') {
        let v = [...p.start], sel = null; const jugs = [...el.querySelectorAll('.jug')];
        const draw = () => jugs.forEach((j, i) => { j.querySelector('.jugW').style.height = (v[i] / p.caps[i] * 100) + '%'; j.querySelector('b').textContent = v[i] + ' L'; j.classList.toggle('sel', sel === i); });
        jugs.forEach((j, i) => j.onclick = () => {
          if (sel === null) { sel = i; return draw(); }
          if (sel !== i) { const q = Math.min(v[sel], p.caps[i] - v[i]); v[sel] -= q; v[i] += q; tone('eau' + i); }
          sel = null; draw(); if (v.join(',') === p.goal.join(',')) win();
        });
        el.querySelector('[data-reset]').onclick = () => { v = [...p.start]; sel = null; draw(); }; draw();
      }
      el.querySelectorAll('[data-hint]').forEach(b => b.onclick = () => takeHint(pid, re));
      intro.bind?.(el);
    });
  }
  function takeHint(pid, re) { local.hints[pid] = (cur()?.hints?.[pid] || 0) + 1; save(d => { if (d.cur) d.cur.hints[pid] = Math.max(d.cur.hints[pid] || 0, local.hints[pid]); }).then(re); }
  // deux clés à tourner en même temps
  function turn(pid, title, html) {
    const c = cur(), mine = c.turn?.[st.me] || 0;
    modal(title, `${html}<button class="escTry" data-turn>${cfg.turnLabel || 'Tourner ma clé'}</button><p class="mute" data-turnmsg>${mine ? 'C\'est fait de ton côté. Recommencez ensemble si ça n\'a pas marché.' : ''}</p>`, el => el.querySelector('[data-turn]').onclick = () => {
      local.press[st.me] = Date.now();
      save(x => { if (!x.cur) return; x.cur.turn ||= {}; x.cur.turn[st.me] = (x.cur.turn[st.me] || 0) + 1; local.lastTurn[st.me] = x.cur.turn[st.me]; });
      el.querySelector('[data-turnmsg]').textContent = 'À ' + (nameOf(other()) || 'ton cœur') + ' maintenant !'; checkTurn();
    });
  }
  function checkTurn() {
    const c = cur(); if (!c) return;
    const pid = EPS[c.ep - 1].rooms[c.room]?.need.find(p => P[p].type === 'turn' && !c.solved[p]); if (!pid) return;
    const t = c.turn || {}, o = c.a === st.me ? c.b : c.a;
    if ((t[o] || 0) !== (local.lastTurn[o] || 0)) { local.lastTurn[o] = t[o] || 0; if (t[o]) local.press[o] = Date.now(); }
    const a = local.press[st.me], b = local.press[o];
    if (a && b && Math.abs(a - b) <= 3000) { local.press = {}; setTimeout(() => solve(pid), 0); }
  }
  const sig = (oid, c) => [!!c.solved?.[oid], c.hints?.[oid] || 0, Object.keys(c.solved || {}).length, c.lock?.[oid] || 0, Object.keys(c.docs || {}).length].join('|');

  function openObj(oid, quiet) {
    const d = data(), c = d.cur; if (!c) return;
    local.open = oid; local.sig = sig(oid, c); if (!quiet) send('saga-look', { s: id, o: oid, ep: c.ep, room: c.room });
    const re = () => openObj(oid, true);
    const addDoc = k => { if (!c.docs?.[k]) save(x => { if (x.cur) { x.cur.docs ||= {}; x.cur.docs[k] = 1; } }); };
    const ctx = { S: c.solved, c, d, re, has, modal, puzzle: (pid, intro) => puzzle(pid, intro, re), ok, paper: paperBox, owned: () => owned(d, c), turn, addDoc, side: side(c), docs: { ...(d.docs || {}) } };
    const T = cfg.objects(ctx); (T[oid] || (() => { }))();
  }

  /* --- écrans --- */
  function carnet(d, c) {
    const o = owned(d, c);
    return `<details class="escNotes"><summary>Carnet d'enquête</summary>
      <p><b>Objets</b> ${[...o.items].map(i => `<span class="escItem"><b>${ITEMS[i].d ?? ''}</b>${esc(ITEMS[i].name)}</span>`).join(' ') || '<span class="mute">aucun</span>'}</p>
      ${cfg.carnet ? cfg.carnet(o) : ''}
      ${cfg.DOCS ? Object.keys(d.docs || {}).filter(k => cfg.DOCS[k]).map(k => `<div class="escPaper"><b>${esc(cfg.DOCS[k][0])}</b><br>${cfg.DOCS[k][1]}</div>`).join('') : ''}
      <textarea id="${id}Note" rows="3" placeholder="Vos notes communes…"></textarea></details>`;
  }
  function bindNote() {
    const t = $$('Note'); if (!t) return; t.value = g(NOTE)?.text || '';
    let tm; t.oninput = () => { clearTimeout(tm); tm = setTimeout(() => saveGame(NOTE, { text: t.value.slice(0, 2000) }), 600); };
  }
  function menu(d) {
    const r = g(REC) || {}, u = unlocked(d), roles = d.roles && [d.roles.a, d.roles.b].includes(st.me) ? d.roles : rolesFresh(), p = other();
    const last = d.last && Date.now() - d.last.at < 10 * 60e3 ? EPS[d.last.ep - 1] : null;
    $$('Wrap').innerHTML = `<div class="escIntro"><h3>${esc(cfg.title)}</h3><p>${esc(cfg.intro)}</p></div>
      ${last ? `<div class="sagaDone">${esc(last.outro)} <b>Temps : ${clock(d.last.time)}</b></div>` : ''}
      ${p ? `<div class="escRoles"><div><span class="mute">Joueur 1</span><b>${esc(nameOf(roles.a))}</b></div><button class="ghost small" data-swap>Échanger</button><div><span class="mute">Joueur 2</span><b>${esc(nameOf(roles.b))}</b></div></div><p class="mute" style="text-align:center;margin-top:-6px">Dans les épisodes séparés, le joueur 1 et le joueur 2 n'arrivent pas au même endroit.</p>` : '<p class="mute">Il faut que ton cœur ait rejoint votre espace pour jouer.</p>'}
      <div class="sagaEps">${EPS.map(e => { const done = d.done[e.n], gate = cfg.gate ? cfg.gate(e, d) : { open: e.n <= u, hidden: false }, open = gate.open, split = e.rooms.some(x => x.mode === 'split');
        if (gate.hidden) return '';
        const title = !open && cfg.mystery ? 'Épisode mystère' : e.title, sub = !open && cfg.mystery ? (gate.note || '') : `${esc(e.place)} · ${split ? (e.rooms.length > 1 ? 'séparés puis ensemble' : 'séparés') : 'ensemble'}${r[e.n] ? ' · record ' + clock(r[e.n]) : ''}${gate.note && open ? ' · ' + esc(gate.note) : ''}`;
        return `<div class="sagaEp ${done ? 'done' : open ? 'open' : 'lock'}"><span class="sagaNum">${e.badge || e.n}</span><div><b>${esc(title)}</b><span class="mute">${sub}</span></div>${open && p ? `<button ${done ? 'class="ghost"' : ''} data-ep="${e.n}">${done ? 'Rejouer' : 'Jouer'}</button>` : `<span class="mute">${open ? '' : esc(gate.lockLabel || 'Verrouillé')}</span>`}</div>`; }).join('')}</div>
      ${carnet(d, null)}`;
    bindNote(); if (!p) return;
    $$('Wrap').querySelector('[data-swap]').onclick = () => save(x => { x.roles = { a: roles.b, b: roles.a }; });
    $$('Wrap').querySelectorAll('[data-ep]').forEach(b => b.onclick = () => {
      const n = +b.dataset.ep;
      save(x => { x.roles = roles; x.cur = { ep: n, a: roles.a, b: roles.b, room: 0, start: Date.now(), end: 0, solved: {}, hints: {}, turn: {} }; });
      notify('game', `${cfg.title} : épisode ${n}, ${EPS[n - 1].title}`, { force: true });
    });
  }
  function play(d) {
    const c = d.cur, ep = EPS[c.ep - 1], R = ep.rooms[c.room], sd = side(c);
    const places = R.mode === 'split' ? R['places' + sd.toUpperCase()] : R.places;
    let key = `${c.ep}.${c.room}${R.mode === 'split' ? '.' + sd : ''}`, name = R.mode === 'split' ? R[sd] : R.name;
    let tabs = '';
    if (places) {
      const open = pl => !pl.req || (P[pl.req] ? c.solved[pl.req] : has(pl.req));
      let cur = local.place[key]; if (!places.some(pl => pl.id === cur && open(pl))) cur = places[0].id; local.place[key] = cur;
      tabs = `<div class="placeTabs" role="tablist">${places.map(pl => `<button role="tab" class="${pl.id === cur ? '' : 'ghost '}small" data-place="${pl.id}" ${open(pl) ? '' : 'disabled'} aria-selected="${pl.id === cur}">${esc(pl.name)}${open(pl) ? '' : ' (fermé)'}</button>`).join('')}</div>`;
      name = places.find(pl => pl.id === cur).name; key = cur;
    }
    let split = '';
    if (R.mode === 'split') { const o = sd === 'a' ? 'b' : 'a', stt = k => R.need.filter(p => OWNER[p] === k).every(p => c.solved[p]) ? 'résolu' : 'en cours';
      split = `<div class="escSplit"><span><b>Toi</b> · ${esc(R[sd])} · ${stt(sd)}</span><span><b>${esc(nameOf(c[o]))}</b> · ${esc(R[o])} · ${stt(o)}</span></div>`; }
    $$('Wrap').innerHTML = `<div class="escBar"><div><span class="mute">${cfg.gate ? esc(ep.title) : `Épisode ${ep.n} / ${EPS.length}`} · ${esc(ep.place)} · ${R.mode === 'together' ? 'ensemble' : 'séparés'}</span><b>${esc(name)}</b></div><div class="escTime" data-time>${clock(elapsed(c))}</div></div>${split}${tabs}
      <div class="escScene"><svg viewBox="0 0 800 450" role="group" aria-label="${esc(name)}">${SCENES[ROOMSCENE[key] || key](c)}</svg><div class="escLook" data-look hidden></div></div>
      ${carnet(d, c)}
      <div class="row escFoot"><button class="ghost small" data-story>Relire l'histoire</button><button class="ghost small" data-quit>Quitter l'épisode</button></div>`;
    const W = $$('Wrap');
    W.querySelectorAll('.eo').forEach(e => { e.onclick = () => openObj(e.dataset.o); e.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openObj(e.dataset.o); } }; });
    W.querySelectorAll('[data-place]').forEach(b => b.onclick = () => { const k = `${c.ep}.${c.room}${R.mode === 'split' ? '.' + sd : ''}`; local.place[k] = b.dataset.place; closeModal(); play(data()); });
    W.querySelector('[data-story]').onclick = () => modal(ep.title, `<p>${esc(ep.intro)}</p>`);
    W.querySelector('[data-quit]').onclick = () => { if (confirm('Quitter cet épisode ? Votre progression dans l\'épisode sera perdue.')) save(x => { x.cur = null; }); };
    bindNote();
  }
  function render() {
    const d = data();
    if (document.activeElement?.id === id + 'Note') { clearTimeout(render.t); render.t = setTimeout(render, 1500); return; }
    if (!d.cur) { local.key = ''; closeModal(); return menu(d); }
    const k = `${d.cur.ep}.${d.cur.start}.${d.cur.room}`, opened = !$$('Modal').hidden ? local.open : null;
    play(d);
    if (local.key !== k) {
      const fresh = !local.key.startsWith(`${d.cur.ep}.${d.cur.start}.`); local.key = k;
      const ep = EPS[d.cur.ep - 1], R = ep.rooms[d.cur.room];
      if (fresh && Date.now() - d.cur.start < 8000) modal(`Épisode ${ep.n} · ${ep.title}`, `<p>${esc(ep.intro)}</p>`);
      else if (!fresh) modal(R.mode === 'split' ? R[side(d.cur)] : R.name, `<p>${esc(R.intro || 'Une nouvelle porte s\'ouvre.')}</p>`);
    } else if (opened && sig(opened, d.cur) !== local.sig) openObj(opened, true);
  }

  function init() {
    $$('Close').onclick = closeModal;
    $$('Modal').onclick = e => { if (e.target.id === id + 'Modal') closeModal(); };
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$$('Modal').hidden) closeModal(); });
    let prev = '';
    onGame(KEY, d => {
      const c = d?.cur, k = c ? c.ep + '.' + c.start : '';
      if (k !== prev) {
        if (!c && prev && d?.last && Date.now() - d.last.at < 60e3) { celebrate(8); const r = clone(g(REC)); if (!r[d.last.ep] || d.last.time < r[d.last.ep]) { r[d.last.ep] = d.last.time; saveGame(REC, r); } }
        local = { key: '', mine: {}, hints: {}, press: {}, lastTurn: { ...(c?.turn || {}) }, open: null, sig: '', place: {} };
      }
      prev = k; setTimeout(reconcile, 0); render(); checkTurn();
    });
    onGame(NOTE, n => { const t = $$('Note'); if (t && document.activeElement !== t) t.value = n?.text || ''; });
    onGame(REC, () => { if (!cur()) render(); });
    listen('members', render); listen('booted', () => { prev = cur() ? cur().ep + '.' + cur().start : ''; local.lastTurn = { ...(cur()?.turn || {}) }; render(); });
    listen('saga-look', p => {
      if ((p.s || 'saga') !== id) return;
      const c = cur(), el = $$('Wrap').querySelector('[data-look]'); if (!c || !el || p.ep !== c.ep || p.room !== c.room || EPS[c.ep - 1].rooms[c.room].mode !== 'together' || !$$('Wrap').querySelector(`.eo[data-o="${p.o}"]`)) return;
      const lab = $$('Wrap').querySelector(`.eo[data-o="${p.o}"]`)?.getAttribute('aria-label') || '';
      el.textContent = `${nameOf(p.from)} examine : ${lab.toLowerCase()}`; el.hidden = false; clearTimeout(el.t); el.t = setTimeout(() => el.hidden = true, 4000);
    });
    setInterval(() => { const c = cur(), t = $$('Wrap').querySelector('[data-time]'); if (c && t) t.textContent = clock(elapsed(c)); }, 1000);
    render();
  }
  return { init, render, data: () => data() };
}
