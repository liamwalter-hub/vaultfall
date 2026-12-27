// Moves the hero's skeleton: running, aiming, casting, rolling and landing. Looks only; it never changes the fight.
import * as T from '../../vendor/three-0.187.0.min.js';
import { DATA } from '../core/data.js';
import { H, S, cd } from '../core/state.js';
import { I } from '../core/input.js';
import { angLerp, clamp, hyp, lerp, TAU } from '../core/util.js';

const UP = new T.Vector3(0, 1, 0);
function skeleton(pack) {
  const bones = pack.bones.map((d) => {
    const b = new T.Bone();
    b.name = d.name;
    b.position.fromArray(d.p);
    b.quaternion.fromArray(d.q);
    return b;
  });
  pack.bones.forEach((d, i) => d.parent >= 0 && bones[d.parent].add(bones[i]));
  const top = new T.Group();
  new T.Matrix4().fromArray(pack.up).decompose(top.position, top.quaternion, top.scale);
  top.add(bones[0]);
  const skel = new T.Skeleton(
    bones,
    pack.bones.map((d) => new T.Matrix4().fromArray(d.inv)),
  );
  return { top, bones, skel, ...poser(pack, top, bones) };
}
function poser(pack, top, bones) {
  const n = bones.length,
    L = DATA.looks.hero,
    { turns, hips } = pack.a;
  const at = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  // how much each bone follows the arms' action while the legs do something else
  const upper = bones.map((b) =>
    /spine_01/.test(b.name) ? 0.45 : /spine|neck|Head|clavicle|arm|hand/.test(b.name) ? 1 : 0,
  );
  const now = new Float32Array(n * 4),
    tmp = new Float32Array(n * 4),
    hip = new Float32Array(3),
    hipT = new Float32Array(3);
  const once = { name: '', t: 0, dur: 1, w: 0, full: false };
  const was = { nova: 0, flash: 0, well: 0, corona: 0, comet: 0, dodge: 0, fly: 0, spark: 0, flashT: 0 };
  let runT = 0,
    idleT = 0,
    runW = 0,
    aimW = 0,
    sparkT = 1,
    turn = 0,
    lean = 0;
  const q = new T.Quaternion(),
    w = new T.Quaternion(),
    y = new T.Quaternion();
  function sample(name, k, out, h) {
    const [from, count, fps] = pack.clips[name],
      f = k * fps,
      a = Math.floor(f),
      t = f - a,
      loop = /idle|run|ready/.test(name),
      i0 = (from + (loop ? a % count : Math.min(a, count - 1))) * n * 4,
      i1 = (from + (loop ? (a + 1) % count : Math.min(a + 1, count - 1))) * n * 4;
    for (let b = 0; b < n * 4; b += 4) {
      let d = 0;
      for (let c = 0; c < 4; c++) d += turns[i0 + b + c] * turns[i1 + b + c];
      const s = d < 0 ? -t : t;
      for (let c = 0; c < 4; c++) out[b + c] = (turns[i0 + b + c] * (1 - t) + turns[i1 + b + c] * s) / 32767;
    }
    const h0 = i0 / n / 4,
      h1 = i1 / n / 4;
    for (let c = 0; c < 3; c++) h[c] = lerp(hips[h0 * 3 + c], hips[h1 * 3 + c], t);
  }
  function blend(amount, mask) {
    for (let b = 0; b < n; b++) {
      const t = amount * (mask ? mask[b] : 1);
      if (t <= 0) continue;
      const i = b * 4,
        d = now[i] * tmp[i] + now[i + 1] * tmp[i + 1] + now[i + 2] * tmp[i + 2] + now[i + 3] * tmp[i + 3],
        s = d < 0 ? -t : t;
      let m = 0;
      for (let c = 0; c < 4; c++) {
        now[i + c] = now[i + c] * (1 - t) + tmp[i + c] * s;
        m += now[i + c] ** 2;
      }
      m = 1 / Math.sqrt(m || 1);
      for (let c = 0; c < 4; c++) now[i + c] *= m;
    }
    if (!mask) for (let c = 0; c < 3; c++) hip[c] = lerp(hip[c], hipT[c], amount);
  }
  const start = (name) => {
    const d = L.actions[name];
    Object.assign(once, { name: d.clip, t: 0, from: d.from, to: d.to, dur: d.time, full: d.full });
  };
  // only stands and breathes, or runs: the ship's crew, and people let out of their cells
  const stand = (dt, running = false) => {
    if (running) sample('run', (runT += dt), now, hip);
    else sample('idle', (idleT += dt), now, hip);
    bones.forEach((b, i) => b.quaternion.fromArray(now, i * 4));
    bones[at.pelvis].position.fromArray(hip);
  };
  const step = (dt) => {
    // a cooldown that has just gone up means that power was just used
    for (const k in cd) if (cd[k] > was[k]) start(k);
    if (H.fly > was.fly) start('super');
    if (H.wake) start('wake');
    H.wake = false;
    if (H.spark > was.spark) sparkT = 0;
    if (H.flash > was.flashT && !once.name) start('hurt');
    for (const k in cd) was[k] = cd[k];
    was.fly = H.fly;
    was.spark = H.spark;
    was.flashT = H.flash;

    const speed = hyp(H.vx, H.vz),
      ease = (v) => 1 - Math.exp(-v * dt),
      going = speed > 0.6 && H.dodge <= 0 && H.fly <= 0; // in flight the legs hang still
    runW = lerp(runW, going ? clamp(speed / DATA.hero.speed, 0.35, 1) : 0, ease(14));
    aimW = lerp(aimW, I.fire || H.punch > 0 ? 1 : 0, ease(I.fire ? 18 : 6));
    // legs follow the movement, chest follows the aim; past a right angle, run backwards instead
    let want = 0,
      back = 1;
    if (going) {
      let d = (Math.atan2(H.vx, H.vz) - H.a) % TAU;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      if (Math.abs(d) > 1.75) {
        back = -1;
        d -= Math.sign(d) * Math.PI;
      }
      want = d;
    }
    turn = angLerp(turn, want, ease(12));
    idleT += dt;
    const len = pack.clips.run[1] / pack.clips.run[2];
    runT = (runT + (dt * back * speed) / L.stride + len) % len;
    sample('idle', idleT, now, hip);
    if (runW > 0.01) {
      sample('run', runT, tmp, hipT);
      blend(runW);
    }
    if (aimW > 0.01) {
      sample('ready', idleT, tmp, hipT);
      blend(aimW, upper);
      if (sparkT < 0.3) {
        sample('spark', sparkT, tmp, hipT);
        blend(aimW * clamp((0.3 - sparkT) * 8, 0, 1), upper);
      }
    }
    sparkT += dt;
    if (once.name) {
      once.t += dt;
      const p = once.t / once.dur;
      if (p >= 1) once.name = '';
      else {
        sample(once.name, lerp(once.from, once.to, p), tmp, hipT);
        blend(clamp(Math.min(once.t * 25, (1 - p) * 5), 0, 1), once.full ? null : upper);
      }
    }
    const rolling = once.full && once.name ? 1 - clamp((once.t / once.dur) * 1.4 - 0.4, 0, 1) : 0,
      t = turn * (1 - rolling);
    bones.forEach((b, i) => b.quaternion.fromArray(now, i * 4));
    bones[at.pelvis].position.fromArray(hip);
    // twist: whole body by t, then the spine back by t
    lean = lerp(lean, H.fly > 0 ? clamp(speed / DATA.hero.speed, 0, 1) * L.flyLean : runW * L.lean, ease(10));
    y.setFromAxisAngle(UP, t);
    bones[0].quaternion.premultiply(q.copy(top.quaternion).invert().multiply(y).multiply(top.quaternion));
    w.copy(top.quaternion).multiply(bones[0].quaternion).multiply(bones[at.pelvis].quaternion);
    y.setFromAxisAngle(UP, -t);
    bones[at.spine_01].quaternion.premultiply(q.copy(w).invert().multiply(y).multiply(w));
    return lean;
  };
  return { step, stand };
}

export { skeleton };
