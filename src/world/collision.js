// Walls, pillars and lines of sight on a flat floor.
import { DATA } from '../core/data.js';
import { clamp, hyp } from '../core/util.js';

function clearShot(x0, z0, x1, z1, pad = 0.2) {
  const dx = x1 - x0,
    dz = z1 - z0,
    L = dx * dx + dz * dz || 1;
  for (const [x, z] of DATA.room.pillars) {
    const t = clamp(((x - x0) * dx + (z - z0) * dz) / L, 0, 1);
    if (hyp(x0 + dx * t - x, z0 + dz * t - z) < DATA.room.pillarR + pad) return false;
  }
  return true;
}
function collide(o, r) {
  const { w, d, pillars, pillarR } = DATA.room;
  let hit = false;
  o.x = clamp(o.x, -w / 2 + r, w / 2 - r);
  o.z = clamp(o.z, -d / 2 + r, d / 2 - r);
  for (const p of pillars) {
    const dx = o.x - p[0],
      dz = o.z - p[1],
      m = hyp(dx, dz),
      R2 = pillarR * 1.1 + r;
    if (m < R2) {
      const k = m > 0.001 ? 1 / m : 1;
      o.x = p[0] + (m > 0.001 ? dx * k : 1) * R2;
      o.z = p[1] + dz * k * R2;
      hit = true;
    }
  }
  return hit;
}

export { clearShot, collide };
