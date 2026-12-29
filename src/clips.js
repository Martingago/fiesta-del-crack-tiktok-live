// Resumen de la noche: la pantalla del directo graba cada turno (y el desmadre y el final de la noche)
// y los manda aquí. Al acabar la noche se eligen los mejores momentos y se monta un vídeo vertical
// 1080×1920 con ffmpeg, listo para subir a TikTok. También se guardan los momentos sueltos.
import { mkdir, writeFile, readFile, readdir, rm, copyFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}-${pad(d.getMinutes())}`;

// ---------- elección de momentos (sin ffmpeg: se prueba aparte) ----------
// clips: [{ file, kind: 'turn'|'hype'|'vip'|'launch', seconds, accept, reason, comment, bot, vip, hype, at }]
// Devuelve el orden del vídeo: gancho (desmadre si lo hubo), los mejores turnos en orden y el final de la noche.
export function pickMoments(clips, { maxTurns = 4, maxSeconds = 70, turnSeconds = 14 } = {}) {
  const turns = clips.filter((c) => c.kind === 'turn' && c.seconds >= 3);
  const score = (c) => (c.bot ? 0 : 3) + (c.vip ? 3 : 0) + (c.hype ? 1.5 : 0)
    + Math.min(2, (c.reason?.length ?? 0) / 35) + Math.min(1, (c.comment?.length ?? 0) / 45) + (c.rand ?? Math.random());
  const ranked = [...turns].sort((a, b) => score(b) - score(a));
  const chosen = ranked.slice(0, maxTurns);
  // que haya al menos un «¡PASA!» y un «¡FUERA!» si existen
  for (const want of [true, false]) {
    if (chosen.length && !chosen.some((c) => c.accept === want)) {
      const alt = ranked.find((c) => c.accept === want && !chosen.includes(c));
      if (alt) chosen[chosen.length - 1] = alt;
    }
  }
  const hook = clips.find((c) => c.kind === 'hype') ?? clips.find((c) => c.kind === 'vip');
  const outro = [...clips].reverse().find((c) => c.kind === 'launch');
  const plan = [];
  if (hook) plan.push({ ...hook, use: Math.min(hook.seconds, 6) });
  for (const c of chosen.sort((a, b) => a.at - b.at)) plan.push({ ...c, use: Math.min(c.seconds, turnSeconds) });
  if (outro) plan.push({ ...outro, use: Math.min(outro.seconds, 10) });
  // si se pasa de tiempo, se quitan los turnos peor puntuados
  const total = () => plan.reduce((s, c) => s + c.use, 0);
  while (total() > maxSeconds && plan.filter((c) => c.kind === 'turn').length > 1) {
    const worst = plan.filter((c) => c.kind === 'turn').sort((a, b) => score(a) - score(b))[0];
    plan.splice(plan.indexOf(worst), 1);
  }
  return plan;
}

// ---------- ffmpeg ----------
async function findFfmpeg() {
  try {
    const m = await import('ffmpeg-static');
    const p = m.default ?? m;
    if (typeof p === 'string' && existsSync(p)) return p;
  } catch {}
  return 'ffmpeg'; // instalado en el sistema
}

function run(bin, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd, windowsHide: true });
    let err = '';
    child.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg terminó con código ${code}: ${err.split('\n').slice(-4).join(' ')}`))));
  });
}

// Fuente para los títulos: se copia a la carpeta de trabajo para no pelear con rutas en drawtext
const FONTS = ['C:\\Windows\\Fonts\\seguibl.ttf', 'C:\\Windows\\Fonts\\arialbd.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'];

