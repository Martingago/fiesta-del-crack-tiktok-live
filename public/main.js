import { createRenderer } from './gl.js';
import * as S from './scene.js';

const $ = (id) => document.getElementById(id);
const renderer = createRenderer($('gl'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});

const people = new Map(); // id -> persona visible (cola, mostrador o caminando)
const dancers = [];       // invitados aceptados que ya bailan en la fiesta
let order = [];           // ids en la cola
let now = 0;

// ---------- sonido y voz ----------
let audioCtx;
// Volúmenes (0-1), controlados desde el panel del presentador
const vol = { voice: 1, fx: 0.6, muted: false };
let currentAudio = null;
function setVolume(a) {
  if (!a) return;
  vol.voice = (a.voice ?? 100) / 100;
  vol.fx = (a.fx ?? 60) / 100;
  vol.muted = Boolean(a.muted);
  if (currentAudio) currentAudio.volume = vol.muted ? 0 : vol.voice;
  if (vol.muted && window.speechSynthesis) speechSynthesis.cancel();
}
window.__fiesta = { vol }; // para pruebas

function beep(freqs, type = 'square', length = 0.16) {
  if (!audioCtx || vol.muted || vol.fx <= 0) return;
  const peak = 0.08 * vol.fx * 2; // 60 % = volumen original
  freqs.forEach((f, i) => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    const at = audioCtx.currentTime + i * length;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(Math.max(peak, 0.0002), at); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(audioCtx.destination);
    o.start(at); o.stop(at + length);
  });
}

// Voz del navegador (se usa si el servidor no manda audio). Se elige en voces.html:
//   http://localhost:3000/?voz=Pablo&velocidad=1.1&tono=0.8
const params = new URLSearchParams(location.search);
const voiceWanted = (params.get('voz') || '').toLowerCase();
const voiceRate = Number(params.get('velocidad')) || 1.1;
const voicePitch = Number(params.get('tono')) || 1;
let browserVoice = null;
function pickVoice() {
  const voices = speechSynthesis.getVoices();
  browserVoice = (voiceWanted && voices.find((v) => v.name.toLowerCase().includes(voiceWanted)))
    || voices.find((v) => v.lang === 'es-ES') || voices.find((v) => v.lang.startsWith('es')) || null;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

// Voz de navegador para un candidato: una al azar (fija por persona), distinta del guardia si se puede.
function candidateVoice(id) {
  const all = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('es'));
  const others = all.filter((v) => v !== browserVoice);
  const list = others.length ? others : all;
  const r = (k) => ((id * 9301 + k * 49297) % 233280) / 233280; // pseudoaleatorio por persona
  return { voice: list[Math.floor(r(1) * list.length)] || browserVoice, pitch: 0.6 + r(2) * 1.1, rate: 0.95 + r(3) * 0.35 };
}

// who = null -> habla el guardia; who = persona -> habla ese candidato
function speak(audio, text, who = null) {
  if (who) who.talking = true;
  else S.guardState.talking = true;
  const spoken = new Promise((done) => {
    const limit = setTimeout(done, Math.min(9000, 1200 + text.length * 70));
    const end = () => { clearTimeout(limit); done(); };
    if (!audioCtx) return; // sin clic todavía: se espera el tiempo de lectura
    if (audio) {
      const a = new Audio(audio);
      a.volume = vol.muted ? 0 : vol.voice;
      currentAudio = a;
      a.onended = a.onerror = () => { if (currentAudio === a) currentAudio = null; end(); };
      a.play().catch(() => {});
    } else if (window.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const c = who ? candidateVoice(who.id) : { voice: browserVoice, pitch: voicePitch, rate: voiceRate };
      u.lang = c.voice?.lang || 'es-ES';
      if (c.voice) u.voice = c.voice;
      u.rate = c.rate; u.pitch = c.pitch;
      u.volume = vol.muted ? 0 : vol.voice;
      u.onend = u.onerror = end;
      speechSynthesis.speak(u);
    }
  });
  return spoken.then(() => {
    if (who) who.talking = false;
    else S.guardState.talking = false;
  });
}

// ---------- personas ----------
function addPerson({ id, name, bot }, pos) {
  const p = S.makePerson(id);
  p.id = id;
  p.root.pos = [...pos];
  p.root.rot[1] = Math.PI;
  p.route = [];
  p.label = document.createElement('div');
  p.label.className = 'label';
  p.label.textContent = bot ? `🤖 ${name}` : name;
  if (bot) p.label.classList.add('bot');
  $('labels').append(p.label);
  S.scene.add(p.root);
  people.set(id, p);
  return p;
}

const rand = (a, b) => a + Math.random() * (b - a);

