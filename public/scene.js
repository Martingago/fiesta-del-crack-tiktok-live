// Modelos 3D y animaciones: entrada de la fiesta del Crack, mansión americana,
// piscina con tigre, DJ alienígena, coche derrapando, hinchables y fuegos artificiales.
import { Node, hex } from './gl.js';

const N = (shape, color, x, y, z, sx, sy, sz, extra = {}) => new Node(shape, color, { pos: [x, y, z], scale: [sx, sy, sz], ...extra });
const group = (x = 0, y = 0, z = 0) => new Node(null, 0, { pos: [x, y, z] });
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const scene = group();
export const camera = { base: [0, 12.5, 14.5], pos: [0, 12.5, 14.5], target: [0, 0.5, -8], fov: 62 };

export const DESK = [0, 0, 1.3];
export const QUEUE_SPOTS = [
  [-0.8, 2.6], [-2.2, 3.0], [-3.4, 3.8], [-2.2, 4.6], [-0.8, 4.9], [0.6, 5.2], [2.0, 5.6], [0.8, 6.4], [-0.6, 6.8], [-2.0, 7.3],
].map(([x, z]) => [x, 0, z]);
export const ACCEPT_PATH = [[-1.2, 0, 0.3], [-1.4, 0, -2], [-0.5, 0, -6], [4.2, 0, -9], [4.2, 0, -19], [1, 0, -21]];
export const REJECT_PATH = [[1.8, 0, 1.9], [3.4, 0, 2.4], [5.6, 0, 2.7], [8.3, 0, 3.1]];
export const DUMPSTER = [9.3, 0, 3.4];
export const DANCE_AREA = { x: [-9.4, 9.4], z: [-25.4, -19.6] };

// Puestos de la pista de baile: cada invitado aceptado ocupa uno hasta que acaba la noche.
// Se rellenan desde delante y el centro hacia atrás y los lados (con un poco de azar fijo).
export const FLOOR_SLOTS = (() => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const blocked = [[-7.5, -25.5], [7.5, -25.5], [-4.2, -26.3]]; // palmeras y hinchable del fondo
  const slots = [];
  for (let row = 0; row < 6; row++) {
    const z = -20.1 - row * 0.97;
    for (let x = -8.95 + (row % 2) * 0.52; x <= 8.96; x += 1.04) {
      if (blocked.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 1.05)) continue;
      const pos = [x + (rnd() - 0.5) * 0.25, 0, z + (rnd() - 0.5) * 0.2];
      slots.push({ pos, row, order: Math.abs(x) * 0.55 + row * 1.15 + rnd() * 2.2 });
    }
  }
  return slots.sort((a, b) => a.order - b.order).slice(0, 100).map((sl, i) => ({ index: i, pos: sl.pos, row: sl.row }));
})();
export const FLOOR_ENTRY_Z = -19.2; // los invitados llegan a la pista por delante
export const SIGN_POS = [-1.4, 4.3, -1.5];

const NEON = [0xff2bd6, 0x22e5ff, 0xffe14d, 0x7dff6b, 0xff7a2b];

// ---------- calle, acera, cordón VIP y entrada ----------
scene.add(N('box', 0x2a2530, 0, -0.55, 6, 60, 1, 16)); // asfalto
scene.add(N('box', 0x5b5566, 0, -0.5, -1.2, 60, 1.02, 1.6)); // acera
scene.add(N('box', 0x1f3a2a, 0, -0.55, -20, 60, 1, 37)); // césped del jardín
function path(points, color, width) {
  for (let i = 1; i < points.length; i++) {
    const [ax, , az] = points[i - 1], [bx, , bz] = points[i];
    const len = Math.hypot(bx - ax, bz - az);
    scene.add(N('box', color, (ax + bx) / 2, 0.01 + i * 0.001, (az + bz) / 2, width, 0.03, len + width * 0.4, { rot: [0, Math.atan2(bx - ax, bz - az), 0] }));
  }
}
path([DESK, ...ACCEPT_PATH.slice(0, 3)], 0xb01e3c, 1.3); // alfombra roja
path([DESK, ...REJECT_PATH], 0x3b3742, 1.1);
path([DESK, ...QUEUE_SPOTS], 0x4a4452, 0.8);

