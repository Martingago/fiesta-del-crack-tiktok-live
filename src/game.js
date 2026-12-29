import { clean, isBlocked, looksLikePitch, speechText } from './moderation.js';
import { lang as langPack } from './lang/index.js';

export class Game {
  constructor({ judge, speak, emit, pickVoice = async () => null, capacity = 100, filter = 'frases', maxQueue = 60, ackTimeoutMs = 30000 }) {
    Object.assign(this, { judge, speak, emit, pickVoice, capacity, filter, maxQueue, ackTimeoutMs });
    this.queue = [];
    this.lang = 'es'; // idioma del directo (nombres de reserva, filtro de propuestas, invitados de relleno)
    this.seen = new Set();
    this.round = 1;
    this.saved = 0;
    this.inside = []; // invitados aceptados esta noche (la pista de baile), en orden de entrada
    this.vip = { enabled: true, minDiamonds: 1 }; // ajustes de los que regalan
    // Termómetro de likes: al llenarse llega el «desmadre» (más ritmo y más fácil entrar) durante un rato
    this.hypeCfg = { enabled: true, goal: 300, seconds: 60, speed: 1.3, boost: 30 };
    this.hype = { likes: 0, until: 0, count: 0 };
    this.hypeTimer = null;
    this.hypeEmitAt = 0;
    this.donors = new Map(); // userId -> { diamonds, vip } durante todo el directo (no se borra al acabar la noche)
    this.rejected = 0;
    this.paused = false;
    this.manual = false;
    this.busy = false;
    this.current = null;
    this.nextId = 1;
    this.waiting = null; // espera de la pantalla o del presentador
    this.launchRequested = false;
  }

  snapshot() {
    return {
      round: this.round,
      capacity: this.capacity,
      saved: this.saved,
      inside: this.inside.map(({ id, name, bot, vip }) => ({ id, name, bot, vip: Boolean(vip) })),
      rejected: this.rejected,
      paused: this.paused,
      manual: this.manual,
      filter: this.filter,
      allowRepeat: Boolean(this.allowRepeat),
      bots: this.bots ?? null,
      hype: this.hypeState(),
      current: this.current && { id: this.current.id, name: this.current.name, comment: this.current.comment, vip: Boolean(this.current.vip) },
      queue: this.queue.map(({ id, name, comment, bot, vip }) => ({ id, name, comment, bot, vip: Boolean(vip) })),
    };
  }

  // Cada comentario que llega se registra (aceptado o no) para el panel y la consola.
  // verdict: decisión ya sorteada (solo invitados de relleno); la IA escribe el motivo acorde
  addComment({ userId, name, comment, handle, bot = false, verdict }) {
    const text = clean(comment, 140);
    const shownRaw = clean(name, 24);
    const log = (accepted, reason) => {
      this.emit('incoming', { at: Date.now(), name: shownRaw || handle || '?', comment: text, accepted, reason, bot });
      return accepted;
    };
    if (!userId) return log(false, 'sin usuario');
    if (text.length < 4) return log(false, text ? 'demasiado corto' : 'vacío');
    if (!speechText(text)) return log(false, 'solo emojis o símbolos');
    if (isBlocked(text)) return log(false, 'palabra bloqueada');
    if (this.filter === 'frases' && !bot && !looksLikePitch(text, langPack(this.lang).pitch)) return log(false, 'no es una propuesta');
    if (this.allowRepeat) {
      // Puede repetir, pero solo una vez a la vez: si ya está esperando o en la puerta, se ignora
      if (this.queue.some((p) => p.userId === userId) || this.current?.userId === userId) return log(false, 'ya está en la cola');
    } else if (this.seen.has(userId)) return log(false, 'ya participó esta noche');
    if (this.queue.length >= this.maxQueue) return log(false, 'cola llena');
    this.seen.add(userId); // una oportunidad por persona y vuelo
    let shown = clean(name, 20);
    if (!shown || isBlocked(shown)) shown = `${langPack(this.lang).human} ${this.nextId}`;
    const vip = !bot && this.isVip(userId);
    const person = { id: this.nextId++, userId, name: shown, comment: text, bot, vip, ...(typeof verdict === 'boolean' && { forced: verdict }) };
    // Orden de la cola: los que han regalado, luego los comentarios reales y al final los invitados de relleno
    const pos = this.queuePos(person);
    this.queue.splice(pos, 0, person);
    log(true, `${bot ? 'invitado de relleno · ' : vip ? '👑 ' : ''}en cola (puesto ${pos + 1})`);
    this.emit('join', { id: person.id, name: person.name, comment: person.comment, bot, vip, pos });
    this.tick();
    return true;
  }

  hypeActive() {
    return this.hype.until > Date.now();
  }