// El aceptado se queda bailando en la fiesta (máximo 30; los más antiguos se van)
function joinParty(p) {
  p.label.remove();
  people.delete(p.id);
  p.happy = false;
  p.dancing = true;
  dancers.push(p);
  while (dancers.length > 30) S.scene.remove(dancers.shift().root);
}

// El rechazado acaba en el contenedor de basura
async function intoDumpster(p) {
  await walk(p, [[S.DUMPSTER[0] - 0.2, 1.6, S.DUMPSTER[2]]], 2.5);
  await walk(p, [[S.DUMPSTER[0], -1.5, S.DUMPSTER[2]]], 3);
  S.burst([S.DUMPSTER[0], 1.6, S.DUMPSTER[2]], 0x8a7f5a, 12, { speed: 1.2, size: 0.2, glow: 0.2 });
  removePerson(p);
}

function clearParty() {
  for (const p of dancers.splice(0)) S.scene.remove(p.root);
}

function removePerson(p) {
  S.scene.remove(p.root);
  p.label.remove();
  people.delete(p.id);
}

function walk(p, points, speed = 3.2) {
  p.resolve?.();
  p.route = points.map((pt) => [...pt]);
  p.speed = speed;
  return new Promise((r) => { p.resolve = r; });
}

function movePerson(p, dt) {
  const target = p.route[0];
  p.walking = Boolean(target);
  if (!target) return;
  const d = target.map((v, i) => v - p.root.pos[i]);
  const dist = Math.hypot(...d), step = p.speed * dt;
  if (dist > 0.01) p.root.rot[1] = Math.atan2(d[0], d[2]);
  if (dist <= step) {
    p.root.pos = p.route.shift();
    if (!p.route.length) {
      p.walking = false;
      p.root.rot[1] = Math.PI;
      p.resolve?.();
      p.resolve = null;
    }
  } else p.root.pos = p.root.pos.map((v, i) => v + (d[i] / dist) * step);
}

// La cola visible tiene sitio para 10; el resto espera fuera de plano.
function arrangeQueue(entering) {
  order.forEach((q, i) => {
    let p = people.get(q.id);
    if (i >= S.QUEUE_SPOTS.length) return;
    const spot = S.QUEUE_SPOTS[i];
    if (!p) p = addPerson(q, entering ? [spot[0] - 5, 0, spot[2]] : spot);
    walk(p, [spot], 3);
  });
  const extra = order.length - S.QUEUE_SPOTS.length;
  $('waiting').textContent = extra > 0 ? `+${extra} esperando` : '';
}

// ---------- HUD ----------
let capacity = 100;
let lastSaved = 0;
function stats({ saved, rejected, round }) {
  if (saved !== undefined) lastSaved = saved;
  if (saved !== undefined) $('saved').textContent = `🎉 ${saved}/${capacity} dentro`;
  if (rejected !== undefined) $('rejected').textContent = `🚫 ${rejected}`;
  if (round !== undefined) $('round').textContent = `Noche ${round}`;
}
function card(id, title, text, cls) {
  const el = $(id);
  if (title === null) { el.classList.remove('show'); return; }
  el.querySelector('b').textContent = title;
  el.querySelector('span').textContent = text;
  el.className = `card show ${cls || ''}`;
}

// ---------- acciones ----------
async function turn(e) {
  order = order.filter((q) => q.id !== e.id);
  const p = people.get(e.id) || addPerson(e, S.QUEUE_SPOTS[0]);
  p.label.classList.add('active');
  arrangeQueue();
  S.setLamp('wait');
  await walk(p, [S.DESK]);
  p.root.rot[1] = Math.PI * 0.75; // mira al guardia
  // el candidato dice su mensaje con su propia voz; luego responde el guardia (verdict)
  card('say', e.bot ? `🤖 ${e.name} · invitado de la casa` : e.name, `“${e.comment}”`);
  await speak(e.audio, e.speech ?? e.comment, p);
}

async function verdict(e) {
  const p = people.get(e.id);
  S.setLamp(e.accept ? 'ok' : 'no');
  S.guardState.gesture = e.accept ? 'accept' : 'reject';
  card('verdict', e.accept ? '¡PASA!' : '¡FUERA!', e.reason, e.accept ? 'ok' : 'no');
  beep(e.accept ? [523, 659, 784, 1047] : [220, 160], e.accept ? 'triangle' : 'sawtooth', e.accept ? 0.12 : 0.3);
  stats(e);
  if (p) {
    p.happy = e.accept;
    p.sad = !e.accept;
    S.burst([S.DESK[0], 2.6, S.DESK[2]], e.accept ? 0x55ff99 : 0xff4444, 22, { speed: 1.6, size: 0.14 });
  }
  await Promise.all([speak(e.audio, e.speech ?? e.reason), sleep(1800)]);
  S.guardState.gesture = null;
  card('say', null);
  card('verdict', null);
  if (p) {
    // sale del mostrador mientras avanza el siguiente
    p.label.classList.remove('active');
    if (e.accept) {
      S.firework(-1.4, 9, -4);
      const spot = [rand(...S.DANCE_AREA.x), 0, rand(...S.DANCE_AREA.z)];
      walk(p, [...S.ACCEPT_PATH, spot], 5).then(() => joinParty(p));
    } else {
      walk(p, S.REJECT_PATH, 2.6).then(() => intoDumpster(p));
    }
  }
  await sleep(700);
  S.setLamp('wait');
  post('/api/ack', { key: `turn:${e.id}` });
}