// cordón VIP: postes dorados y cuerdas de terciopelo
for (let x = -9; x <= 9.01; x += 1.5) {
  if (x > -2.8 && x < 0) continue;
  scene.add(N('cyl', 0xd8b24a, x, 0.5, -1.5, 0.14, 1, 0.14), N('sphere', 0xf3d77a, x, 1.05, -1.5, 0.22, 0.22, 0.22));
  if (x + 1.5 <= 9.01 && !(x + 1.5 > -2.8 && x + 1.5 < 0)) {
    scene.add(N('box', 0x9e0f2e, x + 0.75, 0.82, -1.5, 1.4, 0.09, 0.09), N('box', 0x9e0f2e, x + 0.75, 0.74, -1.5, 0.7, 0.09, 0.09));
  }
}
// arco de neón de la entrada
const archColor = 0xff2bd6;
scene.add(N('box', archColor, -2.65, 1.6, -1.5, 0.22, 3.2, 0.22, { glow: 1 }), N('box', archColor, -0.15, 1.6, -1.5, 0.22, 3.2, 0.22, { glow: 1 }),
  N('box', archColor, -1.4, 3.2, -1.5, 2.72, 0.22, 0.22, { glow: 1 }));
scene.add(N('box', 0x18121f, -1.4, 3.85, -1.55, 3.4, 0.9, 0.15)); // cartel (el texto va por encima en HTML)
const lamp = N('sphere', 0x55ff99, 0.35, 3.25, -1.4, 0.35, 0.35, 0.35, { glow: 1 });
scene.add(lamp);
// contenedor de basura: destino de los rechazados
const dumpster = group(...DUMPSTER);
dumpster.add(N('box', 0x2f6b3a, 0, 0.7, 0, 2.2, 1.4, 1.3), N('box', 0x24552e, 0, 1.45, -0.2, 2.3, 0.12, 1), N('box', 0x1b1b1b, -0.8, 0.1, 0.5, 0.25, 0.2, 0.25), N('box', 0x1b1b1b, 0.8, 0.1, 0.5, 0.25, 0.2, 0.25));
dumpster.rot[1] = -0.35;
scene.add(dumpster);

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

// pista de baile con baldosas que cambian de color
const tiles = [];
for (let x = -9; x <= 9; x += 1) {
  for (let z = -25; z <= -20; z += 1) {
    const tile = N('box', pick(NEON), x, 0.02, z, 0.95, 0.04, 0.95, { glow: 0.85 });
    tile.phase = Math.random() * 10;
    tiles.push(tile);
    scene.add(tile);
  }
}

// palmeras
function palm(x, z, h = 6, lean = 0.12) {
  const p = group(x, 0, z);
  for (let i = 0; i < 5; i++) p.add(N('cyl', 0x7a5636, i * lean * 1.2, (i + 0.5) * (h / 5), 0, 0.5 - i * 0.04, h / 5 + 0.05, 0.5 - i * 0.04));
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    p.add(N('sphere', k % 2 ? 0x2f9e4f : 0x3fbf5f, 5 * lean * 1.2 + Math.cos(a) * 1.3, h + 0.1, Math.sin(a) * 1.3, 2.8, 0.25, 0.9, { rot: [0, -a, -0.35] }));
  }
  scene.add(p);
}
palm(-10.5, -6); palm(10.5, -7, 6.5, -0.12); palm(-12, -20, 7); palm(12, -22, 7, -0.1); palm(-7.5, -25.5, 6); palm(7.5, -25.5, 6, -0.1);

// guirnaldas de bombillas
const bulbs = [];
for (const z of [-7.5, -18.5]) {
  for (let x = -10; x <= 10; x += 0.8) {
    const b = N('sphere', pick(NEON), x, 5 - 0.9 * (1 - (x / 10) ** 2), z, 0.22, 0.22, 0.22, { glow: 1 });
    b.phase = x;
    bulbs.push(b);
    scene.add(b);
  }
}

// focos que barren el cielo
const beams = [-6, 6].map((x, i) => {
  const b = group(x, 7.5, -30);
  b.add(N('cyl', 0xfff3c4, 0, 12, 0, 0.9, 24, 0.9, { glow: 1, alpha: 0.18 }));
  b.phase = i * 2;
  scene.add(b);
  return b;
});

