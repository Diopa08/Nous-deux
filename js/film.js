/* Regarder ensemble : contrôle du film par les deux, YouTube synchronisé, demande de pause */
import { $, send, listen, dispatch, partnerName, toast } from './core.js?v=58';

let mode = null, fs = { p: true, t: 0, d: 0, at: 0 }, yt = null, ytId = null, ytApi = null, quiet = 0, ytOn = false;
const bar = () => $('filmBar');
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + x; };
const now = () => fs.p ? fs.t : fs.t + (Date.now() - fs.at) / 1000;

function ctl(a, t) {
  if (!mode) return;
  if (mode.local) dispatch('film-ctl-local', { a, t }); else send('film-ctl', { a, t });
  if (a === 'toggle') { fs.p = !fs.p; fs.t = now(); fs.at = Date.now(); paint(); }
}
function ask(a) {
  send('film-ask', { a });
  toast(a === 'pause' ? 'Demande de pause envoyée' : 'Demande de reprise envoyée');
}

function draw() {
  const b = bar();
  if (ytOn) {
    b.hidden = false;
    b.innerHTML = '<span class="fTag">YouTube ensemble</span><span class="fSp"></span><button class="ghost" id="ytClose">Fermer</button>';
    $('ytClose').onclick = () => { send('yt', { on: false }); ytStop(); };
    return;
  }
  if (!mode) { b.hidden = true; b.innerHTML = ''; return; }
  b.hidden = false; b.classList.remove('fmini'); wake();
  if (mode.mode === 'screen') {
    if (mode.local) { b.hidden = true; b.innerHTML = ''; return; }
    b.classList.add('fmini');
    b.innerHTML = '<button id="fAskP" title="Demander une pause">Pause ?</button><button class="ghost" id="fAskR" title="Demander de reprendre">Reprendre ?</button>';
    $('fAskP').onclick = () => ask('pause'); $('fAskR').onclick = () => ask('play');
    return;
  }
  b.innerHTML = '<button id="fPlay" class="fBtn">Pause</button><button class="ghost fBtn" id="fBack">−10 s</button><button class="ghost fBtn" id="fFwd">+10 s</button><span class="fTime" id="fTime">0:00</span><input type="range" id="fSeek" min="0" max="1000" value="0"><span class="fTime" id="fDur">0:00</span>';
  $('fPlay').onclick = () => ctl('toggle');
  $('fBack').onclick = () => ctl('rel', -10);
  $('fFwd').onclick = () => ctl('rel', 10);
  const sk = $('fSeek');
  sk.oninput = () => { sk.dataset.drag = '1'; $('fTime').textContent = fmt(sk.value / 1000 * fs.d); };
  sk.onchange = () => { delete sk.dataset.drag; const t = sk.value / 1000 * fs.d; ctl('seek', t); fs.t = t; fs.at = Date.now(); };
  paint();
}
/* La barre s'efface après 3 s et revient quand on bouge la souris ou touche l'écran */
let idleT = 0;
function wake() { const b = bar(); b.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (!b.matches(':hover') && !b.querySelector('[data-drag]')) b.classList.add('idle'); else wake(); }, 3000); }
function paint() {
  if (!mode || mode.mode !== 'file' || ytOn) return;
  const p = $('fPlay'); if (!p) return;
  p.textContent = fs.p ? 'Lecture' : 'Pause';
  const t = now(), sk = $('fSeek');
  if (!sk.dataset.drag) { $('fTime').textContent = fmt(t); sk.value = fs.d ? Math.round(t / fs.d * 1000) : 0; }
  $('fDur').textContent = fmt(fs.d);
}
setInterval(paint, 500);

/* --- Bannière de demande chez celui qui partage --- */
let askT = 0;
function beep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(.15, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .5);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + .5); setTimeout(() => c.close(), 800);
  } catch (e) { }
  try { navigator.vibrate?.([120, 60, 120]); } catch (e) { }
}
function banner(a) {
  const b = $('askBanner');
  b.textContent = partnerName() + (a === 'pause' ? ' demande une pause' : ' demande de reprendre le film');
  b.hidden = false; beep(); clearTimeout(askT); askT = setTimeout(() => b.hidden = true, 8000);
  b.onclick = () => b.hidden = true;
}

