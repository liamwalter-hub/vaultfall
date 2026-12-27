// Aim assist for taps and held fire.
import { S, H, en } from '../core/state.js';
import { mouseGround, I } from '../core/input.js';
import { hyp } from '../core/util.js';
import { DATA } from '../core/data.js';
import { clearShot } from '../world/collision.js';
import { G } from '../core/gear.js';

function aimDir(b) {
  // the direction a tapped power should take
  if (S.mode === 'keys') {
    mouseGround();
    const dx = S.gx - H.x,
      dz = S.gz - H.z,
      m = hyp(dx, dz) || 1;
    return [dx / m, dz / m, m];
  }
  if (I.qAim) return [I.qx, I.qz, I.qd * (DATA[b].range || 1)];
  if (b === 'flash') {
    const m = hyp(I.mx, I.mz);
    return m > 0.1 ? [I.mx / m, I.mz / m, 1] : [Math.sin(H.a), Math.cos(H.a), 1];
  }
  let best = null,
    bs = 0;
  const range = b === 'nova' ? DATA.nova.length * 0.8 : DATA[b].range,
    reach = b === 'comet' ? DATA.comet.radius : DATA.well.pullRadius * 0.75; // how wide a group it can catch
  for (const e of en) {
    if (!e.on) continue;
    const dx = e.x - H.x,
      dz = e.z - H.z,
      m = hyp(dx, dz);
    if (m > range || m < 0.01) continue;
    let s = 0;
    const ux = dx / m,
      uz = dz / m;
    for (const o of en) {
      if (!o.on || o.safe) continue;
      const n = o.D.boss && b !== 'well' ? 3 : 1, // a boss is worth a crowd
        ox = o.x - H.x,
        oz = o.z - H.z;
      if (b === 'nova') {
        const along = ox * ux + oz * uz,
          al = G.fx.mirror ? Math.abs(along) : along;
        if (al > 0 && al < DATA.nova.length && Math.abs(ox * uz - oz * ux) < DATA.nova.halfWidth + o.D.radius)
          s += o.pull > 0 ? 3 * n : n;
      } else if (hyp(o.x - e.x, o.z - e.z) < reach) s += n;
    }
    s -= m * 0.03;
    if (!best || s > bs) {
      best = e;
      bs = s;
    }
  }
  if (!best) return [Math.sin(H.a), Math.cos(H.a), 4];
  const dx = best.x - H.x,
    dz = best.z - H.z,
    m = hyp(dx, dz);
  return [dx / m, dz / m, m];
}
// an elite whose escorts still protect it: aim at them instead
const shut = (e) => e.safe && e.mods;
function pickTarget() {
  const D = DATA.hero;
  let t = H.target;
  if (t && t.on && !shut(t) && hyp(t.x - H.x, t.z - H.z) < D.aimRange && clearShot(H.x, H.z, t.x, t.z))
    return t;
  const mm = hyp(I.mx, I.mz);
  let near = null,
    nd = 1e9,
    cone = null,
    cd2 = 1e9;
  const cos = Math.cos((D.aimCone * Math.PI) / 360);
  for (const e of en) {
    if (!e.on || e.born > 0.2 || shut(e)) continue;
    const dx = e.x - H.x,
      dz = e.z - H.z,
      m = hyp(dx, dz);
    if (m > D.aimRange || !clearShot(H.x, H.z, e.x, e.z)) continue;
    if (m < nd) {
      nd = m;
      near = e;
    }
    if (mm > 0.1 && (dx * I.mx + dz * I.mz) / (m * mm || 1) > cos && m < cd2) {
      cd2 = m;
      cone = e;
    }
  }
  return (H.target = cone || near);
}

export { aimDir, pickTarget };