// focos de colores del modo desmadre: cuelgan sobre el jardín y barren la escena
const hypeLights = [[-9, -6], [-3, -9], [3, -9], [9, -6], [-6, -17], [6, -17]].map(([x, z], i) => {
  const pivot = group(x, 15, z);
  const color = NEON[i % NEON.length];
  pivot.add(N('cyl', color, 0, -10, 0, 1.3, 20, 1.3, { glow: 1, alpha: 0.2 })); // llega hasta el suelo y lo atraviesa
  const pool = N('cyl', color, x, 0.06, z, 3.2, 0.03, 3.2, { glow: 1, alpha: 0.4 });
  pivot.visible = pool.visible = false;
  pivot.phase = i * 1.7;
  pivot.pool = pool;
  scene.add(pivot, pool);
  return pivot;
});
let hype = false;
export function setHype(on) {
  hype = on;
  for (const l of hypeLights) l.visible = l.pool.visible = on;
}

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

// ---------- DJ alienígena ----------
const dj = group(6.8, 0, -11.5);
dj.add(N('box', 0x231a2e, 0, 0.3, 0, 5.2, 0.6, 3.2), N('box', 0x111018, 0, 1.15, 1, 2.8, 1.1, 0.8), N('box', 0xff2bd6, 0, 1.15, 1.42, 2.6, 0.5, 0.04, { glow: 1 }));
const speakers = [-2.1, 2.1].map((x) => {
  const s = N('box', 0x16141c, x, 1.9, 0.2, 0.9, 2.6, 0.9);
  dj.add(s, N('cyl', 0x3a3646, x, 2.3, 0.66, 0.55, 0.05, 0.55, { rot: [Math.PI / 2, 0, 0] }), N('cyl', 0x3a3646, x, 1.3, 0.66, 0.4, 0.05, 0.4, { rot: [Math.PI / 2, 0, 0] }));
  return s;
});
const alien = group(0, 0.6, 0.3);
const alienBody = group();
const alienArms = [-0.45, 0.45].map((x) => {
  const arm = group(x, 1.55, 0);
  arm.add(N('box', 0x5fe36b, 0, -0.35, 0, 0.16, 0.7, 0.16));
  return arm;
});
const alienHead = group(0, 2.25, 0);
alienHead.add(N('sphere', 0x6af27a, 0, 0, 0, 1, 1.15, 0.9), N('sphere', 0x0a0a0a, -0.22, 0.05, 0.38, 0.32, 0.42, 0.15, { rot: [0, 0, 0.4] }),
  N('sphere', 0x0a0a0a, 0.22, 0.05, 0.38, 0.32, 0.42, 0.15, { rot: [0, 0, -0.4] }), N('sphere', 0x222222, -0.52, 0, 0, 0.3, 0.38, 0.38), N('sphere', 0x222222, 0.52, 0, 0, 0.3, 0.38, 0.38),
  N('box', 0x222222, 0, 0.5, 0, 1.1, 0.08, 0.12), N('cyl', 0x5fe36b, 0, 0.75, 0, 0.05, 0.5, 0.05), N('sphere', 0xff2bd6, 0, 1.05, 0, 0.18, 0.18, 0.18, { glow: 1 }));
alienBody.add(N('cyl', 0x2c2c3a, 0, 1.15, 0, 0.7, 0.9, 0.5), ...alienArms, alienHead);
alien.add(alienBody);
dj.add(alien);
const lasers = [0xff2bd6, 0x22e5ff, 0x7dff6b].map((c, i) => {
  const l = group(-1 + i, 1.8, 1.2);
  l.add(N('box', c, 0, 0, 5, 0.06, 0.06, 10, { glow: 1, alpha: 0.65 }));
  l.phase = i * 1.7;
  dj.add(l);
  return l;
});
scene.add(dj);

