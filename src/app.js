// Servidor de la app: escena, panel, ajustes y API. Lo usan tanto la app de escritorio
// (electron/main.cjs) como el modo desarrollo (node server.js).
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createWriteStream, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game } from './game.js';
import { createJudge, buildSystemPrompt } from './judge.js';
import { createTts } from './tts.js';
import { connectTikTok } from './tiktok.js';
import { createClips } from './clips.js';
import { clean, setExtraBlocked } from './moderation.js';
import { createVoicePool } from './voices.js';
import { createConfigStore, partyNames } from './config.js';
import { createAssets, MODELS, VOICES, RECOMMENDED } from './assets.js';
import { lang as langPack, LANGS } from './lang/index.js';
import { createPromptStore, ALL_FILES } from './prompts.js';
import { createLocalTts } from './tts-local.js';
import { createLocalLlm } from './llm-local.js';
import { createBots, randomUsername } from './bots.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };

const DEMO_NAMES = ['Lucía', 'Marcos_92', 'ElChefRana', 'Sofi ✨', 'DonPepe', 'Nerea', 'xX_Dani_Xx', 'Abuela Carmen', 'Iker', 'Valen', 'Tomi', 'Paula.g'];
const DEMO_LINES = [
  'Yo traigo el hielo y una piñata con forma de mi ex', 'Pongo yo la música: reguetón de los 2000 en bucle', 'Traigo 40 kilos de croquetas de mi abuela',
  'Sé hacer trompos con un carrito del Mercadona', 'Soy el que acaba llorando en el baño a las 4, eso da ambiente', 'Aporto un karaoke y cero vergüenza',
  'Traigo al tigre de verdad, el de plástico es para pobres', 'Quiero entrar porfa', 'Puedo ser el que avisa cuando llegue la policía',
  'Bailo la macarena mejor que nadie en este barrio', 'Soy fontanero, que con 300 personas el váter no aguanta', 'Traigo un DJ todavía más alienígena',
];

// Copia todo lo que sale por consola a <datos>/app.log (la app instalada no tiene consola)
let logging = false;
async function startLog(dataDir) {
  if (logging) return;
  logging = true;
  await mkdir(dataDir, { recursive: true });
  const file = path.join(dataDir, 'app.log');
  let flags = 'a';
  try {
    if (statSync(file).size > 2e6) flags = 'w';
  } catch {}
  const out = createWriteStream(file, { flags });
  out.write(`\n===== ${new Date().toLocaleString('es-ES')} · Node ${process.versions.node}${process.versions.electron ? ` · Electron ${process.versions.electron}` : ''} · ${process.platform} ${process.arch} =====\n`);
  for (const level of ['log', 'warn', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      original(...args);
      out.write(`${new Date().toLocaleTimeString('es-ES')} ${level === 'log' ? '' : level.toUpperCase() + ' '}${args.map((a) => (a instanceof Error ? a.stack : typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}\n`);
    };
  }
  process.on('uncaughtException', (err) => console.error('[sin capturar]', err));
  process.on('unhandledRejection', (err) => console.error('[promesa sin capturar]', err));
}

