// Hits, defeats, and the Pull + Burn = Flare combo.
import { en, W, H, orbs, S, flares } from '../core/state.js';
import { DATA } from '../core/data.js';
import { number, puff, ring, shake, stop } from '../core/fx.js';
import { C, clamp, hyp, DT } from '../core/util.js';
import { play, buzz } from '../core/audio.js';
import { scale } from '../core/levels.js';
import { earn } from '../world/mission.js';
import { strike } from './strikes.js';
import { topple } from '../entities/boss.js';
import { spawn } from '../entities/enemies.js';
import { G } from '../core/gear.js';
import { spoils } from '../world/loot.js';
import { flareUp, kindle, lastLonger, part } from './effects.js';

const alive = () => {
  let n = 0;
  for (const e of en) if (e.on) n++;
  return n;
};
// Is a hit moving along dx, dz about to meet a raised shield?
const guarded = (e) => e.D.arc && e.open <= 0 && e.st !== 'rest';
const facing = (e, dx, dz) =>
  -(dx * Math.sin(e.a) + dz * Math.cos(e.a)) > Math.cos((e.D.arc * Math.PI) / 180);
// Takes health off a robot. A Support's shield goes first. Whatever lands charges the ultimate.
function wound(e, dmg) {
  if (e.safe) return;
  const all = Math.min(dmg, e.hp - e.floor + e.ward),
    soaked = Math.min(e.ward, dmg);
  if (soaked) {
    e.ward -= soaked;
    if (e.ward <= 0) {
      ring(9, e.x, e.z, 1, 1.5, 0.2, C.ward, 0.9);
      puff(e.x, 0.9, e.z, 6, 5, C.ward, 0.3, 0.3);
    }
  }
  e.hp = Math.max(e.floor, e.hp - dmg + soaked);
  if (H.ult && H.fly <= 0 && H.charge < 1) {
    H.charge = Math.min(1, H.charge + (all / scale(H.level) / DATA[H.ult].charge) * (1 + G.charge));
    if (H.charge === 1) {
      play('full');
      buzz(30);
    }
  }
}
// "above" is for attacks that come down on a robot, which no shield can face
function hitEnemy(e, base, dx, dz, knock, heavy, above = false) {
  if (!e.on) return;
  if (e.safe) {
    play('block', 0.5);
    puff(e.x - dx * e.D.radius, 1.2, e.z - dz * e.D.radius, 4, 4, e.mods ? C.ward : C.white, 0.25, 0.2);
    return;
  }
  const crit = Math.random() < DATA.hero.critChance + G.crit,
    warded = e.ward > 0,
    blocked = !above && guarded(e) && facing(e, dx, dz);
  let dmg = base * scale(H.level) * (1 + G.damage) * (crit ? DATA.hero.critMult : 1);
  const stunned = e.D.boss && e.open > 0;
  if (stunned) dmg *= e.D.stunned;
  if (blocked) {
    dmg *= 1 - (heavy ? e.D.blockPower : e.D.block);
    play('block', 0.6);
    puff(e.x - dx * 0.7, 1, e.z - dz * 0.7, 4, 4, C.white, 0.22, 0.2);
    if (!heavy) knock = 0;
  }
  if (heavy && e.D.open) e.open = e.D.open; // a power knocks the shield aside
  dmg = Math.max(1, Math.round(dmg));
  wound(e, dmg);
  e.flash = heavy ? 0.14 : blocked ? 0 : 0.09;
  const k = (knock * DATA.feel.knock) / e.D.mass;
  e.kx += dx * k;
  e.kz += dz * k;
  number(
    e.x,
    e.D.height,
    e.z,
    dmg,
    warded ? C.ward : crit || stunned ? C.gold : heavy ? C.star : blocked ? C.dim : C.white,
    crit ? 1.25 : heavy ? 1 : 0.78,
  );
  puff(e.x, 0.9, e.z, heavy ? 5 : 3, heavy ? 6 : 4, heavy ? C.star : C.white, 0.22, 0.3);
  if (heavy && e.k !== 'bruiser' && !e.D.boss) interrupt(e);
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
  if (e.D.boss && e.st !== 'die') return topple(e); // a boss takes its time
  e.on = false;
  W.kills++;
  earn(e.D.xp);
  spoils(e);
  part(e);
  lastLonger();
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
  if (S.lead === e) S.lead = null;
  if (e.mods) {
    const V = DATA.modifiers.volatile;
    if (e.mods.includes('volatile')) strike(e.x, e.z, V.radius, V.delay, V.hit, V.name, false, V.robots);
    dropOrb(e.x, e.z);
    if (e.mods.includes('splitting'))
      for (let i = 0; i < DATA.modifiers.splitting.into; i++) spawn(e.k, [e.x + (i ? 1 : -1), e.z]);
  } else if (Math.random() < DATA.waves.orbChance) dropOrb(e.x, e.z);
}
function dropOrb(x, z) {
  const o = orbs.find((o) => !o.on);
  const { w, d } = DATA.room;
  if (o)
    Object.assign(o, {
      on: true,
      x: clamp(x, 1 - w / 2, w / 2 - 1),
      z: clamp(z, 1 - d / 2, d / 2 - 1),
      t: 15,
    });
}
function hurt(d, name, dx = 0, dz = 0) {
  if (H.inv > 0 || H.mercy > 0 || H.dead) return false;
  const big = d > 12;
  d = Math.round(d * scale(W.level) * (1 - G.armour));
  S.lastHit = name;
  if (!DATA.toggles.safe) H.hp -= d;
  H.mercy = DATA.hero.mercy;
  H.flash = 0.15;
  S.hurtV = 1;
  H.kx += dx;
  H.kz += dz;
  shake(big ? 0.5 : 0.22);
  if (big) stop(DATA.feel.freezeHeavy);
  play('hurt');
  buzz(big ? 45 : 22);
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
  flareUp();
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
    // Warden's Regret adds a second one, a moment later
    for (const late of G.fx.regret ? [0, G.fx.regret.again] : [0]) {
      const f = flares.find((f) => !f.on);
      if (f) Object.assign(f, { on: true, x: best.x, z: best.z, t: DATA.flare.delay + late });
    }
    for (const o of en)
      if (o.on && hyp(o.x - best.x, o.z - best.z) < DATA.flare.radius) {
        o.pull = 0;
        o.burn = 0;
      }
    best.pull = best.burn = 0;
  }
}
function blast(x, z, r, dmg, knock, above = false) {
  let n = 0;
  for (const e of en) {
    if (!e.on) continue;
    const dx = e.x - x,
      dz = e.z - z,
      m = hyp(dx, dz);
    if (m < r + e.D.radius) {
      n++;
      hitEnemy(e, dmg, m > 0.01 ? dx / m : 1, m > 0.01 ? dz / m : 0, knock, true, above);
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
      kindle(blast(f.x, f.z, D.radius, D.damage * (1 + G.flare), D.knock, true));
      stop(DATA.feel.freezeFlare);
    }
  }
}

export { alive, guarded, wound, hitEnemy, interrupt, kill, dropOrb, hurt, combos, blast, stepFlares };
