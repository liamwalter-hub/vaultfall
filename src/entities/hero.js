// Hero movement, dodging and firing.
import { H, S, cd } from '../core/state.js';
import { keys, I, mouseGround } from '../core/input.js';
import { hyp, DT, C, angLerp } from '../core/util.js';
import { play } from '../core/audio.js';
import { cast, fireSpark } from '../combat/powers.js';
import { DATA } from '../core/data.js';
import { spark } from '../core/fx.js';
import { collide } from '../world/collision.js';
import { G } from '../core/gear.js';
import { letGo, tow } from '../combat/effects.js';

function stepHero() {
  H.px = H.x;
  H.pz = H.z;
  if (S.mode === 'keys') {
    const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
      z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    const m = hyp(x, z) || 1;
    I.mx = x / m;
    I.mz = z / m;
  }
  const flying = H.fly > 0;
  for (const k in cd)
    if (cd[k] > 0) {
      cd[k] -= flying ? DT * DATA.super.recharge : DT;
      if (cd[k] <= 0 && H.slots.includes(k)) play('ready', flying ? 0.25 : 0.6);
    }
  H.inv -= DT;
  H.mercy -= DT;
  H.flash -= DT;
  H.punch -= DT;
  H.spark -= DT;
  if (I.queue) {
    cast(I.queue);
    I.qT -= DT;
    if (I.qT <= 0) I.queue = '';
  }
  if (H.dodge > 0) {
    const s = DATA.dodge.distance / DATA.dodge.time;
    H.dodge -= DT;
    H.vx = H.ddx * s;
    H.vz = H.ddz * s;
    H.x += H.vx * DT;
    H.z += H.vz * DT;
    H.a = Math.atan2(H.ddx, H.ddz);
    tow();
    spark(H.x, 0.8, H.z, 0, 0.3, 0, C.star, 0.8, 0.25);
    if (H.dodge <= 0) {
      letGo();
      H.vx = I.mx * DATA.hero.speed;
      H.vz = I.mz * DATA.hero.speed;
    }
  } else {
    const s =
      DATA.hero.speed * (1 + G.speed) * (flying ? DATA.super.speed : I.fire ? DATA.hero.attackMove : 1);
    H.vx += (I.mx * s - H.vx) * 0.3;
    H.vz += (I.mz * s - H.vz) * 0.3;
    const q = Math.exp(-9 * DT);
    H.kx *= q;
    H.kz *= q;
    H.x += (H.vx + H.kx) * DT;
    H.z += (H.vz + H.kz) * DT;
    let shot = false;
    if (I.fire && H.spark <= 0) {
      shot = fireSpark();
      if (shot) H.spark = DATA.spark.every / (1 + G.rate);
    }
    if (H.punch <= 0 && H.spark <= 0.05 && hyp(I.mx, I.mz) > 0.1)
      H.a = angLerp(H.a, Math.atan2(I.mx, I.mz), 0.25);
  }
  if (S.mode === 'keys' && H.dodge <= 0 && H.punch <= 0 && I.fire) {
    mouseGround();
    H.a = Math.atan2(S.gx - H.x, S.gz - H.z);
  }
  collide(H, DATA.hero.radius);
}

export { stepHero };