// resolveRoomId / openTikTok: los pone la app de escritorio (navegador integrado); en modo web no existen
export async function startApp({ dataDir, port = 3000, demo = false, logChat = true, resolveRoomId = null, openTikTok = null, summaryDir = null, openFolder = null } = {}) {
  await startLog(dataDir);
  const store = createConfigStore(dataDir);
  await store.load();
  // Textos del portero editables por idioma (página «Portero»)
  const prompts = createPromptStore(dataDir);
  await prompts.load();
  const pack = () => langPack(store.get().lang);
  const env = () => store.get().env;

  // ---------- eventos hacia las páginas (escena, panel, ajustes) ----------
  const clients = new Set();
  let tiktokStatus = { state: 'apagado' };
  let aiStatus = { state: 'apagada', detail: '' };
  const emit = (type, data) => {
    if (type === 'incoming' && logChat) {
      console.log(`[chat] ${data.accepted ? 'ENTRA' : 'fuera'} ${data.name}: ${data.comment || '(vacío)'}${data.accepted ? '' : `  <- ${data.reason}`}`);
    }
    if (type === 'tiktok') tiktokStatus = data;
    const msg = `data: ${JSON.stringify({ type, ...data })}\n\n`;
    for (const res of clients) res.write(msg);
  };
  const setAi = (st) => {
    aiStatus = st;
    emit('ai', st);
  };

  const party = () => {
    const c = store.get();
    const { title, club, sign } = partyNames(c);
    const p = langPack(c.lang);
    return { host: c.host, title, club, sign, capacity: c.capacity, audio: c.audio, record: c.clips.enabled, env: c.env, lang: p.code, speech: p.speech, ui: p.ui };
  };

  // ---------- servicios (se rehacen cuando cambian los ajustes) ----------
  const assets = createAssets({
    dataDir,
    onProgress: (job) => {
      emit('download', job);
      if (job.state === 'listo') onAssetReady(job);
    },
  });
  const localTts = createLocalTts({ voicesDir: assets.voicesDir });
  const svc = { judge: null, speak: null, voices: null, llm: null, tiktok: null, modelPath: null };

  const noModelJudge = createJudge({ complete: async () => { throw new Error('IA sin modelo: descárgalo en Ajustes'); }, context: () => ({ lang: store.get().lang, env: env() }) });

  // La IA se prepara en segundo plano (buscar y cargar el modelo tarda). Mientras tanto los turnos
  // esperan a que termine (ver judge en el juego); si no se puede preparar, el portero usa sus frases de reserva.
  let aiSetup = Promise.resolve();
  function applyAi(force = false) {
    aiSetup = aiSetup.catch(() => {}).then(() => setupAi(force)).catch((err) => {
      console.error('[ia] no se pudo preparar la IA:', err);
      svc.judge = noModelJudge;
      setAi({ state: 'error', detail: `No se pudo preparar la IA: ${err.message}. El portero usa frases fijas.` });
    });
    return aiSetup;
  }

  async function setupAi(force = false) {
    const c = store.get();
    const key = JSON.stringify([c.ai.engine, c.ai.model, c.ai.customModel, c.ai.ollamaUrl, c.ai.ollamaModel]);
    if (!force && svc.aiKey === key) return;
    svc.aiKey = key;
    await svc.llm?.dispose();
    svc.llm = null;
    const system = () => buildSystemPrompt({ ...store.get(), hype: game.hypeActive() ? game.hypeCfg : null, env: env(), text: prompts.get });
    const context = () => ({ lang: store.get().lang, env: env() });
    if (c.ai.engine === 'ollama') {
      svc.judge = createJudge({ url: c.ai.ollamaUrl, model: c.ai.ollamaModel, system, context });
      setAi({ state: 'lista', detail: `Ollama (${c.ai.ollamaModel})` });
      return;
    }
    const uri = assets.modelUri(c.ai);
    const modelPath = await assets.modelPath(uri, svc.modelPath);
    if (!modelPath) {
      svc.judge = noModelJudge;
      setAi({ state: 'sin modelo', detail: 'Falta descargar la IA en Ajustes. Mientras, el portero usa frases fijas.' });
      return;
    }
    svc.modelPath = modelPath;
    svc.llm = createLocalLlm({ modelPath, onStatus: setAi });
    // La primera respuesta puede incluir la carga del modelo: margen amplio
    svc.judge = createJudge({ complete: svc.llm.complete, timeoutMs: 90000, system, context });
  }

  function applyVoice() {
    const c = store.get().voice;
    const lang = store.get().lang;
    // solo voces del idioma del directo: una voz española leyendo inglés suena fatal
    const installed = assets.installedVoices(lang);
    const g = c.guards[lang];
    let guardVoice = c.engine === 'integrada' ? g.voice : c.externalVoice;
    let guardSpeaker = c.engine === 'integrada' ? g.speaker : undefined;
    if (c.engine === 'integrada' && !installed.some((v) => v.id === guardVoice)) {
      guardVoice = installed[0]?.id; // si la elegida no está descargada, la primera de ese idioma (sin ninguna: voz del navegador)
      guardSpeaker = 0;
    }
    const url = c.url || (c.engine === 'openai' ? 'http://127.0.0.1:8880' : c.engine === 'piper' ? 'http://127.0.0.1:5001' : '');
    svc.speak = createTts({ engine: c.engine, url, voice: guardVoice, speaker: guardSpeaker, speed: c.speed, local: localTts });
    svc.voices = createVoicePool({
      engine: c.engine,
      url: svc.speak.info.url || url,
      guardVoice,
      guardSpeaker,
      manual: c.candidateVoices.length ? c.candidateVoices : undefined,
      listLocal: () => assets.installedVoices(lang),
      lang: langPack(lang),
    });
    svc.voices.refresh();
  }

  function applyTikTok(force = false) {
    const c = store.get().tiktok;
    const key = JSON.stringify([c.user, c.apiKey, c.roomId]);
    if (!force && svc.tiktokKey === key) return;
    svc.tiktokKey = key;
    svc.tiktok?.stop();
    svc.tiktok = null;
    if (!c.user) {
      emit('tiktok', { state: 'apagado' });
      return;
    }
    connectTikTok({
      username: c.user,
      signApiKey: c.apiKey || undefined,
      roomId: c.roomId || undefined,
      resolveRoomId,
      onComment: (msg) => game.addComment(msg),
      onGift: (gift) => game.addGift(gift),
      onLikes: (n) => game.addLikes(n),
      onStatus: (st) => {
        // si el directo termina a mitad de noche, se monta el resumen de lo que haya
        if (st.state === 'terminado' && tiktokStatus?.state !== 'terminado' && store.get().clips.enabled) clips.summary(game.round);
        emit('tiktok', st);
      },
      onLimit,
    }).then((conn) => {
      if (svc.tiktokKey === key) svc.tiktok = conn;
      else conn?.stop();
    });
  }

  async function applyAll() {
    const c = store.get();
    game.capacity = c.capacity;
    game.filter = c.filter;
    game.allowRepeat = c.allowRepeat;
    game.bots = c.bots;
    game.vip = c.vip;
    game.hypeCfg = c.hype;
    game.lang = c.lang;
    game.emitHype(true);
    setExtraBlocked(c.extraBlocked);
    applyVoice();
    applyTikTok();
    emit('config', party());
    emit('state', game.snapshot());
    await applyAi();
  }

  function onAssetReady(job) {
    if (job.kind === 'voice') applyVoice();
    if (job.kind === 'model') {
      svc.modelPath = job.path;
      applyAi(true);
    }
  }

  // ---------- juego ----------
  const game = new Game({
    emit,
    // espera a que la IA esté preparada (al arrancar o tras cambiar de modelo); sin IA, frases de reserva
    judge: async (p) => {
      await aiSetup;
      return (svc.judge ?? noModelJudge)(p);
    },
    speak: (text, opts) => svc.speak(text, opts),
    pickVoice: () => svc.voices.pick(),
    capacity: store.get().capacity,
    filter: store.get().filter,
  });
  game.bots = store.get().bots;
  game.allowRepeat = store.get().allowRepeat;
  game.vip = store.get().vip;
  game.hypeCfg = store.get().hype;
  game.lang = store.get().lang;

  // Invitados de relleno (🤖) cuando hay poca gente en el directo
  const bots = createBots({ game, getConfig: () => store.get().bots });

  // Resumen de la noche en vídeo (la pantalla del directo manda los momentos grabados)
  const clips = createClips({
    dataDir,
    outDir: summaryDir || path.join(dataDir, 'resumenes'),
    emit,
    title: () => party().title,
    handle: () => store.get().tiktok.user,
    texts: () => pack().summary,
  });

  // Si se pierde TikTok por el límite de Euler Stream, llega la policía y termina la noche
  let lastLimitLaunch = 0;
  function onLimit(info) {
    if (!store.get().launchOnLimit) return false;
    if (Date.now() - lastLimitLaunch < 120000) return false;
    lastLimitLaunch = Date.now();
    console.warn(`[juego] sin conexión con TikTok${info.simulated ? ' (simulado)' : ''}: ¡redada policial!`);
    game.requestLaunch(pack().raid);
    return true;
  }

  function setupStatus() {
    const c = store.get();
    const installed = assets.installedVoices(c.lang);
    return {
      aiReady: c.ai.engine === 'ollama' || Boolean(svc.modelPath),
      voicesReady: c.voice.engine !== 'integrada' || installed.length > 0,
      tiktokReady: Boolean(c.tiktok.user),
    };
  }

  function fullConfig() {
    const installed = new Set(assets.installedVoices().map((v) => v.id));
    return {
      config: store.get(),
      party: party(),
      models: MODELS,
      voices: VOICES.map((v) => ({ ...v, installed: installed.has(v.id) })),
      recommendedVoices: RECOMMENDED[store.get().lang],
      langs: Object.values(LANGS).map((l) => ({ code: l.code, name: l.name })),
      ai: aiStatus,
      tiktok: tiktokStatus,
      jobs: assets.jobs(),
      setup: setupStatus(),
      dataDir,
      desktop: Boolean(openTikTok),
    };
  }

  // ---------- API ----------
  const getRoutes = {
    '/api/config': () => fullConfig(),
    '/api/party': () => party(),
    // Textos del portero (página «Portero»)
    '/api/prompts': (q) => {
      const l = LANGS[q.get('lang')] ? q.get('lang') : store.get().lang;
      return { lang: l, files: prompts.list(l), langs: Object.values(LANGS).map((x) => ({ code: x.code, name: x.name })), current: store.get().lang };
    },
    '/api/prompt-preview': (q) => {
      const l = LANGS[q.get('lang')] ? q.get('lang') : store.get().lang;
      return { text: buildSystemPrompt({ ...store.get(), lang: l, env: env(), text: prompts.get }) };
    },
    '/api/resumenes': () => ({ list: clips.list(), busy: clips.busy(), folder: clips.outDir, enabled: store.get().clips.enabled }),
  };

  const actions = {
    '/api/comment': (b) => game.addComment({ userId: b.userId || b.name, name: b.name, comment: b.comment }),
    '/api/filter': async (b) => {
      await store.save({ filter: b.value === 'todo' ? 'todo' : 'frases' });
      game.filter = store.get().filter;
      emit('state', game.snapshot());
    },
    '/api/ack': (b) => game.ack(String(b.key)),
    '/api/decide': (b) => game.decide(b.accept),
    '/api/pause': (b) => game.setPaused(b.value),
    '/api/manual': (b) => game.setManual(b.value),
    '/api/remove': (b) => game.remove(Number(b.id)),
    '/api/launch': () => game.requestLaunch(),
    '/api/simulate-limit': () => onLimit({ simulated: true }),
    '/api/prompt': async (b) => {
      try {
        await prompts.save(String(b.lang), String(b.id), String(b.text ?? ''));
        return true;
      } catch (err) {
        return { ok: false, error: err.message };
      }
    },
    '/api/prompt-reset': async (b) => {
      await prompts.reset(String(b.lang), String(b.id));
      return { text: prompts.get(String(b.lang), String(b.id)) };
    },
    // Monta ahora el resumen de una noche (por defecto la que está en curso)
    '/api/resumen': (b) => {
      if (!store.get().clips.enabled) return { ok: false, error: 'La grabación de resúmenes está desactivada en Ajustes' };
      return clips.summary(Number(b.round) || game.round);
    },
    '/api/abrir-resumenes': async () => {
      await mkdir(clips.outDir, { recursive: true });
      return openFolder ? (openFolder(clips.outDir), true) : { ok: false, error: `Carpeta: ${clips.outDir}` };
    },
    // Prueba: suma likes al termómetro como si llegaran del directo
    '/api/test-likes': (b) => { game.addLikes(Math.max(1, Math.min(100000, Number(b.n) || 50))); return true; },
    // Prueba: simula un regalo del primero de la cola que no sea invitado de relleno (o del último que entró)
    '/api/test-gift': () => {
      const p = game.queue.find((q) => !q.bot && !q.vip) ?? [...game.inside].reverse().find((g) => !g.bot && !g.vip);
      if (!p?.userId) return { ok: false, error: 'No hay nadie real (sin 🤖) en la cola ni en la pista' };
      game.addGift({ userId: p.userId, name: p.name, giftName: 'Rosa (prueba)', diamonds: Math.max(1, game.vip.minDiamonds) });
      return { ok: true, name: p.name };
    },
    '/api/config': async (b) => {
      await store.save(b);
      await applyAll();
      return fullConfig();
    },
    '/api/reconnect': () => applyTikTok(true),
    // Permitir que la gente repita (desde el panel)
    '/api/repeat': async (b) => {
      await store.save({ allowRepeat: Boolean(b.value) });
      game.allowRepeat = store.get().allowRepeat;
      emit('state', game.snapshot());
    },
    // Encender o apagar los invitados de relleno desde el panel
    '/api/bots': async (b) => {
      await store.save({ bots: { ...store.get().bots, ...(b.enabled !== undefined && { enabled: Boolean(b.enabled) }) } });
      game.bots = store.get().bots;
      emit('state', game.snapshot());
    },
    // Abre TikTok en una ventana de la app para iniciar sesión si TikTok bloquea la búsqueda del directo
    '/api/tiktok-open': () => (openTikTok ? (openTikTok(store.get().tiktok.user), true) : false),
    // Volumen de la escena: se aplica al momento y se recuerda
    '/api/volume': async (b) => {
      const audio = { ...store.get().audio };
      for (const k of ['voice', 'fx']) if (b[k] !== undefined) audio[k] = Number(b[k]);
      if (b.muted !== undefined) audio.muted = Boolean(b.muted);
      await store.save({ audio });
      emit('volume', store.get().audio);
      return store.get().audio;
    },
    '/api/download': (b) => {
      if (b.kind === 'model') {
        const c = store.get();
        const key = b.id || c.ai.model;
        const uri = key === 'personalizado' ? c.ai.customModel : MODELS[key]?.uri;
        if (!uri) return false;
        assets.downloadModel(key, uri);
      } else if (b.kind === 'voice') {
        assets.downloadVoice(String(b.id));
      } else return false;
    },
    // Todo lo recomendado de una vez: IA + 4 voces (de una en una para no saturar la conexión)
    '/api/download-recommended': () => {
      (async () => {
        const c = store.get();
        if (c.ai.engine === 'integrada' && !svc.modelPath) {
          await assets.downloadModel(c.ai.model, assets.modelUri(c.ai));
        }
        for (const id of RECOMMENDED[c.lang]) {
          if (!assets.installedVoices().some((v) => v.id === id)) await assets.downloadVoice(id);
        }
      })();
    },
    '/api/delete-voice': async (b) => {
      localTts.forget(String(b.id));
      const ok = await assets.deleteVoice(String(b.id));
      applyVoice();
      return ok;
    },
    // Probar una voz desde Ajustes: la del portero o cualquier otra
    '/api/say': async (b) => {
      const text = clean(b.text, 200) || pack().yes[0];
      const r = await svc.speak.synth(text, b.voice ? { voice: String(b.voice), speaker: b.speaker ?? 0 } : {});
      return { ...svc.speak.info, audio: r?.audio ?? null, ms: r?.ms ?? null, seconds: r?.seconds ?? null, error: r ? null : svc.speak.lastError };
    },
  };

  const server = http.createServer(async (req, res) => {
    // Solo peticiones a localhost: evita que otra web abierta controle el juego.
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return res.writeHead(403).end();
    const { pathname } = new URL(req.url, 'http://localhost');

    if (pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      res.write(`data: ${JSON.stringify({ type: 'hello', ...game.snapshot(), tiktok: tiktokStatus, ai: aiStatus, party: party(), setup: setupStatus() })}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    if (req.method === 'GET' && getRoutes[pathname]) {
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      return res.end(JSON.stringify(await getRoutes[pathname](new URL(req.url, 'http://localhost').searchParams)));
    }

    // Grabación de un momento (vídeo webm de la pantalla del directo)
    if (req.method === 'POST' && pathname === '/api/clip') {
      if (!store.get().clips.enabled) return res.writeHead(204).end();
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 150e6) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      try {
        const meta = JSON.parse(decodeURIComponent(req.headers['x-clip-meta'] || '%7B%7D'));
        const r = await clips.save(meta, Buffer.concat(chunks));
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ ok: true, ...r }));
      } catch (err) {
        console.warn('[clip]', err.message);
        return res.writeHead(400).end();
      }
    }

    if (req.method === 'POST' && actions[pathname]) {
      if (!req.headers['content-type']?.startsWith('application/json')) return res.writeHead(415).end();
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 60000) return res.writeHead(413).end();
      }
      try {
        const result = await actions[pathname](JSON.parse(body || '{}'));
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ ok: result !== false, ...(result && typeof result === 'object' ? result : {}) }));
      } catch (err) {
        console.error('[api]', pathname, err);
        return res.writeHead(400).end();
      }
    }

    const file = path.join(PUBLIC, pathname === '/' ? 'index.html' : path.normalize(pathname));
    if (!file.startsWith(PUBLIC + path.sep)) return res.writeHead(404).end();
    try {
      const data = await readFile(file);
      res.writeHead(200, { 'content-type': `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8` });
      res.end(data);
    } catch {
      res.writeHead(404).end('No encontrado');
    }
  });

  // Si el puerto está ocupado, prueba los siguientes
  const actualPort = await new Promise((resolve, reject) => {
    let p = port;
    const tryListen = () => {
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && p < port + 20) {
          p++;
          tryListen();
        } else reject(err);
      });
      server.listen(p, '127.0.0.1', () => resolve(p));
    };
    tryListen();
  });

  await applyAll();

  let demoTimer = null;
  if (demo) {
    let i = 0;
    const feed = () => {
      const n = i++;
      const es = store.get().lang === 'es';
      const lines = es ? DEMO_LINES : [...pack().bots.good, ...pack().bots.lame];
      game.addComment({ userId: `demo${n}`, name: es ? DEMO_NAMES[n % DEMO_NAMES.length] : randomUsername(store.get().lang), comment: lines[(n * 5) % lines.length] });
    };
    for (let k = 0; k < 8; k++) feed();
    demoTimer = setInterval(() => game.queue.length < 10 && feed(), 3500);
    // likes de mentira para ver el termómetro en la demo
    const likesTimer = setInterval(() => game.addLikes(2 + Math.floor(Math.random() * 7)), 1000);
    likesTimer.unref?.();
  }

  return {
    url: `http://localhost:${actualPort}`,
    port: actualPort,
    store,
    setup: setupStatus,
    async close() {
      clearInterval(demoTimer);
      bots.stop();
      svc.tiktok?.stop();
      await svc.llm?.dispose();
      for (const res of clients) res.end();
      await new Promise((r) => server.close(r));
    },
  };
}
