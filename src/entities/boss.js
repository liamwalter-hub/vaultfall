// The Warden Breaker: what it does and when. How it looks and moves is in bossmodel.js.
import { DATA } from '../core/data.js';
import { H, S, W, bolts, en, shocks, shots, strikes } from '../core/state.js';
import { C, DT, TAU, angLerp, clamp, hyp, rnd } from '../core/util.js';
import { play, buzz } from '../core/audio.js';
import { puff, ring, shake, spark, stop } from '../core/fx.js';
import { dropOrb, hurt, kill } from '../combat/damage.js';
import { shock, strike } from '../combat/strikes.js';
import { collide } from '../world/collision.js';
import { tip } from '../ui/hud.js';

// "does" is the attack under way; the rest are the times until each may be used again
const B = { phase: 1, does: '', lane: 0, went: 0, shells: 0, next: 0, ram: 0, volley: 0, shock: 0 };

const quick = () => DATA.enemies.breaker.haste[B.phase - 1];
const go = (e, st, t, does = '') => {
  e.st = st;
  e.t = t;
  B.does = does;
};
function land(e) {
  const D = e.D;
  Object.assign(e, { x: 0, z: D.drop.at, safe: true, floor: Math.round(e.max * D.phases[0]) });
  Object.assign(B, { phase: 1, ram: 2, volley: 3, shock: 2 });
  go(e, 'enter', D.drop.time);
  strike(e.x, e.z, D.drop.radius, D.drop.time, D.drop.hit, D.drop.name);
  play('alarm');
}
// how far it can charge before a wall or a column stops it, and whether a column does
function lane(e, sx, sz) {
  const { w, d, pillars, pillarR } = DATA.room,
    R = e.D.ram;
  for (let k = 0; k < R.length; k += 0.4) {
    const x = e.x + sx * k,
      z = e.z + sz * k,
      r = e.D.radius;
    for (const [px, pz] of pillars)
      if ((px - e.x) * sx + (pz - e.z) * sz > 0 && hyp(px - x, pz - z) < pillarR + r) return [k, true];
    if (k && (Math.abs(x) > w / 2 - r || Math.abs(z) > d / 2 - r)) return [k, false];
  }
  return [R.length, false];
}
// the way to walk: straight at the hero, or towards the side of the first column in between
function steer(e, dx, dz, m) {
  const { pillars, pillarR } = DATA.room,
    clear = pillarR * 1.1 + e.D.radius + 0.3;
  let ux = dx / m,
    uz = dz / m,
    first = m;
  for (const [px, pz] of pillars) {
    const ox = px - e.x,
      oz = pz - e.z,
      along = (ox * dx + oz * dz) / m,
      off = (ox * dz - oz * dx) / m; // which side of the column the straight line passes
    if (along < 0 || along > first || Math.abs(off) > clear) continue;
    first = along;
    const s = off < 0 ? -1 : 1,
      tx = ox - (dz / m) * s * clear,
      tz = oz + (dx / m) * s * clear,
      t = hyp(tx, tz) || 1;
    ux = tx / t;
    uz = tz / t;
  }
  return [ux, uz];
}
// a random spot near the hero, kept on the floor
function near(spread) {
  const a = rnd(TAU),
    r = rnd(1.5, spread),
    { w, d } = DATA.room;
  return [
    clamp(H.x + Math.cos(a) * r, 1 - w / 2, w / 2 - 1),
    clamp(H.z + Math.sin(a) * r, 1 - d / 2, d / 2 - 1),
  ];
}
function choose(e, m) {
  const D = e.D,
    q = quick();
  if (B.phase >= D.shock.from && B.shock <= 0 && m < D.shock.near) {
    B.shock = D.shock.again;
    play('charge', 0.8);
    return go(e, 'wind', Math.max(0.7, D.shock.windUp / q), 'shock');
  }
  if (B.phase >= D.volley.from && B.volley <= 0) {
    B.volley = D.volley.again;
    B.shells = D.volley.shells + (B.phase - D.volley.from) * D.volley.more;
    B.next = 0;
    return go(e, 'wind', D.volley.windUp / q, 'volley');
  }
  if (m < D.slam.near) {
    e.mx = e.x + Math.sin(e.a) * D.slam.ahead;
    e.mz = e.z + Math.cos(e.a) * D.slam.ahead;
    play('charge', 0.6, 1.3);
    return go(e, 'wind', Math.max(0.7, D.slam.windUp / q), 'slam');
  }
  // no run-up, no charge: otherwise it could stun itself on the same column for ever
  if (B.ram <= 0 && lane(e, Math.sin(e.a), Math.cos(e.a))[0] > D.ram.least) {
    B.ram = D.ram.again;
    play('alarm', 0.6, 1.25);
    go(e, 'wind', Math.max(0.7, D.ram.windUp / q), 'ram');
  }
}
function act(e) {
  const D = e.D;
  if (B.does === 'slam') {
    const s = D.slam,
      dx = H.x - e.mx,
      dz = H.z - e.mz,
      m = hyp(dx, dz) || 1;
    ring(1, e.mx, e.mz, 0.6, s.radius * 1.2, 0.4, C.danger, 1.3);
    puff(e.mx, 0.2, e.mz, 30, 9, C.danger, 0.45, 0.5);
    play('slam', 1, 0.8);
    shake(0.5);
    if (m < s.radius + DATA.hero.radius * 0.5) hurt(s.hit, s.name, (dx / m) * 11, (dz / m) * 11);
    go(e, 'rest', s.rest / quick(), 'slam');
  } else if (B.does === 'shock') {
    shock(e.x, e.z, D.shock);
    ring(3, e.x, e.z, 2, 6, 0.5, C.danger, 1);
    puff(e.x, 0.3, e.z, 40, 11, C.danger, 0.5, 0.5);
    play('impact');
    shake(0.8);
    go(e, 'rest', D.shock.rest / quick(), 'shock');
  } else if (B.does === 'volley') go(e, 'act', B.shells * D.volley.gap, 'volley');
  else {
    e.mx = Math.sin(e.a);
    e.mz = Math.cos(e.a);
    e.did = false;
    B.went = 0;
    play('charge');
    go(e, 'act', 9, 'ram');
  }
}
function ram(e, dx, dz) {
  const D = e.D,
    R = D.ram,
    [left, column] = lane(e, e.mx, e.mz),
    far = R.speed * DT;
  if (left <= 0.4 || B.went > R.length) {
    if (!column || B.went > R.length) {
      if (left <= 0.4) {
        play('slam', 0.8);
        shake(0.35);
      }
      return go(e, 'rest', R.rest / quick(), 'ram');
    }
    // straight into a column: this is the moment to hit it hard
    e.open = R.stun;
    B.ram = R.again + R.stun;
    play('crash');
    shake(0.9);
    stop(DATA.feel.freezeFlare);
    puff(e.x + e.mx * D.radius, 1.4, e.z + e.mz * D.radius, 44, 11, C.gold, 0.5, 0.7);
    ring(1, e.x, e.z, 1, 5, 0.5, C.gold, 1.2);
    return go(e, 'stun', R.stun);
  }
  e.x += e.mx * far;
  e.z += e.mz * far;
  B.went += far;
  puff(e.x - e.mx * 1.5, 0.2, e.z - e.mz * 1.5, 1, 3, C.dim, 0.7, 0.5);
  const side = Math.abs(dx * e.mz - dz * e.mx),
    ahead = dx * e.mx + dz * e.mz;
  if (!e.did && side < R.half + DATA.hero.radius * 0.6 && ahead > -0.5 && ahead < D.radius + 1)
    e.did = hurt(R.hit, R.name, e.mx * R.push, e.mz * R.push);
}
// the end of a phase: a blast of steam, help from the hatches, and something for the hero to heal with
function roar(e) {
  const D = e.D,
    help = D.calls[B.phase - 1];
  B.phase++;
  e.safe = true;
  e.open = 0;
  e.floor = Math.round(e.max * (D.phases[B.phase - 1] || 0));
  go(e, 'roar', D.roar.time);
  for (let i = 0; i < D.roar.orbs; i++) dropOrb(e.x + (i ? 3 : -3), e.z + 3);
  for (const [k, n] of Object.entries(help)) {
    W.mix[k] = (W.mix[k] || 0) + n;
    W.left += n;
  }
  Object.assign(B, { ram: 2, volley: 1, shock: 3 });
  play('alarm');
  shake(0.7);
  buzz(60);
  ring(1, e.x, e.z, 1, D.roar.reach, 0.5, C.white, 1.2);
  puff(e.x, 1.6, e.z, 50, 11, C.white, 0.6, 0.8);
  const dx = H.x - e.x,
    dz = H.z - e.z,
    m = hyp(dx, dz) || 1;
  if (m < D.roar.reach) {
    H.kx += (dx / m) * D.roar.push;
    H.kz += (dz / m) * D.roar.push;
  }
}
// beaten: everything else in the room stops, and it comes apart
function topple(e) {
  e.safe = true;
  e.burn = 0;
  go(e, 'die', e.D.fall);
  W.left = 0;
  W.mix = {};
  W.then = null;
  for (const l of [shots, bolts, strikes, shocks]) for (const o of l) o.on = false;
  for (const o of en) if (o.on && o !== e) kill(o);
  for (const o of strikes) o.on = false;
  H.inv = e.D.fall + 1;
  play('crash');
  shake(1);
  stop(DATA.feel.freezeFlare * 2);
}
function gone(e) {
  for (const [k, r, c] of [
    [1, 9, C.gold],
    [1, 6, C.white],
    [9, 6, C.ember],
    [9, 3.4, C.white],
    [3, 10, C.ember],
  ])
    ring(k, e.x, e.z, 1, r, 0.7, c, 1.3);
  puff(e.x, 1.5, e.z, 90, 15, C.ember, 0.6, 1);
  puff(e.x, 1.5, e.z, 40, 9, C.gold, 0.5, 0.9);
  play('flare', 1, 0.7);
  buzz(120);
  shake(1);
  kill(e);
  stop(DATA.feel.freezeFlare * 2);
}
function stepBoss(e, dx, dz, m) {
  const D = e.D,
    q = quick();
  for (const k of ['ram', 'volley', 'shock']) B[k] -= DT * q;
  e.t -= DT;
  // a phase ends as soon as it is not in the middle of something
  if (e.floor && e.hp <= e.floor && !e.safe && e.st !== 'act') return roar(e);
  const turn = (rate) => {
    const to = Math.atan2(dx, dz),
      lim = rate * q * DT;
    e.a += clamp(angLerp(e.a, to, 1) - e.a, -lim, lim);
  };
  let wx = 0,
    wz = 0;
  if (e.st === 'enter') {
    if (e.t <= 0) {
      e.safe = false;
      shake(1);
      play('impact');
      puff(e.x, 0.3, e.z, 60, 12, C.dim, 0.7, 0.8);
      e.again = 0.6;
      go(e, 'rest', D.drop.rest);
    }
  } else if (e.st === 'move') {
    turn(D.turn);
    if (m > D.slam.near * 0.8) {
      const s = D.speed * q,
        [ux, uz] = steer(e, dx, dz, m);
      wx = ux * s;
      wz = uz * s;
    }
    if (e.again <= 0) choose(e, m);
  } else if (e.st === 'wind') {
    // it follows you with its aim, then holds still for a moment before it goes
    if (B.does === 'ram' && e.t > D.ram.lock) turn(D.turn * 2);
    if (e.t <= 0) act(e);
  } else if (e.st === 'act') {
    if (B.does === 'ram') ram(e, dx, dz);
    else {
      turn(D.turn * 0.5);
      const V = D.volley;
      if ((B.next -= DT) <= 0 && B.shells > 0) {
        const [x, z] = B.shells % 2 ? near(V.spread) : [H.x, H.z];
        strike(x, z, V.radius, V.fall, V.hit, V.name, true);
        puff(e.x, 4, e.z, 8, 5, C.ember, 0.5, 0.4);
        play('launch');
        B.shells--;
        B.next = V.gap;
      }
      if (e.t <= 0 && B.shells <= 0) go(e, 'rest', V.rest / q, 'volley');
    }
  } else if (e.st === 'stun') {
    if (Math.random() < 0.5)
      spark(
        e.x + rnd(-1.4, 1.4),
        rnd(1, 3),
        e.z + rnd(-1.4, 1.4),
        rnd(-3, 3),
        4,
        rnd(-3, 3),
        C.gold,
        0.5,
        0.4,
      );
    if (e.t <= 0) go(e, 'move', 0);
  } else if (e.st === 'die') {
    if (Math.random() < 0.25) {
      const x = e.x + rnd(-1.6, 1.6),
        z = e.z + rnd(-1.6, 1.6),
        y = rnd(0.6, 3);
      ring(9, x, z, 0.2, rnd(0.8, 1.6), 0.25, C.ember, 1.2, y);
      puff(x, y, z, 8, 6, C.ember, 0.4, 0.5);
      play('burst', 0.5, 1.4);
      shake(0.15);
    }
    if (e.t <= 0) return gone(e);
  } else if (e.t <= 0) {
    // resting or roaring
    if (e.st === 'roar') {
      e.safe = false;
      if (D.says[B.phase]) tip(D.says[B.phase]);
    }
    e.again = D.again / q;
    go(e, 'move', 0);
  }
  if (e.st === 'act' && B.does === 'ram') return;
  e.vx += (wx - e.vx) * 0.08;
  e.vz += (wz - e.vz) * 0.08;
  e.x += e.vx * DT;
  e.z += e.vz * DT;
  collide(e, D.radius);
}

export { B, land, lane, stepBoss, topple };
