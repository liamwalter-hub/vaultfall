// The simple-shape hero, enemies and projectiles.
import * as T from '../../vendor/three-0.187.0.min.js';
import { shape, box, cyl, ball, lit } from '../world/shapes.js';
import { scene, inst } from '../core/scene.js';
import { KINDS, N } from '../core/state.js';

const heroGeo = shape([
  [new T.CapsuleGeometry(0.27, 0.5, 3, 10), 0xdcebf7, 0, 0.92, 0],
  [box(0.6, 0.16, 0.36), 0x2d4f78, 0, 1.22, 0],
  [cyl(0.3, 0.22, 0.3, 8), 0x2d4f78, 0, 0.62, 0],
  [ball(0.21, 12), 0xf4d9bd, 0, 1.6, 0],
  [ball(0.225, 10), 0x27405f, 0, 1.65, -0.05],
  [box(0.13, 0.45, 0.17), 0x2d4f78, -0.14, 0.25, 0],
  [box(0.13, 0.45, 0.17), 0x2d4f78, 0.14, 0.25, 0],
  [box(0.17, 0.12, 0.28), 0xf1c550, -0.14, 0.06, 0.04],
  [box(0.17, 0.12, 0.28), 0xf1c550, 0.14, 0.06, 0.04],
]);
const hero = new T.Group(),
  heroMat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x35506a });
const seen = new T.Mesh(
  heroGeo,
  new T.MeshBasicMaterial({ color: 0x6fc0ff, depthFunc: T.GreaterDepth, depthWrite: false }),
);
seen.renderOrder = 1;
const body = new T.Mesh(heroGeo, heroMat);
body.renderOrder = 2;
const starM = new T.MeshBasicMaterial({ color: 0xd8f0ff });
const chest = new T.Mesh(new T.OctahedronGeometry(0.12), starM);
chest.position.set(0, 1.05, 0.28);
const hands = [-1, 1].map((s) => {
  const m = new T.Mesh(ball(0.13, 8), starM);
  m.position.set(s * 0.45, 0.95, 0.15);
  return m;
});
for (const m of [chest, ...hands]) m.renderOrder = 2;
hero.add(seen, body, chest, ...hands);
scene.add(hero);
const geo = {
  swarmer: shape([
    [new T.ConeGeometry(0.42, 1, 4), 0x59636e, 0, 0.45, 0.05, Math.PI / 2, 0, 0],
    [box(0.5, 0.3, 0.4), 0x39424c, 0, 0.45, -0.35],
    [box(0.26, 0.1, 0.1), 0xff6a3c, 0, 0.62, 0.22],
    [box(0.1, 0.4, 0.5), 0x39424c, -0.36, 0.22, -0.2],
    [box(0.1, 0.4, 0.5), 0x39424c, 0.36, 0.22, -0.2],
  ]),
  shooter: shape([
    [cyl(0.2, 0.42, 0.9, 6), 0x6b6257, 0, 0.5, 0],
    [cyl(0.32, 0.26, 0.5, 6), 0x8a7d6b, 0, 1.2, 0],
    [cyl(0.08, 0.1, 0.7, 6), 0x2e2a26, 0, 1.2, 0.5, Math.PI / 2],
    [ball(0.13, 8), 0xff6a3c, 0, 1.45, 0.22],
    [box(0.9, 0.08, 0.12), 0x2e2a26, 0, 1.55, -0.1],
  ]),
  bruiser: shape([
    [box(1.3, 1, 0.9), 0x554a4c, 0, 1.25, 0],
    [box(0.55, 0.4, 0.5), 0x7a686a, 0, 1.95, 0.15],
    [box(0.4, 0.1, 0.1), 0xff6a3c, 0, 2, 0.42],
    [box(0.5, 1.2, 0.6), 0x7a686a, -0.95, 0.95, 0.1],
    [box(0.5, 1.2, 0.6), 0x7a686a, 0.95, 0.95, 0.1],
    [box(0.4, 0.7, 0.5), 0x332c2e, -0.35, 0.36, 0],
    [box(0.4, 0.7, 0.5), 0x332c2e, 0.35, 0.36, 0],
    [box(1.5, 0.18, 1), 0x332c2e, 0, 1.75, 0],
  ]),
};
const crowd = {};
for (const k of KINDS) {
  const m = (crowd[k] = inst(geo[k], lit, N));
  m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
  m.instanceColor.setUsage(T.DynamicDrawUsage);
}
const boltM = inst(new T.OctahedronGeometry(0.2), new T.MeshBasicMaterial({ color: 0xcfeaff }), 32);
const shotM = inst(new T.OctahedronGeometry(0.26), new T.MeshBasicMaterial({ color: 0xff6a30 }), 64);
const orbM = inst(new T.IcosahedronGeometry(0.24, 1), new T.MeshBasicMaterial({ color: 0x6bf09a }), 24);

export { hero, heroMat, seen, body, hands, crowd, boltM, shotM, orbM };