// ---------- hinchables gigantes (tipo "tube man") ----------
function tubeMan(x, z, color, scale = 1) {
  const root = group(x, 0, z);
  root.scale = [scale, scale, scale];
  root.add(N('cyl', 0x444444, 0, 0.3, 0, 1.2, 0.6, 1.2));
  let parent = root;
  const segs = [];
  for (let i = 0; i < 5; i++) {
    const seg = group(0, i === 0 ? 0.6 : 1.1, 0);
    seg.add(N('cyl', color, 0, 0.55, 0, 0.75, 1.15, 0.75));
    if (i === 3) {
      for (const s of [-1, 1]) {
        const arm = group(s * 0.35, 0.8, 0);
        arm.add(N('cyl', color, 0, 1, 0, 0.3, 2, 0.3));
        arm.side = s;
        seg.add(arm);
        segs.push(arm);
      }
    }
    if (i === 4) seg.add(N('sphere', 0xffffff, -0.18, 0.75, 0.33, 0.22, 0.3, 0.1), N('sphere', 0xffffff, 0.18, 0.75, 0.33, 0.22, 0.3, 0.1), N('sphere', 0x111111, -0.18, 0.72, 0.38, 0.1, 0.14, 0.05), N('sphere', 0x111111, 0.18, 0.72, 0.38, 0.1, 0.14, 0.05));
    parent.add(seg);
    segs.push(seg);
    parent = seg;
  }
  scene.add(root);
  return { segs, phase: Math.random() * 10 };
}
const tubes = [tubeMan(-10, -14, 0xff3b3b, 1.1), tubeMan(10.5, -16.5, 0xffd21f, 1.2), tubeMan(-4.2, -26.3, 0x22e5ff, 0.9), tubeMan(13.5, -10, 0xff7a2b, 1)];

// ---------- coche derrapando con dos chicas de fiesta ----------
scene.add(N('cyl', 0x34303a, 0, 0.015, -15, 9.8, 0.03, 9.8)); // rotonda del camino de entrada
const CAR_CENTER = [0, -15], CAR_R = 3.6;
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

// ---------- gente de fiesta ----------
const SHIRTS = [0xff2bd6, 0xffb02e, 0x3ecf8e, 0x22e5ff, 0xff6f61, 0xe8d44d, 0xb06bff, 0xffffff];
const SKINS = [0xf2c9a0, 0xd9a577, 0xa8744f, 0x7a5138];
const HAIR = [0x2a1d18, 0x5a3520, 0xc99a3f, 0x8a8a92, 0x141418, 0xff5fa8];

export function makePerson(seed, { shirt, pants = 0x22202e } = {}) {
  const color = shirt ?? SHIRTS[seed % SHIRTS.length];
  const skin = SKINS[(seed * 3) % SKINS.length];
  const root = group();
  const body = group();
  const limb = (x, y, w, len, c) => {
    const pivot = group(x, y, 0);
    pivot.add(N('box', c, 0, -len / 2, 0, w, len, w));
    return pivot;
  };
  const legs = [limb(-0.16, 0.6, 0.22, 0.6, pants), limb(0.16, 0.6, 0.22, 0.6, pants)];
  const arms = [limb(-0.43, 1.25, 0.16, 0.6, color), limb(0.43, 1.25, 0.16, 0.6, color)];
  const head = group(0, 1.62, 0);
  const hair = N('sphere', HAIR[(seed * 7) % HAIR.length], 0, 0.13, -0.05, 0.6, 0.4, 0.6);
  head.add(N('sphere', skin, 0, 0, 0, 0.56, 0.56, 0.56), hair,
    N('sphere', 0x111118, -0.1, 0.02, 0.26, 0.07, 0.08, 0.05), N('sphere', 0x111118, 0.1, 0.02, 0.26, 0.07, 0.08, 0.05));
  body.add(N('cyl', color, 0, 0.95, 0, 0.7, 0.72, 0.5), head, ...arms, ...legs);
  root.add(N('cyl', 0x100a14, 0, 0.04, 0, 0.8, 0.02, 0.8, { alpha: 0.4 }), body);
  return { root, body, head, hair, skin, arms, legs, phase: seed, walking: false, sad: false, happy: false };
}

// Corona dorada para los que regalan (encima del pelo)
export function addCrown(p) {
  if (p.crown) return;
  const c = group(0, 0.36, -0.02);
  c.add(N('cyl', 0xffc928, 0, 0, 0, 0.46, 0.14, 0.46, { glow: 0.45 }));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    c.add(N('box', 0xffc928, Math.sin(a) * 0.19, 0.12, Math.cos(a) * 0.19, 0.09, 0.16, 0.09, { glow: 0.45, rot: [0, a, 0] }));
    c.add(N('sphere', k % 2 ? 0xff2b5e : 0x22e5ff, Math.sin(a) * 0.235, 0.0, Math.cos(a) * 0.235, 0.07, 0.07, 0.07, { glow: 1 }));
  }
  p.head.add(c);
  p.crown = c;
}

