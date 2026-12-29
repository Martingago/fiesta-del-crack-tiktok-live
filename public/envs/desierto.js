// Escenario «Desierto»: atardecer con luna gigante, pirámide escalonada con láseres, jaimas,
// dromedarios bailando a dos patas con gafas de sol, cactus que saludan, un oasis con un cocodrilo
// hinchable con gorro de fiesta, bolas de matojo rodando y una momia haciendo trompos en quad.
export function build({ scene, N, group, hex, rand, pick, NEON, palm, ground, burst, POOL, CAR_CENTER, CAR_R }) {
  ground({ street: 0x8a6a45, walk: 0xa98559, lawn: 0xe2b46b });

  // ---------- dunas, luna y pirámide ----------
  for (const [x, z, w, h] of [[-30, -55, 40, 8], [24, -60, 46, 10], [-6, -75, 60, 12], [40, -45, 30, 6], [-44, -40, 30, 6]]) {
    scene.add(N('sphere', 0xd9a25a, x, -h * 0.25, z, w, h, w * 0.45));
  }
  scene.add(N('sphere', 0xfff1c4, -16, 30, -90, 16, 16, 2, { glow: 1 }));
  const pyramid = group(4, 0, -48);
  for (let i = 0; i < 8; i++) {
    const w = 30 - i * 3.6;
    pyramid.add(N('box', i % 2 ? 0xc99a55 : 0xd4a865, 0, i * 2.1 + 1.05, 0, w, 2.1, w));
  }
  pyramid.add(N('box', 0x22e5ff, 0, 17.5, 0, 1.4, 0.6, 1.4, { glow: 1 }));
  scene.add(pyramid);
  const pyrLasers = [0x22e5ff, 0xff2bd6, 0x7dff6b].map((c, i) => {
    const l = group(4, 17.6, -48);
    l.add(N('box', c, 0, 15, 0, 0.12, 30, 0.12, { glow: 1, alpha: 0.6 }));
    l.phase = i * 2.1;
    scene.add(l);
    return l;
  });

  // ---------- jaimas al fondo, con neones ----------
  for (const [x, c] of [[-8.5, 0xff2bd6], [8.5, 0x22e5ff]]) {
    const tent = group(x, 0, -29.5);
    tent.add(N('cyl', 0xe9dcc0, 0, 1.6, 0, 8, 3.2, 4.6), N('cone', 0xc0392b, 0, 4.4, 0, 9, 2.6, 5.2), N('cone', 0xf2e6c9, 0, 4.42, 0, 4.5, 2.7, 2.6),
      N('box', 0x2a1a12, 0, 1.3, 2.3, 2.2, 2.6, 0.05), N('box', c, 0, 3.4, 2.35, 3.2, 0.4, 0.06, { glow: 1 }));
    scene.add(tent);
  }

  // ---------- cactus con gafas de sol que saludan ----------
  const cacti = [[-10.5, -6, 4.5], [10.5, -7, 5], [-12, -20, 5.5], [12, -22, 5.5], [-7.5, -25.5, 4.5], [7.5, -25.5, 4.5], [-4.2, -26.3, 3.8]].map(([x, z, h], i) => {
    const g = group(x, 0, z);
    g.add(N('cyl', 0x2e8b3e, 0, h / 2, 0, 1, h, 1), N('sphere', 0x2e8b3e, 0, h, 0, 1, 1, 1), N('box', 0x111111, 0, h - 0.5, 0.45, 0.9, 0.22, 0.12),
      N('sphere', 0xff5fa8, 0.2, h + 0.5, 0.1, 0.4, 0.4, 0.4));
    const arms = [-1, 1].map((s) => {
      const a = group(s * 0.45, h * 0.45, 0);
      a.add(N('cyl', 0x2e8b3e, s * 0.45, 0, 0, 0.6, 0.6, 0.6, { rot: [0, 0, 1.57] }), N('cyl', 0x2e8b3e, s * 0.75, 0.6, 0, 0.6, 1.4, 0.6), N('sphere', 0x2e8b3e, s * 0.75, 1.3, 0, 0.6, 0.6, 0.6));
      a.side = s;
      g.add(a);
      return a;
    });
    g.arms = arms;
    g.phase = i * 1.3;
    scene.add(g);
    return g;
  });

  // ---------- dromedarios bailando a dos patas ----------
  const camels = [[-9.4, -17.2, 0], [8.2, -18.9, 2], [11.2, -3.4, 4]].map(([x, z, ph]) => {
    const g = group(x, 0, z);
    g.scale = [1.15, 1.15, 1.15];
    const body = group(0, 0, 0);
    const legs = [-1, 1].map((s) => { const l = group(s * 0.4, 1.6, 0); l.add(N('box', 0xc99a55, 0, -0.8, 0, 0.3, 1.6, 0.3)); l.side = s; return l; });
    const arms = [-1, 1].map((s) => { const a = group(s * 0.75, 3, 0.2); a.add(N('box', 0xc99a55, 0, 0.6, 0, 0.28, 1.3, 0.28)); a.side = s; return a; });
    const neck = group(0, 3.6, 0.3);
    neck.add(N('cyl', 0xc99a55, 0, 0.6, 0.2, 0.45, 1.3, 0.45, { rot: [0.3, 0, 0] }), N('sphere', 0xc99a55, 0, 1.35, 0.55, 0.7, 0.6, 1.1),
      N('box', 0x111111, 0, 1.5, 0.75, 0.8, 0.18, 0.1), N('sphere', 0xc99a55, -0.25, 1.75, 0.35, 0.18, 0.3, 0.15), N('sphere', 0xc99a55, 0.25, 1.75, 0.35, 0.18, 0.3, 0.15),
      N('sphere', 0x8a5a36, 0, 1.25, 1.08, 0.3, 0.2, 0.12));
    body.add(N('sphere', 0xd4a865, 0, 2.6, 0, 1.5, 2.3, 1.2), N('sphere', 0xc99a55, 0, 2.9, -0.6, 1, 1.1, 0.9), N('sphere', 0xf2e6c9, 0, 2.3, 0.45, 0.9, 1.3, 0.4),
      N('box', pick(NEON), 0, 3.3, 0, 1.3, 0.25, 1.1, { glow: 0.6 }), ...legs, ...arms, neck);
    g.add(body);
    Object.assign(g, { body, legs, arms, neck, phase: ph });
    g.rot[1] = x < 0 ? 0.5 : -0.5;
    scene.add(g);
    return g;
  });

  // ---------- oasis con cocodrilo hinchable ----------
  const oasis = group(...POOL);
  oasis.add(N('cyl', 0xcfae6f, 0, 0.1, 0, 8.4, 0.2, 5.2), N('cyl', 0x2fb8c9, 0, 0.16, 0, 7.4, 0.22, 4.3, { glow: 0.5 }));
  const croc = group(0, 0.4, 0);
  croc.add(N('sphere', 0x3fa34d, 0, 0, 0, 3, 0.7, 1.1), N('box', 0x3fa34d, 1.8, 0.05, 0, 1.4, 0.4, 0.7), N('box', 0xffffff, 1.9, 0.25, 0, 1.2, 0.08, 0.6),
    N('sphere', 0x3fa34d, 0.9, 0.45, 0.25, 0.3, 0.35, 0.3), N('sphere', 0x3fa34d, 0.9, 0.45, -0.25, 0.3, 0.35, 0.3), N('sphere', 0x111111, 1, 0.55, 0.3, 0.12, 0.14, 0.12),
    N('sphere', 0x111111, 1, 0.55, -0.3, 0.12, 0.14, 0.12), N('cone', 0x3fa34d, -1.9, 0, 0, 0.5, 1.4, 0.5, { rot: [0, 0, 1.57] }), N('cone', 0xff2bd6, 0.75, 0.95, 0, 0.45, 0.7, 0.45));
  oasis.add(croc);
  scene.add(oasis);
  palm(POOL[0] - 4.3, POOL[2] - 1.8, 5, 0.1);

  // ---------- bolas de matojo rodando ----------
  const weeds = [0, 1, 2].map((i) => {
    const w = group(-16 + i * 11, 0.7, -3 - i * 9);
    w.add(N('sphere', 0x9b7a4a, 0, 0, 0, 1.4, 1.4, 1.4, { alpha: 0.85 }), N('sphere', 0x7a5a32, 0.2, 0.1, 0, 1, 1, 1));
    w.v = 3 + i;
    scene.add(w);
    return w;
  });

  // ---------- momia en quad haciendo trompos ----------
  scene.add(N('cyl', 0xb98d55, CAR_CENTER[0], 0.015, CAR_CENTER[1], 9.8, 0.03, 9.8));
  const quad = group();
  const wheels = [];
  quad.add(N('box', 0xffd21f, 0, 0.75, 0, 1.4, 0.5, 2.2), N('box', 0x222222, 0, 1.05, -0.3, 0.9, 0.3, 1), N('box', 0xffd21f, 0, 0.9, 1, 1.6, 0.2, 0.6),
    N('box', 0x333333, 0, 1.45, 0.75, 1.2, 0.08, 0.08), N('sphere', 0xfff6c8, 0, 0.8, 1.15, 0.5, 0.25, 0.1, { glow: 1 }));
  for (const [x, z] of [[-0.85, 0.75], [0.85, 0.75], [-0.85, -0.8], [0.85, -0.8]]) {
    const w = N('cyl', 0x111111, x, 0.4, z, 0.8, 0.4, 0.8, { rot: [0, 0, Math.PI / 2] });
    wheels.push(w);
    quad.add(w);
  }
  const mummy = group(0, 1.1, -0.2);
  const mArms = [-1, 1].map((s) => { const a = group(s * 0.3, 0.7, 0); a.add(N('box', 0xefe6cf, 0, 0.35, 0, 0.16, 0.7, 0.16)); a.side = s; return a; });
  mummy.add(N('cyl', 0xefe6cf, 0, 0.45, 0, 0.55, 0.8, 0.4), N('sphere', 0xefe6cf, 0, 1.1, 0, 0.5, 0.55, 0.5), N('box', 0xd9cdb0, 0, 0.3, 0.21, 0.56, 0.06, 0.02),
    N('box', 0xd9cdb0, 0, 0.6, 0.21, 0.56, 0.06, 0.02), N('box', 0xd9cdb0, 0, 1.2, 0.25, 0.5, 0.06, 0.02), N('box', 0x111111, 0, 1.08, 0.24, 0.42, 0.1, 0.04),
    N('box', 0xd9cdb0, 0.35, 0.9, -0.3, 0.1, 0.06, 0.9, { rot: [0.6, 0, 0] }), ...mArms);
  quad.add(mummy);
  scene.add(quad);
  let quadAngle = 0, dust = 0;

  return {
    sky: 'linear-gradient(#0d0420 0%, #3b1a4a 30%, #9a3a4a 44%, #e8784a 52%, #ffb35c 56%, #3a2020 63%)',
    fog: [0.72, 0.45, 0.32],
    update(t, dt) {
      for (const l of pyrLasers) l.rot = [Math.sin(t * 0.7 + l.phase) * 0.7, 0, Math.cos(t * 0.5 + l.phase) * 0.7];
      for (const c of cacti) for (const a of c.arms) a.rot = [0, 0, a.side * (Math.sin(t * 3 + c.phase + a.side) * 0.5)];
      for (const c of camels) {
        const k = t * 5 + c.phase;
        c.body.rot = [0, Math.sin(k * 0.3) * 0.5, Math.sin(k * 0.5) * 0.18];
        c.body.pos[1] = Math.abs(Math.sin(k)) * 0.3;
        for (const l of c.legs) l.rot = [Math.sin(k + (l.side > 0 ? Math.PI : 0)) * 0.35, 0, 0];
        for (const a of c.arms) a.rot = [Math.sin(k * 0.5 + a.side) * 0.6, 0, a.side * (-0.4 - Math.abs(Math.sin(k * 0.75 + a.side)) * 1.8)];
        c.neck.rot = [Math.sin(k) * 0.25, 0, Math.sin(k * 0.5) * 0.3];
      }
      croc.pos = [Math.sin(t * 0.25) * 1.6, 0.4 + Math.sin(t * 1.5) * 0.06, Math.sin(t * 0.31) * 0.7];
      croc.rot = [Math.sin(t * 1.2) * 0.05, t * 0.18, 0];
      for (const w of weeds) {
        w.pos[0] += w.v * dt;
        w.rot[2] -= w.v * dt / 0.7;
        w.pos[1] = 0.7 + Math.abs(Math.sin(t * 4 + w.v)) * 0.5;
        if (w.pos[0] > 18) w.pos[0] = -18;
      }
      quadAngle += dt * 1.3;
      quad.pos = [CAR_CENTER[0] + Math.sin(quadAngle) * CAR_R, 0, CAR_CENTER[1] + Math.cos(quadAngle) * CAR_R];
      quad.rot[1] = quadAngle + Math.PI / 2 + 0.8;
      for (const w of wheels) w.rot[1] = t * 20;
      for (const a of mArms) a.rot = [0, 0, a.side * (2.5 + Math.sin(t * 8 + a.side) * 0.4)];
      dust -= dt;
      if (dust <= 0) {
        dust = 0.05;
        const back = quad.rot[1] + Math.PI;
        burst([quad.pos[0] + Math.sin(back) * 1.2, 0.3, quad.pos[2] + Math.cos(back) * 1.2], 0xd9b27a, 1, { speed: 0.5, size: 0.6, life: 1.6, up: 0.9, glow: 0.3, gravity: -0.3 });
      }
    },
  };
}
