import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { parseVerdict, createJudge } from '../src/judge.js';

const tick = () => new Promise((r) => setTimeout(r, 10));

function setup(opts = {}) {
  const events = [];
  const game = new Game({
    judge: async (p) => ({ acepta: !p.comment.includes('porfa'), motivo: 'ok', ofensivo: p.comment.includes('raro') }),
    speak: async () => null,
    emit: (type, data) => {
      events.push({ type, ...data });
      if (type === 'verdict') setImmediate(() => game.ack(`turn:${data.id}`));
      if (type === 'launch') setImmediate(() => game.ack('launch'));
    },
    ...opts,
  });
  return { game, events };
}

test('atiende en orden, cuenta y despega al llenarse', async () => {
  const { game, events } = setup({ capacity: 2 });
  game.addComment({ userId: 'a', name: 'A', comment: 'yo cocino' });
  game.addComment({ userId: 'b', name: 'B', comment: 'quiero entrar porfa' });
  game.addComment({ userId: 'c', name: 'C', comment: 'soy piloto' });
  await tick();
  assert.deepEqual(events.filter((e) => e.type === 'verdict').map((e) => [e.name, e.accept]),
    [['A', true], ['B', false], ['C', true]]);
  assert.equal(events.filter((e) => e.type === 'launch').length, 1);
  assert.equal(game.round, 2);
  assert.equal(game.saved, 0);
});

test('filtra repetidos, ruido, insultos y nombres ofensivos', () => {
  const { game } = setup({ paused: true });
  game.paused = true;
  assert.ok(game.addComment({ userId: 'a', name: 'puta', comment: 'soy chef' }));
  assert.match(game.queue[0].name, /^Humano/);
  assert.ok(!game.addComment({ userId: 'a', name: 'A', comment: 'soy otra cosa' }));
  assert.ok(!game.addComment({ userId: 'b', name: 'B', comment: 'jajaja' }));
  assert.ok(!game.addComment({ userId: 'c', name: 'C', comment: 'soy un nazi' }));
});

test('lo que la IA marca ofensivo no llega a pantalla', async () => {
  const { game, events } = setup();
  game.addComment({ userId: 'a', name: 'A', comment: 'soy muy raro' });
  await tick();
  assert.ok(!events.some((e) => e.type === 'turn'));
});

test('el presentador puede llevar la contraria a la IA', async () => {
  const { game, events } = setup();
  game.setManual(true);
  game.addComment({ userId: 'a', name: 'A', comment: 'yo cocino' });
  await tick();
  assert.ok(!events.some((e) => e.type === 'verdict'));
  game.decide(false);
  await tick();
  assert.equal(events.find((e) => e.type === 'verdict').accept, false);
});

test('respuestas de la IA: JSON con ruido y caída de Ollama', async () => {
  assert.equal(parseVerdict('<think>x</think> {"acepta":true,"motivo":"va","ofensivo":false}').acepta, true);
  assert.throws(() => parseVerdict('{"acepta":"si"}'));
  const judge = createJudge({ url: 'x', model: 'm', fetchFn: async () => { throw new Error('caído'); } });
  assert.equal((await judge({ name: 'A', comment: 'b' })).fallback, true);
});

test('voz: duración del WAV y petición compatible con OpenAI', async () => {
  const { wavSeconds, createTts } = await import('../src/tts.js');
  const wav = Buffer.alloc(44 + 32000);
  wav.write('RIFF', 0); wav.write('WAVE', 8); wav.write('fmt ', 12); wav.writeUInt32LE(16, 16);
  wav.writeUInt32LE(32000, 28); wav.write('data', 36); wav.writeUInt32LE(32000, 40);
  assert.equal(wavSeconds(wav), 1);
  let sent;
  const speak = createTts({
    engine: 'openai', url: 'http://x/', voice: 'em_santa', log: false,
    fetchFn: async (u, o) => { sent = [u, JSON.parse(o.body)]; return new Response(wav); },
  });
  const r = await speak.synth('hola');
  assert.equal(sent[0], 'http://x/v1/audio/speech');
  assert.equal(sent[1].voice, 'em_santa');
  assert.equal(r.seconds, 1);
});

test('voz: Piper usa /synthesize y el hablante elegido', async () => {
  const { createTts } = await import('../src/tts.js');
  let sent;
  const speak = createTts({
    engine: 'piper', url: 'http://127.0.0.1:5001', speaker: '1', log: false,
    fetchFn: async (u, o) => { sent = [u, JSON.parse(o.body)]; return new Response(Buffer.alloc(10)); },
  });
  await speak.synth('hola');
  assert.equal(sent[0], 'http://127.0.0.1:5001/synthesize');
  assert.equal(sent[1].speaker_id, 1);
});

