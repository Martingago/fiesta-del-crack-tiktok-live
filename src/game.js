import { clean, isBlocked, looksLikePitch, speechText } from './moderation.js';

export class Game {
  constructor({ judge, speak, emit, pickVoice = async () => null, capacity = 100, filter = 'frases', maxQueue = 60, ackTimeoutMs = 30000 }) {
    Object.assign(this, { judge, speak, emit, pickVoice, capacity, filter, maxQueue, ackTimeoutMs });
    this.queue = [];
    this.seen = new Set();
    this.round = 1;
    this.saved = 0;
    this.inside = []; // invitados aceptados esta noche (la pista de baile), en orden de entrada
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
      inside: this.inside,
      rejected: this.rejected,
      paused: this.paused,
      manual: this.manual,
      filter: this.filter,
      allowRepeat: Boolean(this.allowRepeat),
      bots: this.bots ?? null,
      current: this.current && { id: this.current.id, name: this.current.name, comment: this.current.comment },
      queue: this.queue.map(({ id, name, comment, bot }) => ({ id, name, comment, bot })),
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
    if (this.filter === 'frases' && !bot && !looksLikePitch(text)) return log(false, 'no es una propuesta');
    if (this.allowRepeat) {
      // Puede repetir, pero solo una vez a la vez: si ya está esperando o en la puerta, se ignora
      if (this.queue.some((p) => p.userId === userId) || this.current?.userId === userId) return log(false, 'ya está en la cola');
    } else if (this.seen.has(userId)) return log(false, 'ya participó esta noche');
    if (this.queue.length >= this.maxQueue) return log(false, 'cola llena');
    this.seen.add(userId); // una oportunidad por persona y vuelo
    let shown = clean(name, 20);
    if (!shown || isBlocked(shown)) shown = `Humano ${this.nextId}`;
    const person = { id: this.nextId++, userId, name: shown, comment: text, bot, ...(typeof verdict === 'boolean' && { forced: verdict }) };
    // Los comentarios reales se cuelan por delante de los invitados de relleno
    let pos = this.queue.length;
    if (!bot) {
      const firstBot = this.queue.findIndex((p) => p.bot);
      if (firstBot >= 0) pos = firstBot;
    }
    this.queue.splice(pos, 0, person);
    log(true, `${bot ? 'invitado de relleno · ' : ''}en cola (puesto ${pos + 1})`);
    this.emit('join', { id: person.id, name: person.name, comment: person.comment, bot, pos });
    this.tick();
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
      this.emit('turn', { id: person.id, name: person.name, comment: person.comment, bot: person.bot, speech: commentSpeech, audio: commentAudio });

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
        this.inside.push({ id: person.id, name: person.name, bot: Boolean(person.bot) });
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
