// The Warden Breaker's body, made in code: a hull on four jointed legs, with a ram in front and mortars on top.
// Every part is in one mesh, so it is a single draw. Looks only; what it does is in boss.js.
import * as T from '../../vendor/three-0.187.0.min.js';
import { DATA } from '../core/data.js';
import { scene } from '../core/scene.js';
import { surface } from '../core/materials.js';
import { C, TAU, clamp, hyp, lerp } from '../core/util.js';
import { decal, puff, shake, sphere } from '../core/fx.js';
import { play } from '../core/audio.js';
import { builder } from '../world/build.js';
import { B, lane } from './boss.js';

const K = DATA.looks.breaker,
  [HULL, RAM, GUNS, LEFT, RIGHT, LEG] = [0, 1, 2, 3, 4, 5],
  COUNT = LEG + 8, // each leg has a thigh and a shin
  THIGH = 1.45,
  SHIN = 2.25;
// a flat shape seen from the side, as [forward, up] corners, given a width
function plate(points, width) {
  const s = new T.Shape(points.map(([z, y]) => new T.Vector2(z, y)));
  return new T.ExtrudeGeometry(s, { depth: width, bevelEnabled: false })
    .translate(0, 0, -width / 2)
    .rotateY(-Math.PI / 2);
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d),
  tube = (r0, r1, h, n = 10) => new T.CylinderGeometry(r0, r1, h, n);