test('dos papeles: el candidato habla con su voz y el guardia responde con la suya', async () => {
  const calls = [];
  const events = [];
  const game = new Game({
    judge: async () => ({ acepta: true, motivo: 'Vale', ofensivo: false }),
    speak: async (text, voice) => { calls.push([text, voice?.voice ?? 'guardia']); return null; },
    pickVoice: async () => ({ voice: 'es_ES-davefx-medium', speed: 1.1 }),
    emit: (type, data) => {
      events.push({ type, ...data });
      if (type === 'verdict') setImmediate(() => game.ack(`turn:${data.id}`));
    },
  });
  game.addComment({ userId: 'a', name: 'Lucía_99', comment: 'yo cocino croquetas' });
  await tick();
  assert.equal(calls.length, 2); // mensaje del candidato + respuesta del guardia
  assert.deepEqual(calls.find((c) => c[0] === 'yo cocino croquetas'), ['yo cocino croquetas', 'es_ES-davefx-medium']);
  assert.equal(calls.find((c) => c[0] === 'Vale')[1], 'guardia');
});

test('voces de candidatos: descubre las de Piper y excluye la del guardia', async () => {
  const { createVoicePool, parseVoiceList } = await import('../src/voices.js');
  assert.deepEqual(parseVoiceList('a, b#1'), [{ voice: 'a' }, { voice: 'b', speaker: '1' }]);
  const fetchFn = async (u) => new Response(JSON.stringify(u.endsWith('/info')
    ? { voice: { name: 'es_ES-sharvard-medium' } }
    : { 'es_ES-sharvard-medium': { speaker_id_map: { M: 0, F: 1 } }, 'es_ES-davefx-medium': { num_speakers: 1 }, 'en_US-amy-low': {} }));
  const pool = createVoicePool({ engine: 'piper', url: 'http://x:5001/synthesize', fetchFn });
  await pool.refresh();
  assert.equal(pool.size, 2); // sharvard#1 y davefx (sharvard#0 es el guardia, amy no es español)
  const v = await pool.pick();
  assert.ok(['es_ES-sharvard-medium', 'es_ES-davefx-medium'].includes(v.voice));
  assert.ok(v.speed >= 0.85 && v.speed <= 1.2);
});

test('chat de TikTok: lee el formato de la librería 2.6 y el antiguo', async () => {
  const { readChat } = await import('../src/tiktok.js');
  assert.deepEqual(readChat({ content: 'soy chef', user: { id: '7', nickname: 'Lucía', displayId: 'lucia99' } }),
    { userId: '7', handle: 'lucia99', name: 'Lucía', comment: 'soy chef' });
  assert.equal(readChat({ comment: 'yo piloto', user: { uniqueId: 'dani' } }).comment, 'yo piloto');
});

test('cada comentario queda registrado con el motivo', () => {
  const events = [];
  const game = new Game({ judge: async () => ({}), speak: async () => null, emit: (type, data) => events.push({ type, ...data }) });
  game.paused = true;
  game.addComment({ userId: 'a', name: 'A', comment: 'hola guapa' });
  game.addComment({ userId: 'b', name: 'B', comment: 'soy fontanero' });
  game.addComment({ userId: 'b', name: 'B', comment: 'soy otra cosa' });
  const log = events.filter((e) => e.type === 'incoming').map((e) => [e.accepted, e.reason]);
  assert.deepEqual(log.map((l) => l[0]), [false, true, false]);
  assert.match(log[0][1], /propuesta/);
  assert.match(log[2][1], /ya particip/);
});

test('límite de Euler Stream: se detecta aunque venga envuelto', async () => {
  const { rateLimitInfo } = await import('../src/tiktok.js');
  const inner = Object.assign(new Error('[Rate Limited] Too many connections started, try again later.'), { name: 'SignatureRateLimitError', retryAfter: 30000 });
  const wrapped = Object.assign(new Error('All routes failed'), { errors: [new Error('x'), inner] });
  assert.equal(rateLimitInfo(wrapped).retryAfterMs, 30000);
  assert.equal(rateLimitInfo(new Error('UserOfflineError')), null);
});

test('despegue con motivo', async () => {
  const events = [];
  const game = new Game({
    judge: async () => ({ acepta: true, motivo: 'ok', ofensivo: false }), speak: async () => null,
    emit: (type, data) => { events.push({ type, ...data }); if (type === 'launch') setImmediate(() => game.ack('launch')); },
  });
  game.requestLaunch('Sin señal');
  await tick();
  assert.equal(events.find((e) => e.type === 'launch').reason, 'Sin señal');
});

test('ajustes: valores válidos aunque el formulario venga mal', async () => {
  const { sanitize, merge, DEFAULTS, partyTitle, signText } = await import('../src/config.js');
  const c = sanitize(merge(DEFAULTS, { capacity: '9999', filter: 'raro', tiktok: { user: 'https://www.tiktok.com/@marta_live/live' }, ai: { engine: 'x' }, voice: { speed: 7 }, desconocida: 1 }));
  assert.equal(c.capacity, 1000);
  assert.equal(c.filter, 'todo');
  assert.equal(c.tiktok.user, 'marta_live');
  assert.equal(c.ai.engine, 'integrada');
  assert.equal(c.voice.speed, 2);
  assert.equal(c.desconocida, undefined);
  assert.equal(partyTitle('el Crack'), 'La fiesta del Crack');
  assert.equal(partyTitle('Marta'), 'La fiesta de Marta');
  assert.equal(signText('la Reina del Baile'), 'REINA DEL BA CLUB');
});

