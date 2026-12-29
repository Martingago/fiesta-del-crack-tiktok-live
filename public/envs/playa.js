// Escenario «Playa»: atardecer, mar con delfines saltando, chiringuito y torre de socorrista,
// laguna con una sirena saludando y un flamenco hinchable, sombrillas, y un cangrejo gigante
// haciendo trompos de lado (como buen cangrejo).
export function build({ scene, N, group, hex, rand, pick, NEON, palm, tubeMan, animateTubes, ground, burst, POOL, CAR_CENTER, CAR_R }) {
  ground({ street: 0x8c6a45, walk: 0xb08458, lawn: 0xe9cf8f });
  // tablones del paseo marítimo
  for (let x = -29; x <= 29; x += 1.6) scene.add(N('box', 0x6f5236, x, 0.005, 6, 0.08, 0.02, 16));

  // ---------- mar, olas y sol ----------
  scene.add(N('box', 0x1f8fd0, 0, -0.04, -58, 150, 0.1, 60, { glow: 0.75 }));
  const waves = [-27.6, -31, -36, -44, -54].map((z, i) => {
    const w = N('box', 0xffffff, 0, 0.03, z, 150, 0.02, 0.5 + i * 0.25, { glow: 0.8, alpha: 0.55 });
    w.base = z;
    w.phase = i * 1.3;
    scene.add(w);
    return w;
  });
  scene.add(N('sphere', 0xff8a3d, 6, 4, -88, 26, 26, 4, { glow: 1 }), N('box', 0xffb46b, 6, 0.02, -60, 5, 0.02, 40, { glow: 1, alpha: 0.35 }));

  // ---------- chiringuito y torre de socorrista (al fondo) ----------
  const bar = group(-7, 0, -29.5);
  bar.add(N('box', 0x9b6b43, 0, 1.3, 0, 8, 2.6, 2.4), N('box', 0xe0c08a, 0, 2.65, 0.9, 8.4, 0.12, 1),
    N('cone', 0xd8b35a, 0, 4.6, 0, 10.5, 2.4, 5.5), N('box', 0xff2bd6, 0, 3.35, 1.3, 4, 0.6, 0.1, { glow: 1 }));
  for (const x of [-3.6, 3.6]) bar.add(N('cyl', 0x7a5636, x, 1.8, 1.1, 0.25, 3.6, 0.25));
  for (let i = 0; i < 6; i++) bar.add(N('cyl', pick([0xff5fa8, 0x22e5ff, 0xffe14d, 0x7dff6b]), -2.5 + i, 2.95, 0.7, 0.22, 0.45, 0.22, { glow: 0.5 }));
  scene.add(bar);
  const tower = group(7.5, 0, -29.5);
  for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) tower.add(N('cyl', 0xf2efe6, x, 2.2, z, 0.2, 4.4, 0.2));
  tower.add(N('box', 0xd8132f, 0, 5.2, 0, 2.6, 1.8, 2.4), N('box', 0xffffff, 0, 5.2, 1.21, 2.6, 0.5, 0.02), N('cone', 0xd8132f, 0, 6.6, 0, 3.4, 1.1, 3.2),
    N('box', 0x8c6a45, 0.6, 2.2, 1.6, 0.7, 4.6, 0.12, { rot: [0.35, 0, 0] }), N('box', 0xffe14d, 0, 7.6, 0, 0.06, 1.2, 0.06), N('box', 0xff2020, 0.35, 7.95, 0, 0.7, 0.45, 0.04));
  scene.add(tower);

  // palmeras, tablas de surf clavadas y sombrillas
  palm(-10.5, -6); palm(10.5, -7, 6.5, -0.12); palm(-12, -20, 7); palm(12, -22, 7, -0.1); palm(-7.5, -25.5, 6); palm(7.5, -25.5, 6, -0.1);
  for (const [x, z, c, r] of [[-11.8, -13, 0xff5fa8, 0.15], [-12.6, -12.2, 0x22e5ff, -0.1], [12.8, -12.5, 0xffe14d, 0.12], [-4.2, -26.3, 0xff7a2b, 0]]) {
    scene.add(N('sphere', c, x, 1.7, z, 0.9, 3.6, 0.25, { rot: [0, 0.4, r] }), N('box', 0xffffff, x, 1.7, z + 0.13, 0.12, 3, 0.02, { rot: [0, 0.4, r] }));
  }
  for (const [x, z, c] of [[-11.5, -2.5, 0xff2bd6], [11.5, -3, 0x22e5ff], [-13, -9, 0xffe14d], [13, -18, 0x7dff6b]]) {
    scene.add(N('cyl', 0xffffff, x, 1.4, z, 0.1, 2.8, 0.1), N('cone', c, x, 3, z, 3.2, 0.9, 3.2), N('box', c, x + 0.9, 0.03, z + 0.4, 1, 0.03, 2, { rot: [0, 0.3, 0] }));
  }
  const tubes = [tubeMan(-10, -15.5, 0xff3b3b, 1.05), tubeMan(10.5, -16.5, 0xffd21f, 1.15)]; // socorristas hinchables

  // ---------- laguna con sirena y flamenco hinchable ----------
  const lagoon = group(...POOL);
  lagoon.add(N('cyl', 0xd8c08a, 0, 0.1, 0, 8.2, 0.2, 5.2), N('cyl', 0x2ad4ff, 0, 0.16, 0, 7.4, 0.22, 4.4, { glow: 0.55 }), N('sphere', 0x8d8a86, -2.4, 0.4, -0.6, 2.2, 1.3, 1.6));
  const mermaid = group(-2.4, 1, -0.6);
  mermaid.scale = [1.6, 1.6, 1.6];
  const tail = group(0.1, 0.1, 0.3);
  tail.add(N('cone', 0x1fbfa0, 0, -0.1, 0.4, 0.55, 1.6, 0.5, { rot: [1.5, 0, 0] }), N('cone', 0x23e0b8, 0, -0.15, 1.3, 0.9, 0.5, 0.2, { rot: [1.5, 0, 0] }));
  const wave = group(0.3, 1.15, 0);
  wave.add(N('box', 0xf2c9a0, 0, 0.3, 0, 0.12, 0.6, 0.12));
  mermaid.add(tail, N('cyl', 0x8a3fd0, 0, 0.55, 0, 0.5, 0.35, 0.35), N('cyl', 0xf2c9a0, 0, 0.9, 0, 0.42, 0.4, 0.32), N('sphere', 0xf2c9a0, 0, 1.45, 0, 0.5, 0.5, 0.5),
    N('sphere', 0xd8342a, 0, 1.52, -0.12, 0.62, 0.6, 0.55), N('box', 0xd8342a, 0, 1.1, -0.22, 0.55, 0.9, 0.2), N('box', 0x111111, 0, 1.47, 0.24, 0.4, 0.08, 0.04), wave);
  lagoon.add(mermaid);
  const flamingo = group(1.5, 0.3, 0.4);
  flamingo.add(N('sphere', 0xff6fae, 0, 0.35, 0, 1.4, 0.7, 0.8), N('cyl', 0xff6fae, 0.55, 1, 0, 0.2, 1.2, 0.2, { rot: [0, 0, -0.2] }), N('sphere', 0xff6fae, 0.65, 1.65, 0, 0.36, 0.36, 0.36),
    N('cone', 0x222222, 0.92, 1.6, 0, 0.16, 0.35, 0.16, { rot: [0, 0, -1.9] }));
  lagoon.add(flamingo);
  scene.add(lagoon);

  // ---------- delfines saltando en el mar ----------
  const dolphins = [[-10, -32, 0], [1, -35, 0.8], [10.5, -31.5, 1.6]].map(([x, z, phase]) => {
    const d = group(x, -2, z);
    d.scale = [1.5, 1.5, 1.5];
    d.add(N('sphere', 0x6b8fb3, 0, 0, 0, 0.9, 0.9, 2.6), N('sphere', 0xd9e6f2, 0, -0.25, 0.1, 0.7, 0.5, 2.2), N('cone', 0x6b8fb3, 0, 0.1, 1.45, 0.3, 0.6, 0.3, { rot: [1.57, 0, 0] }),
      N('cone', 0x5b7fa3, 0, 0.6, -0.2, 0.15, 0.7, 0.5, { rot: [-0.4, 0, 0] }), N('box', 0x5b7fa3, 0, 0, -1.45, 1.3, 0.1, 0.45), N('sphere', 0x111111, 0.3, 0.2, 0.8, 0.1, 0.1, 0.1), N('sphere', 0x111111, -0.3, 0.2, 0.8, 0.1, 0.1, 0.1));
    d.phase = phase;
    d.x0 = x;
    d.wasUp = false;
    scene.add(d);
    return d;
  });

  // ---------- cangrejo gigante haciendo trompos (de lado, claro) ----------
  scene.add(N('cyl', 0xcfae6f, CAR_CENTER[0], 0.015, CAR_CENTER[1], 9.8, 0.03, 9.8));
  const crab = group();
  const legs = [];
  crab.add(N('sphere', 0xe2402c, 0, 0.9, 0, 2.6, 1, 1.8), N('cyl', 0xe2402c, -0.4, 1.4, 0.6, 0.12, 0.7, 0.12), N('cyl', 0xe2402c, 0.4, 1.4, 0.6, 0.12, 0.7, 0.12),
    N('sphere', 0xffffff, -0.4, 1.85, 0.6, 0.32, 0.32, 0.32), N('sphere', 0xffffff, 0.4, 1.85, 0.6, 0.32, 0.32, 0.32),
    N('sphere', 0x111111, -0.4, 1.88, 0.75, 0.14, 0.14, 0.14), N('sphere', 0x111111, 0.4, 1.88, 0.75, 0.14, 0.14, 0.14));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const leg = group(s * 1.1, 0.8, -0.5 + i * 0.5);
      leg.add(N('box', 0xc9321f, s * 0.45, -0.35, 0, 0.9, 0.14, 0.14, { rot: [0, 0, s * -0.7] }));
      leg.side = s;
      leg.i = i;
      legs.push(leg);
      crab.add(leg);
    }
  }
  const claws = [-1, 1].map((s) => {
    const c = group(s * 1, 1.2, 0.8);
    c.add(N('cyl', 0xe2402c, 0, 0.4, 0, 0.2, 0.8, 0.2), N('sphere', 0xe2402c, 0, 1, 0, 0.75, 0.6, 0.5), N('box', 0xc9321f, 0, 1.35, 0.15, 0.25, 0.5, 0.15));
    c.side = s;
    crab.add(c);
    return c;
  });
  // un turista subido encima, con gafas, encantado
  const rider = group(0, 1.4, -0.2);
  const riderArms = [-1, 1].map((s) => { const a = group(s * 0.2, 0.55, 0); a.add(N('box', 0xf2c9a0, 0, 0.28, 0, 0.1, 0.55, 0.1)); a.side = s; return a; });
  rider.add(N('cyl', 0x22e5ff, 0, 0.35, 0, 0.4, 0.55, 0.3), N('sphere', 0xf2c9a0, 0, 0.85, 0, 0.38, 0.38, 0.38), N('cone', 0xf2efe6, 0, 1.12, 0, 0.7, 0.25, 0.7),
    N('box', 0x111111, 0, 0.88, 0.18, 0.32, 0.07, 0.04), ...riderArms);
  crab.add(rider);
  scene.add(crab);
  let crabAngle = 0, dust = 0;

  return {
    sky: 'linear-gradient(#1b0b3a 0%, #5a1d6b 26%, #d1456a 42%, #ff8a4c 50%, #ffc070 55%, #2a1830 62%)',
    fog: [0.78, 0.45, 0.42],
    update(t, dt) {
      waves.forEach((w) => { w.pos[2] = w.base + Math.sin(t * 0.7 + w.phase) * 0.6; w.alpha = 0.35 + 0.25 * Math.sin(t * 1.1 + w.phase); });
      // delfines: saltan en arco cada pocos segundos y salpican al caer
      for (const d of dolphins) {
        const k = ((t * 0.32 + d.phase) % 2.2);
        const up = k < 1;
        d.pos[0] = d.x0 + (up ? (k - 0.5) * 5 : 2.5);
        d.pos[1] = up ? -1.5 + Math.sin(k * Math.PI) * 6 : -4;
        d.rot = [up ? Math.cos(k * Math.PI) * 0.9 : 0, Math.PI / 2, 0];
        if (d.wasUp && !up) burst([d.pos[0], 0.4, d.pos[2]], 0xffffff, 10, { speed: 1.6, size: 0.35, glow: 0.6, life: 0.9 });
        d.wasUp = up;
      }
      tail.rot = [Math.sin(t * 2.2) * 0.25, 0, 0];
      wave.rot = [0, 0, -2.4 + Math.sin(t * 6) * 0.5];
      mermaid.rot[1] = Math.sin(t * 0.5) * 0.3;
      flamingo.pos = [1.5 + Math.sin(t * 0.3) * 1.2, 0.3 + Math.sin(t * 1.7) * 0.05, 0.4 + Math.sin(t * 0.37) * 0.6];
      flamingo.rot[1] = t * 0.25;
      animateTubes(tubes, t);
      // cangrejo: gira alrededor del círculo andando de lado
      crabAngle += dt * 1.1;
      crab.pos = [CAR_CENTER[0] + Math.sin(crabAngle) * CAR_R, Math.abs(Math.sin(t * 10)) * 0.12, CAR_CENTER[1] + Math.cos(crabAngle) * CAR_R];
      crab.rot[1] = crabAngle;
      for (const l of legs) l.rot = [0, Math.sin(t * 14 + l.i * 2 + l.side) * 0.5, 0];
      for (const c of claws) c.rot = [0, 0, c.side * (-0.5 + Math.sin(t * 5 + c.side) * 0.5)];
      for (const a of riderArms) a.rot = [0, 0, a.side * (2.6 + Math.sin(t * 9 + a.side) * 0.35)];
      dust -= dt;
      if (dust <= 0) {
        dust = 0.08;
        burst([crab.pos[0], 0.3, crab.pos[2]], 0xe9d29f, 1, { speed: 0.5, size: 0.45, life: 1.2, up: 0.7, glow: 0.3, gravity: -0.2 });
      }
    },
  };
}
