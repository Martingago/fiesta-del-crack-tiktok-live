// Prueba la lectura del chat de un directo de TikTok, sin abrir el juego.
// Uso:  npm run tiktok -- nombre_del_canal      (con o sin @; debe estar en directo ahora)
import { connectTikTok } from '../src/tiktok.js';
import { isBlocked, looksLikePitch, clean } from '../src/moderation.js';

try {
  process.loadEnvFile();
} catch {}

const username = (process.argv[2] || process.env.TIKTOK_USER || '').replace(/^@/, '').trim();
if (!username) {
  console.error('Indica un canal que esté en directo:  npm run tiktok -- nombre_del_canal');
  process.exit(1);
}

let total = 0, valid = 0, lastState = '', last = null;
console.log(`Conectando al directo de @${username}... (Ctrl+C para salir)`);
console.log('✅ = entraría en la cola del juego   · = el filtro lo descarta\n');
await connectTikTok({
  username,
  signApiKey: process.env.TIKTOK_SIGN_API_KEY,
  onStatus: (st) => {
    if (st.state !== lastState) console.log(`[estado] ${st.state}${st.detail ? ' - ' + st.detail : ''}`);
    lastState = st.state;
    last = st;
  },
  onComment: ({ name, comment }) => {
    total++;
    const text = clean(comment, 140);
    const ok = text.length >= 4 && !isBlocked(text) && looksLikePitch(text);
    if (ok) valid++;
    console.log(`${ok ? '✅' : '· '} ${clean(name, 24)}: ${text}`);
  },
});
// Cada 30 s, señales de vida: así sabes que la conexión funciona aunque nadie escriba
setInterval(() => {
  const pct = total ? ` (${Math.round((valid / total) * 100)} % pasarían el filtro)` : '';
  console.log(`\n--- ${last?.state ?? '?'} · espectadores: ${last?.viewers ?? '?'} · me gusta: ${last?.likes ?? 0} · entradas: ${last?.joins ?? 0} · comentarios: ${total}${pct} ---\n`);
}, 30000);