test('ajustes: nombre de fiesta y de club independientes del anfitrión', async () => {
  const { sanitize, merge, DEFAULTS, partyNames } = await import('../src/config.js');
  const { buildSystemPrompt } = await import('../src/judge.js');
  // vacíos: se sacan del anfitrión, como antes
  assert.deepEqual(partyNames(sanitize(DEFAULTS)), { title: 'La fiesta del Crack', club: 'Crack Club', sign: 'CRACK CLUB' });
  const c = sanitize(merge(DEFAULTS, { host: 'Marta', partyName: '  Noche Blanca ', clubName: 'Flamingo Beach Club de Playa Grande' }));
  assert.equal(c.partyName, 'Noche Blanca');
  assert.equal(c.clubName.length, 22);
  const n = partyNames({ ...c, clubName: 'Flamingo Beach' });
  assert.deepEqual(n, { title: 'Noche Blanca', club: 'Flamingo Beach', sign: 'FLAMINGO BEACH' });
  const prompt = buildSystemPrompt({ ...c, clubName: 'Flamingo Beach' });
  assert.match(prompt, /portero del club "Flamingo Beach"/);
  assert.match(prompt, /"Noche Blanca", el cumpleaños de Marta/);
});

test('ajustes: se guardan y se vuelven a leer', async () => {
  const { createConfigStore } = await import('../src/config.js');
  const { mkdtemp } = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = await mkdtemp(path.join(os.tmpdir(), 'cfg-'));
  const a = createConfigStore(dir);
  await a.load();
  await a.save({ host: 'Marta', voice: { guardVoice: 'es_MX-ald-medium' } });
  const b = createConfigStore(dir);
  const c = await b.load();
  assert.equal(c.host, 'Marta');
  // los ajustes antiguos (una sola voz del portero) pasan a ser la voz del portero en español
  assert.equal(c.voice.guards.es.voice, 'es_MX-ald-medium');
  assert.equal(c.voice.guards.en.voice, 'en_US-ryan-medium');
  assert.equal(c.voice.engine, 'integrada');
});

test('voz integrada: WAV correcto y voces de candidatos con sus hablantes', async () => {
  const { toWav } = await import('../src/tts-local.js');
  const { wavSeconds } = await import('../src/tts.js');
  const { createVoicePool } = await import('../src/voices.js');
  assert.equal(wavSeconds(toWav(new Float32Array(22050), 22050)), 1);
  const pool = createVoicePool({
    engine: 'integrada', guardVoice: 'es_ES-sharvard-medium', guardSpeaker: 0,
    listLocal: () => [{ id: 'es_ES-sharvard-medium', speakers: 2 }, { id: 'es_MX-ald-medium', speakers: 1 }],
  });
  await pool.refresh();
  assert.equal(pool.size, 2); // sharvard mujer + ald (sharvard hombre es el portero)
});

test('juez con IA integrada: usa el prompt con el anfitrión configurado', async () => {
  const { createJudge, buildSystemPrompt } = await import('../src/judge.js');
  let seen;
  const judge = createJudge({
    complete: async (system) => { seen = system; return { text: '{"acepta":false,"motivo":"Fuera","ofensivo":false}' }; },
    system: () => buildSystemPrompt({ host: 'Marta', acceptRate: 30 }),
  });
  const v = await judge({ name: 'A', comment: 'hola' });
  assert.equal(v.acepta, false);
  assert.match(seen, /cumpleaños de Marta/);
  assert.match(seen, /3 de cada 10/);
});

test('voz: limpia emojis, dibujos y repeticiones antes de leer', async () => {
  const { speechText } = await import('../src/moderation.js');
  const cases = [
    ['Traigo croquetas 🥘🔥🔥 jajajajajaja', 'Traigo croquetas jajaja'],
    ['holaaaaaa!!!! 😍😍', 'holaa!'],
    ['soy el DJ ¯\\_(ツ)_/¯', 'soy el DJ'],
    ['(╯°□°)╯︵ ┻━┻ traigo mesas', 'traigo mesas'],
    ['𝓽𝓻𝓪𝓲𝓰𝓸 𝓱𝓲𝓮𝓵𝓸 ✨', 'traigo hielo'],
    ['pongo música :) xD <3', 'pongo música'],
    ['mira www.spam.com y https://x.y/z', 'mira y'],
    ['👨‍👩‍👧‍👦🇪🇸', ''],
    ['⣿⣿⣿⡿⠿⠛ ████', ''],
    ['Soy médico, ¿vale? 100% fiable', 'Soy médico, ¿vale? 100% fiable'],
    ['ಠ_ಠ traigo hielo ʕ•ᴥ•ʔ', 'traigo hielo'],
    ['Pingüino, ñandú y canción', 'Pingüino, ñandú y canción'],
    ['traigo pizza :v 7w7 unu', 'traigo pizza'],
    ['@amigo ven a la #fiesta', 'amigo ven a la fiesta'],
  ];
  for (const [input, expected] of cases) assert.equal(speechText(input), expected, input);
});

