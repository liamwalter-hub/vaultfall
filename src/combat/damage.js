// Hits, defeats, and the Pull + Burn = Flare combo.
import { en, W, H, orbs, S, flares } from '../core/state.js';
import { DATA } from '../core/data.js';
import { number, puff, ring, shake, stop } from '../core/fx.js';
import { C, hyp, DT } from '../core/util.js';
import { play, buzz } from '../core/audio.js';

const alive = () => {
  let n = 0;
  for (const e of en) if (e.on) n++;
  return n;
};
function hitEnemy(e, base, dx, dz, knock, heavy) {
  if (!e.on) return;
  const crit = Math.random() < DATA.hero.critChance,
    dmg = Math.round(base * (crit ? DATA.hero.critMult : 1));
  e.hp -= dmg;
  e.flash = heavy ? 0.14 : 0.09;
  const k = (knock * DATA.feel.knock) / e.D.mass;
  e.kx += dx * k;
  e.kz += dz * k;
  number(
    e.x,
    e.k === 'bruiser' ? 2.6 : 1.7,
    e.z,
    dmg,
    crit ? C.gold : heavy ? C.star : C.white,
    crit ? 1.25 : heavy ? 1 : 0.78,
  );
  puff(e.x, 0.9, e.z, heavy ? 5 : 3, heavy ? 6 : 4, heavy ? C.star : C.white, 0.22, 0.3);
  if (heavy && e.k !== 'bruiser') interrupt(e);
  play('hit', heavy ? 0.7 : 0.45);
  if (e.hp <= 0) kill(e);
}
function interrupt(e) {
  e.token = false;
  if (e.st === 'wind' || e.st === 'act') {
    e.st = 'rest';
    e.t = 0.45;
    e.again = 0.8;
  }
}
function kill(e) {
  e.on = false;
  W.kills++;
  const b = e.k === 'bruiser';
  puff(e.x, 0.7, e.z, b ? 26 : 11, b ? 8 : 6, C.ember, b ? 0.5 : 0.34, 0.55);
  puff(e.x, 0.7, e.z, b ? 8 : 4, 3, C.white, 0.3, 0.3);
  ring(3, e.x, e.z, 0.6, b ? 3 : 1.7, 0.28, C.ember, 0.8);
  play('kill', b ? 1 : 0.6, b ? 0.6 : 1);
  if (b) {
    shake(0.3);
    stop(DATA.feel.freezeHeavy);
  }
  if (H.target === e) H.target = null;
  if (Math.random() < DATA.waves.orbChance) {
    const o = orbs.find((o) => !o.on);
    if (o) {
      o.on = true;
      o.x = e.x;
      o.z = e.z;
      o.t = 15;
    }
  }
}
function hurt(d, name, dx = 0, dz = 0) {
  if (H.inv > 0 || H.mercy > 0 || H.dead) return false;
  S.lastHit = name;
  if (!DATA.toggles.safe) H.hp -= d;
  H.mercy = DATA.hero.mercy;
  H.flash = 0.15;
  S.hurtV = 1;
  H.kx += dx;
  H.kz += dz;
  shake(d > 12 ? 0.5 : 0.22);
  if (d > 12) stop(DATA.feel.freezeHeavy);
  play('hurt');
  buzz(d > 12 ? 45 : 22);
  number(H.x, 2.1, H.z, d, C.danger, 1);
  if (H.hp <= 0) {
    H.hp = 0;
    H.dead = true;
    puff(H.x, 1, H.z, 50, 9, C.star, 0.5, 0.9);
    ring(9, H.x, H.z, 0.4, 4, 0.6, C.star, 1);
    play('flare', 0.7, 0.7);
    shake(0.6);
    S.state = 'down';
    S.downT = 0.9;
  }
  return true;
}
/* Pull + Burn on one enemy sets off a Flare. It uses up both effects on everyone it covers, so one tight crowd gives one big blast. */
function combos() {
  for (let guard = 0; guard < 12; guard++) {
    let best = null,
      bn = -1;
    for (const e of en) {
      if (!e.on || e.pull <= 0 || e.burn <= 0) continue;
      let n = 0;
      for (const o of en) if (o.on && o.pull > 0 && hyp(o.x - e.x, o.z - e.z) < DATA.flare.radius) n++;
      if (n > bn) {
        bn = n;
        best = e;
      }
    }
    if (!best) return;
    const f = flares.find((f) => !f.on);
    if (f) {
      f.on = true;
      f.x = best.x;
      f.z = best.z;
      f.t = DATA.flare.delay;
    }
    for (const o of en)
      if (o.on && hyp(o.x - best.x, o.z - best.z) < DATA.flare.radius) {
        o.pull = 0;
        o.burn = 0;
      }
    best.pull = best.burn = 0;
  }
}
function blast(x, z, r, dmg, knock) {
  let n = 0;
  for (const e of en) {
    if (!e.on) continue;
    const dx = e.x - x,
      dz = e.z - z,
      m = hyp(dx, dz);
    if (m < r + e.D.radius) {
      n++;
      hitEnemy(e, dmg, m > 0.01 ? dx / m : 1, m > 0.01 ? dz / m : 0, knock, true);
    }
  }
  return n;
}
function stepFlares() {
  for (const f of flares) {
    if (!f.on) continue;
    f.t -= DT;
    if (f.t <= 0) {
      const D = DATA.flare;
      f.on = false;
      W.flares++;
      ring(1, f.x, f.z, 0.5, D.radius * 1.35, 0.5, C.gold, 1.4);
      ring(1, f.x, f.z, 0.3, D.radius, 0.35, C.white, 1.2);
      ring(9, f.x, f.z, 0.6, D.radius, 0.38, C.gold, 1.3);
      ring(9, f.x, f.z, 0.3, D.radius * 0.6, 0.22, C.white, 1.1);
      ring(3, f.x, f.z, D.radius, D.radius * 1.7, 0.5, C.ember, 1);
      puff(f.x, 0.8, f.z, 60, 13, C.gold, 0.55, 0.7);
      puff(f.x, 0.8, f.z, 24, 7, C.white, 0.4, 0.4);
      play('flare');
      shake(0.7);
      buzz(60);
      number(f.x, 3, f.z, -1, C.gold, 1.7, 1);
      blast(f.x, f.z, D.radius, D.damage, D.knock);
      stop(DATA.feel.freezeFlare);
    }
  }
}

export { alive, hitEnemy, interrupt, kill, hurt, combos, blast, stepFlares };