const parts = Array.from({ length: COUNT }, builder);
{
  const b = parts[HULL];
  // lower hull, armoured back, and the glowing works between them
  b.solid(
    plate(
      [
        [-1.6, -0.35],
        [-1.2, -0.7],
        [1.1, -0.7],
        [1.7, -0.2],
        [1.5, 0.1],
        [-1.6, 0.1],
      ],
      2,
    ),
    K.dark,
    0,
    0,
    0,
  );
  b.solid(box(1.7, 0.3, 2.7), K.light, 0, 0.2, 0, 0, 1);
  for (let i = 0; i < 5; i++) b.solid(box(1.84, 0.34, 0.16), K.dark, 0, 0.2, -1.2 + i * 0.6);
  b.solid(
    plate(
      [
        [-1.7, 0.36],
        [-1.45, 0.85],
        [-0.4, 1.15],
        [0.9, 1],
        [1.6, 0.5],
        [1.55, 0.3],
      ],
      1.75,
    ),
    K.armour,
    0,
    0,
    0,
  );
  for (const k of [-1, 1]) {
    b.solid(box(0.16, 0.16, 2), K.trim, k * 0.9, 0.62, -0.2);
    b.solid(tube(0.16, 0.2, 0.5), K.dark, k * 0.55, 1.05, -1.25); // exhausts
    b.solid(tube(0.1, 0.1, 0.06), K.light, k * 0.55, 1.31, -1.25, 0, 1);
    b.solid(new T.SphereGeometry(0.44, 10, 7), K.steel, k * 1.05, -0.1, 1.05);
    b.solid(new T.SphereGeometry(0.44, 10, 7), K.steel, k * 1.05, -0.1, -1.05);
  }
  // the head: a low cab with one long eye, and lamps either side
  b.solid(
    plate(
      [
        [0.7, 0.8],
        [0.75, 1.4],
        [1.25, 1.42],
        [1.65, 1.05],
        [1.6, 0.6],
      ],
      1.1,
    ),
    K.steel,
    0,
    0,
    0,
  );
  b.solid(box(0.86, 0.13, 0.1), K.eye, 0, 1.24, 1.47, 0, 1);
  for (const k of [-1, 1]) b.solid(tube(0.15, 0.18, 0.2), K.eye, k * 0.72, 1.18, 0.85, 0, 1);
}
{
  // the ram: a wedge of three riot panels, striped so its front is plain to see
  const b = parts[RAM];
  b.solid(box(0.5, 0.5, 1.3), K.steel, 0, 0, -0.6);
  for (const [x, turn, w] of [
    [0, 0, 1.1],
    [-0.98, -0.55, 1.15],
    [0.98, 0.55, 1.15],
  ]) {
    const z = x ? 0.18 : 0.42;
    b.box(w, 1.75, 0.2, K.armour, x, -0.1, z, turn);
    b.box(w, 0.16, 0.26, K.light, x, 0.82, z, turn, 1);
    b.box(w, 0.24, 0.3, K.dark, x, -1, z, turn);
    for (let i = 0; i < 3; i++) {
      const s = (i - 1) * w * 0.34,
        c = Math.cos(turn),
        q = Math.sin(turn);
      b.box(w * 0.17, 0.42, 0.25, K.trim, x + s * c, -0.55, z - s * q, turn);
      b.box(w * 0.08, 0.7, 0.24, K.dark, x + s * c, 0.25, z - s * q, turn);
    }
  }
}
{
  const b = parts[GUNS];
  b.solid(tube(0.62, 0.72, 0.28, 12), K.dark, 0, 0, 0);
  for (const k of [-1, 1]) {
    b.solid(tube(0.25, 0.29, 1.15).rotateX(0.55), K.steel, k * 0.36, 0.5, 0.1);
    b.solid(tube(0.18, 0.18, 0.06).rotateX(0.55), K.light, k * 0.36, 1, 0.41, 0, 1);
    b.solid(box(0.12, 0.5, 0.7), K.trim, k * 0.7, 0.25, 0);
  }
}
// skirts of armour, one lost at the end of each phase
for (const [p, k] of [
  [LEFT, -1],
  [RIGHT, 1],
]) {
  const b = parts[p];
  b.solid(
    plate(
      [
        [-1.75, 0.7],
        [-1.3, -0.5],
        [1.2, -0.5],
        [1.5, 0.3],
        [1.2, 0.75],
      ],
      0.16,
    ),
    K.armour,
    k * 1.12,
    0,
    0,
  );
  b.solid(box(0.2, 0.12, 2.2), K.light, k * 1.12, -0.44, 0, 0, 1);
  for (let i = 0; i < 4; i++) b.solid(box(0.2, 0.6, 0.18), K.trim, k * 1.12, 0.15, -1 + i * 0.6);
}
for (let i = 0; i < 4; i++) {
  // each runs down from its own joint, with its thick side facing out
  const thigh = parts[LEG + i * 2],
    shin = parts[LEG + i * 2 + 1];
  thigh.solid(box(0.42, THIGH, 0.5), K.steel, 0, -THIGH / 2, 0);
  thigh.solid(box(0.56, THIGH * 0.7, 0.28), K.armour, 0, -THIGH / 2, 0.26);
  thigh.solid(tube(0.34, 0.34, 0.6).rotateZ(Math.PI / 2), K.dark, 0, -THIGH, 0);
  shin.solid(tube(0.3, 0.17, SHIN - 0.2, 6), K.steel, 0, -SHIN / 2, 0);
  shin.solid(box(0.5, SHIN * 0.5, 0.22), K.armour, 0, -SHIN * 0.36, 0.22);
  shin.solid(box(0.3, 0.1, 0.26), K.light, 0, -SHIN * 0.68, 0.14, 0, 1);
  shin.solid(tube(0.3, 0.52, 0.32, 8), K.dark, 0, -SHIN, 0);
}
const geo = T.mergeGeometries(
  parts.map((b, i) => {
    const g = b.mesh().geometry;
    g.setAttribute('aPart', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
    return g;
  }),
);
const pose = Array.from({ length: COUNT }, () => new T.Matrix4()),
  mat = surface({
    vertexColors: true,
    rim: K.rim,
    rimPower: 2.6,
    glow: K.glow,
    vertex: {
      head: `uniform mat4 uPart[${COUNT}];attribute float aPart;`,
      normal: 'mat4 Q=uPart[int(aPart+.5)];objectNormal=mat3(Q)*objectNormal;',
      position: 'transformed=(Q*vec4(transformed,1.)).xyz;',
    },
    uniforms: { uPart: { value: pose } },
  }),
  mesh = new T.Mesh(geo, mat);
mesh.frustumCulled = false;
mesh.visible = false;
scene.add(mesh);

/* legs: each foot stays where it was put until the body has moved too far from it, then steps */
const feet = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
].map(([sx, sz], i) => ({
  sx,
  sz,
  pair: i === 0 || i === 3 ? 0 : 1,
  x: 0,
  z: 0,
  fx: 0,
  fz: 0,
  tx: 0,
  tz: 0,
  k: 1,
}));
const now = { id: 0, y: 0, tip: 0, roll: 0, rear: 0, ram: 0, guns: 0, phase: 1 },
  want = { y: 0, tip: 0, roll: 0, rear: 0, ram: 0, guns: 0 },
  body = new T.Matrix4(),
  m4 = new T.Matrix4(),
  turn = new T.Euler(0, 0, 0, 'YXZ'),
  q = new T.Quaternion(),
  one = new T.Vector3(1, 1, 1),
  [hip, foot, dir, pole, knee, ax, ay, az] = Array.from({ length: 8 }, () => new T.Vector3());
