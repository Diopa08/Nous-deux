import { sb, st, $, setPresence, toast, floatEmo, partner, partnerName, listen, send, dispatch, uploadPhoto, loadTable, q, notify } from './core.js?v=52';

/* =========================================================
   Appel vidéo (WebRTC pair-à-pair, signalisation par Supabase Realtime)
   Négociation « parfaite » : chaque côté peut renégocier (partage d'écran).
   ========================================================= */
let pc = null, local = null, screen = null, screenSenders = [], inCall = false, ringing = false;
let peerDev = null, ringDev = null, tracked = null;
// messages d'appel adressés à l'appareil de l'autre avec qui on est en ligne
const csend = (ev, p = {}) => send(ev, peerDev ? { ...p, to: peerDev } : p);
let here = false, makingOffer = false, ignoreOffer = false, remoteCamId = null, remoteScreenId = null;
const remoteStreams = new Map();
const stage = $('stage'), vL = $('vLocal'), vR = $('vRemote'), vS = $('vScreen'), aR = $('aRemote');
const canShare = !!navigator.mediaDevices?.getDisplayMedia;
const canFile = !!(HTMLMediaElement.prototype.captureStream || HTMLMediaElement.prototype.mozCaptureStream);

function iceServers() {
  const list = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const t = st.settings.turn;
  if (t && t.urls) list.push({ urls: t.urls.split(',').map(s => s.trim()).filter(Boolean), username: t.username || '', credential: t.credential || '' });
  return list;
}
const polite = () => { const p = partner(); return !p || st.me < p.user_id; };

function info(t) { $('callInfo').textContent = t; }
function stageMsg(t) { $('stageMsg').textContent = t; $('stageMsg').hidden = !t; }
function buttons() {
  if (tracked !== inCall) { tracked = inCall; setPresence({ call: inCall }); }
  const away = !inCall && !ringing && st.otherCall;
  $('callBtn').textContent = inCall ? 'Raccrocher' : (ringing ? 'Décrocher' : away ? 'Prendre l\'appel ici' : 'Appeler');
  $('callBtn').classList.toggle('danger', inCall);
  $('micBtn').disabled = $('camBtn').disabled = !local;
  $('shareBtn').disabled = !pc || !canShare;
  $('fileBtn').disabled = !pc; $('fileBtn').hidden = !canFile; $('fileBtn').textContent = fileMode ? 'Arrêter la vidéo' : 'Partager une vidéo';
  $('shareBtn').textContent = screen ? 'Arrêter le partage' : 'Partager l\'écran';
  if (!canShare) $('shareBtn').title = 'Le partage d\'écran marche depuis un ordinateur (Chrome, Edge, Firefox).';
  const a = local?.getAudioTracks()[0], v = local?.getVideoTracks()[0];
  $('micBtn').textContent = a && !a.enabled ? 'Micro coupé' : 'Micro';
  $('camBtn').textContent = v && !v.enabled ? 'Caméra coupée' : 'Caméra';
}

async function getCam(audio = true) {
  if (local) return local;
  try {
    local = await navigator.mediaDevices.getUserMedia({ video: eco() ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } } : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: audio ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(micId() ? { deviceId: { exact: micId() } } : {}) } : false });
  } catch (e) {
    toast('Autorise la caméra et le micro dans ton navigateur.'); throw e;
  }
  vL.srcObject = local; vL.hidden = false; buttons(); meter(local, vL, true); silentSince = 0; silentWarned = false; listDevices();
  return local;
}

/* --- Économie de données : débit vidéo réduit (4G) --- */
const eco = () => { try { return localStorage.getItem('nd-eco') === '1'; } catch (e) { return false; } };
export function applyEco() {
  if (!pc) return;
  for (const s of pc.getSenders()) {
    if (s.track?.kind !== 'video') continue;
    const isScreen = screen && screen.getVideoTracks().includes(s.track);
    try { const p = s.getParameters(); p.encodings ||= [{}]; if (!p.encodings.length) p.encodings = [{}]; p.encodings[0].maxBitrate = eco() ? (isScreen ? 900000 : 300000) : undefined; if (!eco()) delete p.encodings[0].maxBitrate; s.setParameters(p).catch(() => { }); } catch (e) { }
  }
}