test('comentarios de solo emojis no entran; los demás se leen limpios', async () => {
  const events = [];
  const spoken = [];
  const game = new Game({
    judge: async () => ({ acepta: true, motivo: 'Pasa 😂🔥', ofensivo: false }),
    speak: async (text) => { spoken.push(text); return null; },
    emit: (type, data) => { events.push({ type, ...data }); if (type === 'verdict') setImmediate(() => game.ack(`turn:${data.id}`)); },
  });
  game.filter = 'todo';
  assert.equal(game.addComment({ userId: 'a', name: 'A', comment: '🔥🔥🔥🔥' }), false);
  game.addComment({ userId: 'b', name: 'B', comment: 'traigo hielo 🧊🧊' });
  await tick();
  assert.deepEqual(spoken, ['traigo hielo', 'Pasa']);
  assert.equal(events.find((e) => e.type === 'turn').comment, 'traigo hielo 🧊🧊'); // en pantalla, original
});

test('volumen: se valida y se guarda', async () => {
  const { sanitize, merge, DEFAULTS } = await import('../src/config.js');
  const c = sanitize(merge(DEFAULTS, { audio: { voice: 150, fx: -5, muted: 'si' } }));
  assert.deepEqual(c.audio, { voice: 100, fx: 0, muted: false });
  assert.deepEqual(sanitize(merge(DEFAULTS, { audio: { voice: 35, muted: true } })).audio, { voice: 35, fx: 60, muted: true });
});

test('invitados de relleno: nombres y excusas variados, marcados como bot', async () => {
  const { randomUsername, randomExcuse, createBots } = await import('../src/bots.js');
  const names = new Set(Array.from({ length: 30 }, randomUsername));
  assert.ok(names.size > 20);
  for (const n of names) assert.ok(n.length <= 24 && /^[\w.]+$/.test(n), n);
  assert.ok(randomExcuse().length > 4);
  const events = [];
  const game = new Game({ judge: async () => ({ acepta: true, motivo: 'ok', ofensivo: false }), speak: async () => null, emit: (t, d) => events.push({ type: t, ...d }) });
  game.paused = false;
  game.busy = true; // que no procese turnos en la prueba
  const bots = createBots({ game, getConfig: () => ({ enabled: true, perMinute: 30, mode: 'vacia' }), tickMs: 5 });
  await new Promise((r) => setTimeout(r, 40));
  bots.stop();
  assert.equal(game.queue.length, 1); // solo uno: con la cola no vacía deja de añadir
  assert.equal(game.queue[0].bot, true);
  assert.equal(events.find((e) => e.type === 'join').bot, true);
});

test('tono del portero: suave por defecto y sin humor negro', async () => {
  const { buildSystemPrompt } = await import('../src/judge.js');
  const suave = buildSystemPrompt({ host: 'el Crack', ai: { acceptRate: 40 } });
  assert.match(suave, /vacilón profesional/);
  assert.match(suave, /nunca con la persona/);
  assert.doesNotMatch(suave, /negro/);
  assert.match(buildSystemPrompt({ ai: { tone: 'picante', acceptRate: 40 } }), /sarcástico y afilado/);
});

test('los comentarios reales adelantan a los invitados de relleno', () => {
  const game = new Game({ judge: async () => ({}), speak: async () => null, emit: () => {} });
  game.paused = true;
  game.addComment({ userId: 'b1', name: 'bot1', comment: 'traigo hielo', bot: true });
  game.addComment({ userId: 'b2', name: 'bot2', comment: 'traigo pizza', bot: true });
  game.addComment({ userId: 'r1', name: 'Real', comment: 'yo traigo tarta' });
  assert.deepEqual(game.queue.map((p) => p.name), ['Real', 'bot1', 'bot2']);
});

test('invitados de relleno: el veredicto sorteado manda sobre la IA', async () => {
  const { createJudge } = await import('../src/judge.js');
  let seen;
  const judge = createJudge({ complete: async (sys, user) => { seen = JSON.parse(user); return { text: '{"acepta":true,"motivo":"Uy, casi","ofensivo":false}' }; } });
  const v = await judge({ name: 'bot', comment: 'Hola', forced: false });
  assert.equal(seen.veredicto, 'rechaza');
  assert.equal(v.acepta, false);
  const real = await judge({ name: 'Ana', comment: 'traigo tarta' });
  assert.equal(seen.veredicto, undefined); // a la gente real no se le impone nada
  assert.equal(real.acepta, true);
});

test('invitados de relleno: la proporción de aceptados sigue el ajuste', async () => {
  const { createBots } = await import('../src/bots.js');
  const forced = [];
  const fakeGame = { paused: false, queue: [], addComment: (c) => { forced.push(c.verdict); } };
  const bots = createBots({ game: fakeGame, getConfig: () => ({ enabled: true, perMinute: 60000, mode: 'vacia', acceptRate: 20 }), tickMs: 1 });
  await new Promise((r) => setTimeout(r, 400));
  bots.stop();
  const rate = forced.filter(Boolean).length / forced.length;
  assert.ok(forced.length > 50, `solo ${forced.length}`);
  assert.ok(rate > 0.08 && rate < 0.35, `proporción ${rate}`);
});

test('tono: el alcohol se permite de forma casual, sin animar a emborracharse', async () => {
  const { buildSystemPrompt } = await import('../src/judge.js');
  const p = buildSystemPrompt({ ai: { tone: 'suave', acceptRate: 40 } });
  assert.match(p, /cubatas/);
  assert.match(p, /sin animar a emborracharse/);
  assert.match(p, /ni drogas/);
});

