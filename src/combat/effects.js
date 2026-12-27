// The special effects that gold and crimson gear carries. Each one acts only while G.fx holds it.
// The simplest are a line or two in the power they change; the rest are here.
import { DATA } from '../core/data.js';
import { H, S, W, cd, en, gifts } from '../core/state.js';
import { G } from '../core/gear.js';
import { most, scale } from '../core/levels.js';
import { C, DT, hyp } from '../core/util.js';
import { play, buzz } from '../core/audio.js';
import { number, puff, ring, shake, spark } from '../core/fx.js';
import { blast, hitEnemy, interrupt } from './damage.js';

// what every fire effect does to a robot
const ignite = (e) => {
  if (e.burn <= 0) e.burnT = 1;
  e.burn = DATA.burn.time;
};
const each = (x, z, r, act) => {
  for (const e of en) if (e.on && !e.safe && hyp(e.x - x, e.z - z) < r + e.D.radius) act(e);
};

/* Boots of the Late Arrival: robots the dodge passes through are towed along behind */
const towed = new Set();
function tow() {
  const E = G.fx.late;
  if (!E) return;
  each(H.x, H.z, DATA.hero.radius + E.reach, (e) => {
    if (e.D.boss || towed.has(e.id)) return;
    towed.add(e.id);
    puff(e.x, 0.8, e.z, 6, 4, C.gold, 0.35, 0.35);
    if (towed.size === 1) play('well', 0.4, 2);
  });
  for (const e of en) {
    if (!e.on || !towed.has(e.id)) continue;
    const side = ((e.i % 5) - 2) * 0.35,
      x = H.x - H.ddx * 1.4 + H.ddz * side,
      z = H.z - H.ddz * 1.4 - H.ddx * side;
    e.x += (x - e.x) * 0.4;
    e.z += (z - e.z) * 0.4;
    e.vx = e.vz = 0;
    e.pull = DATA.pull.linger;
    if (e.D.open) e.open = e.D.open;
    if (e.k !== 'bruiser') interrupt(e);
  }
}
const letGo = () => towed.clear();

/* Idle Gossip: a Spark that lands jumps to the nearest robot beside the one it hit */
function gossip(from) {
  const E = G.fx.gossip;
  if (!E) return;
  let best = null,
    reach = E.reach;
  for (const e of en) {
    if (!e.on || e === from || e.safe) continue;
    const m = hyp(e.x - from.x, e.z - from.z);
    if (m < reach) {
      reach = m;
      best = e;
    }
  }
  if (!best) return;
  const dx = best.x - from.x,
    dz = best.z - from.z,
    m = hyp(dx, dz) || 1;
  for (let i = 1; i < 6; i++)
    spark(from.x + (dx * i) / 6, 1, from.z + (dz * i) / 6, 0, 0.3, 0, C.star, 0.45, 0.22);
  hitEnemy(
    best,
    DATA.spark.damage * (1 + G.spark) * (E.share / 100),
    dx / m,
    dz / m,
    DATA.spark.knock,
    false,
  );
}

/* Short Fuse: being hurt sets fire to everything close */
function flareUp() {
  const E = G.fx.fuse;
  if (!E || H.fuse > 0 || H.dead) return;
  H.fuse = E.every;
  ring(1, H.x, H.z, 0.4, E.radius * 1.2, 0.4, C.ember, 1.3);
  ring(9, H.x, H.z, 0.4, E.radius * 0.8, 0.28, C.ember, 1);
  puff(H.x, 0.7, H.z, 34, 9, C.ember, 0.45, 0.5);
  play('burst', 0.8, 1.2);
  each(H.x, H.z, E.radius, ignite);
  blast(H.x, H.z, E.radius, E.damage, E.knock);
}

/* Kindling Coat: a Flare that catches robots heals */
function kindle(caught) {
  const E = G.fx.kindle;
  if (!E || !caught || H.dead) return;
  const n = Math.round(
    Math.min(Math.min(caught * E.heal, E.most) * scale(H.level) * (1 + G.mend), most() - H.hp),
  );
  if (n < 1) return;
  H.hp += n;
  number(H.x, 2.1, H.z, n, C.heal, 1);
  puff(H.x, 0.8, H.z, 12, 3, C.heal, 0.35, 0.5);
}

/* Parting Gift: the blast waits a moment, so a crowd goes off one after another */
function part(e) {
  if (!G.fx.parting || e.burn <= 0) return;
  const g = gifts.find((g) => !g.on);
  if (g) Object.assign(g, { on: true, x: e.x, z: e.z, t: G.fx.parting.delay });
}
function stepGifts() {
  for (const g of gifts) {
    if (!g.on || (g.t -= DT) > 0) continue;
    g.on = false;
    const E = G.fx.parting;
    if (!E) continue;
    ring(1, g.x, g.z, 0.4, E.radius * 1.2, 0.35, C.ember, 1.3);
    ring(9, g.x, g.z, 0.3, E.radius * 0.8, 0.25, C.ember, 1.1);
    puff(g.x, 0.7, g.z, 16, 8, C.gold, 0.4, 0.4);
    play('burst', 0.6, 1.5);
    shake(0.15);
    each(g.x, g.z, E.radius, ignite);
    blast(g.x, g.z, E.radius, E.damage, E.knock, true);
  }
}

/* Sleepless Star: beating robots keeps the flight going */
function lastLonger() {
  const E = G.fx.star;
  if (!E || H.fly <= 0) return;
  const more = Math.min(E.time, E.most - H.extra);
  H.extra += more;
  H.fly += more;
}

/* Rent Due: a dodge in a fight is paid for in health, but never with the last of it. Running away is free. */
function payRent() {
  const E = G.fx.rent;
  if (!E || W.chase || !en.some((e) => e.on)) return;
  const n = Math.min(Math.round((most() * E.cost) / 100), Math.ceil(H.hp) - 1);
  if (n < 1) return;
  H.hp -= n;
  number(H.x, 2.1, H.z, n, C.danger, 0.7);
}

/* Tall Order: the comet comes straight back */
function tallOrder(beaten) {
  if (!G.fx.comet || beaten < G.fx.comet.beats) return;
  cd.comet = 0;
  play('full', 0.7);
  buzz(20);
}
function stepEffects() {
  if (H.fuse > 0) H.fuse -= DT;
  if (H.backT > 0) H.backT -= DT;
  stepGifts();
}

export {
  ignite,
  each,
  tow,
  letGo,
  gossip,
  flareUp,
  kindle,
  part,
  lastLonger,
  payRent,
  tallOrder,
  stepEffects,
};