// Cuatro bailes: cada invitado tiene uno (p.dance) y su propio ritmo (p.phase, p.tempo)
export const DANCES = 4;
function dance(p, t) {
  const k = t * (p.tempo ?? 7) + p.phase;
  const b = Math.sin(k);
  const face = p.facing ?? 0;
  p.legs[0].rot = [0, 0, 0];
  p.legs[1].rot = [0, 0, 0];
  p.body.rot = [0, 0, 0];
  switch (p.dance ?? 0) {
    case 1: { // disco: brazo arriba en diagonal, alternando, con cadera
      const up = Math.sin(k * 0.5) > 0;
      p.body.pos[1] = Math.abs(b) * 0.1;
      p.arms[0].rot = up ? [0, 0, -2.6] : [0, 0, -0.5 - b * 0.2];
      p.arms[1].rot = up ? [0, 0, 0.5 + b * 0.2] : [0, 0, 2.6];
      p.body.rot = [0, 0, b * 0.12];
      p.legs[0].rot[2] = b * 0.12;
      p.legs[1].rot[2] = b * 0.12;
      p.head.rot = [0, b * 0.3, 0];
      p.root.rot[1] = face + Math.sin(k * 0.25) * 0.5;
      break;
    }
    case 2: { // palmas y paso lateral
      const clap = Math.abs(Math.sin(k));
      p.body.pos[1] = clap * 0.08;
      p.arms[0].rot = [-1.35, 0, -0.55 + clap * 0.5];
      p.arms[1].rot = [-1.35, 0, 0.55 - clap * 0.5];
      p.legs[0].rot[2] = Math.max(0, b) * 0.35;
      p.legs[1].rot[2] = Math.min(0, b) * 0.35;
      p.head.rot = [clap * 0.15, 0, 0];
      p.root.rot[1] = face + Math.sin(k * 0.2) * 0.35;
      break;
    }
    case 3: { // robot: brazos en ángulo y giros secos
      const step = Math.floor(k / Math.PI) % 4;
      const twist = [0.6, 0, -0.6, 0][step];
      p.body.pos[1] = 0;
      p.arms[0].rot = [step % 2 ? -1.5 : 0, 0, step % 2 ? -0.2 : -1.5];
      p.arms[1].rot = [step % 2 ? 0 : -1.5, 0, step % 2 ? 1.5 : 0.2];
      p.head.rot = [0, -twist * 0.8, 0];
      p.legs[0].rot[0] = step === 1 ? -0.4 : 0;
      p.legs[1].rot[0] = step === 3 ? -0.4 : 0;
      p.root.rot[1] = face + twist;
      break;
    }
    default: { // bote con los brazos arriba
      p.body.pos[1] = Math.abs(b) * 0.28;
      p.arms[0].rot = [0, 0, -2.4 - b * 0.5];
      p.arms[1].rot = [0, 0, 2.4 - b * 0.5];
      p.legs[0].rot[0] = b * 0.3;
      p.legs[1].rot[0] = -b * 0.3;
      p.head.rot = [b * 0.25, 0, 0];
      p.root.rot[1] = face + Math.sin(t * 0.8 + p.phase) * 0.9;
    }
  }
}

export function animatePerson(p, t) {
  if (p.dancing && !p.walking) {
    dance(p, t);
    return;
  }
  p.legs[0].rot[2] = p.legs[1].rot[2] = 0;
  p.body.rot[2] = 0;
  const s = p.walking ? Math.sin(t * 11 + p.phase) : 0;
  p.legs[0].rot[0] = s * 0.7;
  p.legs[1].rot[0] = -s * 0.7;
  const cheer = p.happy ? 2.7 + Math.sin(t * 14) * 0.3 : null;
  p.arms[0].rot = cheer ? [0, 0, -cheer] : [-s * 0.6, 0, -0.08];
  p.arms[1].rot = cheer ? [0, 0, cheer] : [s * 0.6, 0, 0.08];
  p.body.pos[1] = p.walking ? Math.abs(s) * 0.07 : Math.sin(t * 2 + p.phase) * 0.015;
  p.head.rot[0] = p.sad ? 0.45 : 0;
  if (p.talking) {
    p.head.rot = [Math.sin(t * 12 + p.phase) * 0.12, Math.sin(t * 4) * 0.15, 0];
    p.arms[1].rot = [-1 + Math.sin(t * 6 + p.phase) * 0.5, 0, 0.3];
  } else if (!p.sad) p.head.rot[1] = 0;
  p.body.rot[0] = p.sad ? 0.12 : 0;
}