test('el portero recibe inspiración variada y sus últimas frases para no repetirse', async () => {
  const { createJudge, buildSystemPrompt } = await import('../src/judge.js');
  const inputs = [];
  let n = 0;
  const judge = createJudge({ complete: async (sys, user) => { inputs.push(JSON.parse(user)); return { text: `{"acepta":false,"motivo":"frase ${++n}","ofensivo":false}` }; } });
  for (let i = 0; i < 40; i++) await judge({ name: 'A', comment: 'hola' });
  assert.deepEqual(inputs[5].evita, ['frase 5', 'frase 4', 'frase 3', 'frase 2', 'frase 1']);
  assert.equal(inputs[39].evita.length, 20);
  assert.equal(inputs[39].evita[0], 'frase 39');
  const ideas = inputs.map((x) => x.inspiracion).filter(Boolean);
  assert.ok(ideas.length > 8 && ideas.length < 32, `inspiraciones: ${ideas.length}`);
  assert.ok(new Set(ideas).size > 5);
  const tigres = (buildSystemPrompt({ ai: { tone: 'suave', acceptRate: 40 } }).match(/tigre/gi) || []).length;
  assert.ok(tigres <= 2, `el prompt menciona el tigre ${tigres} veces`);
});

test('repetir: con la casilla marcada se puede volver a la cola, pero no estar dos veces a la vez', async () => {
  const events = [];
  const game = new Game({
    judge: async () => ({ acepta: false, motivo: 'No', ofensivo: false }), speak: async () => null,
    emit: (t, d) => { events.push({ type: t, ...d }); if (t === 'verdict') setImmediate(() => game.ack(`turn:${d.id}`)); },
  });
  game.filter = 'todo';
  game.allowRepeat = true;
  assert.equal(game.addComment({ userId: 'u', name: 'Ana', comment: 'traigo hielo' }), true);
  assert.equal(game.addComment({ userId: 'u', name: 'Ana', comment: 'traigo más hielo' }), false); // ya está esperando
  await tick();
  assert.equal(game.addComment({ userId: 'u', name: 'Ana', comment: 'vuelvo con una tarta' }), true); // turno terminado: puede repetir
  await tick();
  game.allowRepeat = false;
  assert.equal(game.addComment({ userId: 'u', name: 'Ana', comment: 'otra vez yo' }), false); // sin la casilla: una vez por noche
  assert.match(events.filter((e) => e.type === 'incoming').at(-1).reason, /ya particip/);
});

test('el portero no repite el tigre: lo veta un rato y pide otra frase si insiste', async () => {
  const { createJudge, tiredTopics } = await import('../src/judge.js');
  const inputs = [];
  const answers = ['El tigre hinchable te aprueba. Pasa.', 'El tigre otra vez dice que no.', 'Tu propuesta me ha dejado sin palabras. Fuera.'];
  const judge = createJudge({ complete: async (sys, user) => { inputs.push(JSON.parse(user)); return { text: JSON.stringify({ acepta: false, motivo: answers.shift() ?? 'Vale.', ofensivo: false }) }; } });
  await judge({ name: 'A', comment: 'traigo hielo' });
  assert.equal(inputs[0].no_menciones, undefined);
  const v = await judge({ name: 'B', comment: 'traigo pizza' });
  assert.deepEqual(inputs[1].no_menciones, ['el tigre hinchable']);
  assert.equal(inputs.length, 3, 'repite el tigre: se pide otra frase');
  assert.equal(v.motivo, 'Tu propuesta me ha dejado sin palabras. Fuera.');
  // Si la persona habla del tigre, el portero sí puede contestarle sobre el tigre
  assert.deepEqual(tiredTopics(['El tigre mola'], 'Traigo comida para el tigre'), []);
});

test('los bots no repiten excusa hasta agotar la lista', async () => {
  const { bag } = await import('../src/bots.js');
  const next = bag(['a', 'b', 'c', 'd']);
  const round = [next(), next(), next(), next()];
  assert.equal(new Set(round).size, 4);
  const second = next();
  assert.notEqual(second, round[3]);
});

test('pista de baile: el servidor recuerda quién está dentro y lo vacía al acabar la noche', async () => {
  const { game, events } = setup({ capacity: 3, filter: 'todo' });
  game.addComment({ userId: 'a', name: 'Ana', comment: 'yo cocino' });
  game.addComment({ userId: 'b', name: 'Bea', comment: 'quiero entrar porfa' });
  game.addComment({ userId: 'c', name: 'Carlos', comment: 'soy piloto' });
  await tick();
  // quien recarga la pantalla recibe la lista y vuelve a pintar a cada uno en su puesto
  assert.deepEqual(game.snapshot().inside.map((g) => g.name), ['Ana', 'Carlos']);
  game.requestLaunch('Redada');
  await tick();
  assert.ok(events.some((e) => e.type === 'launch' && e.reason === 'Redada'));
  assert.deepEqual(game.snapshot().inside, []);
});