/* --- YouTube synchronisé --- */
function ytParse(u) {
  u = (u || '').trim();
  const m = u.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || u.match(/^([\w-]{11})$/);
  return m ? m[1] : null;
}
function loadApi() {
  if (ytApi) return ytApi;
  return ytApi = new Promise((res, rej) => {
    if (window.YT?.Player) return res();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { ytApi = null; rej(); };
    document.head.append(s);
  });
}
async function ytStart(id, t = 0, playing = false) {
  try { await loadApi(); } catch (e) { return toast('YouTube ne répond pas.'); }
  location.hash = 'appel';
  ytId = id; ytOn = true; $('ytBox').hidden = false; $('stage').classList.add('yt'); draw();
  dispatch('cine-auto', true);
  quiet = Date.now() + 2500;
  if (yt) { yt.loadVideoById({ videoId: id, startSeconds: t }); if (!playing) setTimeout(() => yt.pauseVideo(), 600); return; }
  yt = new YT.Player('ytPlayer', {
    videoId: id, width: '100%', height: '100%',
    playerVars: { start: Math.floor(t), playsinline: 1, rel: 0, modestbranding: 1, autoplay: playing ? 1 : 0 },
    events: {
      onStateChange: e => {
        if (Date.now() < quiet) return;
        if (e.data === 1) send('yt-ctl', { a: 'play', t: yt.getCurrentTime() });
        if (e.data === 2) send('yt-ctl', { a: 'pause', t: yt.getCurrentTime() });
      },
      onError: e => { if (e.data === 101 || e.data === 150) toast('Cette vidéo ne peut pas être lue en dehors de YouTube : essaie une autre.'); }
    }
  });
}
function ytStop() {
  ytOn = false; ytId = null; $('ytBox').hidden = true; $('stage').classList.remove('yt');
  try { yt?.stopVideo(); } catch (e) { }
  draw();
}
function ytApply(p) {
  if (!yt?.getCurrentTime) return;
  quiet = Date.now() + 1200;
  if (typeof p.t === 'number' && Math.abs(yt.getCurrentTime() - p.t) > 1.5) yt.seekTo(p.t, true);
  if (p.a === 'play') yt.playVideo(); else if (p.a === 'pause') yt.pauseVideo();
}

export function initFilm() {
  ['pointermove', 'pointerdown', 'touchstart'].forEach(ev => $('stage').addEventListener(ev, wake, { passive: true }));
  listen('film-mode', m => { mode = m; if (m?.mode === 'file') fs = { p: false, t: 0, d: 0, at: Date.now() }; draw(); });
  listen('film-state', s => { fs = { p: !!s.p, t: +s.t || 0, d: +s.d || 0, at: Date.now() }; paint(); });
  listen('film-ask', p => { if (mode?.local) { banner(p.a); if (mode.mode === 'file') dispatch('film-ctl-local', { a: p.a }); } });
  listen('yt', p => {
    if (p.on && p.id) { ytStart(p.id, +p.t || 0, !!p.play); toast(partnerName() + ' lance une vidéo YouTube'); }
    else if (p.ask && ytOn && yt?.getCurrentTime) send('yt', { on: true, id: ytId, t: yt.getCurrentTime(), play: yt.getPlayerState() === 1 });
    else if (!p.on && !p.ask) ytStop();
  });
  listen('yt-ctl', ytApply);
  $('ytBtn').onclick = () => { $('ytForm').hidden = !$('ytForm').hidden; if (!$('ytForm').hidden) $('ytUrl').focus(); };
  $('ytCancel').onclick = () => $('ytForm').hidden = true;
  $('ytForm').onsubmit = e => {
    e.preventDefault();
    const id = ytParse($('ytUrl').value);
    if (!id) return toast('Lien YouTube non reconnu.');
    $('ytForm').hidden = true; $('ytUrl').value = '';
    send('yt', { on: true, id, t: 0 }); ytStart(id, 0, false);
    toast('Appuyez sur lecture : la vidéo démarre chez vous deux.');
  };
  draw();
}
