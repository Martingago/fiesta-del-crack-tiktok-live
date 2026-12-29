// IA integrada en la app con node-llama-cpp (sin Ollama). Carga un modelo .gguf
// y obliga a responder con el JSON del portero desde la propia generación.
import { SCHEMA } from './judge.js';

export function createLocalLlm({ modelPath, onStatus = () => {} }) {
  let disposed = false;
  const status = (state, detail = '') => onStatus({ state, detail });

  const ready = (async () => {
    status('cargando', 'Cargando la IA en memoria…');
    const { getLlama, LlamaChatSession } = await import('node-llama-cpp');
    // build: 'never' -> usa solo los binarios incluidos (nunca intenta compilar en el PC del streamer)
    let llama;
    try {
      llama = await getLlama({ build: 'never' });
    } catch {
      llama = await getLlama({ build: 'never', gpu: false });
    }
    const model = await llama.loadModel({ modelPath });
    const context = await model.createContext({ contextSize: 2048 });
    const grammar = await llama.createGrammarForJsonSchema(SCHEMA);
    const sequence = context.getSequence();
    const gpu = llama.gpu ? String(llama.gpu).toUpperCase() : 'CPU';
    status('lista', `IA lista (${gpu})`);
    return { llama, model, context, sequence, grammar, LlamaChatSession, gpu };
  })();
  ready.catch((err) => status('error', `No se pudo cargar la IA: ${err.message}`));

  // Una pregunta cada vez: el modelo no admite dos generaciones a la vez en la misma secuencia
  let chain = Promise.resolve();
  async function run(system, user) {
    const r = await ready;
    if (disposed) throw new Error('IA cerrada');
    const session = new r.LlamaChatSession({ contextSequence: r.sequence, systemPrompt: system, autoDisposeSequence: false });
    const t0 = performance.now();
    try {
      const text = await session.prompt(user, { grammar: r.grammar, maxTokens: 200, temperature: 0.9 });
      return { text, tokens: 0, tokPerSec: null, loadMs: 0, ms: performance.now() - t0 };
    } finally {
      // La secuencia se reutiliza: el prompt del portero ya evaluado se aprovecha en la siguiente pregunta
      session.dispose({ disposeSequence: false });
    }
  }

  return {
    ready,
    complete(system, user) {
      const job = chain.then(() => run(system, user));
      chain = job.catch(() => {});
      return job;
    },
    async dispose() {
      disposed = true;
      try {
        const r = await ready;
        await r.context.dispose();
        await r.model.dispose();
      } catch {}
    },
  };
}
