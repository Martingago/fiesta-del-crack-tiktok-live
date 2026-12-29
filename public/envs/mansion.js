// Escenario «Mansión»: mansión americana, palmeras, piscina con tigre hinchable,
// hinchables gigantes y un coche descapotable haciendo trompos con dos chicas de fiesta.
export function build({ scene, N, group, hex, rand, pick, NEON, palm, tubeMan, animateTubes, ground, burst, CAR_CENTER, CAR_R }) {
  ground({ street: 0x2a2530, walk: 0x5b5566, lawn: 0x1f3a2a });

  // ---------- mansión ----------
  const house = group(0, 0, -29);
  house.add(N('box', 0xe9e2ef, 0, 3.6, 0, 26, 7.2, 6), N('box', 0x3a2f45, 0, 7.6, 0, 27, 0.8, 7));
  for (let x = -10; x <= 10; x += 4) house.add(N('cyl', 0xffffff, x, 3, 3.3, 0.6, 6, 0.6));
  const windows = [];
  for (const y of [1.8, 5]) {
    for (let x = -11; x <= 11; x += 2.2) {
      if (y < 3 && Math.abs(x) < 1.5) continue;
      const w = N('box', pick(NEON), x, y, 3.02, 1.3, 1.5, 0.05, { glow: 0.9 });
      windows.push(w);
      house.add(w);
    }
  }
  house.add(N('box', 0xffd98a, 0, 1.6, 3.03, 2.2, 3.2, 0.05, { glow: 1 })); // puerta abierta
  scene.add(house);

  // palmeras
  palm(-10.5, -6); palm(10.5, -7, 6.5, -0.12); palm(-12, -20, 7); palm(12, -22, 7, -0.1); palm(-7.5, -25.5, 6); palm(7.5, -25.5, 6, -0.1);

  // ---------- piscina con tigre flotante ----------
  const pool = group(-6, 0, -10.5);
  pool.add(N('box', 0xf4f1ea, 0, 0.12, 0, 7.6, 0.28, 4.6), N('box', 0x2ad4ff, 0, 0.16, 0, 7, 0.3, 4, { glow: 0.55 }));
  scene.add(pool);
  const tiger = group(0, 0.35, 0);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    tiger.add(N('sphere', k % 2 ? 0xff5fa8 : 0xffffff, Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, 0.5, 0.42, 0.5));
  }
  tiger.add(N('sphere', 0xf28c28, 0, 0.35, 0, 1.3, 0.7, 0.8), N('sphere', 0xf28c28, 0.75, 0.75, 0, 0.7, 0.65, 0.65),
    N('sphere', 0xfff1dd, 1.03, 0.68, 0, 0.3, 0.25, 0.35), N('sphere', 0x1a1a1a, 1.06, 0.92, 0.14, 0.08, 0.1, 0.08), N('sphere', 0x1a1a1a, 1.06, 0.92, -0.14, 0.08, 0.1, 0.08),
    N('sphere', 0xf28c28, 0.7, 1.08, 0.22, 0.2, 0.22, 0.12), N('sphere', 0xf28c28, 0.7, 1.08, -0.22, 0.2, 0.22, 0.12),
    N('box', 0x1a1a1a, -0.2, 0.62, 0, 0.1, 0.12, 0.7), N('box', 0x1a1a1a, 0.15, 0.64, 0, 0.1, 0.12, 0.72), N('box', 0x1a1a1a, -0.5, 0.55, 0, 0.1, 0.12, 0.62),
    N('cyl', 0xf28c28, -0.8, 0.7, 0, 0.1, 0.8, 0.1, { rot: [0, 0, 0.9] }));
  pool.add(tiger);

  // ---------- hinchables gigantes (tipo "tube man") ----------
  const tubes = [tubeMan(-10, -14, 0xff3b3b, 1.1), tubeMan(10.5, -16.5, 0xffd21f, 1.2), tubeMan(-4.2, -26.3, 0x22e5ff, 0.9), tubeMan(13.5, -10, 0xff7a2b, 1)];

  // ---------- coche derrapando con dos chicas de fiesta ----------
  scene.add(N('cyl', 0x34303a, 0, 0.015, -15, 9.8, 0.03, 9.8)); // rotonda del camino de entrada
  const car = group();
  const wheels = [];
  car.add(N('box', 0xd8132f, 0, 0.55, 0, 1.6, 0.5, 3.4), N('box', 0xd8132f, 0, 0.78, 1.1, 1.55, 0.2, 1.1), N('box', 0xb50f27, 0, 0.82, -1.25, 1.55, 0.25, 0.8),
    N('box', 0xbfe8ff, 0, 1.12, 0.45, 1.4, 0.45, 0.06, { rot: [-0.5, 0, 0], alpha: 0.5 }), N('box', 0x2a1f22, 0, 0.82, -0.35, 1.3, 0.12, 1.3),
    N('sphere', 0xfff6c8, -0.55, 0.6, 1.72, 0.3, 0.2, 0.08, { glow: 1 }), N('sphere', 0xfff6c8, 0.55, 0.6, 1.72, 0.3, 0.2, 0.08, { glow: 1 }),
    N('box', 0xff2020, -0.55, 0.62, -1.71, 0.35, 0.15, 0.05, { glow: 1 }), N('box', 0xff2020, 0.55, 0.62, -1.71, 0.35, 0.15, 0.05, { glow: 1 }));
  for (const [x, z] of [[-0.82, 1.1], [0.82, 1.1], [-0.82, -1.1], [0.82, -1.1]]) {
    const w = N('cyl', 0x111111, x, 0.35, z, 0.7, 0.3, 0.7, { rot: [0, 0, Math.PI / 2] });
    wheels.push(w);
    car.add(w);
  }
  const riders = [[-0.35, 0xff5fa8, 0xf2d16b], [0.35, 0xffd21f, 0x2a1d18]].map(([x, top, hair]) => {
    const r = group(x, 0.85, -0.35);
    const arms = [-1, 1].map((s) => {
      const a = group(s * 0.17, 0.55, 0);
      a.add(N('box', 0xf2c9a0, 0, 0.28, 0, 0.09, 0.55, 0.09));
      a.side = s;
      return a;
    });
    r.add(N('cyl', top, 0, 0.35, 0, 0.36, 0.5, 0.28), N('sphere', 0xf2c9a0, 0, 0.82, 0, 0.36, 0.38, 0.36), N('sphere', hair, 0, 0.88, -0.05, 0.4, 0.38, 0.4),
      N('box', hair, 0, 0.6, -0.16, 0.36, 0.5, 0.12), N('box', 0x111111, 0, 0.84, 0.17, 0.3, 0.07, 0.04), ...arms);
    r.arms = arms;
    car.add(r);
    return r;
  });
  scene.add(car);
  let carAngle = 0, smokeTimer = 0;

  return {
    sky: 'linear-gradient(#05030f 0%, #1a0b33 30%, #4a1050 46%, #8a1d6b 53%, #2a1830 62%)',
    fog: [0.36, 0.12, 0.22],
    update(t, dt) {
      if (Math.random() < dt * 2) pick(windows).color = hex(pick(NEON));

  // tigre a la deriva en la piscina
  tiger.pos = [Math.sin(t * 0.25) * 2, 0.35 + Math.sin(t * 1.6) * 0.06, Math.sin(t * 0.33) * 0.9];
  tiger.rot = [Math.sin(t * 1.3) * 0.05, t * 0.2, Math.sin(t * 1.1) * 0.06];

  // hinchables
  animateTubes(tubes, t);

  // coche derrapando en círculos
  carAngle += dt * 1.25;
  car.pos = [CAR_CENTER[0] + Math.sin(carAngle) * CAR_R, 0, CAR_CENTER[1] + Math.cos(carAngle) * CAR_R];
  car.rot[1] = carAngle + Math.PI / 2 + 0.75; // el morro hacia dentro: derrape
  for (const w of wheels) w.rot[1] = t * 20;
  for (const r of riders) {
    r.rot[1] = Math.sin(t * 3 + r.pos[0]) * 0.3;
    for (const a of r.arms) a.rot = [0, 0, a.side * (2.6 + Math.sin(t * 9 + a.side) * 0.35)];
  }
  smokeTimer -= dt;
  if (smokeTimer <= 0) {
    smokeTimer = 0.06;
    const back = car.rot[1] + Math.PI;
    burst([car.pos[0] + Math.sin(back) * 1.3, 0.3, car.pos[2] + Math.cos(back) * 1.3], 0xd7d2dc, 1, { speed: 0.4, size: 0.5, life: 1.6, up: 0.8, glow: 0.4, gravity: -0.3 });
  }
    },
  };
}
