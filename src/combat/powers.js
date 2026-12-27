// Spark, Nova Lance, Flashstep, Sunwell and dodge. The other powers are in starfire.js.
import { cd, H, S, en, wells, bolts } from '../core/state.js';
import { I, mouseGround } from '../core/input.js';
import { play, buzz } from '../core/audio.js';
import { hyp, C, lerp, clamp, DT, rnd, TAU } from '../core/util.js';
import { DATA } from '../core/data.js';
import { puff, shake, stop, ring, spark, number } from '../core/fx.js';
import { aimDir, pickTarget } from './targeting.js';
import { combos, hitEnemy, blast } from './damage.js';
import { collide } from '../world/collision.js';
import { use } from '../world/mission.js';
import { perk } from '../world/story.js';
import { most, scale } from '../core/levels.js';
import { startCorona, startComet, startSuper } from './starfire.js';
import { G, wait } from '../core/gear.js';
import { each, ignite, letGo, payRent } from './effects.js';

function cast(b) {
  if (b === 'flash' && H.backT > 0) {
    // Second Thoughts: the same press again goes back
    I.queue = '';
    H.backT = 0;
    return jump(H.backX, H.backZ);
  }
  if (cd[b] > 0) {
    if (cd[b] > 0.25 && I.qT > 0.24) {
      play('no', 0.5);
      I.queue = '';
    }
    return;
  }
  I.queue = '';
  if (b === 'heal') return heal();
  if (b === 'use') return use();
  if (b === 'super') return H.charge >= 1 && H.fly <= 0 ? startSuper() : play('no', 0.5);
  if (b === 'dodge') {
    let dx = I.mx,
      dz = I.mz,
      m = hyp(dx, dz);
    if (m < 0.1) {
      dx = Math.sin(H.a);
      dz = Math.cos(H.a);
      m = 1;
    }
    H.ddx = dx / m;
    H.ddz = dz / m;
    H.dodge = DATA.dodge.time;
    H.inv = Math.max(H.inv, DATA.dodge.invulnerable);
    cd.dodge = wait('dodge');
    letGo();
    payRent();
    H.kx = H.kz = 0;
    play('dodge');
    buzz(10);
    puff(H.x, 0.4, H.z, 8, 3, C.star, 0.3, 0.3);
    return;
  }
  cd[b] = wait(b);
  if (b === 'corona') return startCorona();
  const [dx, dz, m] = aimDir(b);
  H.a = Math.atan2(dx, dz);
  H.punch = 0.2;
  if (b === 'comet') return startComet(dx, dz, m);
  if (b === 'nova') {
    const D = DATA.nova,
      both = !!G.fx.mirror;
    S.beamT = 0.3;
    S.beamBoth = both;
    S.beamX = H.x;
    S.beamZ = H.z;
    S.beamA = H.a;
    S.beamY = S.lift;
    play('nova');
    buzz(30);
    shake(0.32);
    if (!both) {
      H.kx -= dx * 4;
      H.kz -= dz * 4;
    }
    const got = [];
    for (const e of en) {
      if (!e.on) continue;
      const ox = e.x - H.x,
        oz = e.z - H.z,
        al = ox * dx + oz * dz;
      if (
        (both ? Math.abs(al) : al) > -0.3 &&
        Math.abs(al) < D.length &&
        Math.abs(ox * dz - oz * dx) < D.halfWidth + e.D.radius
      )
        got.push(e);
    }
    for (const e of got) {
      e.burn = DATA.burn.time;
      e.burnT = 1;
    }
    combos();
    const F = G.fx.crowd,
      dmg = D.damage * (F ? 1 + Math.min(F.most, F.each * (got.length - 1)) / 100 : 1);
    for (const e of got) {
      const way = (e.x - H.x) * dx + (e.z - H.z) * dz < -0.3 ? -1 : 1; // which way the beam met it
      hitEnemy(e, dmg, dx * way, dz * way, D.knock, true);
    }
    if (got.length) stop(DATA.feel.freezeHeavy);
    for (let i = both ? -13 : 1; i < 14; i++)
      puff(
        H.x + (dx * i * D.length) / 14,
        0.9,
        H.z + (dz * i * D.length) / 14,
        2,
        2.5,
        i % 2 ? C.star : C.gold,
        0.35,
        0.45,
      );
  }
  if (b === 'flash') {
    const D = DATA.flash;
    if (G.fx.back) Object.assign(H, { backX: H.x, backZ: H.z, backT: G.fx.back.time });
    jump(H.x + dx * D.distance, H.z + dz * D.distance);
  }
  if (b === 'well') {
    const w = wells.find((w) => !w.on) || wells[0],
      r = Math.min(m, DATA.well.range);
    w.on = true;
    w.x = H.x + dx * r;
    w.z = H.z + dz * r;
    w.t = DATA.well.duration;
    const { w: rw, d: rd } = DATA.room;
    w.x = clamp(w.x, -rw / 2 + 1, rw / 2 - 1);
    w.z = clamp(w.z, -rd / 2 + 1, rd / 2 - 1);
    play('well', 0.9);
    buzz(15);
    ring(1, w.x, w.z, DATA.well.pullRadius, 1, 0.4, C.gold, 1);
  }
}
// appears somewhere else, with a burst on arrival
function jump(x, z) {
  const D = DATA.flash;
  puff(H.x, 0.9, H.z, 14, 4, C.star, 0.4, 0.4);
  ring(1, H.x, H.z, 0.3, 1.6, 0.3, C.star, 0.8);
  const ox = H.x,
    oz = H.z;
  H.x = x;
  H.z = z;
  collide(H, DATA.hero.radius);
  for (let i = 0; i < 10; i++)
    spark(lerp(ox, H.x, i / 10), 0.9, lerp(oz, H.z, i / 10), 0, 0.6, 0, C.star, 0.5, 0.35);
  H.px = H.x;
  H.pz = H.z;
  H.inv = Math.max(H.inv, D.invulnerable);
  ring(1, H.x, H.z, 0.5, D.radius * 1.15, 0.35, C.star, 1.2);
  ring(9, H.x, H.z, 0.4, D.radius, 0.25, C.star, 0.9);
  puff(H.x, 0.7, H.z, 18, 8, C.star, 0.4, 0.4);
  play('flash');
  buzz(25);
  shake(0.3);
  if (blast(H.x, H.z, D.radius, D.damage, D.knock)) stop(DATA.feel.freezeHeavy);
}
function heal() {
  if (H.heals <= 0 || H.hp >= most()) {
    play('no', 0.5);
    return;
  }
  H.heals--;
  mend(DATA.healing.amount * scale(H.level) * (1 + G.mend) * (1 + (perk('dressing')?.more || 0) / 100));
}
function mend(amount) {
  const n = Math.round(Math.min(amount, most() - H.hp));
  H.hp += n;
  if (n) number(H.x, 2.1, H.z, n, C.heal, 1.2);
  ring(1, H.x, H.z, 0.4, 2.6, 0.5, C.heal, 1.2);
  ring(3, H.x, H.z, 1, 3, 0.6, C.heal, 1);
  puff(H.x, 0.6, H.z, 26, 4, C.heal, 0.4, 0.7);
  play('heal');
  buzz(20);
}
function fireSpark() {
  let dx,
    dz,
    e = null;
  if (S.mode === 'keys') {
    mouseGround();
    dx = S.gx - H.x;
    dz = S.gz - H.z;
  } else if (I.aim) {
    dx = I.ax;
    dz = I.az;
    H.target = null;
  } else {
    e = pickTarget();
    if (!e) return false;
    const lead = hyp(e.x - H.x, e.z - H.z) / DATA.spark.speed;
    dx = e.x + e.vx * lead - H.x;
    dz = e.z + e.vz * lead - H.z;
  }
  const m = hyp(dx, dz) || 1;
  dx /= m;
  dz /= m;
  H.a = Math.atan2(dx, dz);
  const b = bolts.find((b) => !b.on);
  if (!b) return false;
  b.on = true;
  b.x = H.x + dx * 0.6;
  b.z = H.z + dz * 0.6;
  b.vx = dx * DATA.spark.speed;
  b.vz = dz * DATA.spark.speed;
  b.t = 0.6;
  b.y = S.lift;
  b.e = e;
  H.punch = 0.12;
  play('spark', 0.5);
  puff(b.x, 1, b.z, 2, 2, C.star, 0.3, 0.15);
  return true;
}
function stepWells() {
  for (const w of wells) {
    if (!w.on) continue;
    w.t -= DT;
    const D = DATA.well;
    if (w.t > 0) {
      for (const e of en) {
        if (!e.on || e.safe) continue;
        const dx = w.x - e.x,
          dz = w.z - e.z,
          m = hyp(dx, dz);
        if (m < D.pullRadius) {
          e.pull = DATA.pull.linger;
          if (e.D.boss) continue; // far too heavy to drag, though the hold still counts for a Flare
          e.inWell = true;
          if (e.D.open) e.open = e.D.open;
          const s = (Math.min(m * 6, D.pullSpeed) * (e.k === 'bruiser' ? 0.55 : 1)) / (m || 1);
          e.vx = lerp(e.vx, dx * s, 0.2);
          e.vz = lerp(e.vz, dz * s, 0.2);
        }
      }
      if (Math.random() < 0.8) {
        const a = rnd(TAU),
          r = rnd(2, D.pullRadius);
        spark(
          w.x + Math.cos(a) * r,
          rnd(0.2, 1.4),
          w.z + Math.sin(a) * r,
          -Math.cos(a) * r * 2,
          0,
          -Math.sin(a) * r * 2,
          C.gold,
          0.3,
          0.45,
        );
      }
    } else {
      w.on = false;
      ring(1, w.x, w.z, 0.5, D.burstRadius * 1.25, 0.4, C.gold, 1.2);
      ring(9, w.x, w.z, 0.5, D.burstRadius, 0.3, C.gold, 1);
      puff(w.x, 0.8, w.z, 26, 9, C.gold, 0.45, 0.5);
      play('burst');
      shake(0.3);
      buzz(25);
      if (G.fx.sun) each(w.x, w.z, D.pullRadius, (e) => e.pull > 0 && ignite(e));
      if (blast(w.x, w.z, D.burstRadius, D.damage, D.knock, true)) stop(DATA.feel.freezeHeavy);
    }
  }
}

export { cast, mend, fireSpark, stepWells };