export function createClips({ dataDir, outDir, emit = () => {}, title = () => 'La fiesta del Crack', handle = () => '', texts = () => null }) {
  const rawRoot = path.join(dataDir, 'clips');
  const session = stamp();
  let n = 0;
  let busy = null;
  const done = []; // resúmenes hechos en esta sesión

  const nightDir = (round) => path.join(rawRoot, `${session} noche ${round}`);

  // Grabaciones en bruto que quedaron de sesiones anteriores (la app se cerró a mitad de noche): fuera a los 2 días
  (async () => {
    try {
      for (const d of await readdir(rawRoot)) {
        const full = path.join(rawRoot, d);
        if (Date.now() - (await stat(full)).mtimeMs > 2 * 86400e3) await rm(full, { recursive: true, force: true });
      }
    } catch {}
  })();

  async function save(meta, buffer) {
    const round = Math.max(1, Math.round(Number(meta.round) || 1));
    const dir = nightDir(round);
    await mkdir(dir, { recursive: true });
    const id = `${pad(++n)}-${String(meta.kind || 'turn').replace(/[^a-z]/g, '')}`;
    const clean = {
      kind: ['turn', 'hype', 'vip', 'launch'].includes(meta.kind) ? meta.kind : 'turn',
      seconds: Math.max(0, Math.min(120, Number(meta.seconds) || 0)),
      accept: meta.accept === true, bot: meta.bot === true, vip: meta.vip === true, hype: meta.hype === true,
      comment: String(meta.comment ?? '').slice(0, 200), reason: String(meta.reason ?? '').slice(0, 300), name: String(meta.name ?? '').slice(0, 40),
      at: Date.now(),
    };
    await writeFile(path.join(dir, `${id}.webm`), buffer);
    await writeFile(path.join(dir, `${id}.json`), JSON.stringify(clean));
    return { id, round };
  }

  async function load(round) {
    const dir = nightDir(round);
    if (!existsSync(dir)) return [];
    const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
    const list = [];
    for (const f of files) {
      try {
        const meta = JSON.parse(await readFile(path.join(dir, f), 'utf8'));
        const file = path.join(dir, f.replace(/\.json$/, '.webm'));
        if ((await stat(file)).size > 20000) list.push({ ...meta, file });
      } catch {}
    }
    return list;
  }

  async function build(round) {
    const ffmpeg = await findFfmpeg();
    const clips = await load(round);
    const plan = pickMoments(clips);
    if (!plan.some((c) => c.kind === 'turn')) throw new Error('No hay momentos grabados de esta noche');
    const name = `${stamp()} noche ${round}`;
    const out = path.join(outDir, name);
    const work = path.join(nightDir(round), 'montaje');
    await mkdir(out, { recursive: true });
    await mkdir(work, { recursive: true });
    const font = FONTS.find((f) => existsSync(f));
    if (font) await copyFile(font, path.join(work, 'titulo.ttf'));

    // 1) cada momento, a vertical 1080×1920 a 30 fps con el mismo formato (para unirlos sin recodificar)
    const VF = 'scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,fps=30,format=yuv420p';
    const ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2'];
    const encode = async (c, vf, output, fadeOut) => {
      const fade = fadeOut ? `,afade=t=out:st=${Math.max(0, c.use - 0.6)}:d=0.6` : '';
      try {
        await run(ffmpeg, ['-y', '-i', c.file, '-t', String(c.use),
          '-filter_complex', `[0:v]${vf}[v];[0:a]aresample=44100,aformat=channel_layouts=stereo,loudnorm=I=-15:TP=-1.5:LRA=11,aresample=44100${fade}[a]`, '-map', '[v]', '-map', '[a]', ...ENC, output], work);
      } catch {
        // grabación sin pista de sonido: se pone silencio
        await run(ffmpeg, ['-y', '-i', c.file, '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', String(c.use),
          '-filter_complex', `[0:v]${vf}[v]`, '-map', '[v]', '-map', '1:a', ...ENC, output], work);
      }
    };
    // Textos con drawtext: tamaño según el largo para que nunca se corten; la última línea en amarillo y más pequeña
    const lines = async (list, y0, when, prefix) => {
      const out = [];
      let y = `${y0}`;
      for (let k = 0; k < list.length; k++) {
        const last = k === list.length - 1;
        const len = Array.from(list[k]).length;
        const size = Math.max(34, Math.min(last ? 64 : 96, Math.floor(960 / (len * 0.64))));
        await writeFile(path.join(work, `${prefix}${k}.txt`), list[k]);
        out.push(`drawtext=fontfile=titulo.ttf:textfile=${prefix}${k}.txt:fontsize=${size}:fontcolor=${last ? '0xffe14d' : 'white'}:borderw=${last ? 5 : 7}:bordercolor=0x3a0030:x=(w-tw)/2:y=${y}:enable='${when}'`);
        y = `${y}+${Math.round(size * 1.18)}`;
      }
      return out;
    };
    const parts = [];
    let moments = 0;
    for (let i = 0; i < plan.length; i++) {
      const c = plan[i];
      const seg = `parte-${pad(i)}.mp4`;
      const text = [];
      // título sobre el primer momento y despedida sobre el último (líneas cortas que caben a lo ancho)
      const T = texts() ?? { best: (n) => ['LO MEJOR DE', `LA NOCHE ${n}`], every: ['CADA NOCHE', 'EN DIRECTO'] };
      if (font && i === 0) text.push(...await lines([...T.best(round), title()], 'h*0.62', "lt(t,3)", 't'));
      if (font && i === plan.length - 1) {
        const h = handle();
        text.push(...await lines([...T.every, h ? `@${h}` : title()], 'h*0.62', `gte(t,${Math.max(0, c.use - 3.5)})`, 'f'));
      }
      const fadeOut = i === plan.length - 1;
      await encode(c, [VF, ...text].join(','), seg, fadeOut);
      parts.push(seg);
      // los turnos también se guardan sueltos (sin títulos) para subirlos como clips
      if (c.kind === 'turn') {
        const moment = path.join(out, `momento ${pad(++moments)}.mp4`);
        if (text.length === 0) await copyFile(path.join(work, seg), moment);
        else await encode(c, VF, moment, false).catch(() => {});
      }
    }

    // 2) unir las partes sin recodificar
    await writeFile(path.join(work, 'lista.txt'), parts.map((p) => `file '${p}'`).join('\n'));
    const final = path.join(out, `resumen noche ${round}.mp4`);
    await run(ffmpeg, ['-y', '-f', 'concat', '-safe', '0', '-i', 'lista.txt', '-c', 'copy', '-movflags', '+faststart', final], work);

    // 3) textos para la publicación
    const best = plan.filter((c) => c.kind === 'turn');
    const said = best.map((c) => `${c.accept ? '✅' : '🚫'} «${c.comment}» → ${c.reason}`);
    const caption = texts()?.caption ? texts().caption({ n: round, title: title(), lines: said }) : [`Lo mejor de la noche ${round} en ${title()} 🎉`, '', ...said].join('\n');
    await writeFile(path.join(out, 'texto para la publicación.txt'), caption);

    // 4) limpieza: las grabaciones en bruto de esa noche ya no hacen falta
    await rm(nightDir(round), { recursive: true, force: true });
    return { folder: out, file: final, moments: best.length, seconds: Math.round(plan.reduce((s, c) => s + c.use, 0)) };
  }

  // Se hace de uno en uno: montar vídeo gasta CPU y el directo sigue
  async function summary(round) {
    if (busy) return { ok: false, error: 'Ya se está montando un resumen' };
    if (!(await load(round)).some((c) => c.kind === 'turn')) return { ok: false, error: `Todavía no hay momentos grabados de la noche ${round}` };
    emit('resumen', { state: 'montando', round });
    busy = build(round)
      .then((r) => { done.unshift({ round, ...r, at: Date.now() }); emit('resumen', { state: 'listo', round, ...r }); })
      .catch((err) => { console.warn('[resumen]', err.message); emit('resumen', { state: 'error', round, detail: err.message }); })
      .finally(() => { busy = null; });
    return { ok: true };
  }

  return { save, summary, list: () => done.slice(0, 10), outDir, busy: () => Boolean(busy) };
}