  hypeState() {
    const c = this.hypeCfg;
    return { enabled: c.enabled, likes: this.hype.likes, goal: c.goal, active: this.hypeActive(), remainingMs: Math.max(0, this.hype.until - Date.now()), seconds: c.seconds, speed: c.speed, count: this.hype.count };
  }

  emitHype(force = false) {
    const now = Date.now();
    if (!force && now - this.hypeEmitAt < 250) {
      // los likes llegan a ráfagas: como mucho 4 avisos por segundo a la pantalla
      clearTimeout(this.hypeEmitLater);
      this.hypeEmitLater = setTimeout(() => this.emitHype(true), 260);
      return;
    }
    this.hypeEmitAt = now;
    this.emit('hype', this.hypeState());
  }

  // Likes del directo (los invitados de relleno nunca dan likes). Durante el desmadre no suman.
  addLikes(n) {
    const c = this.hypeCfg;
    if (!c.enabled || this.hypeActive()) return;
    this.hype.likes = Math.min(c.goal, this.hype.likes + Math.max(0, Math.round(Number(n) || 0)));
    if (this.hype.likes >= c.goal) return this.startHype();
    this.emitHype();
  }

  startHype() {
    const c = this.hypeCfg;
    this.hype.likes = 0;
    this.hype.until = Date.now() + c.seconds * 1000;
    this.hype.count++;
    clearTimeout(this.hypeTimer);
    this.hypeTimer = setTimeout(() => { this.hype.until = 0; this.emitHype(true); }, c.seconds * 1000);
    this.hypeTimer.unref?.();
    this.emit('incoming', { at: Date.now(), name: '🔥 termómetro', comment: `${c.goal} likes`, accepted: true, reason: `¡DESMADRE durante ${c.seconds} s!` });
    this.emitHype(true);
  }

  // Puesto donde entra alguien en la cola según su prioridad (entre iguales, por orden de llegada)
  queuePos(person) {
    const rank = (p) => (p.vip ? 0 : p.bot ? 2 : 1);
    const after = this.queue.findIndex((p) => rank(p) > rank(person));
    return after < 0 ? this.queue.length : after;
  }

  isVip(userId) {
    return Boolean(this.vip.enabled && this.donors.get(String(userId))?.vip);
  }

  // Regalo de TikTok. Al llegar al mínimo de diamantes, la persona pasa a VIP para todo el directo:
  // si está en la cola se adelanta, y si ya está dentro lleva corona. El veredicto del portero no cambia.
  addGift({ userId, name, handle, giftName = 'regalo', count = 1, diamonds = 0 }) {
    if (!userId) return false;
    const id = String(userId);
    const d = this.donors.get(id) ?? { diamonds: 0, vip: false };
    d.diamonds += Math.max(0, Number(diamonds) || 0);
    this.donors.set(id, d);
    const shown = clean(name, 24) || handle || '?';
    const what = `🎁 ${giftName}${count > 1 ? ` ×${count}` : ''}`;
    if (!this.vip.enabled) {
      this.emit('incoming', { at: Date.now(), name: shown, comment: what, accepted: true, reason: 'regalo (ventajas VIP desactivadas)' });
      return false;
    }
    if (d.vip || d.diamonds < this.vip.minDiamonds) {
      const reason = d.vip ? 'regalo · ya es VIP 👑' : `regalo · lleva ${d.diamonds} de ${this.vip.minDiamonds} 💎 para ser VIP`;
      this.emit('incoming', { at: Date.now(), name: shown, comment: what, accepted: true, reason });
      return false;
    }
    d.vip = true;
    const ids = [];
    // en la cola: sube por delante de los que no han regalado
    const i = this.queue.findIndex((p) => p.userId === id && !p.bot);
    let moved = null;
    if (i >= 0) {
      const [p] = this.queue.splice(i, 1);
      p.vip = true;
      const pos = this.queuePos(p);
      this.queue.splice(pos, 0, p);
      ids.push(p.id);
      moved = { id: p.id, pos };
    }
    if (this.current?.userId === id) { this.current.vip = true; ids.push(this.current.id); }
    for (const g of this.inside) if (g.userId === id) { g.vip = true; ids.push(g.id); }
    this.emit('incoming', { at: Date.now(), name: shown, comment: what, accepted: true, reason: moved ? `👑 VIP: sube al puesto ${moved.pos + 1} de la cola` : '👑 VIP: corona en la fiesta' });
    this.emit('vip', { ids, name: shown, ...(moved && { promote: moved }) });
    return true;
  }

  remove(id) {
    const i = this.queue.findIndex((p) => p.id === id);
    if (i < 0) return false;
    this.queue.splice(i, 1);
    this.emit('remove', { id });
    return true;
  }

