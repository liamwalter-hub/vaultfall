// Spark bolts, Shooter bolts and health orbs.
import { bolts, en, shots, H, orbs } from '../core/state.js';
import { DT, hyp, lerp, C } from '../core/util.js';
import { DATA } from '../core/data.js';
import { clearShot } from '../world/collision.js';
import { puff, number } from '../core/fx.js';
import { hitEnemy, hurt } from '../combat/damage.js';
import { gossip } from '../combat/effects.js';
import { G, hasten } from '../core/gear.js';
import { play } from '../core/audio.js';
import { most, scale } from '../core/levels.js';

function stepShots() {
  for (const b of bolts) {
    if (!b.on) continue;
    b.t -= DT;
    if (b.e && b.e.on) {
      const dx = b.e.x - b.x,
        dz = b.e.z - b.z,
        m = hyp(dx, dz) || 1,
        s = DATA.spark.speed;
      b.vx = lerp(b.vx, (dx / m) * s, 0.12);
      b.vz = lerp(b.vz, (dz / m) * s, 0.12);
    }
    b.x += b.vx * DT;
    b.z += b.vz * DT;
    if (
      b.t <= 0 ||
      Math.abs(b.x) > DATA.room.w / 2 ||
      Math.abs(b.z) > DATA.room.d / 2 ||
      !clearShot(b.x, b.z, b.x, b.z, 0)
    ) {
      b.on = false;
      puff(b.x, 1, b.z, 3, 3, C.star, 0.2, 0.2);
      continue;
    }
    for (const e of en)
      if (e.on && hyp(e.x - b.x, e.z - b.z) < e.D.radius + DATA.spark.radius) {
        b.on = false;
        const s = hyp(b.vx, b.vz) || 1;
        hitEnemy(e, DATA.spark.damage * (1 + G.spark), b.vx / s, b.vz / s, DATA.spark.knock, false);
        if (G.fx.hungry) hasten(G.fx.hungry.time);
        gossip(e);
        break;
      }
  }
  for (const b of shots) {
    if (!b.on) continue;
    b.t -= DT;
    b.x += b.vx * DT;
    b.z += b.vz * DT;
    if (
      b.t <= 0 ||
      Math.abs(b.x) > DATA.room.w / 2 ||
      Math.abs(b.z) > DATA.room.d / 2 ||
      !clearShot(b.x, b.z, b.x, b.z, 0.1)
    ) {
      b.on = false;
      puff(b.x, 1, b.z, 3, 3, C.danger, 0.25, 0.25);
      continue;
    }
    if (H.inv <= 0 && hyp(H.x - b.x, H.z - b.z) < DATA.hero.radius + 0.22) {
      b.on = false;
      hurt(DATA.enemies.shooter.hit, DATA.enemies.shooter.name, b.vx * 0.25, b.vz * 0.25);
    }
  }
}
function stepOrbs() {
  for (const o of orbs) {
    if (!o.on) continue;
    o.t -= DT;
    const dx = H.x - o.x,
      dz = H.z - o.z,
      m = hyp(dx, dz);
    if (m < 2.6 && H.hp < most()) {
      o.x += (dx / m) * 9 * DT;
      o.z += (dz / m) * 9 * DT;
    }
    if (m < 0.7 && H.hp < most()) {
      o.on = false;
      const n = Math.round(DATA.waves.orbHeal * scale(H.level) * (1 + G.mend));
      H.hp = Math.min(most(), H.hp + n);
      number(H.x, 2.1, H.z, n, C.heal, 0.9);
      puff(H.x, 0.8, H.z, 10, 3, C.heal, 0.35, 0.5);
      play('orb');
    }
    if (o.t <= 0) o.on = false;
  }
}

export { stepShots, stepOrbs };
