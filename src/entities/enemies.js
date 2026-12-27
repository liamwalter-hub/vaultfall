// Enemy behaviour. At most waves.maxAttackers may attack at once; the rest circle.
import { en, H, S, shots, N, W } from '../core/state.js';
import { hatches } from '../world/room.js';
import { hyp, rnd, C, DT, TAU, clamp, angLerp } from '../core/util.js';
import { DATA } from '../core/data.js';
import { puff, spark, number, ring, shake } from '../core/fx.js';
import { V, cam } from '../core/scene.js';
import { clearShot, collide } from '../world/collision.js';
import { kill, interrupt, hurt, wound } from '../combat/damage.js';
import { play } from '../core/audio.js';
import { scale } from '../core/levels.js';
import { meet } from '../world/mission.js';
import { land, stepBoss } from './boss.js';
import { G } from '../core/gear.js';

let count = 0;
// the directions a Shooter fires in, measured from straight ahead
const fanOf = ({ fan = 1 }) =>
  Array.from({ length: fan }, (_, i) => ((i - (fan - 1) / 2) * DATA.elite.fanWide * Math.PI) / 180);

// an ordinary robot made bigger and tougher, with two modifiers
function eliteOf({ kind, name, tip, mods, tough = 1 }) {
  const D = DATA.enemies[kind],
    { size, health, hit, xp, fan } = DATA.elite,
    e = { ...D, name, tip, health: health * tough, hit, xp: xp * tough };
  for (const k of ['height', 'radius', 'slamRadius', 'reach', 'strike', 'lungeTime']) if (D[k]) e[k] *= size;
  if (kind === 'shooter') e.fan = fan;
  if (mods.includes('frenzied'))
    for (const k of ['speed', 'windUp', 'rest', 'again']) e[k] *= DATA.modifiers.frenzied[k];
  return e;
}
// Warded: nothing can hurt it until its escorts are beaten, including any still on their way in.
const escorts = (e) => !!DATA.room.elite && DATA.room.elite.escorts.includes(e.k) && !e.mods;
function stepWard(e) {
  const held = en.some((o) => o.on && escorts(o)) || DATA.room.elite.escorts.some((k) => W.mix[k] > 0);
  if (held === e.safe) return;
  e.safe = held;
  if (held) return;
  ring(9, e.x, e.z, 2, 3.4, 0.35, C.ward, 1);
  ring(1, e.x, e.z, 1, 6, 0.6, C.ward, 1.2);
  puff(e.x, 1.2, e.z, 34, 9, C.ward, 0.45, 0.6);
  play('shatter');
  shake(0.4);
  Object.assign(e, { st: 'rest', t: DATA.modifiers.warded.daze, token: false });
}
/* Phasing: it vanishes, and steps out beside the hero. Held in a Sunwell, it can't. */
function phase(e) {
  const P = DATA.modifiers.phasing;
  if ((e.trick -= DT) > 0 || e.st !== 'move' || e.inWell || e.pull > 0) return;
  e.trick = P.every * rnd(0.8, 1.2);
  const a = rnd(TAU);
  for (const there of [0, 1]) {
    if (there) {
      Object.assign(e, { x: H.x + Math.sin(a) * P.near, z: H.z + Math.cos(a) * P.near, vx: 0, vz: 0 });
      collide(e, e.D.radius);
      Object.assign(e, { px: e.x, pz: e.z, born: P.wait, again: P.wait });
    }
    ring(9, e.x, e.z, there ? 2 : 0.5, there ? 0.5 : 2, 0.35, C.star, 1);
    puff(e.x, 1, e.z, 20, 6, C.star, 0.4, 0.45);
  }
  play('flash', 0.7, 0.7);
}
/* Magnetic: rings close in, then for a moment it drags the hero towards it */
function magnet(e, ux, uz, m) {
  const P = DATA.modifiers.magnetic,
    was = e.trick;
  e.trick -= DT;
  if (was > 0 && e.trick <= 0) play('well', 0.8, 0.8);
  if (e.trick <= 0 && Math.floor(was * 5) !== Math.floor(e.trick * 5))
    ring(1, e.x, e.z, P.reach, 1, 0.55, C.ward, 1.1);
  if (e.trick < -P.warn && m < P.reach && m > 2.2 && H.dodge <= 0 && H.fly <= 0) {
    H.kx -= ux * P.pull * DT;
    H.kz -= uz * P.pull * DT;
  }
  if (e.trick < -P.warn - P.time) e.trick = P.every * rnd(0.8, 1.2);
}
// "at" is a place to appear, instead of a hatch
function spawn(k, at) {
  const e = en.find((e) => !e.on);
  if (!e) return false;
  const all = hatches(),
    far = (d) => hyp(d[0] - H.x, d[1] - H.z),
    ds = all.filter((d) => far(d) > 6),
    d = at || ds[(Math.random() * ds.length) | 0] || all.reduce((a, b) => (far(b) > far(a) ? b : a)),
    lead = k === 'elite' && DATA.room.elite,
    D = lead ? eliteOf(lead) : DATA.enemies[k],
    health = Math.round(D.health * scale(W.level));
  Object.assign(e, {
    on: true,
    id: ++count,
    k: lead ? lead.kind : k,
    D,
    x: d[0] + rnd(-1.2, 1.2),
    z: d[1] + rnd(-0.8, 0.8),
    vx: 0,
    vz: 0,
    kx: 0,
    kz: 0,
    hp: health,
    max: health,
    st: 'move',
    t: 0,
    token: false,
    wait: 0,
    again: rnd(0.3, 1),
    hold: 0,
    flash: 0,
    pull: 0,
    inWell: false,
    burn: 0,
    burnT: 0,
    ward: 0,
    wardT: 0,
    open: 0,
    mods: lead ? lead.mods : null,
    trick: 2.5,
    safe: false,
    floor: 0,
    side: Math.random() < 0.5 ? 1 : -1,
    ring: D.ring || rnd(3.4, 5.6),
    born: 0.4,
    did: false,
    bob: rnd(6),
  });
  if (lead || D.boss) S.lead = e;
  if (D.boss) land(e);
  e.px = e.x;
  e.pz = e.z;
  e.a = Math.atan2(H.x - e.x, H.z - e.z);
  puff(e.x, 0.3, e.z, 4, 2, C.danger, 0.3, 0.4);
  if (D.tip) meet(k, D.tip);
  if (lead) for (const m of lead.mods) if (!D.tip) meet('mod-' + m, DATA.modifiers[m].tip);
  return true;
}
const onScreen = (e) => {
  V.set(e.x, 0.8, e.z).project(cam);
  return Math.abs(V.x) < 0.96 && Math.abs(V.y) < 0.94;
};
function tokens() {
  let used = 0,
    best = null;
  for (const e of en) {
    if (!e.on) continue;
    if (e.token) used++;
    else if (
      e.D.hit &&
      !e.D.boss &&
      e.st === 'move' &&
      e.again <= 0 &&
      e.born <= 0 &&
      !e.inWell &&
      hyp(e.x - H.x, e.z - H.z) < e.D.engage &&
      (!best || e.wait > best.wait) &&
      (e.k !== 'shooter' || (onScreen(e) && clearShot(e.x, e.z, H.x, H.z)))
    )
      best = e;
  }
  const most = S.lead?.D.boss ? S.lead.D.helpers : DATA.waves.maxAttackers;
  if (best && used < most) {
    best.token = true;
    best.hold = 4;
    best.wait = 0;
  }
}
/* Support: a pulse that puts a shield on the nearest few others. Any power interrupts it. */
const wardable = (e, o) => o.on && o.k !== 'support' && o.ward <= 0 && hyp(o.x - e.x, o.z - e.z) < e.D.reach;
function ward(e) {
  const D = e.D;
  ring(1, e.x, e.z, 0.5, D.reach, 0.5, C.ward, 1);
  play('ward', 0.7);
  for (let n = 0; n < D.wards; n++) {
    let best = null,
      bd = 1e9;
    for (const o of en) {
      const m = hyp(o.x - e.x, o.z - e.z);
      if (m < bd && wardable(e, o)) {
        bd = m;
        best = o;
      }
    }
    if (!best) return;
    best.ward = Math.round(D.ward * scale(W.level));
    best.wardT = D.wardTime;
    for (let i = 1; i < 6; i++)
      spark(
        e.x + ((best.x - e.x) * i) / 6,
        1.4 - i * 0.1,
        e.z + ((best.z - e.z) * i) / 6,
        0,
        0.4,
        0,
        C.ward,
        0.4,
        0.4,
      );
  }
}
// turns towards an angle; a Shieldbearer can only turn so fast, so it can be outrun
const face = (e, a, ease) => {
  const to = angLerp(e.a, a, ease),
    lim = e.D.turn * DT;
  return e.D.turn ? e.a + clamp(to - e.a, -lim, lim) : to;
};
// the nearest other Shooter, if it is close enough for one Sunwell to catch both
function crowding(e, reach) {
  let best = null;
  for (const o of en) {
    if (o === e || !o.on || o.k !== 'shooter') continue;
    const m = hyp(o.x - e.x, o.z - e.z);
    if (m < reach) {
      reach = m;
      best = o;
    }
  }
  return best;
}
function stepEnemy(e) {
  const D = e.D;
  e.px = e.x;
  e.pz = e.z;
  e.flash -= DT;
  e.pull -= DT;
  e.born -= DT;
  e.again -= DT;
  e.wait += DT;
  e.open -= DT;
  if (e.ward > 0 && (e.wardT -= DT) <= 0) e.ward = 0;
  if (e.burn > 0) {
    e.burn -= DT;
    e.burnT -= DT;
    if (Math.random() < 0.18)
      spark(e.x + rnd(-0.3, 0.3), rnd(0.4, 1.3), e.z + rnd(-0.3, 0.3), 0, 2, 0, C.ember, 0.35, 0.35);
    if (e.burnT <= 0) {
      e.burnT = 1;
      const d = Math.round((DATA.burn.total / DATA.burn.time) * scale(H.level) * (1 + G.damage));
      wound(e, d);
      number(e.x, 1.5, e.z, d, C.ember, 0.6, 0.5);
      if (e.hp <= 0) {
        kill(e);
        return;
      }
    }
  }
  let dx = H.x - e.x,
    dz = H.z - e.z,
    m = hyp(dx, dz) || 0.01;
  if (D.boss) return stepBoss(e, dx, dz, m);
  if (e.mods?.includes('warded')) stepWard(e);
  const ux = dx / m,
    uz = dz / m;
  if (e.mods?.includes('phasing')) phase(e);
  if (e.mods?.includes('magnetic')) magnet(e, ux, uz, m);
  let wx = 0,
    wz = 0,
    acc = 9;
  if (e.inWell) {
    if (e.k !== 'bruiser') interrupt(e);
  }
  if (e.st === 'move' && !e.inWell) {
    let r,
      s = D.speed;
    if (e.token) {
      e.hold -= DT;
      if (e.hold < 0) {
        e.token = false;
        e.again = 0.5;
      }
    }
    if (D.keep) {
      const d = m - D.keep;
      if (W.of && m > 2.5 && !clearShot(e.x, e.z, H.x, H.z)) {
        // in a mission, come out from behind cover, so the last robot in a room can't hide;
        // going partly sideways, so it can't get stuck pushing straight at a column
        wx = ux * 0.7 - uz * e.side * 0.7;
        wz = uz * 0.7 + ux * e.side * 0.7;
      } else if (Math.abs(d) > 1) {
        wx = ux * Math.sign(d);
        wz = uz * Math.sign(d);
      } else {
        wx = -uz * e.side * 0.5;
        wz = ux * e.side * 0.5;
      }
      const o = DATA.room.spread && e.k === 'shooter' && crowding(e, DATA.room.spread);
      if (o) {
        // circle away from it, so the two of them fire from different sides
        const s = (e.x - o.x) * -uz + (e.z - o.z) * ux;
        if (Math.abs(s) > 0.3) e.side = Math.sign(s);
        wx = wx * 0.5 - uz * e.side;
        wz = wz * 0.5 + ux * e.side;
        const n = hyp(wx, wz) || 1;
        wx /= n;
        wz /= n;
      }
      if (
        e.k === 'support'
          ? e.again <= 0 && e.born <= 0 && en.some((o) => wardable(e, o))
          : e.token && m < D.engage
      ) {
        e.st = 'wind';
        e.t = D.windUp;
      }
    } else if (e.token) {
      wx = ux;
      wz = uz;
      if (m < D.strike) {
        e.st = 'wind';
        e.t = D.windUp;
        e.did = false;
        if (e.k === 'bruiser') {
          const r = Math.min(m, D.reach);
          e.mx = e.x + ux * r;
          e.mz = e.z + uz * r;
        }
      }
    } else {
      r = e.ring + (e.k === 'bruiser' ? 0.8 : 0);
      if (m > r + 0.8) {
        wx = ux;
        wz = uz;
      } else {
        const p = clamp((m - r) * 0.9, -1, 1);
        wx = -uz * e.side * 0.55 + ux * p;
        wz = ux * e.side * 0.55 + uz * p;
      }
    }
    wx *= s;
    wz *= s;
    e.a = face(e, Math.atan2(dx, dz), 0.14);
  } else if (e.st === 'wind') {
    e.t -= DT;
    if (e.k !== 'bruiser') e.a = face(e, Math.atan2(dx, dz), e.t > 0.12 ? 0.2 : 0);
    if (e.t <= 0) {
      e.st = 'act';
      e.t = D.lungeTime || 0.12;
      e.mx = e.k === 'bruiser' ? e.mx : Math.sin(e.a);
      e.mz = e.k === 'bruiser' ? e.mz : Math.cos(e.a);
      if (e.k === 'support') ward(e);
      if (e.k === 'shooter') {
        // an elite fires a whole fan of them
        for (const turn of fanOf(D)) {
          const b = shots.find((b) => !b.on);
          if (!b) break;
          const sx = Math.sin(e.a + turn),
            sz = Math.cos(e.a + turn);
          Object.assign(b, {
            on: true,
            x: e.x + sx * 0.8,
            z: e.z + sz * 0.8,
            vx: sx * D.shotSpeed,
            vz: sz * D.shotSpeed,
            t: 2.4,
          });
        }
        play('shot', 0.8);
      }
      if (e.k === 'bruiser') {
        ring(1, e.mx, e.mz, 0.6, D.slamRadius * 1.2, 0.4, C.danger, 1.2);
        puff(e.mx, 0.2, e.mz, 22, 7, C.danger, 0.4, 0.5);
        play('slam');
        shake(0.28);
        const hx = H.x - e.mx,
          hz = H.z - e.mz,
          hm = hyp(hx, hz);
        if (hm < D.slamRadius + DATA.hero.radius * 0.5)
          hurt(D.hit, D.name, (hx / (hm || 1)) * 9, (hz / (hm || 1)) * 9);
      }
    }
  } else if (e.st === 'act') {
    e.t -= DT;
    if (D.lungeSpeed) {
      wx = e.mx * D.lungeSpeed;
      wz = e.mz * D.lungeSpeed;
      acc = 60;
      if (!e.did && m < D.radius + DATA.hero.radius + 0.2) {
        e.did = true;
        const push = D.bash || 2;
        hurt(D.hit, D.name, e.mx * push, e.mz * push);
      }
    }
    if (e.t <= 0) {
      e.st = 'rest';
      e.t = D.rest;
    }
  } else if (e.st === 'rest') {
    e.t -= DT;
    if (e.t <= 0) {
      e.st = 'move';
      e.token = false;
      e.again = D.again * rnd(0.7, 1.4);
    }
  }
  if (!e.inWell) {
    const k = Math.min(1, acc * DT);
    e.vx += (wx - e.vx) * k;
    e.vz += (wz - e.vz) * k;
  }
  const q = Math.exp(-7 * DT);
  e.kx *= q;
  e.kz *= q;
  e.x += (e.vx + e.kx) * DT;
  e.z += (e.vz + e.kz) * DT;
  if (collide(e, D.radius) && !e.inWell) {
    e.x += -uz * e.side * D.speed * DT * 0.8;
    e.z += ux * e.side * D.speed * DT * 0.8;
  }
  e.bob += hyp(e.vx, e.vz) * DT * 2.4;
  e.inWell = false;
}
function stepCrowd() {
  tokens();
  for (const e of en) if (e.on) stepEnemy(e);
  for (let i = 0; i < N; i++) {
    const a = en[i];
    if (!a.on) continue;
    for (let j = i + 1; j < N; j++) {
      const b = en[j];
      if (!b.on) continue;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        r = (a.D.radius + b.D.radius) * (a.pull > 0 && b.pull > 0 ? 0.85 : 1.15),
        q = dx * dx + dz * dz;
      if (q < r * r) {
        const m = Math.sqrt(q) || 0.01,
          p = ((r - m) * 0.35) / m,
          ta = a.D.mass + b.D.mass;
        a.x -= ((dx * p * b.D.mass) / ta) * 2;
        a.z -= ((dz * p * b.D.mass) / ta) * 2;
        b.x += ((dx * p * a.D.mass) / ta) * 2;
        b.z += ((dz * p * a.D.mass) / ta) * 2;
      }
    }
    const dx = a.x - H.x,
      dz = a.z - H.z,
      r = a.D.radius + DATA.hero.radius * 0.8,
      m = hyp(dx, dz) || 0.01;
    if (m < r && H.dodge <= 0 && H.fly <= 0) {
      if (a.D.boss) {
        H.x -= (dx / m) * (r - m);
        H.z -= (dz / m) * (r - m);
        continue;
      }
      a.x += (dx / m) * (r - m) * 0.6;
      a.z += (dz / m) * (r - m) * 0.6;
      if (a.k === 'bruiser') {
        H.x -= (dx / m) * (r - m) * 0.4;
        H.z -= (dz / m) * (r - m) * 0.4;
      }
    }
  }
}

export { spawn, escorts, fanOf, stepCrowd };
