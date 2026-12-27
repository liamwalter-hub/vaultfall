// Sends in the robots: endless waves in the arena, or a room's own list during a mission.
import { DATA } from '../core/data.js';
import { H, W } from '../core/state.js';
import { say } from '../ui/hud.js';
import { play } from '../core/audio.js';
import { DT, clamp, rnd } from '../core/util.js';
import { alive } from '../combat/damage.js';
import { strike } from '../combat/strikes.js';
import { shake } from '../core/fx.js';
import { spawn } from '../entities/enemies.js';
import { roomClear, unjam, meet } from './mission.js';

const sum = (mix) => Object.values(mix).reduce((a, b) => a + b, 0);
const send = (mix) => {
  W.mix = { ...mix };
  W.left = sum(mix);
};
function nextWave() {
  const n = ++W.n;
  W.spawn = 0;
  W.then = null;
  if (W.of) {
    const { then, ...mix } = DATA.room.waves[n - 1];
    W.then = then;
    send(mix);
    if (n > 1) play('wave', 0.6);
    return;
  }
  const D = DATA.waves,
    total = D.first + D.perWave * (n - 1),
    // from one wave on, one more every so many waves, up to a limit
    some = (from, every, most) => (n >= from ? Math.min(most, 1 + Math.floor((n - from) / every)) : 0);
  const m = (W.mix = {
    bruiser: some(D.bruiserFrom, D.bruiserEvery, D.bruiserMax),
    shield: some(D.shieldFrom, D.shieldEvery, D.shieldMax),
    support: some(D.supportFrom, D.supportEvery, D.supportMax),
    shooter: n >= D.shooterFrom ? Math.round(total * D.shooterShare) : 0,
  });
  const special = m.bruiser + m.shield + m.support + m.shooter;
  W.left = Math.max(special, total);
  m.swarmer = W.left - special;
  say('Wave ' + n);
  play('wave', 0.8);
}
// one of a mix of robots, by how many of each there are
function anyOf(mix, all) {
  let at = Math.random() * all,
    k = 'swarmer';
  for (const [kind, n] of Object.entries(mix)) {
    k = kind;
    if ((at -= n) < 0) break;
  }
  return k;
}
/* Getting out while the place comes down. A few robots give chase, but only so many in each room, so there is
   nothing to gain by staying. The steel falls faster the longer you take. */
function stepEscape(c) {
  const F = DATA.job.escape.falls,
    { w, d } = DATA.room;
  if (c.for < DATA.job.escape.jam && c.for + DT >= DATA.job.escape.jam) unjam();
  c.for += DT;
  if (c.total > 0 && (c.t -= DT) <= 0 && alive() < c.most) {
    c.t = c.every;
    if (spawn(anyOf(c.mix, sum(c.mix)))) c.total--;
  }
  if ((c.fall -= DT) > 0) return;
  c.fall = Math.max(F.least, F.every * (1 - c.for / F.after)) * rnd(0.6, 1.4);
  // some fall where you are heading, so standing still and running blindly are both bad ideas
  const ahead = rnd(1.4),
    x = H.x + H.vx * ahead + rnd(-F.near, F.near),
    z = H.z + H.vz * ahead + rnd(-F.near, F.near) * 0.8;
  strike(
    clamp(x, 1 - w / 2, w / 2 - 1),
    clamp(z, 1 - d / 2, d / 2 - 1),
    F.radius,
    F.wind,
    F.hit,
    F.name,
    true,
    F.robots,
  );
  shake(DATA.job.escape.shake);
}
function stepWaves() {
  if (W.chase) return stepEscape(W.chase);
  if (!W.on) return;
  if (W.left > 0) {
    W.spawn -= DT;
    if (W.spawn <= 0 && alive() < DATA.waves.maxAlive) {
      W.spawn = DATA.waves.spawnEvery;
      let k = anyOf(W.mix, W.left);
      if (W.mix.elite) k = 'elite'; // it leads its escorts in
      if (spawn(k)) {
        W.left--;
        W.mix[k]--;
      }
    }
    W.gap = W.of ? DATA.doors.nextWave : DATA.waves.gap;
  } else if (W.then && alive() <= DATA.packs.left) {
    // the first pack is nearly beaten, so in comes the second
    send(W.then);
    W.then = null;
    W.spawn = DATA.packs.delay;
    say(DATA.packs.says);
    play('wave', 0.8);
    meet('pack', DATA.packs.tip);
  } else if (alive() === 0) {
    if (W.of && W.n === W.of) {
      W.on = false;
      roomClear();
      return;
    }
    W.gap -= DT;
    if (W.gap <= 0) nextWave();
  }
}

export { stepWaves };
