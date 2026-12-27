// Danger that is marked on the floor first: spots about to be hit, and rings that spread outwards.
import { DATA } from '../core/data.js';
import { H, shocks, strikes } from '../core/state.js';
import { C, DT, TAU, hyp, rnd } from '../core/util.js';
import { play, buzz } from '../core/audio.js';
import { puff, ring, shake, spark } from '../core/fx.js';
import { blast, hurt } from './damage.js';

function strike(x, z, r, wind, hit, name, falls = false, robots = 0) {
  const s = strikes.find((s) => !s.on);
  if (s) Object.assign(s, { on: true, x, z, r, wind, t: wind, hit, name, falls, robots });
}
// D holds how fast and far it goes, how wide it is, and what it does
function shock(x, z, D) {
  const s = shocks.find((s) => !s.on);
  if (s) Object.assign(s, { on: true, x, z, r: 0.5, did: false, D });
}
function stepStrikes() {
  for (const s of strikes) {
    if (!s.on) continue;
    s.t -= DT;
    if (s.t > 0) {
      if (!s.falls && Math.random() < 0.6)
        spark(s.x + rnd(-0.6, 0.6), 0.4, s.z + rnd(-0.6, 0.6), 0, rnd(2, 5), 0, C.ember, 0.45, 0.4);
      continue;
    }
    s.on = false;
    ring(1, s.x, s.z, 0.5, s.r * 1.2, 0.4, C.danger, 1.3);
    ring(9, s.x, s.z, 0.4, s.r * 0.8, 0.28, C.ember, 1.1);
    ring(3, s.x, s.z, s.r, s.r * 1.4, 0.4, C.ember, 0.9);
    puff(s.x, 0.4, s.z, 24, 8, C.danger, 0.45, 0.5);
    play('impact', 0.7, 1.25);
    shake(0.3);
    const dx = H.x - s.x,
      dz = H.z - s.z,
      m = hyp(dx, dz) || 1;
    if (m < s.r + DATA.hero.radius * 0.5) hurt(s.hit, s.name, (dx / m) * 8, (dz / m) * 8);
    if (s.robots) blast(s.x, s.z, s.r, s.robots, 10, true);
  }
  for (const s of shocks) {
    if (!s.on) continue;
    const D = s.D;
    s.r += D.speed * DT;
    if (s.r > D.reach) {
      s.on = false;
      continue;
    }
    for (let i = 0; i < 4; i++) {
      const a = rnd(TAU);
      spark(s.x + Math.cos(a) * s.r, 0.2, s.z + Math.sin(a) * s.r, 0, rnd(2, 5), 0, C.danger, 0.5, 0.35);
    }
    const dx = H.x - s.x,
      dz = H.z - s.z,
      m = hyp(dx, dz) || 1;
    if (s.did || Math.abs(m - s.r) > D.width) continue;
    // dodging, stepping or flying through it is safe
    if (hurt(D.hit, D.name, (dx / m) * 9, (dz / m) * 9)) {
      s.did = true;
      buzz(30);
    }
  }
}

export { strike, shock, stepStrikes };