function makePC() {
  if (pc) return pc;
  pc = new RTCPeerConnection({ iceServers: iceServers() });
  makingOffer = false; ignoreOffer = false;
  pc.onnegotiationneeded = async () => {
    try { makingOffer = true; await pc.setLocalDescription(); csend('sig', { description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); }
    catch (e) { console.error(e); } finally { makingOffer = false; }
  };
  pc.onicecandidate = ({ candidate }) => { if (candidate) csend('sig', { candidate: candidate.toJSON() }); };
  pc.ontrack = ({ track, streams }) => {
    const s = streams[0] || new MediaStream([track]);
    remoteStreams.set(s.id, s);
    routeStreams();
  };
  pc.onconnectionstatechange = () => {
    const s = pc?.connectionState;
    if (s === 'connected') { info('Connecté'); stageMsg(''); }
    else if (s === 'connecting') info('Connexion…');
    else if (s === 'disconnected') info('Connexion instable…');
    else if (s === 'failed') { info('La connexion a échoué. Nouvel essai… (si ça persiste, ajoute un relais TURN dans Réglages)'); try { pc.restartIce(); } catch (e) { } }
  };
  local?.getTracks().forEach(t => pc.addTrack(t, local));
  applyEco();
  buttons();
  return pc;
}

function routeStreams() {
  if (!remoteCamId || !remoteStreams.has(remoteCamId)) { remoteCamId = null; for (const id of remoteStreams.keys()) if (id !== remoteScreenId) { remoteCamId = id; break; } }
  const cam = remoteStreams.get(remoteCamId);
  if (cam && vR.srcObject !== cam) { vR.srcObject = cam; voiceBoost(cam); resume(); meter(cam, vR, false); }
  let scr = null;
  if (screen) { if (vS.srcObject !== screen) { vS.srcObject = screen; vS.muted = true; } vS.hidden = false; stage.classList.add('sharing'); stageMsg(''); return; }
  if (remoteScreenId) {
    scr = remoteStreams.get(remoteScreenId) || null;
    if (!scr) for (const [id, s] of remoteStreams) if (id !== remoteCamId) { scr = s; break; }
  }
  vS.hidden = !scr;
  if (scr && vS.srcObject !== scr) { vS.srcObject = scr; resume(); }
  screenAudio(scr);
  if (!scr) vS.srcObject = null;
  stage.classList.toggle('sharing', !!scr);
  if (scr) stageMsg('');
}

async function onSig({ description, candidate }) {
  if (!inCall) return;
  if (!pc) makePC();
  try {
    if (description) {
      const collision = description.type === 'offer' && (makingOffer || pc.signalingState !== 'stable');
      ignoreOffer = !polite() && collision;
      if (ignoreOffer) return;
      await pc.setRemoteDescription(description);
      if (description.type === 'offer') { await pc.setLocalDescription(); csend('sig', { description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } }); }
    } else if (candidate) {
      try { await pc.addIceCandidate(candidate); } catch (e) { if (!ignoreOffer) console.warn(e); }
    }
  } catch (e) { console.error(e); }
}

/* --- Niveaux sonores : anneau qui bouge quand on parle + alerte micro muet --- */
let meterCtx = null, meters = [], silentSince = 0, silentWarned = false;
function meter(stream, el, mine) {
  try {
    if (!stream || !stream.getAudioTracks().length) return;
    meterCtx ||= new AudioContext(); meterCtx.resume?.();
    const src = meterCtx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    const an = meterCtx.createAnalyser(); an.fftSize = 512; src.connect(an);
    meters = meters.filter(m => m.el !== el); meters.push({ an, el, mine, buf: new Float32Array(an.fftSize) });
  } catch (e) { }
}
function meterLoop() {
  for (const m of meters) {
    m.an.getFloatTimeDomainData(m.buf); let sum = 0; for (const v of m.buf) sum += v * v;
    const rms = Math.sqrt(sum / m.buf.length), lvl = Math.min(1, rms * 12);
    m.el.style.setProperty('--lvl', lvl.toFixed(2));
    if (m.mine && inCall && local?.getAudioTracks()[0]?.enabled) {
      if (rms > 0.002) { silentSince = 0; if (silentWarned) { silentWarned = false; info(''); csend('mic', { silent: false }); } }
      else if (!silentSince) silentSince = Date.now();
      else if (!silentWarned && Date.now() - silentSince > 12000) { silentWarned = true; info('Ton micro n\'envoie aucun son. Vérifie qu\'il est autorisé pour ton navigateur (Mac : Réglages Système → Confidentialité et sécurité → Microphone), puis recharge la page.'); csend('mic', { silent: true }); }
    }
  }
  requestAnimationFrame(meterLoop);
}
requestAnimationFrame(meterLoop);