// gente de ambiente (sin nombre): junto a la piscina y delante del DJ. La pista es solo para los invitados.
const crowd = [];
const AMBIENT = [[-9.2, -7.7, 0.3], [-7.2, -7.5, 0], [-3.4, -7.6, -0.3], [-10.6, -10.2, 1.2], [5.4, -9.0, Math.PI], [7.0, -8.8, Math.PI], [8.6, -9.1, Math.PI]];
AMBIENT.forEach(([x, z, face], i) => {
  const p = makePerson(100 + i * 7);
  p.dancing = true;
  p.dance = i % DANCES;
  p.tempo = 6 + (i % 3);
  p.facing = face;
  p.root.pos = [x, 0, z];
  crowd.push(p);
  scene.add(p.root);
});

// foco que ilumina a un invitado de la pista (va rotando)
const spot = group(0, 0, 0);
spot.add(N('cyl', 0xfff3c4, 0, 4, 0, 1.4, 8, 1.4, { glow: 1, alpha: 0.16 }), N('cyl', 0xfff3c4, 0, 0.05, 0, 1.3, 0.04, 1.3, { glow: 1, alpha: 0.35 }));
spot.visible = false;
scene.add(spot);
export function setSpot(pos) {
  spot.visible = Boolean(pos);
  if (pos) spot.pos = [pos[0], 0, pos[2]];
}

// ---------- portero ----------
export const guard = makePerson(1, { shirt: 0x15151b, pants: 0x101015 });
guard.root.pos = [1.45, 0, 0.55];
guard.root.scale = [1.75, 1.6, 1.75];
guard.root.rot[1] = -0.6;
guard.hair.color = hex(guard.skin); // calvo
guard.head.add(N('box', 0x050505, 0, 0.05, 0.27, 0.5, 0.12, 0.06), N('box', 0x050505, 0, 0.07, 0.2, 0.58, 0.04, 0.2),
  N('sphere', 0x222222, 0.29, -0.02, 0, 0.08, 0.12, 0.08), N('cyl', 0x222222, 0.28, -0.2, 0.05, 0.03, 0.3, 0.03));
guard.body.add(N('box', 0xffffff, 0, 1.15, 0.24, 0.12, 0.4, 0.04), N('box', 0xd8b24a, 0.2, 1.2, 0.25, 0.12, 0.08, 0.04, { glow: 0.5 }));
scene.add(guard.root);
export const guardState = { talking: false, gesture: null };

// ---------- partículas y fuegos artificiales ----------
const particles = [];
export function burst(pos, color, count, { speed = 2, size = 0.25, life = 1.2, up = 2, glow = 1, sphere = false, gravity = 1.2 } = {}) {
  for (let i = 0; i < count; i++) {
    const node = N('sphere', color, ...pos, size, size, size, { glow, alpha: 0.9 });
    scene.add(node);
    let v;
    if (sphere) {
      const a = rand(0, Math.PI * 2), c = rand(-1, 1), r = Math.sqrt(1 - c * c) * speed * rand(0.8, 1);
      v = [Math.cos(a) * r, c * speed, Math.sin(a) * r];
    } else v = [rand(-speed, speed), rand(0, up), rand(-speed, speed)];
    particles.push({ node, v, age: 0, life: life * rand(0.6, 1.2), size, gravity });
  }
}

export function firework(x = rand(-14, 14), y = rand(13, 20), z = rand(-36, -26), color = pick(NEON)) {
  burst([x, y, z], color, 46, { speed: 4.5, size: 0.32, life: 1.7, sphere: true, gravity: 1.6 });
  burst([x, y, z], 0xffffff, 10, { speed: 1.5, size: 0.25, life: 0.6, sphere: true, gravity: 0.5 });
}

let fireworkTimer = 2, finale = false, police = false;
export function setFinale(on) { finale = on; }
export function setPolice(on) { police = on; }

