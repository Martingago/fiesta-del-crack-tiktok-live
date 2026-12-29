import { createRenderer } from './gl.js';
import * as S from './scene.js';
import { createRecorder } from './rec.js';

const $ = (id) => document.getElementById(id);
const renderer = createRenderer($('gl'));
$('stage').style.background = S.ENV_LOOK.sky; // cielo del escenario
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});

const people = new Map(); // id -> persona visible (cola, mostrador o caminando)
const dancers = [];       // invitados aceptados en la pista (cada uno en su puesto, con su nombre)
const slotOwner = new Map(); // índice del puesto -> invitado (también los que aún van de camino)
let entries = 0;          // invitados que han entrado esta noche (para repartir puestos)
let order = [];           // ids en la cola
let round = 1;            // noche en curso (para el resumen)
const rec = createRecorder(); // grabación de momentos para el resumen de la noche
let pace = 1;             // ritmo del juego: 1 normal; en el desmadre, el del ajuste (1,3 por defecto)
const psleep = (ms) => sleep(ms / pace);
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
    if (rec.dest) g.connect(rec.dest);
    o.start(at); o.stop(at + length);
  });
}

// Voz del navegador (se usa si el servidor no manda audio). Se elige en voces.html:
//   http://localhost:3000/?voz=Pablo&velocidad=1.1&tono=0.8
const params = new URLSearchParams(location.search);
// Textos de pantalla en el idioma del directo (llegan del servidor con la fiesta); estos son los de arranque
let T = {
  call: 'Comenta qué aportas para entrar:', callExample: '“Yo traigo el hielo”', inside: '🎉 {n}/{cap} dentro', night: 'Noche {n}',
  waiting: '+{n} esperando', houseGuest: 'invitado de la casa', vip: 'VIP', pass: '¡PASA!', out: '¡FUERA!',
  raidEnd: 'Se acabó la fiesta: {n} invitados a la calle', full: '¡AFORO COMPLETO!', fullInside: '¡{n} invitados dentro! ¡Que empiece la fiesta!',
  newNight: 'Nueva noche… se abren las puertas', likeTip: '¡dale like!', desmadre: '¡DESMADRE!', isVip: '👑 {name} es VIP',
  promote: '¡Se adelanta al puesto {n} de la cola!', crown: '¡Corona en la fiesta!',
};
const fmt = (text, v = {}) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
let speechLang = 'es-ES';
const voiceWanted = (params.get('voz') || '').toLowerCase();
const voiceRate = Number(params.get('velocidad')) || 1.1;
const voicePitch = Number(params.get('tono')) || 1;
let browserVoice = null;
function pickVoice() {
  const voices = speechSynthesis.getVoices();
  browserVoice = (voiceWanted && voices.find((v) => v.name.toLowerCase().includes(voiceWanted)))
    || voices.find((v) => v.lang === speechLang) || voices.find((v) => v.lang.startsWith(speechLang.slice(0, 2))) || null;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

// Voz de navegador para un candidato: una al azar (fija por persona), distinta del guardia si se puede.
function candidateVoice(id) {
  const all = speechSynthesis.getVoices().filter((v) => v.lang.startsWith(speechLang.slice(0, 2)));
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
    const limit = setTimeout(done, Math.min(9000, 1200 + text.length * 70) / pace);
    const end = () => { clearTimeout(limit); done(); };
    if (!audioCtx) return; // sin clic todavía: se espera el tiempo de lectura
    if (audio) {
      const a = new Audio(audio);
      a.volume = vol.muted ? 0 : vol.voice;
      a.playbackRate = pace; // en el desmadre se habla más rápido, sin voz de pito
      a.preservesPitch = true;
      if (rec.dest) {
        // con la grabación activa, la voz pasa por el mezclador para que también quede en el resumen
        try {
          const src = audioCtx.createMediaElementSource(a);
          const g = audioCtx.createGain();
          g.gain.value = vol.muted ? 0 : vol.voice;
          a.volume = 1;
          src.connect(g).connect(audioCtx.destination);
          src.connect(rec.dest);
        } catch {}
      }
      currentAudio = a;
      a.onended = a.onerror = () => { if (currentAudio === a) currentAudio = null; end(); };
      a.play().catch(() => {});
    } else if (window.speechSynthesis) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const c = who ? candidateVoice(who.id) : { voice: browserVoice, pitch: voicePitch, rate: voiceRate };
      u.lang = c.voice?.lang || speechLang;
      if (c.voice) u.voice = c.voice;
      u.rate = c.rate * pace; u.pitch = c.pitch;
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
function addPerson({ id, name, bot, vip }, pos) {
  const p = S.makePerson(id);
  p.id = id;
  p.name = name;
  p.root.pos = [...pos];
  p.root.rot[1] = Math.PI;
  p.route = [];
  p.label = document.createElement('div');
  p.label.className = 'label';
  p.label.textContent = name;
  if (bot) p.label.classList.add('bot');
  $('labels').append(p.label);
  S.scene.add(p.root);
  people.set(id, p);
  if (vip) makeVip(p);
  return p;
}

const rand = (a, b) => a + Math.random() * (b - a);

// ---------- pista de baile ----------
let labelTimer = 0, labelTurn = 0; // turnos de nombres (ver updateFloorLabels)
// Cada aceptado ocupa un puesto de los 100 y se queda bailando con su nombre hasta que acaba la noche.
// Si el aforo es mayor de 100, el que lleva más tiempo dentro se va a la mansión y deja su sitio.
const nameOf = ({ name, bot, vip }) => {
  const short = Array.from(name).length > 12 ? `${Array.from(name).slice(0, 11).join('')}…` : name;
  return vip && !bot ? `👑 ${short}` : short;
};

// Quien regala: corona en la cabeza y nombre dorado (en la pista, siempre visible)
function makeVip(p) {
  if (!p || p.vip) return;
  p.vip = true;
  S.addCrown(p);
  p.label.textContent = nameOf({ name: p.name, bot: false, vip: true });
  p.label.classList.add('vip');
  p.label.classList.remove('oculto');
  S.burst([p.root.pos[0], 2.6, p.root.pos[2]], 0xffc928, 26, { speed: 1.8, size: 0.16 });
  labelTimer = 0;
}
// Generador fijo por invitado: el mismo baile y ritmo aunque se recargue la pantalla
function seeded(id) {
  let x = (Number(id) * 2654435761) % 4294967296 || 1;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}

function reserveSlot() {
  const slot = S.FLOOR_SLOTS[entries % S.FLOOR_SLOTS.length];
  entries++;
  const old = slotOwner.get(slot.index);
  if (old) leaveFloor(old, [[slot.pos[0], 0, -25.6], [0, 0, -26.5]]);
  return slot;
}

function startDancing(p, slot) {
  const r = seeded(p.id);
  p.slot = slot;
  p.dancing = true;
  p.happy = false;
  p.sad = false;
  p.dance = Math.floor(r() * S.DANCES);
  p.tempo = 5.5 + r() * 2.5;
  p.phase = r() * 10;
  p.facing = (r() - 0.5) * 0.5;
  p.label.classList.remove('active');
  p.label.classList.add('dancer');
  slotOwner.set(slot.index, p);
  if (!dancers.includes(p)) dancers.push(p);
}

// Aceptado: camina por la alfombra roja hasta su puesto
function joinParty(p) {
  const slot = reserveSlot();
  people.delete(p.id);
  dancers.push(p);
  slotOwner.set(slot.index, p);
  p.label.classList.remove('active');
  p.label.classList.add('dancer', 'nuevo');
  p.label.classList.remove('oculto');
  setTimeout(() => p.label.classList.remove('nuevo'), 10000);
  walk(p, [...S.ACCEPT_PATH.slice(0, 5), [slot.pos[0], 0, S.FLOOR_ENTRY_Z], slot.pos], 5).then(() => {
    if (dancers.includes(p)) startDancing(p, slot);
  });
}

// Al conectar o recargar la pantalla: los que ya estaban dentro aparecen en su puesto
function restoreFloor(inside = []) {
  clearFloor();
  labelTimer = 0;
  const shown = inside.slice(-S.FLOOR_SLOTS.length);
  entries = inside.length - shown.length;
  for (const g of shown) {
    const slot = S.FLOOR_SLOTS[entries % S.FLOOR_SLOTS.length];
    entries++;
    const p = makeGuest(g, slot.pos);
    startDancing(p, slot);
    if (g.vip) makeVip(p);
  }
}

function makeGuest({ id, name, bot, vip }, pos) {
  const p = S.makePerson(id);
  p.id = id;
  p.name = name;
  p.root.pos = [...pos];
  p.route = [];
  p.label = document.createElement('div');
  p.label.className = 'label';
  p.label.textContent = nameOf({ name, bot });
  if (bot) p.label.classList.add('bot');
  $('labels').append(p.label);
  S.scene.add(p.root);
  return p;
}

function leaveFloor(p, route, speed = 4) {
  const i = dancers.indexOf(p);
  if (i >= 0) dancers.splice(i, 1);
  if (p.slot && slotOwner.get(p.slot.index) === p) slotOwner.delete(p.slot.index);
  if (spotOn === p) spotOn = null;
  p.dancing = false;
  leaving.add(p);
  walk(p, route, speed).then(() => {
    leaving.delete(p);
    S.scene.remove(p.root);
    p.label.remove();
  });
}
const leaving = new Set();

function clearFloor() {
  for (const p of [...dancers, ...leaving]) { S.scene.remove(p.root); p.label.remove(); }
  dancers.length = 0;
  leaving.clear();
  slotOwner.clear();
  entries = 0;
  spotOn = null;
  S.setSpot(null);
}

// Fin de la noche: con la policía salen corriendo por los lados; con aforo completo entran en la mansión
function emptyFloor(police) {
  for (const p of [...dancers]) {
    const x = p.root.pos[0];
    const route = police
      ? [[x < 0 ? -17 : 17, 0, p.root.pos[2] + rand(-1, 1)]]
      : [[x * 0.5, 0, -25.4], [rand(-0.8, 0.8), 0, -26.6]];
    p.happy = !police;
    leaveFloor(p, route, police ? 7 : rand(3, 4.5));
  }
  entries = 0;
  S.setSpot(null);
}

// Foco: cada pocos segundos ilumina a un invitado y agranda su nombre
let spotOn = null, spotTimer = 4;
function updateSpot(dt) {
  spotTimer -= dt;
  if (spotTimer > 0) return;
  spotTimer = 3.2;
  spotOn?.label.classList.remove('foco');
  const settled = dancers.filter((p) => p.dancing && p !== spotOn);
  spotOn = settled.length ? settled[Math.floor(Math.random() * settled.length)] : null;
  spotOn?.label.classList.add('foco');
  spotOn?.label.classList.remove('oculto');
  S.setSpot(spotOn ? spotOn.root.pos : null);
}

// El rechazado acaba en el contenedor de basura
async function intoDumpster(p) {
  await walk(p, [[S.DUMPSTER[0] - 0.2, 1.6, S.DUMPSTER[2]]], 2.5);
  await walk(p, [[S.DUMPSTER[0], -1.5, S.DUMPSTER[2]]], 3);
  S.burst([S.DUMPSTER[0], 1.6, S.DUMPSTER[2]], 0x8a7f5a, 12, { speed: 1.2, size: 0.2, glow: 0.2 });
  removePerson(p);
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
  $('waiting').textContent = extra > 0 ? fmt(T.waiting, { n: extra }) : '';
}

// ---------- HUD ----------
let capacity = 100;
let lastSaved = 0;
function stats({ saved, rejected, round: r }) {
  if (r) round = r;
  if (saved !== undefined) lastSaved = saved;
  if (saved !== undefined) $('saved').textContent = fmt(T.inside, { n: saved, cap: capacity });
  if (rejected !== undefined) $('rejected').textContent = `🚫 ${rejected}`;
  if (round !== undefined) $('round').textContent = fmt(T.night, { n: round });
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
  rec.start({ kind: 'turn', name: e.name, comment: e.comment, bot: Boolean(e.bot), vip: Boolean(e.vip), hype: hype.active, round });
  order = order.filter((q) => q.id !== e.id);
  const p = people.get(e.id) || addPerson(e, S.QUEUE_SPOTS[0]);
  p.label.classList.add('active');
  arrangeQueue();
  S.setLamp('wait');
  await walk(p, [S.DESK]);
  p.root.rot[1] = Math.PI * 0.75; // mira al guardia
  // el candidato dice su mensaje con su propia voz; luego responde el guardia (verdict)
  // los invitados de relleno no llevan icono, pero su tarjeta dice que son de la casa
  card('say', e.bot ? `${e.name} · ${T.houseGuest}` : e.vip || p.vip ? `👑 ${e.name} · ${T.vip}` : e.name, `“${e.comment}”`);
  await speak(e.audio, e.speech ?? e.comment, p);
}

async function verdict(e) {
  const p = people.get(e.id);
  S.setLamp(e.accept ? 'ok' : 'no');
  S.guardState.gesture = e.accept ? 'accept' : 'reject';
  card('verdict', e.accept ? T.pass : T.out, e.reason, e.accept ? 'ok' : 'no');
  beep(e.accept ? [523, 659, 784, 1047] : [220, 160], e.accept ? 'triangle' : 'sawtooth', e.accept ? 0.12 : 0.3);
  stats(e);
  if (p) {
    p.happy = e.accept;
    p.sad = !e.accept;
    S.burst([S.DESK[0], 2.6, S.DESK[2]], e.accept ? 0x55ff99 : 0xff4444, 22, { speed: 1.6, size: 0.14 });
  }
  await Promise.all([speak(e.audio, e.speech ?? e.reason), psleep(1800)]);
  S.guardState.gesture = null;
  card('say', null);
  card('verdict', null);
  if (p) {
    // sale del mostrador mientras avanza el siguiente
    p.label.classList.remove('active');
    if (e.accept) {
      S.firework(-1.4, 9, -4);
      joinParty(p);
    } else {
      walk(p, S.REJECT_PATH, 2.6).then(() => intoDumpster(p));
    }
  }
  await psleep(700);
  if (rec.kind === 'turn') rec.stop({ accept: Boolean(e.accept), reason: e.reason, ...(hype.active && { hype: true }) });
  S.setLamp('wait');
  post('/api/ack', { key: `turn:${e.id}` });
}

// Fin de la noche: aforo completo (fuegos artificiales) o redada de la policía (motivo)
async function launch(e) {
  if (rec.busy) await rec.stop();
  const recording = rec.start({ kind: 'launch', round: e.round, police: Boolean(e.reason) }, 25);
  await sleep(2000); // que el último llegue a la fiesta
  if (e.reason) {
    S.setPolice(true);
    $('police').classList.add('on');
    $('big').className = 'small';
    $('big').textContent = e.reason;
    emptyFloor(true);
    for (let i = 0; i < 6; i++) { beep([960, 720], 'sawtooth', 0.35); await sleep(700); }
    $('big').textContent = fmt(T.raidEnd, { n: e.saved });
    await sleep(2500);
    S.setPolice(false);
    $('police').classList.remove('on');
  } else {
    $('big').className = '';
    $('big').textContent = T.full;
    S.setFinale(true);
    beep([523, 659, 784, 1047, 784, 1047], 'triangle', 0.15);
    await sleep(2500);
    $('big').className = 'small';
    $('big').textContent = fmt(T.fullInside, { n: e.saved });
    await sleep(4500);
    emptyFloor(false);
    await sleep(2500);
    S.setFinale(false);
  }
  // con el final grabado, el servidor monta el resumen de la noche
  if (recording) rec.stop().then(() => post('/api/resumen', { round: e.round }));
  $('big').className = 'small';
  $('big').textContent = T.newNight;
  await sleep(2000);
  $('big').textContent = '';
  post('/api/ack', { key: 'launch' });
}

// Cambia los textos fijos de la pantalla al idioma del directo
function applyLanguage(p) {
  T = { ...T, ...p.ui };
  document.documentElement.lang = p.lang || 'es';
  if (p.speech && p.speech !== speechLang) {
    speechLang = p.speech;
    if (window.speechSynthesis) pickVoice();
  }
  const call = $('call');
  call.textContent = `${T.call} `;
  const b = document.createElement('b');
  b.textContent = T.callExample;
  call.append(b);
  $('ai').textContent = T.footer;
  if ($('start')) $('start').textContent = T.start;
  $('hypeFlash').textContent = T.desmadre;
  $('thermo').querySelector('.tip').textContent = hype.active ? T.desmadre : T.likeTip;
  stats({ saved: lastSaved, round });
}

// Encoge un texto (tamaño base en cqw) para que no ocupe más de `share` del ancho de la pantalla
function fitText(el, base, share) {
  el.style.fontSize = `${base}cqw`;
  const max = (el.parentElement?.clientWidth || innerWidth) * share;
  const w = el.scrollWidth;
  if (w > max && w > 0) el.style.fontSize = `${(base * max / w).toFixed(2)}cqw`;
}

function setParty(p) {
  if (!p) return;
  // si se cambia el escenario en Ajustes, la pantalla se recarga para montarlo (la pista se recupera sola)
  if (p.env && p.env !== S.ENV_ID && !new URLSearchParams(location.search).has('entorno')) location.reload();
  if (p.ui) applyLanguage(p);
  recordWanted = p.record !== false;
  maybeInitRec();
  setVolume(p.audio);
  $('title').textContent = `🎂 ${p.title}`;
  fitText($('title'), 6.4, 0.94);
  $('sign').textContent = p.sign;
  // Nombres largos: el cartel encoge para no salirse de la fachada
  fitText($('sign'), 4.6, 0.3);
  document.title = p.title;
  if (p.capacity) capacity = p.capacity;
}

function reset(s) {
  if (s.round) round = s.round;
  setParty(s.party);
  updateHype(s.hype);
  for (const p of [...people.values()]) removePerson(p);
  restoreFloor(previewGuests ?? s.inside);
  capacity = s.capacity;
  order = [...s.queue];
  stats(s);
  arrangeQueue();
}

// ---------- termómetro de likes y modo desmadre ----------
const hype = { active: false, endAt: 0, seconds: 60, speed: 1.3, likes: 0, goal: 300, enabled: true };
function updateHype(h) {
  if (!h) return;
  Object.assign(hype, { enabled: h.enabled, likes: h.likes, goal: h.goal, seconds: h.seconds, speed: h.speed });
  $('thermo').classList.toggle('off', !h.enabled);
  if (h.active) hype.endAt = performance.now() + h.remainingMs;
  if (h.active && !hype.active) startDesmadre();
  if (!h.active && hype.active) stopDesmadre();
  drawThermo();
}
function drawThermo() {
  const th = $('thermo');
  if (hype.active) {
    const left = Math.max(0, hype.endAt - performance.now());
    th.querySelector('.fill').style.height = `${(left / (hype.seconds * 1000)) * 100}%`;
    th.querySelector('.txt').textContent = `${Math.ceil(left / 1000)} s`;
  } else {
    th.querySelector('.fill').style.height = `${Math.min(100, (hype.likes / Math.max(1, hype.goal)) * 100)}%`;
    th.querySelector('.txt').textContent = `${hype.likes}/${hype.goal}`;
  }
}
function startDesmadre() {
  hype.active = true;
  pace = hype.speed;
  $('thermo').classList.add('full');
  $('thermo').querySelector('.tip').textContent = T.desmadre;
  S.setHype(true);
  S.setFinale(true);
  const flash = $('hypeFlash');
  flash.classList.remove('on');
  void flash.offsetWidth; // reinicia la animación
  flash.classList.add('on');
  $('world').className = 'shake';
  setTimeout(() => { if (hype.active) $('world').className = 'beat'; }, 2600);
  setTimeout(() => S.setFinale(false), 3500);
  // bocina y fanfarria
  beep([196, 196, 262], 'sawtooth', 0.22);
  setTimeout(() => beep([523, 659, 784, 1047, 1319], 'triangle', 0.09), 700);
  confetti.on = true;
  // el desmadre es el mejor gancho para el resumen
  if (rec.busy) rec.mark({ hype: true });
  else if (rec.start({ kind: 'hype', round })) setTimeout(() => rec.kind === 'hype' && rec.stop(), 7000);
}
function stopDesmadre() {
  hype.active = false;
  pace = 1;
  $('thermo').classList.remove('full');
  $('thermo').querySelector('.tip').textContent = T.likeTip;
  S.setHype(false);
  $('world').className = '';
  confetti.on = false;
}

// Confeti: papelitos de colores que caen por toda la pantalla mientras dura el desmadre
const confetti = { on: false, bits: [], ctx: $('confetti').getContext('2d') };
const CONFETTI_COLORS = ['#ff2bd6', '#22e5ff', '#ffe14d', '#7dff6b', '#ff7a2b', '#ffffff'];
function drawConfetti(dt) {
  const cv = $('confetti');
  const w = cv.clientWidth * devicePixelRatio | 0, h = cv.clientHeight * devicePixelRatio | 0;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = confetti.ctx;
  if (!confetti.on && !confetti.bits.length) { if (confetti.drawn) { c.clearRect(0, 0, w, h); confetti.drawn = false; } return; }
  if (confetti.on) {
    const n = Math.round((confetti.bits.length < 40 ? 400 : 140) * dt); // ráfaga al empezar y luego lluvia continua
    for (let i = 0; i < n && confetti.bits.length < 420; i++) {
      confetti.bits.push({ x: Math.random() * w, y: -20 - Math.random() * h * 0.3, vy: (0.18 + Math.random() * 0.22) * h, vx: (Math.random() - 0.5) * 0.08 * w,
        r: Math.random() * 6, vr: (Math.random() - 0.5) * 12, s: (0.012 + Math.random() * 0.012) * w, color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)], wob: Math.random() * 6 });
    }
  }
  c.clearRect(0, 0, w, h);
  confetti.drawn = true;
  confetti.bits = confetti.bits.filter((b) => {
    b.y += b.vy * dt; b.x += b.vx * dt + Math.sin(b.wob += dt * 5) * 0.6; b.r += b.vr * dt;
    c.save(); c.translate(b.x, b.y); c.rotate(b.r);
    c.fillStyle = b.color;
    c.fillRect(-b.s / 2, -b.s / 4, b.s, (b.s / 2) * Math.abs(Math.cos(b.r * 1.7)) + 1); // gira y "parpadea" como papel
    c.restore();
    return b.y < h + 30;
  });
}