/* --- Voix de l'autre : passe par un amplificateur (volume jusqu'à 400 %) --- */
let voiceGain = null, voiceSrc = null, voiceDest = null;
const micId = () => { try { return localStorage.getItem('nd-mic') || ''; } catch (e) { return ''; } };
/* --- Son du partage d'écran reçu : retard réglable pour le caler sur l'image --- */
const aS = $('aScreen');
let scrSrc = null, scrDelay = null, scrDest = null, syncMs = 0, scrNow = null;
try { syncMs = +localStorage.getItem('nd-sync') || 0; } catch (e) { }
function screenAudio(scr) {
  const has = !!(scr && scr.getAudioTracks().length);
  $('syncWrap').hidden = !has;
  try { scrSrc?.disconnect(); } catch (e) { } scrSrc = null;
  if (!has || !syncMs) { aS.srcObject = null; vS.muted = !!screen; scrNow = scr; return; }
  // son retardé : passe par Web Audio, la vidéo reste muette
  try {
    meterCtx ||= new AudioContext();
    scrDelay ||= meterCtx.createDelay(2); scrDest ||= meterCtx.createMediaStreamDestination();
    scrDelay.delayTime.value = syncMs / 1000;
    scrSrc = meterCtx.createMediaStreamSource(new MediaStream(scr.getAudioTracks()));
    scrSrc.connect(scrDelay); try { scrDelay.disconnect(); } catch (e) { } scrDelay.connect(scrDest);
    aS.srcObject = scrDest.stream; vS.muted = true; meterCtx.resume?.(); aS.play?.().catch(() => { });
  } catch (e) { aS.srcObject = null; vS.muted = false; }
  scrNow = scr;
}
const screenMuted = () => !!screen || !!(syncMs && scrSrc);
function voiceBoost(stream) {
  try {
    meterCtx ||= new AudioContext();
    voiceSrc?.disconnect();
    voiceSrc = meterCtx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    voiceGain ||= meterCtx.createGain();
    voiceDest ||= meterCtx.createMediaStreamDestination();
    voiceGain.gain.value = +$('volIn').value / 100;
    voiceSrc.connect(voiceGain); try { voiceGain.disconnect(); } catch (e) { }
    voiceGain.connect(voiceDest);
    // l'élément audio joue le flux amplifié (garde le choix de sortie et marche même si le navigateur bride Web Audio)
    aR.srcObject = voiceDest.stream; aR.muted = false; meterCtx.resume?.();
  } catch (e) { aR.srcObject = stream; }
}
async function listDevices() {
  try {
    const ds = await navigator.mediaDevices.enumerateDevices();
    const fill = (sel, kind, def) => { const cur = sel.value; sel.innerHTML = `<option value="">${def}</option>` + ds.filter(d => d.kind === kind && d.deviceId && d.deviceId !== 'default').map(d => `<option value="${d.deviceId.replace(/"/g, '')}">${(d.label || kind).replace(/[<>&"]/g, '')}</option>`).join(''); sel.value = cur; };
    fill($('micSel'), 'audioinput', 'Micro par défaut'); $('micSel').value = micId();
    fill($('outSel'), 'audiooutput', 'Haut-parleur par défaut');
    $('outSel').closest('label').hidden = !('setSinkId' in HTMLMediaElement.prototype);
  } catch (e) { }
}
async function switchMic(id) {
  try { localStorage.setItem('nd-mic', id); } catch (e) { }
  if (!local) return;
  try {
    const ns = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(id ? { deviceId: { exact: id } } : {}) } });
    const nt = ns.getAudioTracks()[0], old = local.getAudioTracks()[0];
    const snd = pc?.getSenders().find(x => x.track && x.track === old);
    if (snd) await snd.replaceTrack(nt);
    if (old) { local.removeTrack(old); old.stop(); }
    local.addTrack(nt); meter(local, vL, true); silentSince = 0; buttons(); toast('Micro changé');
  } catch (e) { toast('Impossible d\'utiliser ce micro.'); }
}

