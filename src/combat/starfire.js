// The powers that carry on after the button is pressed: Corona, Comet Fall and the Supergiant ultimate.
import { H, S, W, en, cd, coronas, comets } from '../core/state.js';
import { DATA } from '../core/data.js';
import { C, DT, TAU, clamp, hyp, rnd } from '../core/util.js';
import { play, buzz } from '../core/audio.js';
import { puff, ring, shake, spark, stop } from '../core/fx.js';
import { blast, hitEnemy } from './damage.js';
import { G } from '../core/gear.js';
import { has } from '../core/levels.js';
import { ignite, tallOrder } from './effects.js';

const free = (pool) => pool.find((o) => !o.on) || pool[0];

function startCorona() {
  const D = DATA.corona,
    c = free(coronas);
  Object.assign(c, { on: true, x: H.x, z: H.z, t: D.duration, tick: 0 });
  c.lit.clear();
  play('corona');
  buzz(25);
  shake(0.25);
  ring(1, c.x, c.z, 0.4, D.radius * 1.2, 0.4, C.gold, 1.2);
  puff(c.x, 0.6, c.z, 26, 8, C.ember, 0.45, 0.5);
}
// Cracked Halo: a weaker ring that never goes out and moves with the hero
const halo = { on: false, x: 0, z: 0, tick: 0, lit: new Set() };
const haloed = () => !!G.fx.halo && has('corona') && !H.dead;
function stepHalo() {
  halo.on = haloed();
  if (!halo.on) return halo.lit.clear();
  halo.x = H.x;
  halo.z = H.z;
  halo.tick -= DT;
  if (!en.some((e) => e.on)) halo.lit.clear();
  if (halo.tick <= 0) scorch(halo, G.fx.halo.share);
}
// one beat of a ring of fire
function scorch(c, share = 1) {
  const D = DATA.corona;
  c.tick = D.every;
  for (const e of en) {
    if (!e.on) continue;
    const dx = e.x - c.x,
      dz = e.z - c.z,
      m = hyp(dx, dz) || 1;
    if (m > D.radius + e.D.radius) continue;
    // each ring sets a robot alight once, so a crowd held in a Sunwell gives one Flare, not a string of them
    if (!c.lit.has(e.id)) {
      c.lit.add(e.id);
      ignite(e);
    }
    hitEnemy(e, D.damage * share, dx / m, dz / m, D.knock, false, true);
  }
}
function stepCoronas() {
  const D = DATA.corona;
  stepHalo();
  for (const c of coronas) {
    if (!c.on) continue;
    c.t -= DT;
    c.tick -= DT;
    if (c.t <= 0) {
      c.on = false;
      continue;
    }
    for (let i = 0; i < 2; i++) {
      const a = rnd(TAU);
      spark(
        c.x + Math.cos(a) * D.radius,
        0.2,
        c.z + Math.sin(a) * D.radius,
        0,
        rnd(2, 4),
        0,
        C.ember,
        0.4,
        0.45,
      );
    }
    if (c.tick <= 0) scorch(c);
  }
}

function startComet(dx, dz, far) {
  const D = DATA.comet,
    c = free(comets),
    r = Math.min(far, D.range),
    { w, d } = DATA.room;
  Object.assign(c, {
    on: true,
    x: clamp(H.x + dx * r, -w / 2 + 1, w / 2 - 1),
    z: clamp(H.z + dz * r, -d / 2 + 1, d / 2 - 1),
    t: D.delay,
  });
  play('comet');
  buzz(15);
}
function stepComets() {
  const D = DATA.comet;
  for (const c of comets) {
    if (!c.on) continue;
    c.t -= DT;
    if (c.t > 0) {
      const [x, y, z] = cometAt(c);
      for (let i = 0; i < 2; i++)
        spark(x + rnd(-0.3, 0.3), y, z + rnd(-0.3, 0.3), 0, 1, 0, i ? C.gold : C.ember, 0.7, 0.4);
      continue;
    }
    c.on = false;
    ring(1, c.x, c.z, 0.5, D.radius * 1.3, 0.45, C.gold, 1.3);
    ring(9, c.x, c.z, 0.5, D.radius, 0.32, C.gold, 1.2);
    ring(9, c.x, c.z, 0.3, D.radius * 0.6, 0.2, C.white, 1.1);
    ring(3, c.x, c.z, D.radius, D.radius * 1.5, 0.6, C.ember, 1);
    puff(c.x, 0.5, c.z, 44, 11, C.gold, 0.5, 0.65);
    puff(c.x, 0.5, c.z, 16, 6, C.white, 0.4, 0.4);
    play('impact');
    shake(0.6);
    buzz(45);
    const before = W.kills;
    blast(c.x, c.z, D.radius, D.damage, D.knock, true);
    tallOrder(W.kills - before);
    stop(DATA.feel.freezeHeavy);
  }
}
// it falls in from the upper left, faster and faster
function cometAt(c) {
  const k = Math.max(0, c.t / DATA.comet.delay),
    up = 1 - (1 - k) * (1 - k);
  return [c.x - up * 6, up * 15, c.z - up * 3];
}

function startSuper() {
  const D = DATA.super;
  H.charge = 0;
  H.fly = D.duration;
  H.extra = 0;
  for (const k in cd) cd[k] = 0;
  play('super');
  buzz(70);
  shake(0.6);
  ring(1, H.x, H.z, 0.5, D.radius * 1.3, 0.5, C.gold, 1.4);
  ring(1, H.x, H.z, 0.3, D.radius, 0.35, C.white, 1.2);
  ring(9, H.x, H.z, 0.5, D.radius, 0.35, C.star, 1.1);
  puff(H.x, 0.8, H.z, 50, 11, C.star, 0.5, 0.7);
  puff(H.x, 0.8, H.z, 20, 7, C.gold, 0.5, 0.6);
  blast(H.x, H.z, D.radius, D.damage, D.knock, true);
  stop(DATA.feel.freezeFlare);
}
function stepSuper() {
  if (H.fly <= 0) return;
  H.fly -= DT;
  H.inv = Math.max(H.inv, H.fly > 0 ? DT * 2 : 0.4); // a moment of safety on landing
  for (let i = 0; i < 2; i++)
    spark(
      H.x + rnd(-0.3, 0.3),
      S.lift + 0.3,
      H.z + rnd(-0.3, 0.3),
      0,
      -1,
      0,
      i ? C.star : C.gold,
      0.55,
      0.45,
    );
  if (H.fly <= 0) {
    play('land');
    ring(1, H.x, H.z, 0.4, 2.4, 0.35, C.star, 1);
    puff(H.x, 0.3, H.z, 14, 5, C.star, 0.35, 0.4);
  }
}

export { halo, startCorona, stepCoronas, startComet, stepComets, cometAt, startSuper, stepSuper };