function bone(out, from, to, side) {
  ay.copy(from).sub(to).normalize();
  az.copy(side).addScaledVector(ay, -side.dot(ay)).normalize();
  ax.crossVectors(ay, az);
  out.makeBasis(ax, ay, az).setPosition(from);
}
function stand(e, x, z) {
  const s = Math.sin(e.a),
    c = Math.cos(e.a);
  for (const f of feet) {
    const ox = f.sx * K.feet[0],
      oz = f.sz * K.feet[1];
    f.hx = x + ox * c + oz * s;
    f.hz = z - ox * s + oz * c;
  }
}
// what the body should be doing: tip is nose down, rear is the front feet in the air
function aim(e) {
  Object.assign(want, { y: 0, tip: 0, roll: 0, rear: 0, ram: 0, guns: 0 });
  const w = e.st === 'wind' ? 1 : 0;
  if (e.st === 'enter') Object.assign(want, { tip: 0.1, y: 0.3 });
  else if (e.st === 'stun') Object.assign(want, { y: -0.65, tip: 0.2, roll: 0.1 });
  else if (e.st === 'roar') Object.assign(want, { y: 0.35, tip: -0.18, guns: 0.4 });
  else if (e.st === 'die') Object.assign(want, { y: -0.95, tip: 0.12, roll: -0.2 });
  else if (B.does === 'slam' && w) Object.assign(want, { y: 0.4, tip: -0.42, rear: 1, ram: -0.3 });
  else if (B.does === 'shock' && w) Object.assign(want, { y: 0.65, tip: -0.6, rear: 1.2, ram: -0.3 });
  else if (B.does === 'ram' && w) Object.assign(want, { y: -0.45, tip: 0.05, ram: -0.75 });
  else if (B.does === 'ram' && e.st === 'act') Object.assign(want, { y: -0.3, tip: 0.12, ram: 0.35 });
  else if (B.does === 'volley' && (w || e.st === 'act')) Object.assign(want, { y: -0.3, tip: -0.1, guns: 1 });
  else if (e.st === 'rest' && B.does !== 'volley') Object.assign(want, { y: -0.35, tip: 0.12, ram: 0.2 });
}
function drawBoss(e, al, dt, clock) {
  const x = lerp(e.px, e.x, al),
    z = lerp(e.pz, e.z, al),
    D = e.D,
    fall = e.st === 'enter' ? clamp(e.t / D.drop.time, 0, 1) : 0,
    high = fall * fall * 26;
  mesh.visible = true;
  stand(e, x, z);
  if (now.id !== e.id) {
    Object.assign(now, { id: e.id, y: 0, tip: 0, roll: 0, rear: 0, ram: 0, guns: 0, phase: 1 });
    for (const f of feet) Object.assign(f, { x: f.hx, z: f.hz, tx: f.hx, tz: f.hz, k: 1 });
  }
  aim(e);
  const hit = e.st === 'rest' || e.st === 'act' || e.st === 'stun' ? 22 : 7; // blows land fast, wind-ups build
  for (const k in want) now[k] = lerp(now[k], want[k], 1 - Math.exp(-hit * dt));
  const shiver = e.st === 'roar' || e.st === 'die' || e.st === 'stun' ? Math.sin(clock * 47) * 0.025 : 0,
    sway = e.st === 'move' ? Math.sin(clock * 2.2) * 0.05 : 0;
  turn.set(now.tip + shiver, e.a, now.roll + sway * 0.4 + shiver);
  const deck = 2.35 + now.y + sway + high;
  body.compose(hip.set(x, deck, z), q.setFromEuler(turn), one);
  pose[HULL].copy(body);
  pose[RAM].copy(body).multiply(m4.makeTranslation(0, -0.35, 1.95 + now.ram));
  pose[GUNS].copy(body).multiply(m4.makeTranslation(0, 1.2 + now.guns * 0.25, -0.35));
  for (const [p, last] of [
    [LEFT, 1],
    [RIGHT, 2],
  ]) {
    if (B.phase > last) pose[p].makeScale(0, 0, 0);
    else pose[p].copy(body);
  }
  if (B.phase > now.phase) {
    const k = now.phase === 1 ? -1 : 1;
    now.phase = B.phase;
    puff(x + Math.cos(e.a) * k * 1.4, 2, z - Math.sin(e.a) * k * 1.4, 30, 9, C.ember, 0.5, 0.7);
  }
  const swift = e.st === 'act' ? 0.1 : 0.24;
  feet.forEach((f, i) => {
    const off = hyp(f.hx - f.tx, f.hz - f.tz),
      still = feet.every((o) => o.pair === f.pair || o.k >= 1);
    if (f.k >= 1 && !high && ((off > 0.6 && still) || off > 1.5)) {
      Object.assign(f, { fx: f.x, fz: f.z, k: 0 });
      f.tx = f.hx + e.vx * 0.2 + (e.st === 'act' && B.does === 'ram' ? e.mx * 1.2 : 0);
      f.tz = f.hz + e.vz * 0.2 + (e.st === 'act' && B.does === 'ram' ? e.mz * 1.2 : 0);
    }
    if (high) Object.assign(f, { x: f.hx, z: f.hz, tx: f.hx, tz: f.hz });
    else if (f.k < 1) {
      f.k = Math.min(1, f.k + dt / swift);
      f.x = lerp(f.fx, f.tx, f.k);
      f.z = lerp(f.fz, f.tz, f.k);
      if (f.k === 1) {
        puff(f.x, 0.1, f.z, 3, 2.5, C.dim, 0.4, 0.35);
        play('stomp', 0.4);
        shake(0.05);
      }
    }
    const up = Math.sin(Math.PI * f.k) * 0.6 * (f.k < 1),
      lift = f.sz > 0 ? now.rear : 0,
      s = Math.sin(e.a),
      c = Math.cos(e.a);
    hip.set(f.sx * 1.05, -0.1, f.sz * 1.05).applyMatrix4(body);
    foot.set(f.x + s * lift * 0.5, 0.16 + up + lift * 1.9 + high, f.z + c * lift * 0.5);
    // two bones and the angle between them: the knee goes up and outwards
    dir.copy(foot).sub(hip);
    const far = clamp(dir.length(), 0.9, THIGH + SHIN - 0.03);
    dir.normalize();
    foot.copy(hip).addScaledVector(dir, far);
    const along = (THIGH * THIGH - SHIN * SHIN + far * far) / (2 * far),
      out = Math.sqrt(Math.max(0, THIGH * THIGH - along * along));
    pole.set(f.sx * c + f.sz * 0.6 * s, 1.1, -f.sx * s + f.sz * 0.6 * c);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    knee.copy(hip).addScaledVector(dir, along).addScaledVector(pole, out);
    bone(pose[LEG + i * 2], hip, knee, pole);
    bone(pose[LEG + i * 2 + 1], knee, foot, pole);
    decal(0, foot.x, foot.z, 0.75, 0.75, 0, C.dark, 0.5 * clamp(1 - foot.y / 4, 0, 1), 0, 0);
  });
  const flash = e.flash > 0 && DATA.toggles.flashes ? 1 : 0,
    wind = e.st === 'wind' ? clamp(1 - e.t / 1.1, 0, 1) : 0,
    hot = e.open > 0 ? 1 : 0;
  mat.color.setRGB(1 + flash * 1.6 + wind * 0.7, 1 + flash * 1.6 + wind * 0.15, 1 + flash * 1.6);
  mat.userData.u.uGlow.value =
    K.glow * (e.st === 'die' ? 0.3 + Math.random() : 1 + wind * 1.6 + hot * 2 + Math.sin(clock * 5) * 0.12);
  marks(e, x, z, high, clock, hot);
}
/* markers on the floor and lights in the air */
function marks(e, x, z, high, clock, hot) {
  const D = e.D,
    s = Math.sin(e.a),
    c = Math.cos(e.a);
  decal(0, x, z, D.radius * 1.7, D.radius * 1.7, 0, C.dark, 0.6 * clamp(1 - high / 20, 0.15, 1), 0, 0);
  if (high) return;
  if (e.st !== 'die') {
    decal(4, x, z, D.radius * 1.5, D.radius * 1.5, e.a, hot ? C.gold : C.danger, 0.55);
    // turning lamps either side of the head
    for (const k of [-1, 1]) {
      const on = Math.sin(clock * 6 + k) > 0 ? 1.1 : 0.3,
        a = hip.set(k * 0.72, 1.3, 0.85).applyMatrix4(body);
      sphere(a.x, a.y, a.z, 0.3, C.danger, on);
    }
  }
  if (hot) {
    // stunned: a wide gold ring that runs down with the time left
    const left = clamp(e.open / D.ram.stun, 0, 1);
    decal(1, x, z, 3.6, 3.6, 0, C.gold, 0.9);
    decal(3, x, z, 3.6 * left, 3.6 * left, 0, C.gold, 0.9);
    for (let i = 0; i < 3; i++) {
      const a = clock * 4 + (i * TAU) / 3;
      sphere(x + Math.cos(a) * 1.1, 4.1, z + Math.sin(a) * 1.1, 0.2, C.gold, 1.4);
    }
  }
  if (e.st !== 'wind') return;
  const p = (most) => clamp(1 - e.t / most, 0, 1);
  if (B.does === 'slam')
    decal(2, e.mx, e.mz, D.slam.radius, D.slam.radius, 0, C.danger, 0.95, p(D.slam.windUp), 0.3);
  if (B.does === 'shock')
    decal(2, x, z, D.shock.reach, D.shock.reach, 0, C.danger, 0.8, p(D.shock.windUp), 0.3);
  if (B.does === 'ram') {
    const [far, column] = lane(e, s, c),
      L = (far + D.radius) / 2,
      k = p(D.ram.windUp),
      locked = e.t <= D.ram.lock;
    decal(6, x + s * L, z + c * L, D.ram.half, L, e.a + Math.PI, C.danger, locked ? 1 : 0.35 + k * 0.45);
    for (let i = 1; i < 5; i++)
      if (i * 2.6 < far)
        decal(8, x + s * i * 2.6, z + c * i * 2.6, 1.1, 1.1, e.a + Math.PI, C.danger, locked ? 1 : 0.5);
    // gold where a column would stop it
    if (column) decal(1, x + s * (far + 2.4), z + c * (far + 2.4), 1.9, 1.9, 0, C.gold, 0.9);
  }
}
const hideBoss = () => (mesh.visible = false);

export { drawBoss, hideBoss };