// Alguien ha regalado: corona al momento; si estaba en la cola, sube a su nuevo puesto
function onVip(e) {
  for (const id of e.ids ?? []) {
    makeVip(people.get(id) ?? dancers.find((d) => d.id === id));
    const q = order.find((x) => x.id === id);
    if (q) q.vip = true;
  }
  if (e.promote) {
    const i = order.findIndex((x) => x.id === e.promote.id);
    if (i >= 0) {
      const [q] = order.splice(i, 1);
      order.splice(e.promote.pos, 0, q);
      arrangeQueue();
    }
  }
  card('gift', fmt(T.isVip, { name: e.name }), e.promote ? fmt(T.promote, { n: e.promote.pos + 1 }) : T.crown);
  beep([784, 988, 1175, 1568], 'triangle', 0.1);
  if (rec.busy) rec.mark({ vip: true });
  else if (rec.start({ kind: 'vip', round })) setTimeout(() => rec.kind === 'vip' && rec.stop(), 5000);
  clearTimeout(onVip.timer);
  onVip.timer = setTimeout(() => card('gift', null), 4000);
}

// Los eventos se animan de uno en uno; las altas en la cola son inmediatas.
let chain = Promise.resolve();
const then = (fn) => { chain = chain.then(fn).catch(console.error); };
const source = new EventSource('/events');
source.onmessage = ({ data }) => {
  const e = JSON.parse(data);
  if (e.type === 'hello') then(() => reset(e));
  else if (e.type === 'join') { order.splice(e.pos ?? order.length, 0, e); arrangeQueue(true); }
  else if (e.type === 'vip') onVip(e);
  else if (e.type === 'hype') updateHype(e);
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

// La grabación solo se hace en la pantalla de la app de escritorio (o con ?grabar=1), nunca en OBS
const canRecord = params.has('app') || params.has('grabar');
let recordWanted = true;
function maybeInitRec() {
  if (canRecord && recordWanted && audioCtx && !rec.ready) rec.init(audioCtx);
}
$('start').onclick = () => {
  audioCtx = new AudioContext();
  $('start').remove();
  maybeInitRec();
};
// Vista previa de la pista llena: http://localhost:3000/?pista=100 (solo en esta pantalla, no cambia el juego)
let previewGuests = null;
const preview = Number(new URLSearchParams(location.search).get('pista'));
if (preview > 0) {
  const names = ['lucia_99', 'marco_bcn', 'sara.disco', 'dani_zzz', 'nuria_trompos', 'pablito_22', 'vero.vip', 'lucas_mmm', 'carla_fiestera', 'javi.dj', 'andrea_glitter', 'toni_no_el_portero'];
  const fake = Array.from({ length: Math.min(1000, preview) }, (_, i) => ({ id: 100000 + i, name: `${names[i % names.length]}${i >= names.length ? i : ''}`, bot: i % 7 === 3, vip: i % 16 === 5 }));
  previewGuests = fake;
}
// En la app de escritorio el sonido se puede activar sin clic
if (new URLSearchParams(location.search).has('app')) $('start').click();

// ---------- nombres de la pista ----------
// 100 nombres no caben a la vez sin pisarse: se enseñan por turnos los que caben, rotando, para que
// todos salgan cada pocos segundos. El recién llegado y el del foco siempre se ven.
function updateFloorLabels(dt) {
  labelTimer -= dt;
  if (labelTimer > 0) return;
  labelTimer = 2.6;
  const n = dancers.length;
  if (!n) return;
  labelTurn = (labelTurn + 7) % Math.max(1, n);
  const rotated = dancers.map((p, i) => ({ p, k: (i - labelTurn + n) % n }));
  const pri = (p) => (p.label.classList.contains('foco') ? 0 : p.vip ? 1 : p.label.classList.contains('nuevo') ? 1.5 : !p.dancing ? 2 : 3);
  rotated.sort((a, b) => pri(a.p) - pri(b.p) || a.k - b.k);
  const taken = [];
  const hits = (box) => taken.some((o) => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t);
  for (const { p } of rotated) {
    const r = p.label.getBoundingClientRect();
    const lift = p.lift ?? 0; // la medida incluye la subida actual: se calcula sobre la posición sin subir
    const base = { l: r.left - 4, r: r.right + 4, t: r.top - 2 + lift, b: r.bottom + 2 + lift };
    const big = pri(p) < 2;
    if (big) {
      // los grandes (foco, VIP, recién llegado) siempre se ven: si se pisan, se apilan hacia arriba
      const step = r.height + 3;
      let k = 0;
      while (k < 5 && hits({ ...base, t: base.t - k * step, b: base.b - k * step })) k++;
      p.lift = k * step;
      taken.push({ ...base, t: base.t - p.lift, b: base.b - p.lift });
      p.label.classList.remove('oculto');
      continue;
    }
    p.lift = 0;
    const free = !hits(base);
    p.label.classList.toggle('oculto', !free);
    if (free) taken.push(base);
  }
}

// ---------- bucle ----------
function placeLabel(p, height) {
  const at = renderer.project([p.root.pos[0], p.root.pos[1] + height, p.root.pos[2]]);
  p.label.style.display = at ? '' : 'none';
  if (!at) return;
  p.label.style.left = `${at.x.toFixed(1)}px`;
  p.label.style.top = `${(at.y - (p.lift ?? 0)).toFixed(1)}px`;
  p.label.style.zIndex = String(Math.round(500 + p.root.pos[2] * 10)); // los de delante tapan a los de detrás
}

let clock = 0; // reloj de la escena (corre más deprisa en el desmadre)
const fps = { n: 0, t0: 0, value: 0 };
window.__fps = fps; // para medir el rendimiento en pruebas
function frame(ms) {
  const t0 = performance.now();
  fps.n++;
  if (ms - fps.t0 > 1000) { fps.value = fps.n * 1000 / (ms - fps.t0); fps.n = 0; fps.t0 = ms; }
  const t = ms / 1000, realDt = Math.min(0.05, t - now || 0.016);
  now = t;
  // en el desmadre todo va más deprisa: andar, bailar, el coche, el DJ...
  const dt = realDt * pace * (hype.active ? 1.15 : 1);
  clock += dt;
  for (const p of people.values()) { movePerson(p, dt); S.animatePerson(p, clock); }
  S.updateScene(clock, dt);
  S.camera.pos = [S.camera.base[0] + Math.sin(t * 0.15) * 0.35, S.camera.base[1], S.camera.base[2]];
  for (const p of [...dancers, ...leaving]) { movePerson(p, dt); S.animatePerson(p, clock); }
  updateSpot(realDt);
  drawConfetti(realDt);
  if (hype.active) drawThermo();
  renderer.render(S.scene, S.camera);
  const sign = renderer.project(S.SIGN_POS);
  if (sign) { $('sign').style.left = `${sign.x}px`; $('sign').style.top = `${sign.y}px`; }
  for (const p of people.values()) placeLabel(p, 2.15);
  for (const p of dancers) placeLabel(p, 2.1);
  updateFloorLabels(realDt);
  for (const p of leaving) placeLabel(p, 2.15);
  fps.ms = (fps.ms ?? 0) * 0.95 + (performance.now() - t0) * 0.05; // coste medio del fotograma en JS
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