export function updateScene(t, dt) {
  // fuegos artificiales de fondo (lluvia de ellos en el final)
  fireworkTimer -= dt;
  if (fireworkTimer <= 0 && !police) {
    firework();
    fireworkTimer = finale ? rand(0.12, 0.3) : rand(1.8, 4);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age > p.life) { scene.remove(p.node); particles.splice(i, 1); continue; }
    p.v[1] -= dt * p.gravity;
    p.node.pos = p.node.pos.map((v, k) => v + p.v[k] * dt);
    p.node.pos[1] = Math.max(p.node.pos[1], 0.1);
    const s = p.size * (1 + p.age * 0.6);
    p.node.scale = [s, s, s];
    p.node.alpha = 0.9 * (1 - p.age / p.life);
  }

  // luces: bombillas, ventanas, pista y focos (rojo y azul si llega la policía)
  const siren = Math.floor(t * 4) % 2 ? [1, 0.1, 0.1] : [0.15, 0.3, 1];
  for (const b of bulbs) b.color = police ? siren : hex(NEON[Math.floor(t * 2 + b.phase) % NEON.length]);
  for (const tile of tiles) tile.color = police ? siren : hex(NEON[Math.floor(t * 3 + tile.phase) % NEON.length]);
  if (Math.random() < dt * 2) pick(windows).color = hex(pick(NEON));
  for (const b of beams) {
    b.rot = [Math.sin(t * 0.6 + b.phase) * 0.5, 0, Math.cos(t * 0.45 + b.phase) * 0.6];
    b.children[0].color = police ? siren : [1, 0.95, 0.77];
  }

  // focos del desmadre: cada uno barre en su dirección y su círculo de luz le sigue por el suelo
  if (hype) {
    hypeLights.forEach((l, i) => {
      const ax = Math.sin(t * 1.3 + l.phase) * 0.55, az = Math.cos(t * 1.05 + l.phase * 1.3) * 0.45;
      l.rot = [ax, 0, az];
      // donde el haz toca el suelo (el pivote está a 15 m): ahí va la mancha de luz
      l.pool.pos = [l.pos[0] + (15 * Math.sin(az)) / (Math.cos(ax) * Math.cos(az)), 0.06, l.pos[2] - 15 * Math.tan(ax)];
      const c = hex(NEON[(Math.floor(t * 1.5) + i) % NEON.length]);
      l.children[0].color = c;
      l.pool.color = c;
    });
  }

  // DJ alienígena
  const beat = Math.abs(Math.sin(t * 4.2));
  alienBody.pos[1] = beat * 0.15;
  alienHead.rot = [Math.sin(t * 8.4) * 0.25, Math.sin(t * 1.3) * 0.3, 0];
  alienArms[0].rot = [-1.2 + Math.sin(t * 8.4) * 0.6, 0, -0.3];
  alienArms[1].rot = [0, 0, 2.6 + Math.sin(t * 4.2) * 0.4];
  for (const s of speakers) s.scale = [0.9 + beat * 0.08, 2.6 + beat * 0.15, 0.9 + beat * 0.08];
  for (const l of lasers) l.rot = [Math.sin(t * 1.1 + l.phase) * 0.35 - 0.2, Math.sin(t * 0.9 + l.phase) * 0.9 + Math.PI, 0];

  // tigre a la deriva en la piscina
  tiger.pos = [Math.sin(t * 0.25) * 2, 0.35 + Math.sin(t * 1.6) * 0.06, Math.sin(t * 0.33) * 0.9];
  tiger.rot = [Math.sin(t * 1.3) * 0.05, t * 0.2, Math.sin(t * 1.1) * 0.06];

  // hinchables
  for (const tm of tubes) {
    tm.segs.forEach((seg, i) => {
      if (seg.side) seg.rot = [Math.sin(t * 5 + tm.phase + seg.side) * 0.5, 0, seg.side * (1.2 + Math.sin(t * 6 + tm.phase * seg.side) * 0.9)];
      else seg.rot = [Math.sin(t * 2.3 + tm.phase + i) * 0.2, 0, Math.sin(t * 3 + tm.phase + i * 0.9) * (0.15 + i * 0.05)];
    });
  }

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

  for (const p of crowd) animatePerson(p, t);
  animatePerson(guard, t);
  if (guardState.talking) {
    guard.head.rot = [Math.sin(t * 13) * 0.12, Math.sin(t * 5) * 0.2, 0];
    guard.arms[0].rot = [-0.8 + Math.sin(t * 7) * 0.4, 0, -0.3];
  } else guard.head.rot = [0, 0, 0];
  if (guardState.gesture === 'accept') guard.arms[0].rot = [0, 0, -1.9];
  if (guardState.gesture === 'reject') guard.arms[1].rot = [-0.3, 0, 1.6];
}

export function setLamp(state) {
  lamp.color = { ok: [0.33, 1, 0.6], no: [1, 0.25, 0.25], wait: [1, 0.82, 0.2] }[state];
}