test('pista de baile: 100 puestos fijos, de delante hacia atrás y sin pisar palmeras', async () => {
  const { FLOOR_SLOTS, DANCES } = await import('../public/scene.js');
  assert.equal(FLOOR_SLOTS.length, 100);
  assert.equal(DANCES, 4);
  for (let i = 0; i < FLOOR_SLOTS.length; i++) {
    for (let j = i + 1; j < FLOOR_SLOTS.length; j++) {
      const [a, b] = [FLOOR_SLOTS[i].pos, FLOOR_SLOTS[j].pos];
      assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.75, 'dos puestos demasiado juntos');
    }
  }
  const avgRow = (list) => list.reduce((s, x) => s + x.row, 0) / list.length;
  assert.ok(avgRow(FLOOR_SLOTS.slice(0, 20)) < avgRow(FLOOR_SLOTS.slice(-20)), 'los primeros entran delante');
});

test('regalos de TikTok: las rachas se cuentan al terminar y se suman los diamantes', async () => {
  const { readGift } = await import('../src/tiktok.js');
  const user = { userId: '77', uniqueId: 'ana_live', nickname: 'Ana' };
  // racha de rosas: los mensajes intermedios no cuentan, el final sí (5 × 1)
  assert.equal(readGift({ user, gift: { name: 'Rose', diamondCount: 1, combo: true }, repeatCount: 3, repeatEnd: 0 }), null);
  assert.deepEqual(readGift({ user, gift: { name: 'Rose', diamondCount: 1, combo: true }, repeatCount: 5, repeatEnd: 1 }),
    { userId: '77', handle: 'ana_live', name: 'Ana', giftName: 'Rose', count: 5, diamonds: 5 });
  // regalo sin racha y formato antiguo de la librería
  assert.equal(readGift({ user, gift: { name: 'Universe', diamondCount: 34999, combo: false }, repeatCount: 1 }).diamonds, 34999);
  assert.equal(readGift({ uniqueId: 'pepe', giftName: 'Galaxy', diamondCount: 1000, giftType: 2, repeatCount: 1 }).diamonds, 1000);
});

test('regalos: quien regala se adelanta en la cola y lleva corona dentro, sin comprar la entrada', async () => {
  const events = [];
  const game = new Game({
    judge: async () => ({ acepta: false, motivo: 'no', ofensivo: false }), speak: async () => null,
    emit: (t, d) => { events.push({ type: t, ...d }); if (t === 'verdict') setImmediate(() => game.ack(`turn:${d.id}`)); },
  });
  game.filter = 'todo';
  game.paused = true;
  game.vip = { enabled: true, minDiamonds: 5 };
  game.addComment({ userId: 'r1', name: 'Real1', comment: 'traigo hielo' });
  game.addComment({ userId: 'b1', name: 'Bot1', comment: 'traigo globos', bot: true });
  game.addComment({ userId: 'r2', name: 'Real2', comment: 'traigo música' });
  game.addComment({ userId: 'r3', name: 'Real3', comment: 'traigo tarta' });
  const names = () => game.queue.map((p) => p.name);
  assert.deepEqual(names(), ['Real1', 'Real2', 'Real3', 'Bot1']);
  // con menos diamondes del mínimo todavía no es VIP; los regalos se suman
  assert.equal(game.addGift({ userId: 'r3', name: 'Real3', diamonds: 1 }), false);
  assert.deepEqual(names(), ['Real1', 'Real2', 'Real3', 'Bot1']);
  assert.equal(game.addGift({ userId: 'r3', name: 'Real3', diamonds: 4 }), true);
  assert.deepEqual(names(), ['Real3', 'Real1', 'Real2', 'Bot1']);
  const vipEv = events.find((e) => e.type === 'vip');
  assert.deepEqual(vipEv.promote, { id: game.queue[0].id, pos: 0 });
  // el segundo que regala va detrás del primer VIP, por delante del resto
  game.addGift({ userId: 'r2', name: 'Real2', diamonds: 10 });
  assert.deepEqual(names(), ['Real3', 'Real2', 'Real1', 'Bot1']);
  // un VIP que comenta más tarde entra directamente delante
  game.addGift({ userId: 'r9', name: 'Real9', diamonds: 10 });
  game.addComment({ userId: 'r9', name: 'Real9', comment: 'traigo confeti' });
  assert.deepEqual(names(), ['Real3', 'Real2', 'Real9', 'Real1', 'Bot1']);
  assert.ok(game.snapshot().queue.find((p) => p.name === 'Real9').vip);
  // el portero decide igual: este juez rechaza a todos, también al VIP
  const first = game.queue[0];
  game.setPaused(false);
  await tick();
  assert.equal(events.find((e) => e.type === 'verdict' && e.id === first.id).accept, false);
});

test('regalos: si ya está bailando, recibe la corona en la pista', async () => {
  const { game, events } = setup({ filter: 'todo' });
  game.addComment({ userId: 'z', name: 'Zoe', comment: 'yo cocino' });
  await tick();
  assert.equal(game.snapshot().inside[0].vip, false);
  game.addGift({ userId: 'z', name: 'Zoe', diamonds: 1 });
  assert.equal(game.snapshot().inside[0].vip, true);
  assert.deepEqual(events.find((e) => e.type === 'vip').ids, [game.inside[0].id]);
  // con las ventajas desactivadas, el regalo se registra pero no da prioridad
  game.vip = { enabled: false, minDiamonds: 1 };
  assert.equal(game.addGift({ userId: 'q', name: 'Q', diamonds: 100 }), false);
  assert.equal(game.isVip('q'), false);
});