  setPaused(value) {
    this.paused = Boolean(value);
    this.emit('state', this.snapshot());
    this.tick();
  }

  setManual(value) {
    this.manual = Boolean(value);
    this.emit('state', this.snapshot());
    if (!this.manual) this.resolveWait('decision', null);
  }

  // reason: texto opcional que se muestra en el despegue (p. ej. si se corta la conexión)
  requestLaunch(reason = null) {
    this.launchRequested = true;
    this.launchReason = reason;
    this.tick();
  }

  // La pantalla avisa al terminar una animación; el presentador, al decidir.
  ack(key) {
    this.resolveWait(key, true);
  }

  decide(accept) {
    this.resolveWait('decision', Boolean(accept));
  }

  wait(key, ms) {
    return new Promise((resolve) => {
      const timer = ms ? setTimeout(() => this.resolveWait(key, null), ms) : null;
      this.waiting = { key, resolve, timer };
    });
  }

  resolveWait(key, value) {
    if (this.waiting?.key !== key) return;
    const { resolve, timer } = this.waiting;
    clearTimeout(timer);
    this.waiting = null;
    resolve(value);
  }

  // Juzga por adelantado para que no haya silencios entre turnos.
  prepare(person) {
    person.prepared ??= (async () => {
      const [verdict, voice] = await Promise.all([this.judge(person), this.pickVoice()]);
      if (verdict.ofensivo) return { verdict };
      // Dos papeles: el candidato dice su mensaje con su voz y el guardia responde con la suya.
      // Se lee la versión limpia (sin emojis ni dibujos); en pantalla sale el texto original.
      const commentSpeech = speechText(person.comment);
      const verdictSpeech = speechText(verdict.motivo) || (verdict.acepta ? 'Pasa.' : 'Fuera.');
      const [commentAudio, verdictAudio] = await Promise.all([
        this.speak(commentSpeech, voice || undefined),
        this.speak(verdictSpeech),
      ]);
      return { verdict, commentAudio, verdictAudio, commentSpeech, verdictSpeech };
    })();
    return person.prepared;
  }

  async tick() {
    if (this.busy || this.paused) return;
    if (this.launchRequested || this.saved >= this.capacity) return this.launch();
    if (!this.queue.length) return;
    this.busy = true;
    try {
      const person = this.queue.shift();
      this.current = person;
      const { verdict, commentAudio, verdictAudio, commentSpeech, verdictSpeech } = await this.prepare(person);
      if (this.queue[0]) this.prepare(this.queue[0]).catch(() => {});
      if (verdict.ofensivo) {
        this.emit('remove', { id: person.id });
        this.emit('incoming', { at: Date.now(), name: person.name, comment: person.comment, accepted: false, reason: 'la IA lo marcó como ofensivo' });
        return;
      }
      this.emit('turn', { id: person.id, name: person.name, comment: person.comment, bot: person.bot, vip: Boolean(person.vip), speech: commentSpeech, audio: commentAudio });

      let accept = verdict.acepta;
      let reason = verdict.motivo;
      let speech = verdictSpeech;
      let audio = verdictAudio;
      if (this.manual) {
        this.emit('suggestion', { id: person.id, accept, reason });
        const choice = await this.wait('decision');
        if (choice !== null && choice !== accept) {
          accept = choice;
          reason = accept ? 'Orden del jefe: adentro.' : 'Orden del jefe: te quedas fuera.';
          speech = reason;
          audio = await this.speak(reason);
        }
      }

      if (accept) {
        this.saved++;
        this.inside.push({ id: person.id, userId: person.userId, name: person.name, bot: Boolean(person.bot), vip: Boolean(person.vip || (!person.bot && this.isVip(person.userId))) });
      } else this.rejected++;
      const shown = this.wait(`turn:${person.id}`, this.ackTimeoutMs);
      this.emit('verdict', {
        id: person.id, name: person.name, accept, reason, speech, audio,
        saved: this.saved, rejected: this.rejected,
      });
      await shown;
    } catch (err) {
      console.error('[juego]', err);
    } finally {
      this.current = null;
      this.busy = false;
      setImmediate(() => this.tick());
    }
  }

  async launch() {
    this.busy = true;
    this.launchRequested = false;
    const reason = this.launchReason;
    this.launchReason = null;
    const shown = this.wait('launch', this.ackTimeoutMs);
    this.emit('launch', { round: this.round, saved: this.saved, reason });
    await shown;
    this.round++;
    this.saved = 0;
    this.inside = [];
    this.rejected = 0;
    this.seen = new Set(this.queue.map((p) => p.userId).filter(Boolean));
    this.busy = false;
    this.emit('state', this.snapshot());
    this.tick();
  }
}
