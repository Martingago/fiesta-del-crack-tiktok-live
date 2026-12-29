// Grabadora de momentos para el resumen de la noche.
// Graba la propia pantalla del directo (imagen con todos los textos) y el sonido del juego (voces y efectos),
// un clip por turno, y lo manda al servidor. Solo una grabación a la vez para no cargar el PC.
export function createRecorder() {
  let stream = null;   // imagen + sonido
  let dest = null;     // salida de sonido que se graba
  let current = null;  // { rec, chunks, meta, started, timer }
  let failed = false;

  async function init(audioCtx) {
    if (stream || failed) return Boolean(stream);
    try {
      const video = await navigator.mediaDevices.getDisplayMedia({
        // 720×1280 como mucho: suficiente para el resumen (se exporta a 1080×1920) y no le quita CPU al directo
        video: { frameRate: { max: 30 }, width: { max: 720 }, height: { max: 1280 } },
        audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude',
      });
      dest = audioCtx.createMediaStreamDestination();
      stream = new MediaStream([...video.getVideoTracks(), ...dest.stream.getAudioTracks()]);
      video.getVideoTracks()[0].addEventListener('ended', () => { stream = null; });
      console.info('[grabación] lista para el resumen de la noche');
      return true;
    } catch (err) {
      failed = true;
      console.warn('[grabación] no disponible:', err?.message || err);
      return false;
    }
  }

  const mime = () => ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));

  function start(meta, maxSeconds = 30) {
    if (!stream || current) return false;
    const rec = new MediaRecorder(stream, { mimeType: mime(), videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 128_000 });
    const clip = { rec, chunks: [], meta: { ...meta }, started: performance.now() };
    rec.ondataavailable = (e) => e.data.size && clip.chunks.push(e.data);
    rec.start(1000);
    clip.timer = setTimeout(() => stop(), maxSeconds * 1000); // por si algo se queda colgado
    current = clip;
    return true;
  }

  // Añade datos al clip en curso (veredicto, si hubo desmadre o regalo...)
  function mark(extra) {
    if (current) Object.assign(current.meta, extra);
  }

  // Termina el clip en curso y lo sube. Devuelve una promesa que acaba cuando el servidor lo tiene.
  function stop(extra = {}) {
    const clip = current;
    if (!clip) return Promise.resolve(false);
    current = null;
    clearTimeout(clip.timer);
    Object.assign(clip.meta, extra, { seconds: (performance.now() - clip.started) / 1000 });
    return new Promise((resolve) => {
      clip.rec.onstop = async () => {
        try {
          const blob = new Blob(clip.chunks, { type: 'video/webm' });
          const r = await fetch('/api/clip', { method: 'POST', headers: { 'content-type': 'video/webm', 'x-clip-meta': encodeURIComponent(JSON.stringify(clip.meta)) }, body: blob });
          resolve(r.ok);
        } catch {
          resolve(false);
        }
      };
      clip.rec.stop();
    });
  }

  return {
    init, start, stop, mark,
    get ready() { return Boolean(stream); },
    get busy() { return Boolean(current); },
    get kind() { return current?.meta.kind ?? null; },
    get dest() { return stream ? dest : null; },
  };
}
