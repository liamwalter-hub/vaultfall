// What makes the ship's cabin the ship's cabin: the window, the helm, the engines, the bench and the bits Brannoch adds.
import * as T from '../../vendor/three-0.187.0.min.js';
import { DATA } from '../core/data.js';
import { builder } from './build.js';

function furnish({ w, d }, paint) {
  const L = DATA.looks.ship,
    far = -d / 2,
    b = builder();
  /* the window, with the Vault hanging outside it */
  const wz = far - 0.2;
  b.box(7.4, 2.5, 0.12, L.space, 0, 2.35, wz, 0, 1);
  for (let i = 0; i < 46; i++) {
    // stars, scattered the same way every time
    const x = (((i * 0.618) % 1) - 0.5) * 7,
      y = 1.25 + ((i * 0.414) % 1) * 2.2,
      s = 0.022 + ((i * 7) % 5) * 0.007;
    if (Math.hypot(x - 1.9, y - 2.3) > 1.1) b.box(s, s, 0.02, L.star, x, y, wz + 0.07, 0, 1);
  }
  b.solid(new T.CircleGeometry(0.98, 28), L.vault, 1.9, 2.3, wz + 0.075, 0, 0.25);
  b.solid(new T.CircleGeometry(0.9, 28).translate(-0.1, 0.08, 0), L.vaultLit, 1.9, 2.3, wz + 0.08, 0, 0.3);
  for (const [x, y] of [
    [-0.4, 0.3],
    [-0.1, -0.2],
    [0.3, 0.1],
    [0.15, 0.5],
    [-0.5, -0.3],
    [0.45, -0.35],
  ])
    b.box(0.06, 0.03, 0.02, L.alarm, 1.9 + x, 2.3 + y, wz + 0.1, 0, 1);
  for (const y of [1.08, 3.62]) b.box(7.8, 0.22, 0.4, L.frame, 0, y, wz + 0.12);
  for (const x of [-3.8, -1.25, 1.25, 3.8]) b.box(0.18, 2.6, 0.36, L.frame, x, 2.35, wz + 0.12);

  /* the helm */
  b.box(3.4, 0.75, 0.9, L.metal, 0, 0.38, far + 0.75);
  b.box(3.7, 0.1, 1.15, L.frame, 0, 0.8, far + 0.8);
  for (const [x, c] of [
    [-1.2, L.screen],
    [0, L.chart],
    [1.2, L.screen],
  ]) {
    b.solid(new T.BoxGeometry(0.95, 0.55, 0.06).rotateX(-0.6), L.frame, x, 1.08, far + 0.5);
    b.solid(new T.BoxGeometry(0.83, 0.44, 0.02).rotateX(-0.6), c, x, 1.1, far + 0.54, 0, 0.9);
  }
  for (let i = 0; i < 9; i++)
    b.box(
      0.09,
      0.05,
      0.09,
      [L.on, L.frame, L.alarm][(i * 5) % 3],
      -1.3 + i * 0.32,
      0.87,
      far + 1.15,
      0,
      i % 3 ? 0 : 1,
    );

  /* the good engine, and the one nobody discusses */
  const ex = w / 2 - 0.95,
    ez = far + 2.4;
  b.solid(new T.CylinderGeometry(0.85, 0.95, 0.35, 16), L.metal, ex, 0.18, ez);
  b.solid(new T.CylinderGeometry(0.5, 0.5, 1.5, 16), L.engine, ex, 1.1, ez, 0, 1);
  for (const y of [0.55, 1.1, 1.65])
    b.solid(new T.TorusGeometry(0.6, 0.09, 8, 20).rotateX(Math.PI / 2), L.frame, ex, y, ez);
  b.solid(new T.CylinderGeometry(0.75, 0.6, 0.35, 16), L.metal, ex, 2, ez);
  b.solid(new T.CylinderGeometry(0.16, 0.16, 2.2, 8), L.pipe, ex, 3.1, ez);
  b.solid(new T.CylinderGeometry(0.13, 0.13, 2.6, 8).rotateX(Math.PI / 2), L.pipe, ex + 0.5, 0.75, ez + 1.6);

  /* the workbench */
  const bx = 5.1,
    bz = far + 0.6;
  b.box(2.3, 0.1, 0.95, L.wood, bx, 0.92, bz);
  for (const x of [-1, 1]) b.box(0.12, 0.9, 0.8, L.metal, bx + x, 0.45, bz);
  b.box(2.2, 1, 0.08, L.metal, bx, 1.75, far - 0.15);
  for (let i = 0; i < 6; i++)
    b.box(
      0.07,
      0.4 + ((i * 3) % 4) * 0.09,
      0.06,
      i % 2 ? L.pipe : L.frame,
      bx - 0.85 + i * 0.34,
      1.75,
      far - 0.07,
    );
  b.box(0.34, 0.24, 0.3, L.pipe, bx - 0.7, 1.09, bz);
  b.box(0.3, 0.12, 0.24, L.alarm, bx + 0.1, 1.03, bz + 0.15, 0.5);
  b.solid(new T.TorusGeometry(0.15, 0.045, 6, 12).rotateX(Math.PI / 2), L.frame, bx + 0.65, 1.01, bz);
  b.box(0.5, 0.06, 0.12, L.lamp, bx, 2.42, far + 0.02, 0, 1);

  /* cables that Brannoch warns everybody about */
  for (const way of [
    [6.6, -2, 5.6, -0.9, 6.3, 0.2, 5.6, 1.2],
    [6.7, -2.4, 4.7, -1.5, 3.5, -2.4, 2.2, -3.5],
    [7.2, -1.6, 7, -0.4, 6.4, 1.2, 7.4, 2.4],
  ]) {
    const line = [];
    for (let i = 0; i < way.length; i += 2) line.push(new T.Vector3(way[i], 0, way[i + 1]));
    b.solid(new T.TubeGeometry(new T.CatmullRomCurve3(line), 18, 0.045, 5), L.cable, 0, 0.05, 0);
  }
  /* a bunk along the near left wall */
  const kx = -w / 2 + 0.6;
  b.box(1.1, 0.35, 2.3, L.metal, kx, 0.2, 2.7);
  b.box(1, 0.16, 2.2, L.blanket, kx, 0.45, 2.7);
  b.box(0.75, 0.14, 0.45, L.star, kx, 0.58, 1.9);
  const cabin = b.mesh(paint);

  /* fitted later */
  const lamps = builder();
  for (const x of [-5.5, 0, 5.5]) {
    lamps.box(1.5, 0.12, 0.3, L.frame, x, 4.02, far - 0.05);
    lamps.box(1.36, 0.09, 0.22, L.lamp, x, 3.94, far + 0.04, 0, 1);
  }
  for (const k of [-1, 1])
    for (const z of [-2, 1.6]) lamps.box(0.2, 0.1, 1.3, L.lamp, k * (w / 2 + 0.2), 3.2, z, 0, 1);

  const cx = -w / 2 + 0.45,
    cz = 0.2,
    coffee = builder();
  coffee.box(0.7, 0.85, 1.1, L.metal, cx, 0.43, cz);
  coffee.box(0.75, 0.07, 1.2, L.wood, cx, 0.88, cz);
  coffee.box(0.42, 0.62, 0.5, L.alarm, cx, 1.22, cz - 0.15);
  coffee.box(0.02, 0.14, 0.3, L.lamp, cx + 0.22, 1.38, cz - 0.15, 0, 1);
  coffee.solid(new T.CylinderGeometry(0.09, 0.07, 0.16, 10), L.star, cx + 0.12, 1, cz + 0.36);

  const lockbox = builder(),
    lx = -3.9;
  lockbox.box(0.75, 0.6, 0.55, L.frame, lx, 0.3, far + 0.35);
  lockbox.box(0.79, 0.1, 0.59, L.pipe, lx, 0.45, far + 0.35);
  lockbox.box(0.16, 0.16, 0.05, L.on, lx, 0.32, far + 0.65, 0, 1);

  const magnet = builder(),
    mx = 3.1;
  magnet.solid(new T.TorusGeometry(0.34, 0.1, 8, 16, Math.PI), L.alarm, mx, 0.75, far + 0.35);
  for (const x of [-0.34, 0.34]) magnet.box(0.2, 0.35, 0.2, L.star, mx + x, 0.6, far + 0.35);
  magnet.box(1.05, 0.42, 0.5, L.metal, mx, 0.21, far + 0.35);

  const dressing = builder();
  dressing.box(0.08, 0.7, 0.9, L.star, -w / 2 - 0.2, 1.9, 2.1);
  dressing.box(0.05, 0.4, 0.13, L.heal, -w / 2 - 0.14, 1.9, 2.1, 0, 1);
  dressing.box(0.05, 0.13, 0.4, L.heal, -w / 2 - 0.14, 1.9, 2.1, 0, 1);

  return {
    cabin,
    lamps: lamps.mesh(),
    coffee: coffee.mesh(),
    lockbox: lockbox.mesh(),
    magnet: magnet.mesh(),
    dressing: dressing.mesh(),
  };
}

export { furnish };