test('termómetro de likes: se llena, llega el desmadre un rato y el portero es más generoso', async () => {
  const { game, events } = setup();
  game.hypeCfg = { enabled: true, goal: 100, seconds: 0.05, speed: 1.3, boost: 30 };
  game.addLikes(60);
  assert.equal(game.hypeState().likes, 60);
  assert.equal(game.hypeActive(), false);
  game.addLikes(55); // se pasa del objetivo: arranca el desmadre y el termómetro vuelve a 0
  assert.equal(game.hypeActive(), true);
  assert.equal(game.hypeState().likes, 0);
  game.addLikes(500); // durante el desmadre los likes no suman
  assert.equal(game.hypeState().likes, 0);
  assert.ok(events.some((e) => e.type === 'hype' && e.active));
  await new Promise((r) => setTimeout(r, 90));
  assert.equal(game.hypeActive(), false);
  assert.ok(events.filter((e) => e.type === 'hype').at(-1).active === false);
  // el prompt sube la proporción de aceptados (40 % + 30 = 7 de cada 10) y avisa del desmadre
  const { buildSystemPrompt } = await import('../src/judge.js');
  const normal = buildSystemPrompt({ ai: { acceptRate: 40 } });
  const loco = buildSystemPrompt({ ai: { acceptRate: 40 }, hype: game.hypeCfg });
  assert.match(normal, /Acepta aproximadamente 4 de cada 10/);
  assert.match(loco, /Acepta aproximadamente 7 de cada 10/);
  assert.match(loco, /MODO DESMADRE/);
  // desactivado: no hace nada
  game.hypeCfg = { ...game.hypeCfg, enabled: false };
  game.addLikes(1000);
  assert.equal(game.hypeActive(), false);
});

test('resumen de la noche: gancho, mejores turnos en orden (con un PASA y un FUERA) y final', async () => {
  const { pickMoments } = await import('../src/clips.js');
  const t = (at, extra) => ({ kind: 'turn', seconds: 13, at, comment: 'traigo cosas', reason: 'motivo', accept: true, bot: false, rand: 0, ...extra });
  const clips = [
    t(1, { bot: true, accept: false }),
    t(2, { vip: true, reason: 'Un motivo larguísimo y muy gracioso del Toni que da para mucho' }),
    t(3, { accept: true }),
    t(4, { accept: true, reason: 'otro motivo con bastante gracia' }),
    t(5, { accept: true, hype: true }),
    t(6, { accept: true, seconds: 2 }), // demasiado corto: no vale
    { kind: 'hype', seconds: 7, at: 5 },
    { kind: 'launch', seconds: 14, at: 9 },
  ];
  const plan = pickMoments(clips, { maxTurns: 4 });
  assert.equal(plan[0].kind, 'hype');
  assert.equal(plan[0].use, 6);
  assert.equal(plan.at(-1).kind, 'launch');
  assert.equal(plan.at(-1).use, 10);
  const turns = plan.filter((c) => c.kind === 'turn');
  assert.equal(turns.length, 4);
  assert.deepEqual(turns.map((c) => c.at), [...turns.map((c) => c.at)].sort((a, b) => a - b), 'en orden de la noche');
  assert.ok(turns.some((c) => !c.accept), 'hay al menos un rechazo');
  assert.ok(turns.some((c) => c.vip), 'el VIP sale');
  assert.ok(plan.reduce((s, c) => s + c.use, 0) <= 70);
  // con menos tiempo disponible, se quitan los turnos peor puntuados
  assert.equal(pickMoments(clips, { maxSeconds: 45 }).filter((c) => c.kind === "turn").length, 2);
});

