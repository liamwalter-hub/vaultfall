// The room: Vault walls, doors, columns and floor, laid out from the numbers in data/missions.json.
import { DATA } from '../core/data.js';
import { scene } from '../core/scene.js';
import { loadPicture } from '../core/pack.js';
import { builder, floor } from './build.js';

const L = DATA.looks.vault;
{
  const { w, d, pillars, pillarR } = DATA.room,
    b = builder(),
    gap = L.wallDepth;
  let turnOf = 0;
  // fills a straight run with wall pieces, stretched slightly so they always fit
  const run = (from, to, put) => {
    const n = Math.max(1, Math.round((to - from) / 4)),
      each = (to - from) / n;
    for (let i = 0; i < n; i++) put(L.walls[turnOf++ % L.walls.length], from + each * (i + 0.5), each / 4);
  };
  // one side of the room: walls between the doors, and a doorway at each door
  const side = (from, to, doorsAt, put) => {
    let a = from;
    for (const x of doorsAt) {
      run(a, x - 2, put);
      put('doorway', x, 1);
      a = x + 2;
    }
    run(a, to, put);
  };
  const on = (test) => doors().filter(test);
  const zFar = -d / 2 - gap,
    xSide = w / 2 + gap;
  side(
    -xSide,
    xSide,
    on(([, z]) => z < -d / 2 + 2)
      .map(([x]) => x)
      .sort((p, q) => p - q),
    (n, x, s) => {
      b.add(n, x, 0, zFar, 0, s, 1, 1);
      if (n !== 'doorway') return;
      b.box(3, 3, 0.1, '#080b0f', x, 1.5, zFar - 0.95);
      b.box(2.5, 0.12, 0.1, L.dangerLight, x, 3.3, zFar + 0.34, 0, 1);
    },
  );
  for (const k of [-1, 1])
    side(
      zFar,
      d / 2 + gap,
      on(([x, z]) => Math.sign(x) === k && Math.abs(x) > w / 2 - 2 && Math.abs(z) < d / 2 - 2).map(
        ([, z]) => z,
      ),
      (n, z, s) => {
        b.add(n, k * xSide, 0, z, (-k * Math.PI) / 2, s, 1, 1);
        if (n !== 'doorway') return;
        b.box(0.1, 3, 3, '#080b0f', k * (xSide + 0.95), 1.5, z);
        b.box(0.1, 0.12, 2.5, L.dangerLight, k * (xSide - 0.34), 3.3, z, 0, 1);
      },
    );
  /* the near side is only a low kerb, so nothing hides the hero */
  const near = d / 2 + gap;
  let a = -xSide;
  for (const x of [...on(([, z]) => z > d / 2 - 2).map(([x]) => x), Infinity]) {
    const end = Math.min(x - 1.7, xSide);
    b.box(end - a, 0.5, 0.7, '#66737f', (a + end) / 2, 0.25, near);
    b.box(end - a, 0.08, 0.8, '#aab6c0', (a + end) / 2, 0.52, near);
    if (x < Infinity) b.box(3.2, 0.08, 0.2, L.dangerLight, x, 0.06, near, 0, 1);
    a = x + 1.7;
  }
  /* skirting between floor and wall, with vents and pipes for scale */
  b.box(w + 2 * gap, 0.06, gap, '#2b3640', 0, 0.02, -d / 2 - gap / 2);
  for (const k of [-1, 1]) b.box(gap, 0.06, d + gap, '#2b3640', (k * (w + gap)) / 2, 0.02, 0);
  /* columns are containment cores: low enough to see over, lit so they are easy to find */
  for (const [x, z] of pillars) {
    const s = (pillarR * 1.08) / 1.198;
    b.add('base', x, 0, z, 0, s, 1.3, s, L.coolLight);
    b.add('core', x, 0.36, z, 0.3, 1.45, 1.25, 1.45, L.coolLight);
    b.box(0.75, 0.1, 0.75, L.coolLight, x, 1.12, z, 0.3, 1);
  }
  scene.add(b.mesh());

  scene.add(
    floor(w, d, await loadPicture('floor.webp'), (g, m, h) => {
      const W = w * m;
      g.fillStyle = L.floorLight;
      g.fillRect(0, 0, W, h);
      const pool = (x, z, r, colour) => {
        const X = (x + w / 2) * m,
          Z = (z + d / 2) * m,
          q = g.createRadialGradient(X, Z, 0, X, Z, r * m);
        q.addColorStop(0, colour);
        q.addColorStop(1, colour.slice(0, 7) + '00');
        g.fillStyle = q;
        g.fillRect(0, 0, W, h);
      };
      // darker towards the walls
      for (const [x0, y0, x1, y1] of [
        [0, 0, 0, 3.5 * m],
        [0, h, 0, h - 1.5 * m],
        [0, 0, 3 * m, 0],
        [W, 0, W - 3 * m, 0],
      ]) {
        const q = g.createLinearGradient(x0, y0, x1, y1);
        q.addColorStop(0, '#10151cb0');
        q.addColorStop(1, '#10151c00');
        g.fillStyle = q;
        g.fillRect(0, 0, W, h);
      }
      pool(0, 0, 9, L.floorPool);
      for (const [x, z] of doors()) pool(x * 1.04, z * 1.06, 3.4, L.dangerLight + '90');
      for (const [x, z] of pillars) {
        pool(x, z, 3, L.coolLight + 'a0');
        pool(x, z, pillarR * 1.5, '#0c1117c0');
      }
    }),
  );
}
function doors() {
  const { w, d } = DATA.room;
  return [
    [-9, -d / 2 + 1],
    [9, -d / 2 + 1],
    [w / 2 - 1, 0],
    [-w / 2 + 1, 0],
    [0, d / 2 - 1],
  ];
}

export { doors };