/* --- Son : relance les lecteurs mis en pause par le navigateur --- */
function resume() {
  let blocked = false;
  if (meterCtx && meterCtx.state !== 'running') meterCtx.resume().catch(() => { }).then(() => { if (meterCtx.state !== 'running') $('unmuteBtn').hidden = false; });
  const tries = [[aR, true], [aS, true], [vR, false], [vL, false], [vS, !screen]];
  return Promise.all(tries.map(([el]) => el.srcObject && el.paused ? el.play().catch(() => { blocked = true; }) : null)).then(() => { $('unmuteBtn').hidden = !blocked; });
}
setInterval(() => { if (inCall) resume(); }, 2000);

/* --- Sonnerie --- */
let ringTimer = null, audioCtx = null;
function ringSound(on) {
  clearInterval(ringTimer);
  if (!on) return;
  const beep = () => { try { audioCtx ||= new AudioContext(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(.08, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + .6); o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + .6); } catch (e) { } navigator.vibrate?.([200, 100, 200]); };
  beep(); ringTimer = setInterval(beep, 1800);
}
function showRing(on) { ringing = on; $('ring').hidden = !on; $('ringText').textContent = '' + partnerName() + ' t\'appelle'; ringSound(on); buttons(); }

async function startCall() {
  try { await getCam(); } catch (e) { return; }
  if (!st.live) { toast('Connexion temps réel pas encore prête, réessaie dans quelques secondes.'); local?.getTracks().forEach(t => t.stop()); local = null; vL.srcObject = null; buttons(); return; }
  inCall = true; peerDev = null; info(''); placeVideos();
  stageMsg(here ? 'Ça sonne chez ' + partnerName() + '…' : partnerName() + ' n\'a pas l\'app ouverte : la sonnerie arrivera dès qu\'il l\'ouvre.');
  send('call-ring', {}); buttons();
  // Notification à chaque fois (son app peut être fermée sur un appareil et ouverte sur un autre), répétée tant qu'il ne décroche pas
  let tries = 0; const push = () => { if (!inCall || pc) return; notify('call', 'Touche pour décrocher', { force: true }); if (++tries < 4) startCall.p = setTimeout(push, 15000); };
  clearTimeout(startCall.p); push();
  clearTimeout(startCall.t); startCall.t = setTimeout(() => { if (inCall && !pc) { stageMsg(partnerName() + ' ne répond pas. Réessaie plus tard'); } }, 60000);
}
async function answer() {
  showRing(false); send('call-taken', {});   // mes autres appareils arrêtent de sonner
  try { await getCam(); } catch (e) { return; }
  inCall = true; peerDev = ringDev; location.hash = 'appel'; stageMsg('Connexion…'); placeVideos();
  makePC(); csend('call-join', {}); buttons();
}
// Reprendre sur cet appareil l'appel en cours sur mon autre appareil
async function takeHere() {
  try { await getCam(); } catch (e) { return; }
  send('call-take', {});
  inCall = true; peerDev = null; location.hash = 'appel'; stageMsg('Reprise de l\'appel…'); placeVideos();
  makePC(); send('call-join', { take: true }); buttons();
}
// L'autre a changé d'appareil pendant l'appel : on repart avec le nouveau
function resetPeer(dev) {
  stopShare(false);
  try { pc?.close(); } catch (e) { }
  pc = null; remoteStreams.clear(); remoteCamId = null; remoteScreenId = null;
  vR.srcObject = null; aR.srcObject = null; vS.srcObject = null; vS.hidden = true; stage.classList.remove('sharing');
  peerDev = dev; stageMsg('Reconnexion…'); makePC();
}
// Pendant l'appel, on n'écoute que l'appareil avec qui on est en ligne
const fromPeer = p => { if (!inCall) return true; if (!peerDev) { peerDev = p.dev; return true; } return !p.dev || p.dev === peerDev; };
function hangup(notify = true) {
  if (notify && inCall) csend('call-end', {});
  stopShare(false);
  try { pc?.close(); } catch (e) { }
  pc = null; inCall = false; peerDev = null; remoteStreams.clear(); remoteCamId = null; remoteScreenId = null;
  vR.srcObject = null; aR.srcObject = null; vS.srcObject = null; $('unmuteBtn').hidden = true; vS.hidden = true; stage.classList.remove('sharing');
  if (!boothBusy) { local?.getTracks().forEach(t => t.stop()); local = null; vL.srcObject = null; }
  stageMsg('Lance un appel : ' + partnerName() + ' reçoit une sonnerie dans l\'app.'); info(''); buttons(); placeVideos();
}

