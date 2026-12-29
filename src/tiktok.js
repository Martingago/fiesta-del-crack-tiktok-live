// Lectura del chat con una librería NO oficial (puede romperse cuando TikTok cambie algo).
// Para otra plataforma, escribe un módulo igual que llame a onComment().
//
// tiktok-live-connector 2.6 entrega los mensajes tal cual llegan de TikTok:
//   texto en data.content, apodo en data.user.nickname, @ en data.user.displayId.
// Versiones anteriores usaban data.comment y data.user.uniqueId; se aceptan ambos.

export function readChat(data) {
  const user = data.user ?? {};
  const handle = user.displayId || user.uniqueId || data.uniqueId || '';
  return {
    userId: String(user.id || user.userId || handle || ''),
    handle,
    name: user.nickname || data.nickname || handle || 'Anónimo',
    comment: data.content ?? data.comment ?? '',
  };
}

// ¿El error es por el límite de Euler Stream? La librería lo lanza como SignatureRateLimitError
// (a veces envuelto en otro error), con retryAfter y resetTime en milisegundos.
export function rateLimitInfo(err, seen = new Set()) {
  if (!err || typeof err !== 'object' || seen.has(err)) return null;
  seen.add(err);
  if (err.name === 'SignatureRateLimitError' || err.reason === 'Rate Limited' || /rate limit|too many connections/i.test(err.message || '')) {
    return { retryAfterMs: Number(err.retryAfter) || 0, resetAt: Number(err.resetTime) || null, message: String(err.message || '').split('\n')[0] };
  }
  for (const inner of [err.cause, err.exception, ...(Array.isArray(err.errors) ? err.errors : [])]) {
    const found = rateLimitInfo(inner, seen);
    if (found) return found;
  }
  return null;
}

const isOffline = (err) => err?.name === 'UserOfflineError' || /offline|isn't online|not live/i.test(err?.message || '');

export async function connectTikTok({ username, signApiKey, onComment, onStatus = () => {}, onLimit = () => {}, retryMs = 15000 }) {
  const stats = { state: 'conectando', user: username, detail: '', comments: 0, viewers: null, likes: 0, joins: 0, attempts: 0, limits: 0, apiKey: Boolean(signApiKey) };
  const status = (patch) => {
    if (stopped) return;
    Object.assign(stats, patch);
    onStatus({ ...stats });
  };
  let stopped = false;
  let lib;
  try {
    lib = await import('tiktok-live-connector');
  } catch {
    console.error('[tiktok] Falta la librería. Ejecuta: npm install');
    status({ state: 'error', detail: 'Falta la librería: ejecuta npm install' });
    return { stop() {} };
  }
  const { TikTokLiveConnection, WebcastEvent } = lib;
  const connection = new TikTokLiveConnection(username, signApiKey ? { signApiKey } : {});
  let timer = null;
  const retry = (ms = retryMs) => {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(connect, ms);
  };
  async function connect() {
    if (stopped) return;
    stats.attempts++; // cada intento de conexión gasta peticiones del límite de Euler Stream
    status({ state: 'conectando', detail: '' });
    try {
      const state = await connection.connect();
      console.log(`[tiktok] conectado al directo de @${username} (sala ${state?.roomId ?? '?'})`);
      status({ state: 'conectado', detail: `sala ${state?.roomId ?? '?'}` });
    } catch (err) {
      const limit = rateLimitInfo(err);
      if (limit) {
        // Esperar a que se libere el límite: reintentar antes solo gastaría más peticiones
        const wait = Math.max(60000, limit.retryAfterMs, limit.resetAt ? limit.resetAt - Date.now() : 0);
        const at = new Date(Date.now() + wait);
        stats.limits++;
        console.warn(`[tiktok] LÍMITE de Euler Stream alcanzado (${limit.message}). Reintento a las ${at.toLocaleTimeString()}`);
        status({ state: 'limite', detail: `Límite de conexiones alcanzado. Reintento a las ${at.toLocaleTimeString()}`, retryAt: at.getTime() });
        onLimit({ ...limit, retryAt: at.getTime() });
        return retry(wait);
      }
      if (isOffline(err)) {
        console.warn(`[tiktok] @${username} no está en directo. Reintento en 60s`);
        status({ state: 'sin directo', detail: `@${username} no está en directo ahora` });
        return retry(60000);
      }
      const msg = err?.message ?? String(err);
      console.warn(`[tiktok] no se pudo conectar a @${username}: ${msg}. Reintento en ${retryMs / 1000}s`);
      status({ state: 'reintentando', detail: msg });
      retry();
    }
  }
  connection.on(WebcastEvent.CHAT, (data) => {
    if (stopped) return;
    stats.comments++;
    onComment(readChat(data));
    status({});
  });
  // Señales de vida aunque nadie escriba
  connection.on(WebcastEvent.ROOM_USER, (data) => status({ viewers: Number(data.total ?? data.viewerCount ?? 0) || stats.viewers }));
  connection.on(WebcastEvent.LIKE, (data) => status({ likes: stats.likes + (Number(data.count) || 1) }));
  connection.on(WebcastEvent.MEMBER, () => status({ joins: stats.joins + 1 }));
  connection.on(WebcastEvent.STREAM_END ?? 'streamEnd', () => {
    console.warn(`[tiktok] el directo de @${username} ha terminado`);
    status({ state: 'terminado', detail: 'El directo ha terminado' });
  });
  connection.on('disconnected', () => {
    if (stopped) return;
    if (stats.state === 'terminado') return retry();
    console.warn('[tiktok] desconectado; reintentando...');
    status({ state: 'reintentando', detail: 'desconectado' });
    retry();
  });
  connection.on('error', (err) => console.warn('[tiktok]', err?.info ?? err?.message ?? err));
  await connect();
  return {
    // Para cambiar de canal desde Ajustes sin reiniciar la app
    stop() {
      stopped = true;
      clearTimeout(timer);
      connection.disconnect?.().catch?.(() => {});
    },
  };
}
