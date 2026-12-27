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
  const { w, d, pillars, pillarR, props = [], station, solid = [] } = DATA.room;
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
  // crates and machines along the walls: they block walking, but are too low or too far aside to block shots
  for (const [, x, z, , , size] of props) if (against(o, x, z, size + r, w, d)) hit = true;
  for (const [x, z, size] of solid) if (bump(o, x, z, size + r)) hit = true;
  if (station) {
    const { x, z, size, wall } = station;
    // one with its back to a wall mustn't leave a gap behind it for a robot to get stuck in
    if (wall ? against(o, x, z, size + r, w, d) : bump(o, x, z, size + r)) hit = true;
  }
  return hit;
}
// A prop stands with its back to the nearest wall. Anyone who lands behind it, by Flashstep or a knock,
// is brought round to the front, so nobody can be trapped there.
function against(o, x, z, near, w, d) {
  const alongX = d / 2 - Math.abs(z) < w / 2 - Math.abs(x), // backed by the far or near wall
    side = alongX ? o.x - x : o.z - z;
  if (Math.abs(side) >= near) return false;
  const k = alongX ? 'z' : 'x',
    at = alongX ? z : x,
    inward = -Math.sign(at),
    front = at + inward * Math.sqrt(near * near - side * side);
  if ((o[k] - front) * inward >= 0) return false;
  o[k] = front;
  return true;
}
function bump(o, x, z, near) {
  const dx = o.x - x,
    dz = o.z - z,
    m = hyp(dx, dz) || 0.001;
  if (m >= near) return false;
  o.x = x + (dx / m) * near;
  o.z = z + (dz / m) * near;
  return true;
}

export { clearShot, collide };