/* --- Partage d'écran --- */
/* --- Partager une vidéo de l'ordinateur : l'app la lit elle-même, donc les deux peuvent la mettre en pause --- */
const vF = document.createElement('video'); vF.playsInline = true; vF.className = 'vfile'; vF.preload = 'auto'; vF.hidden = true; stage.append(vF);
let fileMode = false, fileUrl = null, lastState = 0;
function fileState(force) {
  if (!fileMode) return; const now = Date.now(); if (!force && now - lastState < 900) return; lastState = now;
  const s = { p: vF.paused, t: vF.currentTime, d: vF.duration || 0 }; csend('film-state', s); dispatch('film-state', s);
}
['play', 'pause', 'seeked', 'loadedmetadata', 'ended'].forEach(ev => vF.addEventListener(ev, () => fileState(true)));
vF.addEventListener('timeupdate', () => fileState(false));
function fileCtl(a, t) {
  if (!fileMode) return;
  if (a === 'toggle') vF.paused ? vF.play().catch(() => { }) : vF.pause();
  if (a === 'pause') vF.pause();
  if (a === 'play') vF.play().catch(() => { });
  if (a === 'seek') vF.currentTime = Math.max(0, Math.min(vF.duration || 0, +t || 0));
  if (a === 'rel') vF.currentTime = Math.max(0, Math.min(vF.duration || 0, vF.currentTime + (+t || 0)));
}
async function shareFile(file) {
  if (!pc) return toast('Lance d\'abord l\'appel.');
  if (!(vF.captureStream || vF.mozCaptureStream)) return toast('Ce navigateur ne peut pas partager une vidéo : utilise Chrome, Edge ou Firefox.');
  if (screen) stopShare();
  fileUrl = URL.createObjectURL(file); vF.src = fileUrl; vF.muted = false;
  try { await vF.play(); } catch (e) { return toast('Impossible de lire cette vidéo.'); }
  const cap = vF.captureStream ? vF.captureStream() : vF.mozCaptureStream();
  for (let i = 0; i < 20 && !cap.getVideoTracks().length; i++) await new Promise(r => setTimeout(r, 100));
  fileMode = true; vF.hidden = false;
  await startShare(cap, 'file');
  dispatch('film-mode', { mode: 'file', local: true }); fileState(true);
}
async function startShare(given, film) {
  if (!pc) return toast('Lance d\'abord l\'appel.');
  if (given) screen = given;
  else try {
    screen = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: eco() ? 30 : { ideal: 60, max: 60 } },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
      systemAudio: 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include',
    });
  } catch (e) { return; }
  const hasAudio = screen.getAudioTracks().length > 0;
  csend('screen', { on: true, id: screen.id, audio: hasAudio, film: film || '' });
  if (!film) dispatch('film-mode', { mode: 'screen', local: true });
  // Pour un film : on privilégie la fluidité (images par seconde) plutôt que la netteté du texte,
  // sinon la vidéo prend du retard sur le son chez celui qui regarde
  screen.getVideoTracks().forEach(t => { try { t.contentHint = 'motion'; } catch (e) { } });
  screen.getAudioTracks().forEach(t => { try { t.contentHint = 'music'; } catch (e) { } });
  screenSenders = screen.getTracks().map(t => pc.addTrack(t, screen));
  for (const s of screenSenders) if (s.track?.kind === 'video') { try { const p = s.getParameters(); p.degradationPreference = 'maintain-framerate'; p.encodings ||= [{}]; if (!p.encodings.length) p.encodings = [{}]; p.encodings[0].maxFramerate = eco() ? 30 : 60; s.setParameters(p).catch(() => { }); } catch (e) { } }
  applyEco();
  routeStreams(); dispatch('cine-auto', true);
  screen.getVideoTracks()[0]?.addEventListener('ended', () => { if (!fileMode) stopShare(); });
  if (film) { info('Tu partages une vidéo : vous pouvez tous les deux la mettre en pause.'); buttons(); return; }
  const safari = /^((?!chrome|android|crios|edg).)*safari/i.test(navigator.userAgent);
  info(hasAudio ? 'Tu partages ton écran avec le son.' : safari ? 'Safari ne partage pas le son : utilise Chrome ou Edge pour partager un film avec le son.' : 'Partage SANS le son : arrête, relance, choisis l\'onglet « Onglet Chrome » et coche « Partager aussi l\'audio de l\'onglet ».');
  if (!hasAudio) toast('Le son n\'est pas partagé');
  buttons();
}
function stopShare(notify = true) {
  if (!screen) return;
  screenSenders.forEach(s => { try { pc?.removeTrack(s); } catch (e) { } });
  screenSenders = []; screen.getTracks().forEach(t => t.stop()); screen = null;
  if (notify) csend('screen', { on: false }); info(''); buttons(); vS.muted = false; routeStreams();
  if (fileMode) { fileMode = false; vF.hidden = true; vF.pause(); vF.removeAttribute('src'); vF.load(); if (fileUrl) URL.revokeObjectURL(fileUrl); fileUrl = null; }
  dispatch('film-mode', null);
}

