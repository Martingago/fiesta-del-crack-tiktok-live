// Escenario «Montaña nevada»: estación de esquí de noche con aurora boreal, chalé, montañas,
// telesilla, pinos nevados, muñecos de nieve que bailan como hinchables, pingüinos de fiesta,
// un jacuzzi con un oso polar con gafas de sol y una moto de nieve haciendo trompos con un pingüino.
export function build({ scene, N, group, hex, rand, pick, NEON, ground, burst, POOL, CAR_CENTER, CAR_R }) {
  ground({ street: 0xa9c3dd, walk: 0xcfdcec, lawn: 0xeef4fc });

  // ---------- montañas y aurora ----------
  for (const [x, z, h, w] of [[-26, -70, 30, 30], [-6, -80, 40, 36], [16, -72, 32, 30], [34, -66, 24, 24], [-40, -62, 22, 22]]) {
    scene.add(N('cone', 0x52627e, x, h / 2 - 1, z, w, h, w), N('cone', 0xf4f8ff, x, h - h * 0.18 - 1, z, w * 0.36, h * 0.36, w * 0.36, { glow: 0.2 }));
  }
  const aurora = [[0x5cffb0, -8, 0], [0x8a5cff, 6, 1.5], [0x3ce8ff, -2, 3]].map(([c, x, ph]) => {
    const a = N('box', c, x, 26, -75, 70, 6, 0.5, { glow: 1, alpha: 0.28, rot: [0, 0, 0.1] });
    a.phase = ph;
    scene.add(a);
    return a;
  });

  // ---------- chalé (al fondo) ----------
  const lodge = group(0, 0, -29.5);
  lodge.add(N('box', 0x7a4a2a, 0, 3, 0, 22, 6, 5), N('box', 0x5e3820, 0, 0.3, 0, 22.4, 0.6, 5.4));
  for (const s of [-1, 1]) lodge.add(N('box', 0xffffff, s * 5.8, 7.2, 0, 12.6, 0.8, 6.2, { rot: [0, 0, s * -0.42] }), N('box', 0x4a2c18, s * 5.8, 6.85, 0, 12.4, 0.5, 5.8, { rot: [0, 0, s * -0.42] }));
  const lights = [];
  for (const x of [-8.5, -5.5, 5.5, 8.5]) for (const y of [1.8, 4.4]) {
    const w = N('box', 0xffc46b, x, y, 2.52, 1.6, 1.4, 0.05, { glow: 1 });
    lights.push(w);
    lodge.add(w, N('box', 0x5e3820, x, y, 2.55, 0.12, 1.4, 0.05), N('box', 0x5e3820, x, y, 2.55, 1.6, 0.12, 0.05));
  }
  lodge.add(N('box', 0xffd98a, 0, 1.6, 2.53, 2.4, 3.2, 0.05, { glow: 1 }), N('cyl', 0x6b6b6b, 7, 9, -1, 1, 3, 1), N('box', 0x22e5ff, 0, 5.2, 2.55, 6, 0.9, 0.08, { glow: 1 }));
  scene.add(lodge);

  // ---------- telesilla cruzando el cielo ----------
  scene.add(N('box', 0x333333, 0, 14, -36, 80, 0.06, 0.06), N('cyl', 0x6b6b6b, -18, 7, -36, 0.5, 14, 0.5), N('cyl', 0x6b6b6b, 18, 7, -36, 0.5, 14, 0.5));
  const chairs = [0, 1, 2, 3, 4, 5].map((i) => {
    const c = group(-40 + i * 14, 14, -36);
    c.add(N('box', 0x333333, 0, -0.8, 0, 0.06, 1.6, 0.06), N('box', pick([0xff2b5e, 0x22e5ff, 0xffe14d]), 0, -1.7, 0, 1.8, 0.25, 0.8), N('box', 0x222222, 0, -1.25, -0.35, 1.8, 0.8, 0.12),
      N('sphere', pick([0xf2c9a0, 0xa8744f, 0x7a5138]), -0.4, -1.1, 0, 0.4, 0.4, 0.4), N('sphere', 0x222222, 0.45, -1.15, 0, 0.42, 0.5, 0.42));
    scene.add(c);
    return c;
  });

  // ---------- pinos nevados ----------
  const pine = (x, z, h = 6) => {
    const g = group(x, 0, z);
    g.add(N('cyl', 0x5a3a22, 0, 0.6, 0, 0.5, 1.2, 0.5));
    for (let i = 0; i < 3; i++) {
      const w = (3 - i) * 1.25, y = 1.2 + i * h * 0.24;
      g.add(N('cone', 0x1f5a3a, 0, y + h * 0.2, 0, w, h * 0.42, w), N('cone', 0xffffff, 0, y + h * 0.33, 0, w * 0.55, h * 0.18, w * 0.55));
    }
    scene.add(g);
  };
  for (const [x, z, h] of [[-10.5, -6, 6], [10.5, -7, 6.5], [-12, -20, 7], [12, -22, 7], [-7.5, -25.5, 6], [7.5, -25.5, 6], [-4.2, -26.3, 5], [-14, -12, 7.5], [14.5, -15, 7]]) pine(x, z, h);

  // ---------- muñecos de nieve bailando (con brazos de rama, como los hinchables) ----------
  const snowmen = [[-10, -14.5, 1.1], [10.5, -17.5, 1.2], [13.2, -9.5, 1]].map(([x, z, s], i) => {
    const g = group(x, 0, z);
    g.scale = [s, s, s];
    const body = group();
    const arms = [-1, 1].map((side) => {
      const a = group(side * 0.75, 2.6, 0);
      a.add(N('box', 0x5a3a22, side * 0.8, 0, 0, 1.7, 0.12, 0.12), N('box', 0x5a3a22, side * 1.5, 0.3, 0, 0.5, 0.1, 0.1, { rot: [0, 0, side * 0.8] }));
      a.side = side;
      return a;
    });
    body.add(N('sphere', 0xffffff, 0, 1, 0, 2, 2, 2), N('sphere', 0xffffff, 0, 2.6, 0, 1.5, 1.5, 1.5), N('sphere', 0xffffff, 0, 3.8, 0, 1.1, 1.1, 1.1),
      N('cone', 0xff7a2b, 0, 3.8, 0.75, 0.2, 0.7, 0.2, { rot: [1.57, 0, 0] }), N('sphere', 0x111111, -0.2, 4, 0.48, 0.12, 0.12, 0.08), N('sphere', 0x111111, 0.2, 4, 0.48, 0.12, 0.12, 0.08),
      N('cyl', 0x111111, 0, 4.45, 0, 0.9, 0.12, 0.9), N('cyl', 0x111111, 0, 4.8, 0, 0.6, 0.65, 0.6), N('box', [0xff2b5e, 0x22e5ff, 0x7dff6b][i], 0, 3.25, 0, 1.2, 0.2, 1.1), ...arms);
    g.add(body);
    g.body = body;
    g.arms = arms;
    g.phase = i * 1.9;
    scene.add(g);
    return g;
  });

  // ---------- pingüinos de fiesta (en fila a los lados de la pista) ----------
  const penguin = (x, z, phase) => {
    const g = group(x, 0, z);
    const flaps = [-1, 1].map((s) => { const f = group(s * 0.42, 0.95, 0); f.add(N('box', 0x16161c, 0, -0.3, 0, 0.12, 0.65, 0.35)); f.side = s; return f; });
    g.add(N('sphere', 0x16161c, 0, 0.75, 0, 0.9, 1.4, 0.8), N('sphere', 0xffffff, 0, 0.7, 0.18, 0.62, 1.1, 0.55), N('sphere', 0x16161c, 0, 1.55, 0, 0.6, 0.6, 0.6),
      N('cone', 0xffb02e, 0, 1.5, 0.35, 0.16, 0.3, 0.16, { rot: [1.57, 0, 0] }), N('sphere', 0xffffff, -0.12, 1.65, 0.24, 0.14, 0.14, 0.06), N('sphere', 0xffffff, 0.12, 1.65, 0.24, 0.14, 0.14, 0.06),
      N('box', 0xffb02e, -0.15, 0.04, 0.15, 0.22, 0.06, 0.35), N('box', 0xffb02e, 0.15, 0.04, 0.15, 0.22, 0.06, 0.35), N('cone', pick(NEON), 0, 2.05, 0, 0.35, 0.5, 0.35), ...flaps);
    g.flaps = flaps;
    g.phase = phase;
    g.rot[1] = 0.2;
    scene.add(g);
    return g;
  };
  const penguins = [];
  // fila de pingüinos delante de la pista, a cada lado del camino de entrada
  for (let i = 0; i < 5; i++) penguins.push(penguin(-9.6 + i * 1.05, -18.4 + (i % 2) * 0.35, i * 0.7));
  for (let i = 0; i < 3; i++) penguins.push(penguin(7.2 + i * 1.05, -18.4 + (i % 2) * 0.35, i * 0.9 + 2));

  // ---------- jacuzzi con oso polar ----------
  const tub = group(...POOL);
  tub.add(N('cyl', 0x8a5a36, 0, 0.55, 0, 6.6, 1.1, 4.2), N('cyl', 0x5ee0ff, 0, 1.08, 0, 6, 0.08, 3.7, { glow: 0.7 }));
  const bear = group(-0.8, 1, 0);
  const bearArms = [-1, 1].map((s) => { const a = group(s * 0.9, 1.2, 0.2); a.add(N('sphere', 0xf4f4ef, 0, 0.5, 0, 0.5, 1.2, 0.5)); a.side = s; return a; });
  bear.add(N('sphere', 0xf4f4ef, 0, 0.6, 0, 2.2, 1.8, 1.8), N('sphere', 0xf4f4ef, 0, 1.9, 0.2, 1.4, 1.3, 1.3), N('sphere', 0xf4f4ef, -0.5, 2.5, 0.1, 0.45, 0.45, 0.3),
    N('sphere', 0xf4f4ef, 0.5, 2.5, 0.1, 0.45, 0.45, 0.3), N('sphere', 0xece7db, 0, 1.75, 0.8, 0.6, 0.45, 0.4), N('sphere', 0x111111, 0, 1.85, 1, 0.2, 0.14, 0.12),
    N('box', 0x111111, 0, 2.05, 0.78, 1.1, 0.2, 0.06), N('box', 0xff2bd6, 0, 2.05, 0.8, 0.3, 0.06, 0.04, { glow: 1 }), ...bearArms);
  tub.add(bear);
  const duck = group(1.6, 1.2, 0.6);
  duck.add(N('sphere', 0xffe14d, 0, 0, 0, 0.9, 0.6, 0.7), N('sphere', 0xffe14d, 0.3, 0.45, 0, 0.45, 0.45, 0.45), N('cone', 0xff7a2b, 0.6, 0.42, 0, 0.18, 0.3, 0.14, { rot: [0, 0, -1.57] }));
  tub.add(duck);
  scene.add(tub);
  let steam = 0;

  // ---------- moto de nieve con un pingüino piloto ----------
  scene.add(N('cyl', 0xc6d8ea, CAR_CENTER[0], 0.015, CAR_CENTER[1], 9.8, 0.03, 9.8));
  const sled = group();
  sled.add(N('box', 0xff6a1a, 0, 0.7, 0, 1.3, 0.6, 2.8), N('box', 0xff6a1a, 0, 0.85, 1.2, 1.2, 0.5, 0.8, { rot: [0.4, 0, 0] }), N('box', 0x222222, 0, 1.05, -0.3, 1, 0.25, 1.4),
    N('box', 0x333333, 0, 0.25, -0.3, 1.1, 0.3, 2.6), N('box', 0x9a9a9a, -0.7, 0.1, 0.6, 0.15, 0.08, 2.4), N('box', 0x9a9a9a, 0.7, 0.1, 0.6, 0.15, 0.08, 2.4),
    N('box', 0xbfe8ff, 0, 1.35, 0.85, 1, 0.5, 0.05, { rot: [-0.4, 0, 0], alpha: 0.5 }), N('sphere', 0xfff6c8, 0, 0.85, 1.6, 0.4, 0.25, 0.1, { glow: 1 }));
  const pilot = penguin(0, 0, 0);
  scene.remove(pilot);
  pilot.pos = [0, 0.9, -0.3];
  sled.add(pilot);
  scene.add(sled);
  let sledAngle = 0, spray = 0;

  // ---------- nieve cayendo ----------
  const flakes = [];
  for (let i = 0; i < 110; i++) {
    const f = N('sphere', 0xffffff, rand(-16, 16), rand(0, 16), rand(-34, 10), 0.14, 0.14, 0.14, { glow: 0.8 });
    f.v = rand(0.8, 1.6);
    f.ph = rand(0, 6);
    flakes.push(f);
    scene.add(f);
  }

  return {
    sky: 'linear-gradient(#020617 0%, #0a1f3f 30%, #134a6b 48%, #2b7894 55%, #0d1b33 63%)',
    fog: [0.55, 0.66, 0.82],
    update(t, dt) {
      for (const a of aurora) { a.pos[1] = 26 + Math.sin(t * 0.4 + a.phase) * 2; a.rot = [0, 0, 0.1 + Math.sin(t * 0.3 + a.phase) * 0.12]; a.alpha = 0.2 + 0.12 * Math.sin(t * 0.7 + a.phase); }
      for (const c of chairs) { c.pos[0] += dt * 2.2; if (c.pos[0] > 44) c.pos[0] -= 84; c.rot[2] = Math.sin(t * 1.5 + c.pos[0]) * 0.05; }
      if (Math.random() < dt) pick(lights).color = hex(pick([0xffc46b, 0xff7a2b, 0xffe9a8, ...NEON]));
      for (const s of snowmen) {
        s.body.rot = [0, Math.sin(t * 1.3 + s.phase) * 0.4, Math.sin(t * 2.6 + s.phase) * 0.12];
        s.body.pos[1] = Math.abs(Math.sin(t * 5.2 + s.phase)) * 0.25;
        for (const a of s.arms) a.rot = [Math.sin(t * 6 + s.phase + a.side) * 0.4, 0, a.side * (0.2 + Math.sin(t * 7 + s.phase * a.side) * 0.9)];
      }
      for (const p of penguins) {
        const k = t * 6 + p.phase;
        p.rot = [0, 0.2 + Math.sin(k * 0.25) * 0.6, Math.sin(k) * 0.25];
        p.pos[1] = Math.abs(Math.sin(k)) * 0.15;
        for (const f of p.flaps) f.rot = [0, 0, f.side * (0.4 + Math.abs(Math.sin(k * 1.5)) * 1.2)];
      }
      bear.rot[1] = Math.sin(t * 0.6) * 0.4;
      for (const a of bearArms) a.rot = [0, 0, a.side * (-0.6 - Math.abs(Math.sin(t * 3 + a.side)) * 1.6)];
      duck.pos = [1.6 + Math.sin(t * 0.5) * 0.8, 1.2 + Math.sin(t * 2) * 0.05, 0.6 + Math.cos(t * 0.4) * 0.6];
      duck.rot[1] = t * 0.4;
      steam -= dt;
      if (steam <= 0) {
        steam = 0.15;
        burst([POOL[0] + rand(-2.5, 2.5), 1.3, POOL[2] + rand(-1.5, 1.5)], 0xffffff, 1, { speed: 0.2, size: 0.6, life: 2, up: 0.8, glow: 0.5, gravity: -0.4 });
      }
      sledAngle += dt * 1.35;
      sled.pos = [CAR_CENTER[0] + Math.sin(sledAngle) * CAR_R, 0, CAR_CENTER[1] + Math.cos(sledAngle) * CAR_R];
      sled.rot[1] = sledAngle + Math.PI / 2 + 0.7;
      for (const f of pilot.flaps) f.rot = [0, 0, f.side * (2.4 + Math.sin(t * 9 + f.side) * 0.4)];
      spray -= dt;
      if (spray <= 0) {
        spray = 0.05;
        const back = sled.rot[1] + Math.PI;
        burst([sled.pos[0] + Math.sin(back) * 1.4, 0.3, sled.pos[2] + Math.cos(back) * 1.4], 0xffffff, 2, { speed: 1, size: 0.3, life: 0.9, up: 1.5, glow: 0.6 });
      }
      for (const f of flakes) {
        f.pos[1] -= f.v * dt;
        f.pos[0] += Math.sin(t + f.ph) * dt * 0.4;
        if (f.pos[1] < 0) { f.pos[1] = 16; f.pos[0] = rand(-16, 16); }
      }
    },
  };
}