// Fin de la noche: aforo completo (fuegos artificiales) o redada de la policía (motivo)
async function launch(e) {
  await sleep(2000); // que el último llegue a la fiesta
  if (e.reason) {
    S.setPolice(true);
    $('police').classList.add('on');
    $('big').className = 'small';
    $('big').textContent = e.reason;
    for (let i = 0; i < 6; i++) { beep([960, 720], 'sawtooth', 0.35); await sleep(700); }
    clearParty();
    $('big').textContent = `Se acabó la fiesta: ${e.saved} invitados a la calle`;
    await sleep(2500);
    S.setPolice(false);
    $('police').classList.remove('on');
  } else {
    $('big').className = '';
    $('big').textContent = '¡AFORO COMPLETO!';
    S.setFinale(true);
    beep([523, 659, 784, 1047, 784, 1047], 'triangle', 0.15);
    await sleep(2500);
    $('big').className = 'small';
    $('big').textContent = `¡${e.saved} invitados dentro! ¡Que empiece la fiesta!`;
    await sleep(4500);
    S.setFinale(false);
    clearParty();
  }
  $('big').className = 'small';
  $('big').textContent = 'Nueva noche… se abren las puertas';
  await sleep(2000);
  $('big').textContent = '';
  post('/api/ack', { key: 'launch' });
}

function setParty(p) {
  if (!p) return;
  setVolume(p.audio);
  $('title').textContent = `🎂 ${p.title}`;
  $('sign').textContent = p.sign;
  document.title = p.title;
  if (p.capacity) capacity = p.capacity;
}

function reset(s) {
  setParty(s.party);
  for (const p of [...people.values()]) removePerson(p);
  capacity = s.capacity;
  order = [...s.queue];
  stats(s);
  arrangeQueue();
}

// Los eventos se animan de uno en uno; las altas en la cola son inmediatas.
let chain = Promise.resolve();
const then = (fn) => { chain = chain.then(fn).catch(console.error); };
const source = new EventSource('/events');
source.onmessage = ({ data }) => {
  const e = JSON.parse(data);
  if (e.type === 'hello') then(() => reset(e));
  else if (e.type === 'join') { order.splice(e.pos ?? order.length, 0, e); arrangeQueue(true); }
  else if (e.type === 'remove') {
    order = order.filter((q) => q.id !== e.id);
    const p = people.get(e.id);
    if (p) removePerson(p);
    arrangeQueue();
  } else if (e.type === 'turn') then(() => turn(e));
  else if (e.type === 'verdict') then(() => verdict(e));
  else if (e.type === 'launch') then(() => launch(e));
  else if (e.type === 'state') then(() => { if (e.capacity) capacity = e.capacity; stats(e); });
  else if (e.type === 'config') { setParty(e); stats({ saved: lastSaved }); }
  else if (e.type === 'volume') setVolume(e);
};

$('start').onclick = () => {
  audioCtx = new AudioContext();
  $('start').remove();
};
// En la app de escritorio el sonido se puede activar sin clic
if (new URLSearchParams(location.search).has('app')) $('start').click();

// ---------- bucle ----------
function frame(ms) {
  const t = ms / 1000, dt = Math.min(0.05, t - now || 0.016);
  now = t;
  for (const p of people.values()) { movePerson(p, dt); S.animatePerson(p, t); }
  S.updateScene(t, dt);
  S.camera.pos = [S.camera.base[0] + Math.sin(t * 0.15) * 0.35, S.camera.base[1], S.camera.base[2]];
  for (const p of dancers) S.animatePerson(p, t);
  renderer.render(S.scene, S.camera);
  const sign = renderer.project(S.SIGN_POS);
  if (sign) { $('sign').style.left = `${sign.x}px`; $('sign').style.top = `${sign.y}px`; }
  for (const p of people.values()) {
    const at = renderer.project([p.root.pos[0], p.root.pos[1] + 2.15, p.root.pos[2]]);
    p.label.style.display = at ? '' : 'none';
    if (at) { p.label.style.left = `${at.x}px`; p.label.style.top = `${at.y}px`; }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