/* =========================================================
   Accès caméra pour le photobooth (module booth.js)
   ========================================================= */
let boothBusy = false;
export const callActive = () => inCall;
export async function boothCam() { boothBusy = true; await getCam(inCall); return { vL, vR }; }
export function boothRelease() { boothBusy = false; if (!inCall) { local?.getTracks().forEach(t => t.stop()); local = null; vL.srcObject = null; buttons(); } }

/* --- Mini-appel flottant quand on quitte l'onglet Appel pendant un appel --- */
let view = 'nous';
function placeVideos() {
  const mini = inCall && view !== 'appel';
  $('mini').hidden = !mini;
  if (mini) $('miniVids').append(vR, vL);
  else if (vR.parentElement === $('miniVids')) { if ($('cinema').classList.contains('on')) $('faces').append(vR, vL); else vS.after(vR, vL); }
  [vR, vL].forEach(v => v.srcObject && v.play().catch(() => { }));
}

export function initCall() {
  /* Ma vignette : on la glisse dans un coin, un appui la rend plus petite */
  try { const m = JSON.parse(localStorage.getItem('nd-self') || '{}'); stage.dataset.corner = m.c || 'br'; stage.classList.toggle('selfSmall', !!m.s); } catch (e) { stage.dataset.corner = 'br'; }
  const saveSelf = () => { try { localStorage.setItem('nd-self', JSON.stringify({ c: stage.dataset.corner, s: stage.classList.contains('selfSmall') })); } catch (e) { } };
  let sDrag = null;
  vL.addEventListener('pointerdown', e => {
    if (vL.parentElement !== stage) return;
    e.preventDefault(); const r = vL.getBoundingClientRect();
    sDrag = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
    vL.setPointerCapture(e.pointerId);
  });
  vL.addEventListener('pointermove', e => {
    if (!sDrag) return;
    if (!sDrag.moved && Math.hypot(e.clientX - sDrag.x, e.clientY - sDrag.y) < 6) return;
    sDrag.moved = true; const s = stage.getBoundingClientRect();
    vL.classList.add('dragging');
    vL.style.left = (e.clientX - s.left - sDrag.dx) + 'px'; vL.style.top = (e.clientY - s.top - sDrag.dy) + 'px';
    vL.style.right = vL.style.bottom = 'auto';
  });
  const endSDrag = e => {
    if (!sDrag) return; const d = sDrag; sDrag = null; vL.classList.remove('dragging');
    if (d.moved) {
      const s = stage.getBoundingClientRect(), r = vL.getBoundingClientRect();
      const cx = r.left + r.width / 2 - s.left, cy = r.top + r.height / 2 - s.top;
      stage.dataset.corner = (cy < s.height / 2 ? 't' : 'b') + (cx < s.width / 2 ? 'l' : 'r');
    } else stage.classList.toggle('selfSmall');
    vL.style.left = vL.style.top = vL.style.right = vL.style.bottom = ''; saveSelf();
  };
  vL.addEventListener('pointerup', endSDrag); vL.addEventListener('pointercancel', endSDrag);
  $('fileBtn').onclick = () => fileMode ? stopShare() : $('fileIn').click();
  $('fileIn').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) shareFile(f); };
  listen('film-ctl', p => { if (fromPeer(p)) fileCtl(p.a, p.t); });
  listen('film-ctl-local', p => fileCtl(p.a, p.t));
  listen('film-stop-local', () => stopShare());
  listen('view', v => { view = v; placeVideos(); });
  $('miniEnd').onclick = () => hangup();
  $('miniMic').onclick = () => { $('micBtn').click(); const a = local?.getAudioTracks()[0]; $('miniMic').classList.toggle('sel', !!(a && !a.enabled)); $('miniMic').title = a && !a.enabled ? 'Micro coupé' : 'Micro'; };
  // Fenêtre d'appel déplaçable partout (souris ou doigt), position mémorisée
  const mini = $('mini');
  const place = (x, y) => {
    const w = mini.offsetWidth || 230, h = mini.offsetHeight || 220, m = 6;
    x = Math.max(m, Math.min(innerWidth - w - m, x)); y = Math.max(m, Math.min(innerHeight - h - m, y));
    mini.classList.add('placed'); mini.style.left = x + 'px'; mini.style.top = y + 'px';
    return [x, y];
  };
  const restore = () => { try { const p = JSON.parse(localStorage.getItem('nd-mini') || 'null'); if (p) place(p.fx * innerWidth, p.fy * innerHeight); } catch (e) { } };
  let drag = null;
  mini.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button:not(.miniGrip)')) return;
    const r = mini.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId, moved: false };
    mini.setPointerCapture(e.pointerId); mini.classList.add('dragging'); e.preventDefault();
  });
  mini.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.moved = true; place(e.clientX - drag.dx, e.clientY - drag.dy); });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return; drag = null; mini.classList.remove('dragging');
    const r = mini.getBoundingClientRect(); try { localStorage.setItem('nd-mini', JSON.stringify({ fx: r.left / innerWidth, fy: r.top / innerHeight })); } catch (err) { }
  };
  mini.addEventListener('pointerup', end); mini.addEventListener('pointercancel', end);
  addEventListener('resize', () => { if (mini.classList.contains('placed')) { const r = mini.getBoundingClientRect(); place(r.left, r.top); } });
  new MutationObserver(() => { if (!mini.hidden) requestAnimationFrame(restore); }).observe(mini, { attributes: true, attributeFilter: ['hidden'] });
  restore();
  buttons(); stageMsg('Lance un appel : ton chéri reçoit une sonnerie dans l\'app.');
  $('callBtn').onclick = () => inCall ? hangup() : ringing ? answer() : st.otherCall ? takeHere() : startCall();
  $('ringJoin').onclick = answer;
  $('ringNo').onclick = () => { showRing(false); send('call-taken', {}); send('call-end', { declined: true, to: ringDev }); };
  $('micBtn').onclick = () => { const a = local?.getAudioTracks()[0]; if (a) { a.enabled = !a.enabled; buttons(); } };
  $('camBtn').onclick = () => { const v = local?.getVideoTracks()[0]; if (v) { v.enabled = !v.enabled; buttons(); } };
  $('shareBtn').onclick = () => screen ? stopShare() : startShare();
  $('unmuteBtn').onclick = () => { aR.muted = false; aS.muted = false; vS.muted = screenMuted(); meterCtx?.resume(); resume(); };
  document.addEventListener('click', () => { if (meterCtx && meterCtx.state !== 'running') meterCtx.resume().catch(() => { }); });
  $('volIn').oninput = () => { const v = +$('volIn').value; $('volVal').textContent = v + ' %'; if (voiceGain) voiceGain.gain.value = v / 100; try { localStorage.setItem('nd-vol', v); } catch (e) { } };
  try { const v = localStorage.getItem('nd-vol'); if (v) { $('volIn').value = v; $('volVal').textContent = v + ' %'; } } catch (e) { }
  $('micSel').onchange = () => switchMic($('micSel').value);
  $('outSel').onchange = () => { const id = $('outSel').value; [aR, aS, vS].forEach(el => el.setSinkId?.(id).catch(() => toast('Sortie audio indisponible'))); };
  navigator.mediaDevices?.addEventListener?.('devicechange', listDevices);
  listDevices();
  vS.addEventListener('click', () => { vS.muted = screenMuted(); vS.play?.().catch(() => { }); info(''); });
  /* Plein écran : l'appel remplit tout l'écran (aussi sur iPhone, où le vrai plein écran n'existe pas) */
  const setFull = on => {
    const c = $('cinema'); c.classList.toggle('full', on); document.body.classList.toggle('callFull', on);
    $('fullBtn').textContent = on ? 'Quitter le plein écran' : 'Plein écran';
    if (on && !document.fullscreenElement) { try { (c.requestFullscreen || c.webkitRequestFullscreen)?.call(c)?.catch?.(() => { }); } catch (e) { } }
    if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => { });
    fullSync();
  };
  const fullSync = () => { $('fMic').textContent = $('micBtn').textContent; $('fCam').textContent = $('camBtn').textContent; $('fCall').textContent = $('callBtn').textContent; $('fCall').classList.toggle('danger', inCall); };
  $('fullBtn').onclick = () => setFull(!$('cinema').classList.contains('full'));
  $('fExit').onclick = () => setFull(false);
  $('fMic').onclick = () => { $('micBtn').click(); fullSync(); };
  $('fCam').onclick = () => { $('camBtn').click(); fullSync(); };
  $('fCall').onclick = () => { $('callBtn').click(); setTimeout(fullSync, 300); };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && $('cinema').classList.contains('full')) setFull(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('cinema').classList.contains('full')) setFull(false); });
  let fullT = 0; const wakeFull = () => { const c = $('cinema'); c.classList.remove('calm'); clearTimeout(fullT); fullT = setTimeout(() => c.classList.add('calm'), 3500); };
  ['pointermove', 'pointerdown', 'touchstart'].forEach(ev => $('cinema').addEventListener(ev, wakeFull, { passive: true }));
  listen('call-ring', p => { if (inCall) { if (!pc) { peerDev = p.dev; makePC(); csend('call-join', {}); } } else if (!st.otherCall) { ringDev = p.dev; showRing(true); } });
  listen('call-join', p => { if (!inCall) return; if (!pc) { peerDev = p.dev; stageMsg('Connexion…'); makePC(); } else if (p.dev && p.dev !== peerDev) resetPeer(p.dev); });
  listen('call-taken', p => { if (p.from === st.me && ringing) showRing(false); });
  listen('call-take', p => { if (p.from === st.me && inCall) { hangup(false); toast('Appel repris sur ton autre appareil'); } });
  listen('my-call', on => { if (on && ringing) showRing(false); buttons(); if (!inCall) stageMsg(on ? 'Un appel est en cours sur ton autre appareil. Clique sur « Prendre l\'appel ici » pour le continuer ici.' : 'Lance un appel : ' + partnerName() + ' reçoit une sonnerie dans l\'app.'); });
  listen('call-end', p => { if (inCall && !fromPeer(p)) return; if (ringing) showRing(false); if (inCall) { hangup(false); toast(p.declined ? partnerName() + ' ne peut pas maintenant' : partnerName() + ' a raccroché'); } });
  listen('sig', p => { if (fromPeer(p)) onSig(p); });
  listen('mic', p => fromPeer(p) && info(p.silent ? 'Le micro de ' + partnerName() + ' n\'envoie aucun son (son navigateur n\'a pas accès au micro).' : ''));
  listen('screen', p => { if (!fromPeer(p)) return; dispatch('film-mode', p.on ? { mode: p.film === 'file' ? 'file' : 'screen', local: false } : null); remoteScreenId = p.on ? String(p.id || '') : null; if (!p.on) { for (const id of [...remoteStreams.keys()]) if (id !== remoteCamId) remoteStreams.delete(id); } routeStreams(); if (p.on) { location.hash = 'appel'; dispatch('cine-auto', true); toast(partnerName() + (p.audio === false ? ' partage son écran, mais sans le son' : ' partage son écran')); vS.muted = screenMuted(); resume(); } });
  $('syncIn').value = syncMs; $('syncVal').textContent = syncMs + ' ms';
  $('syncIn').oninput = () => { syncMs = +$('syncIn').value; $('syncVal').textContent = syncMs + ' ms'; try { localStorage.setItem('nd-sync', syncMs); } catch (e) { } if (scrDelay && scrSrc) scrDelay.delayTime.value = syncMs / 1000; else screenAudio(scrNow); if (!syncMs) screenAudio(scrNow); };
  listen('presence', h => { const was = here; here = h; if (h && !was && inCall && !pc) send('call-ring', {}); });
  // un autre appareil de l'autre vient de s'ouvrir (ex. depuis la notification) : on le fait sonner aussi
  listen('peer-join', () => { if (inCall && !pc) send('call-ring', {}); });
  listen('presence', here => { if (!here && inCall && pc) info(partnerName() + ' a quitté l\'app.'); });
  addEventListener('beforeunload', () => { if (inCall) csend('call-end', {}); });
}