test('idiomas: el portero habla en el idioma del directo, con sus límites fijos', async () => {
  const { buildSystemPrompt } = await import('../src/judge.js');
  const checks = {
    es: [/Acepta aproximadamente 4 de cada 10/, /en español de España/, /"La fiesta del Crack", el cumpleaños del Crack/],
    en: [/Accept roughly 4 out of 10/, /ONE sentence in English/, /"The Crack's Party", the Crack's birthday/, /never encourage getting drunk/],
    fr: [/Accepte environ 4 sur 10/, /UNE phrase en français/, /« La fête du Crack », l’anniversaire du Crack/],
    de: [/ungefähr 4 von 10/, /EIN Satz auf Deutsch/, /„Die Party vom Crack“, der Geburtstag vom Crack/],
  };
  for (const [lang, res] of Object.entries(checks)) {
    const p = buildSystemPrompt({ lang, ai: { acceptRate: 40 } });
    for (const re of res) assert.match(p, re, `${lang}: ${re}`);
    assert.match(p, /"acepta": boolean, "motivo": string, "ofensivo": boolean/); // el formato no cambia
    assert.doesNotMatch(p, /^#/m, 'las notas no llegan a la IA');
    assert.doesNotMatch(p, /\{(club|fiesta|cumple|tono|escenario|decoracion)\}/, 'no quedan huecos sin rellenar');
  }
  // el texto editado manda sobre el original
  const p = buildSystemPrompt({ lang: 'en', text: (l, id) => (id === 'portero' ? '# nota\nYou are BOB at {club}. {tono}' : 'Very rude.') });
  assert.match(p, /^You are BOB at Crack Club\. Very rude\./);
  assert.match(p, /Accept roughly/);
});

test('idiomas: textos editables se guardan, mandan y se restauran', async () => {
  const { createPromptStore, defaultPrompt } = await import('../src/prompts.js');
  const { mkdtemp } = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const dir = await mkdtemp(path.join(os.tmpdir(), 'prm-'));
  const a = createPromptStore(dir);
  await a.load();
  assert.equal(a.get('fr', 'portero'), defaultPrompt('fr', 'portero'));
  await a.save('fr', 'portero', 'Tu es MARCEL.');
  const b = createPromptStore(dir);
  await b.load();
  assert.equal(b.get('fr', 'portero'), 'Tu es MARCEL.');
  assert.equal(b.list('fr').find((f) => f.id === 'portero').custom, true);
  await assert.rejects(b.save('fr', 'portero', '# solo notas'), /vacío/);
  await assert.rejects(b.save('xx', 'portero', 'hola'));
  await b.reset('fr', 'portero');
  assert.equal(b.get('fr', 'portero'), defaultPrompt('fr', 'portero'));
});

test('idiomas: invitados de relleno, filtro y nombres en cada idioma', async () => {
  const { randomExcuse, randomUsername } = await import('../src/bots.js');
  const { looksLikePitch, isBlocked } = await import('../src/moderation.js');
  const { lang } = await import('../src/lang/index.js');
  const { partyNames, sanitize, merge, DEFAULTS } = await import('../src/config.js');
  for (const code of ['en', 'fr', 'de']) {
    const pack = lang(code);
    for (let i = 0; i < 20; i++) {
      const e = randomExcuse('buena', code);
      assert.ok(pack.bots.good.includes(e) || /^(I’m bringing|J’apporte|Ich bringe)/.test(e), `${code}: ${e}`);
    }
    assert.ok(pack.bots.lame.includes(randomExcuse('floja', code)));
    assert.ok(randomUsername(code).length <= 24);
    assert.equal(Object.keys(pack.ui).length, Object.keys(lang('es').ui).length, `${code}: faltan textos de pantalla`);
  }
  assert.ok(looksLikePitch('I bring ice', lang('en').pitch));
  assert.ok(looksLikePitch("J'apporte les glaçons", lang('fr').pitch));
  assert.ok(looksLikePitch('Ich bringe Eis mit', lang('de').pitch));
  assert.ok(!looksLikePitch('lol', lang('en').pitch));
  // palabras prohibidas en cualquier idioma, sin pillar palabras inocentes
  assert.ok(isBlocked('what the fuck'));
  assert.ok(isBlocked('Scheiße!'));
  assert.ok(!isBlocked('una computadora y un violín'));
  assert.ok(!isBlocked('unique technique'));
  assert.equal(partyNames(sanitize(merge(DEFAULTS, { lang: 'de', host: 'Marta' }))).title, 'Die Party von Marta');
});

test('escenarios: cada uno tiene su texto y sus elementos en los cuatro idiomas', async () => {
  const { buildSystemPrompt, inspirationList, tiredTopics } = await import('../src/judge.js');
  const { LANGS } = await import('../src/lang/index.js');
  const { ENVS } = await import('../src/config.js');
  const { defaultPrompt, promptText } = await import('../src/prompts.js');
  const { existsSync } = await import('node:fs');
  for (const env of ENVS) {
    assert.ok(existsSync(new URL(`../public/envs/${env}.js`, import.meta.url)), `falta public/envs/${env}.js`);
    for (const [code, pack] of Object.entries(LANGS)) {
      const scene = promptText(defaultPrompt(code, `escenario-${env}`));
      assert.ok(scene.length > 40, `${code}/${env}: falta el texto del escenario`);
      assert.ok(pack.decor[env]?.length >= 4, `${code}/${env}: faltan elementos`);
      const p = buildSystemPrompt({ lang: code, env });
      assert.ok(p.includes(scene), `${code}/${env}: el escenario no llega al portero`);
      assert.ok(p.includes(pack.decor[env][0].name), `${code}/${env}: la decoración no llega al portero`);
      // cada elemento se reconoce por su propio nombre (para vetarlo si se repite)
      for (const d of pack.decor[env]) assert.ok(d.re.test(d.name), `${code}/${env}: «${d.name}» no encaja con su patrón`);
    }
  }
  // en la playa, el portero no tiene que repetir el cangrejo una y otra vez
  const playa = LANGS.es.decor.playa;
  assert.deepEqual(tiredTopics(['El cangrejo te mira raro.'], 'traigo hielo', playa).map((t) => t.name), ['el cangrejo gigante']);
  assert.ok(inspirationList(LANGS.en, LANGS.en.decor.nieve).includes('the penguins'));
});
