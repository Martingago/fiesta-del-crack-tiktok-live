// Escenario «Rave underground»: nave industrial con grafitis, un túnel de metro por el que pasa
// el tren cada poco, bola de discoteca gigante, láseres por todas partes, torres de altavoces,
// una piscina de bolas con un patito de goma gigante con gafas, hinchables de neón y un raver
// haciendo trompos dentro de un carrito de supermercado.
export function build({ scene, N, group, hex, rand, pick, NEON, tubeMan, animateTubes, ground, burst, makePerson, animatePerson, POOL, CAR_CENTER, CAR_R }) {
  ground({ street: 0x18181d, walk: 0x26262e, lawn: 0x202026 });
  // charcos que reflejan neón en la calle
  const puddles = [[-6, 5], [4, 8], [9, 4], [-10, 9]].map(([x, z]) => { const p = N('cyl', 0x22e5ff, x, 0.01, z, rand(2, 3.5), 0.01, rand(1.2, 2), { glow: 0.7, alpha: 0.35 }); scene.add(p); return p; });

  // ---------- pared de la nave con grafitis y el túnel del metro ----------
  const wall = group(0, 0, -29.5);
  for (const [x, w] of [[-10.5, 13], [10.5, 13]]) wall.add(N('box', 0x2c2a33, x, 8, 0, w, 16, 2));
  wall.add(N('box', 0x2c2a33, 0, 13, 0, 8.2, 6, 2), N('box', 0x0a0a0e, 0, 4.9, -3.5, 8, 9.8, 1), N('box', 0xffe14d, -4.05, 5, 1.01, 0.12, 10, 0.05, { glow: 1 }), N('box', 0xffe14d, 4.05, 5, 1.01, 0.12, 10, 0.05, { glow: 1 }));
  const tags = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? -1 : 1;
    const g = N('box', pick(NEON), side * rand(4.8, 16), rand(1, 12), 1.02, rand(1.2, 3.5), rand(0.4, 1.6), 0.05, { glow: 0.85, rot: [0, 0, rand(-0.6, 0.6)] });
    tags.push(g);
    wall.add(g);
  }
  for (let x = -16; x <= 16; x += 4) wall.add(N('cyl', 0x55525e, x, 15.2, 1.4, 0.3, 0.3, 3, { rot: [1.57, 0, 0] }), N('sphere', 0xfff3c4, x, 14.6, 2.6, 0.5, 0.3, 0.5, { glow: 1 }));
  scene.add(wall);
  // tren de metro: pasa por el túnel de vez en cuando
  const train = group(-60, 0, -33.5);
  for (let i = 0; i < 4; i++) {
    const car = group(i * 9.2, 0, 0);
    car.add(N('box', 0xb8bcc6, 0, 2.6, 0, 9, 4.2, 3.2), N('box', 0xd8342a, 0, 1.3, 1.61, 9, 0.4, 0.02));
    for (let w = -3.4; w <= 3.4; w += 1.7) car.add(N('box', 0xfff3b0, w, 3.1, 1.61, 1.2, 1.2, 0.02, { glow: 1 }));
    train.add(car);
  }
  scene.add(train);
  let trainX = -60;

  // ---------- bola de discoteca gigante sobre la pista ----------
  const ball = group(0, 10.5, -22.5);
  ball.add(N('sphere', 0xc8ccd8, 0, 0, 0, 3.2, 3.2, 3.2), N('cyl', 0x55525e, 0, 3.5, 0, 0.08, 5, 0.08));
  const facets = [];
  for (let i = 0; i < 40; i++) {
    const a = rand(0, Math.PI * 2), b = rand(-1.3, 1.3);
    const f = N('box', 0xffffff, Math.cos(a) * Math.cos(b) * 1.6, Math.sin(b) * 1.6, Math.sin(a) * Math.cos(b) * 1.6, 0.3, 0.3, 0.3, { glow: 1 });
    facets.push(f);
    ball.add(f);
  }
  const rays = [0, 1, 2, 3, 4, 5].map((i) => {
    const r = group(0, 0, 0);
    r.add(N('box', pick(NEON), 0, -6, 0, 0.1, 12, 0.1, { glow: 1, alpha: 0.4 }));
    r.phase = i;
    ball.add(r);
    return r;
  });
  scene.add(ball);

  // ---------- láseres desde lo alto de la pared ----------
  const lasers = [];
  for (const [x, c] of [[-12, 0x7dff6b], [-6, 0xff2bd6], [6, 0x22e5ff], [12, 0x7dff6b]]) {
    const l = group(x, 14, -28);
    l.add(N('box', c, 0, 0, 14, 0.08, 0.08, 28, { glow: 1, alpha: 0.55 }));
    l.phase = x;
    scene.add(l);
    lasers.push(l);
  }

  // ---------- torres de altavoces y hinchables de neón ----------
  const stacks = [[-12, -20], [12, -22], [-7.5, -25.5], [7.5, -25.5], [-11.5, -5]].map(([x, z]) => {
    const g = group(x, 0, z);
    for (let i = 0; i < 3; i++) g.add(N('box', 0x111116, 0, 0.9 + i * 1.8, 0, 2, 1.7, 1.6), N('cyl', 0x2a2a33, 0, 0.9 + i * 1.8, 0.81, 1.2, 0.05, 1.2, { rot: [1.57, 0, 0] }));
    const glow = N('box', pick(NEON), 0, 5.55, 0, 2.1, 0.12, 1.7, { glow: 1 });
    g.add(glow);
    g.glow = glow;
    scene.add(g);
    return g;
  });
  const tubes = [tubeMan(-10, -14, 0xff2bd6, 1.1), tubeMan(10.5, -16.5, 0x7dff6b, 1.2), tubeMan(-4.2, -26.3, 0x22e5ff, 0.9), tubeMan(12.5, -8, 0xffe14d, 1)];

  // ---------- piscina de bolas con patito gigante ----------
  const pit = group(...POOL);
  pit.add(N('box', 0x3a3358, 0, 0.45, 0, 7.6, 0.9, 4.6), N('box', 0x16141c, 0, 0.5, 0, 7, 0.9, 4));
  for (let i = 0; i < 70; i++) pit.add(N('sphere', pick(NEON), rand(-3.2, 3.2), rand(0.95, 1.15), rand(-1.7, 1.7), 0.5, 0.5, 0.5, { glow: 0.4 }));
  const duck = group(0.5, 1.2, 0);
  duck.add(N('sphere', 0xffe14d, 0, 0.6, 0, 2.6, 1.8, 2), N('sphere', 0xffe14d, 0.9, 1.9, 0, 1.4, 1.4, 1.4), N('cone', 0xff7a2b, 1.75, 1.85, 0, 0.45, 0.8, 0.4, { rot: [0, 0, -1.57] }),
    N('box', 0x111111, 1.45, 2.1, 0, 0.12, 0.3, 1.1), N('box', 0xff2bd6, 1.5, 2.1, 0, 0.06, 0.1, 0.5, { glow: 1 }), N('cone', 0xffe14d, -1.3, 1, 0, 0.6, 0.8, 0.6, { rot: [0, 0, 1.2] }));
  pit.add(duck);
  scene.add(pit);

  // ---------- raver en un carrito de supermercado haciendo trompos ----------
  scene.add(N('cyl', 0x2a2a33, CAR_CENTER[0], 0.015, CAR_CENTER[1], 9.8, 0.03, 9.8), N('cyl', 0xff2bd6, CAR_CENTER[0], 0.02, CAR_CENTER[1], 10, 0.01, 10, { glow: 1, alpha: 0.25 }));
  const cart = group();
  const wheels = [];
  cart.add(N('box', 0xc0c4cc, 0, 1, 0, 1.5, 0.08, 2.2), N('box', 0xc0c4cc, -0.75, 1.5, 0, 0.06, 1, 2.2, { alpha: 0.7 }), N('box', 0xc0c4cc, 0.75, 1.5, 0, 0.06, 1, 2.2, { alpha: 0.7 }),
    N('box', 0xc0c4cc, 0, 1.5, 1.1, 1.5, 1, 0.06, { alpha: 0.7 }), N('box', 0xc0c4cc, 0, 1.5, -1.1, 1.5, 1, 0.06, { alpha: 0.7 }), N('box', 0xd8342a, 0, 2.2, -1.35, 1.6, 0.14, 0.14),
    N('box', 0x888888, -0.6, 0.5, 0.8, 0.06, 0.9, 0.06), N('box', 0x888888, 0.6, 0.5, 0.8, 0.06, 0.9, 0.06), N('box', 0x888888, -0.6, 0.5, -0.8, 0.06, 0.9, 0.06), N('box', 0x888888, 0.6, 0.5, -0.8, 0.06, 0.9, 0.06));
  for (const [x, z] of [[-0.6, 0.8], [0.6, 0.8], [-0.6, -0.8], [0.6, -0.8]]) {
    const w = N('cyl', 0x111111, x, 0.12, z, 0.25, 0.12, 0.25, { rot: [0, 0, 1.57] });
    wheels.push(w);
    cart.add(w);
  }
  const raver = makePerson(77, { shirt: 0x7dff6b });
  raver.root.pos = [0, 0.95, 0];
  raver.root.scale = [0.85, 0.85, 0.85];
  raver.dancing = true;
  raver.dance = 0;
  raver.tempo = 9;
  for (const a of raver.arms) a.add(N('box', pick([0xff2bd6, 0x22e5ff]), 0, -0.7, 0, 0.1, 0.5, 0.1, { glow: 1 }));
  cart.add(raver.root);
  scene.add(cart);
  let cartAngle = 0, sparks = 0;

  return {
    sky: 'linear-gradient(#000 0%, #07060c 35%, #140a22 55%, #0a0710 65%)',
    fog: [0.1, 0.05, 0.16],
    update(t, dt, { police }) {
      if (Math.random() < dt * 4) pick(tags).color = hex(pick(NEON));
      for (const p of puddles) p.alpha = 0.25 + 0.15 * Math.sin(t * 3 + p.pos[0]);
      trainX += dt * 16;
      if (trainX > 60) trainX = -100; // vuelve a pasar al rato
      train.pos[0] = trainX;
      ball.rot[1] = t * 0.6;
      for (const f of facets) if (Math.random() < dt * 3) f.color = hex(pick([0xffffff, ...NEON]));
      for (const r of rays) r.rot = [Math.sin(t * 0.8 + r.phase) * 1.1, 0, Math.cos(t * 0.6 + r.phase * 1.7) * 1.1];
      for (const l of lasers) l.rot = [0.35 + Math.sin(t * 1.4 + l.phase) * 0.25, Math.sin(t * 0.9 + l.phase) * 0.7, 0];
      const beat = Math.abs(Math.sin(t * 4.2));
      for (const s of stacks) { s.scale = [1, 1 + beat * 0.04, 1]; s.glow.color = police ? [1, 0.1, 0.1] : hex(NEON[Math.floor(t * 2 + s.pos[0]) % NEON.length]); }
      animateTubes(tubes, t);
      duck.rot = [0, Math.sin(t * 0.7) * 0.6, Math.sin(t * 2) * 0.06];
      duck.pos[1] = 1.2 + Math.abs(Math.sin(t * 4.2)) * 0.15;
      cartAngle += dt * 1.5;
      cart.pos = [CAR_CENTER[0] + Math.sin(cartAngle) * CAR_R, 0, CAR_CENTER[1] + Math.cos(cartAngle) * CAR_R];
      cart.rot[1] = cartAngle + Math.PI / 2 + 0.9;
      for (const w of wheels) w.rot[1] = t * 25;
      animatePerson(raver, t);
      sparks -= dt;
      if (sparks <= 0) {
        sparks = 0.07;
        const back = cart.rot[1] + Math.PI;
        burst([cart.pos[0] + Math.sin(back) * 1.1, 0.2, cart.pos[2] + Math.cos(back) * 1.1], pick([0xffe14d, 0xff7a2b]), 2, { speed: 1.5, size: 0.12, life: 0.5, up: 1.2 });
      }
    },
  };
}
