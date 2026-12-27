// Draws one frame, smoothing between game steps.
import { lerp, clamp, C } from './util.js';
import {
  H,
  S,
  W,
  en,
  cd,
  wells,
  fx,
  bolts,
  shots,
  orbs,
  coronas,
  comets,
  strikes,
  shocks,
  drops,
} from './state.js';
import {
  fxBegin,
  decal,
  glyph,
  cell,
  sphere,
  spark,
  flames,
  beam,
  stepParticles,
  drawNumbers,
  fxEnd,
} from './fx.js';
import { DATA } from './data.js';
import { I } from './input.js';
import { cam, glow, put, done, R, scene } from './scene.js';
import {
  hero,
  heroMat,
  rig,
  hands,
  crowd,
  robots,
  plateM,
  droneM,
  boltM,
  shotM,
  orbM,
  gearM,
} from '../entities/models.js';
import { robotPose } from '../entities/robotpose.js';
import { drawBoss, hideBoss } from '../entities/bossmodel.js';
import { escorts, fanOf } from '../entities/enemies.js';
import { hud } from '../ui/hud.js';
import { guarded } from '../combat/damage.js';
import { cometAt, halo } from '../combat/starfire.js';
import { G, rarity } from './gear.js';
import { M } from '../world/mission.js';
import { doorAt, gates, stir } from '../world/room.js';
import { drawShip } from '../world/ship.js';
import { drawPeople } from '../world/people.js';

function draw(al, dt) {
  const now = performance.now() / 1000,
    hx = lerp(H.px, H.x, al),
    hz = lerp(H.pz, H.z, al),
    sim = S.state === 'pause' ? 0 : dt;
  fxBegin();
  /* camera */
  const cc = DATA.camera,
    near = S.talk && DATA.ship.talkCamera, // a conversation is seen from close by
    pr = ((near ? near.pitch : cc.pitch) * Math.PI) / 180,
    f = 1 - Math.exp(-cc.follow * sim);
  S.leadX = lerp(S.leadX, I.mx * cc.lead, f * 0.5);
  S.leadZ = lerp(S.leadZ, I.mz * cc.lead, f * 0.5);
  const lx = Math.max(0, DATA.room.w / 2 - cc.edge),
    lz = Math.max(0, DATA.room.d / 2 - cc.edge),
    go = S.snap ? 1 : f;
  S.snap = false;
  // with a boss about, lean towards it, but never so far that the hero nears the edge
  const boss = S.lead?.D.boss ? S.lead : null;
  S.leanX = lerp(S.leanX, boss ? clamp((boss.x - hx) * cc.lean, -cc.leanMax, cc.leanMax) : 0, f * 0.4);
  S.leanZ = lerp(S.leanZ, boss ? clamp((boss.z - hz) * cc.lean, -cc.leanMax, cc.leanMax) : 0, f * 0.4);
  S.camX = lerp(S.camX, clamp(hx + S.leadX + S.leanX, -lx, lx), go);
  S.camZ = lerp(S.camZ, clamp(hz + S.leadZ + S.leanZ, -lz, lz), go);
  if (sim) S.trauma = Math.max(0, S.trauma - dt * 1.9);
  const sh = DATA.toggles.shake && S.state !== 'pause' ? S.trauma * S.trauma * 0.55 * DATA.feel.shake : 0;
  const back = near ? near.distance : cc.distance * (DATA.room.camera || 1), // a room can ask for a wider view
    eyeX = near ? S.talk.x : S.camX,
    eyeZ = near ? S.talk.z : S.camZ;
  cam.position.set(
    eyeX + Math.sin(now * 71) * sh,
    back * Math.sin(pr) + (near ? near.height : 0) + Math.sin(now * 93) * sh * 0.7,
    eyeZ + back * Math.cos(pr) + Math.sin(now * 83) * sh,
  );
  cam.rotation.set(-pr, 0, 0);
  cam.updateMatrixWorld();
  /* hero */
  const still = S.freeze > 0 ? 0 : sim; // everyone holds their pose during a hit freeze
  hero.visible = !H.dead;
  S.lift = lerp(S.lift, H.fly > 0.25 ? DATA.super.height : 0, 1 - Math.exp(-9 * still));
  hero.position.set(hx, S.lift + (H.fly > 0 ? Math.sin(now * 5) * 0.06 : 0), hz);
  hero.rotation.set(rig.step(still), H.a, 0);
  heroMat.emissive.setHex(0xffffff);
  heroMat.userData.u.uRim.value.set(
    DATA.toggles.flashes && H.flash > 0 ? '#ff5030' : H.inv > 0 ? '#cfeaff' : DATA.looks.hero.rim,
  );
  if (!H.dead) {
    hero.updateMatrixWorld(true);
    const p = clamp(H.punch * 6, 0, 1);
    for (const h of hands) {
      const m = h.matrixWorld.elements;
      sphere(m[12], m[13], m[14], 0.13 + p * 0.1, C.star, 0.75 + p * 0.6);
    }
  }
  if (H.fly > 0 && !H.dead) {
    sphere(hx, S.lift + 1, hz, 1.25, C.gold, 0.4);
    sphere(hx, S.lift + 1, hz, 1.05, C.star, 0.3);
    decal(4, hx, hz, 1.5, 1.5, now * 4, C.gold, 0.8);
  }
  glow.position.set(hx, 2 + S.lift, hz);
  glow.intensity = DATA.toggles.flashes ? 26 + clamp(S.beamT * 90, 0, 22) + S.trauma * 18 : 26;
  stir(S.freeze > 0 ? 0 : sim);
  /* shadows first, so everything else sits on top */
  if (!H.dead) {
    decal(0, hx, hz, 0.62, 0.62, 0, C.dark, 0.6, 0, 0);
  }
  for (const e of en)
    if (e.on && !e.D.boss)
      decal(
        0,
        lerp(e.px, e.x, al),
        lerp(e.pz, e.z, al),
        e.D.radius * 1.45,
        e.D.radius * 1.45,
        0,
        C.dark,
        0.5,
        0,
        0,
      );
  if (!H.dead) {
    decal(3, hx, hz, 1.9, 1.9, 0, C.star, 0.5);
    decal(4, hx, hz, 0.95, 0.95, H.a + Math.PI, C.white, 0.95, 0, 0);
  }
  if (M.run) guide(hx, hz, sim);
  if (S.aboard) drawShip(hx, hz, sim);
  else drawPeople(hx, hz, still);
  /* enemies */
  const count = { swarmer: 0, shooter: 0, bruiser: 0 };
  if (!S.lead?.D.boss) hideBoss();
  let plates = 0,
    drones = 0,
    pulled = false;
  for (const e of en) {
    if (!e.on) continue;
    if (e.D.boss) {
      if (e.pull > 0) pulled = true;
      drawBoss(e, al, still, now);
      continue;
    }
    const x = lerp(e.px, e.x, al),
      z = lerp(e.pz, e.z, al),
      look = e.k === 'support' ? DATA.looks.robots.support : robots[e.k].look;
    let s = clamp(1 - e.born / 0.4, 0.05, 1),
      sy = s,
      t = 0,
      y = look.hover && look.hover + Math.sin(now * 3 + e.i) * 0.08,
      r = 1,
      g = 1,
      b = 1;
    if (look.tone) [r, g, b] = look.tone;
    if (e.pull > 0) pulled = true;
    if (e.st === 'wind') {
      const w = 1 - e.t / e.D.windUp;
      if (e.k === 'bruiser') {
        sy = s * (1 + w * 0.18);
        t = -0.25 * w;
      } else {
        sy = s * (1 - w * 0.28);
        t = -0.2 * w;
      }
      r = 1 + w * 2.2;
      g = 1 + w * 0.5;
      b = 1 - w * 0.4;
      if (e.k === 'bruiser') decal(2, e.mx, e.mz, e.D.slamRadius, e.D.slamRadius, 0, C.danger, 0.95, w, 0.3);
      for (const turn of e.k === 'shooter' ? fanOf(e.D) : [])
        decal(
          7,
          x + Math.sin(e.a + turn) * 4.5,
          z + Math.cos(e.a + turn) * 4.5,
          0.13,
          4,
          e.a + turn + Math.PI,
          C.danger,
          0.35 + w * 0.65,
          0,
          0.4,
        );
      if (e.k === 'swarmer') decal(1, x, z, 1, 1, 0, C.danger, 0.9);
      if (e.k === 'shield') {
        // the bash goes straight ahead, as far as the lunge carries it
        const L = (e.D.lungeSpeed * e.D.lungeTime + e.D.radius) / 2;
        decal(
          6,
          x + Math.sin(e.a) * L,
          z + Math.cos(e.a) * L,
          0.6,
          L,
          e.a + Math.PI,
          C.danger,
          0.4 + w * 0.6,
        );
      }
      if (e.k === 'support') decal(1, x, z, e.D.reach * w, e.D.reach * w, 0, C.ward, 0.35 + w * 0.5);
    } else if (e.st === 'act') {
      t = e.k === 'bruiser' ? 0.5 : 0.25;
      r = 2.6;
      g = 1.2;
      b = 0.6;
    } else if (e.inWell || e.pull > 0.9) t = 0.35;
    if (e.burn > 0) {
      r += 1;
      g += 0.35;
    }
    if (e.flash > 0 && DATA.toggles.flashes) r = g = b = 9;
    if (e.ward > 0) sphere(x, y + e.D.height * 0.4, z, e.D.height * 0.48 + 0.1, C.ward, 0.85);
    if (e.mods) elite(e, x, z, now);
    if (e.hp < e.max && e.D.health >= 40 && !e.mods) {
      const p = clamp(e.hp / e.max, 0, 1),
        h = e.D.height + 0.15;
      glyph(x, h, z, 0, 0, 1.5, 0.2, cell.bar, C.dark, 0.75);
      glyph(x, h, z, -0.72 * (1 - p), 0, 1.44 * p, 0.13, cell.bar, C.danger, 1);
    }
    const size = look.scale * (e.mods ? DATA.elite.size : 1);
    s *= size;
    if (e.k === 'support') {
      // turns faster as it gets ready to shield the others
      put(
        droneM,
        drones,
        x,
        y,
        z,
        now * 1.6 + e.i + (e.st === 'wind' ? (1 - e.t / e.D.windUp) * 9 : 0),
        s,
        sy * look.scale,
        s,
        t,
      );
      droneM.instanceColor.setXYZ(drones++, r, g, b);
      decal(4, x, z, 0.95, 0.95, now * 1.5, C.ward, 0.9);
      continue;
    }
    if (e.k === 'shield') {
      // held in front; swung out to the side while it is open
      const up = guarded(e),
        a = e.a + (up ? 0 : 1.5),
        far = up ? (e.st === 'act' ? 1.1 : e.st === 'wind' ? 0.65 : 0.85) : 0.75,
        q = up ? 1 : 0.45;
      put(
        plateM,
        plates,
        x + Math.sin(a) * far * s * 0.75,
        up ? 0.95 : 0.7,
        z + Math.cos(a) * far * s * 0.75,
        a,
        s * 0.75,
        s * 0.75,
        s * 0.75,
        up ? 0 : 0.5,
      );
      plateM.instanceColor.setXYZ(plates++, r * q, g * q, b * q);
      if (up) decal(4, x, z, 1.25, 1.25, e.a, C.danger, 0.35);
    }
    const m = crowd[e.k],
      n = count[look.body || e.k]++;
    robotPose(e, n, still);
    put(m, n, x, y, z, e.a, s, sy * size, s, t);
    m.instanceColor.setXYZ(n, r, g, b);
  }
  for (const k in count) done(crowd[k], count[k], crowd[k].instanceColor, robots[k].anim);
  done(plateM, plates, plateM.instanceColor);
  done(droneM, drones, droneM.instanceColor);
  if (S.mode === 'touch' && H.target && H.target.on && !H.dead)
    decal(
      4,
      H.target.x,
      H.target.z,
      H.target.D.radius * 1.7,
      H.target.D.radius * 1.7,
      S.clock * 3,
      C.star,
      0.9,
    );
  /* aim preview while dragging a power */
  if (I.preview && S.state === 'play') {
    const b = I.preview,
      x = I.pvx,
      z = I.pvz,
      a = Math.atan2(x, z),
      col = cd[b] > 0 ? C.dim : C.star;
    if (b === 'nova') {
      const L = DATA.nova.length / 2;
      decal(6, hx + x * L, hz + z * L, DATA.nova.halfWidth, L, a + Math.PI, col, 0.7);
      if (G.fx.mirror) decal(6, hx - x * L, hz - z * L, DATA.nova.halfWidth, L, a, col, 0.7);
    }
    if (b === 'flash') {
      const L = DATA.flash.distance;
      decal(6, hx + (x * L) / 2, hz + (z * L) / 2, 0.35, L / 2, a + Math.PI, col, 0.6);
      decal(1, hx + x * L, hz + z * L, DATA.flash.radius, DATA.flash.radius, 0, col, 0.9);
    }
    if (b === 'well') {
      const L = DATA.well.range * I.pvd;
      decal(
        1,
        hx + x * L,
        hz + z * L,
        DATA.well.pullRadius,
        DATA.well.pullRadius,
        0,
        cd[b] > 0 ? C.dim : C.gold,
        0.9,
      );
      decal(3, hx + x * L, hz + z * L, 1.2, 1.2, 0, C.gold, 0.8);
    }
    if (b === 'corona') decal(1, hx, hz, DATA.corona.radius, DATA.corona.radius, 0, col, 0.9);
    if (b === 'comet') {
      const L = DATA.comet.range * I.pvd;
      decal(
        1,
        hx + x * L,
        hz + z * L,
        DATA.comet.radius,
        DATA.comet.radius,
        0,
        cd[b] > 0 ? C.dim : C.gold,
        0.9,
      );
      decal(3, hx + x * L, hz + z * L, 1.2, 1.2, 0, C.gold, 0.8);
    }
  } else if (I.aim && S.state === 'play')
    decal(6, hx + I.ax * 3.5, hz + I.az * 3.5, 0.14, 3.5, Math.atan2(I.ax, I.az) + Math.PI, C.star, 0.6);
  /* power effects */
  for (const w of wells) {
    if (!w.on) continue;
    const k = Math.min(1, (DATA.well.duration - w.t) * 5),
      r = DATA.well.pullRadius;
    decal(5, w.x, w.z, r * k, r * k, 0, C.gold, 0.42, S.clock % 100);
    decal(1, w.x, w.z, r * k, r * k, 0, C.gold, 0.8);
    const pul = 0.5 + Math.sin(S.clock * 14) * 0.05 + (1 - w.t / DATA.well.duration) * 0.25;
    sphere(w.x, 1.1, w.z, pul * 0.6, C.white, 2);
    sphere(w.x, 1.1, w.z, pul * 1.4, C.gold, 1);
  }
  for (const c of coronas) {
    if (!c.on) continue;
    const D = DATA.corona,
      k = clamp((D.duration - c.t) * 5, 0, 1),
      fade = clamp(c.t * 3, 0, 1),
      r = D.radius * k;
    decal(5, c.x, c.z, r, r, 0, C.ember, 0.25 * fade, S.clock % 100);
    decal(1, c.x, c.z, r * 1.06, r * 1.06, 0, C.ember, 0.7 * fade);
    flames(c.x, c.z, r, 1.5, S.clock % 100, fade);
  }
  if (halo.on && !H.dead) {
    const r = DATA.corona.radius;
    decal(5, hx, hz, r, r, 0, C.ember, 0.14, S.clock % 100);
    decal(1, hx, hz, r * 1.06, r * 1.06, 0, C.ember, 0.45);
    flames(hx, hz, r, 0.7, S.clock % 100, 0.6);
  }
  if (H.backT > 0 && !H.dead) {
    // Second Thoughts: where the next Flashstep goes back to
    const k = H.backT / DATA.loot.effects.back.time;
    decal(4, H.backX, H.backZ, 1.1, 1.1, now * 3, C.star, 0.9);
    decal(3, H.backX, H.backZ, 1.6 * k, 1.6 * k, 0, C.star, 0.8);
  }
  for (const c of comets) {
    if (!c.on) continue;
    const r = DATA.comet.radius,
      k = 1 - c.t / DATA.comet.delay,
      [x, y, z] = cometAt(c);
    decal(4, c.x, c.z, r, r, k * 2, C.gold, 0.95);
    decal(3, c.x, c.z, r * k, r * k, 0, C.gold, 0.9);
    sphere(x, y, z, 0.5, C.white, 2);
    sphere(x, y, z, 1, C.gold, 1);
  }
  for (const q of strikes) {
    if (!q.on) continue;
    const k = 1 - q.t / q.wind;
    decal(2, q.x, q.z, q.r, q.r, 0, C.danger, 0.95, k, 0.3);
    if (q.falls) {
      const y = 1 + (1 - k) * 15;
      sphere(q.x, y, q.z, 0.34, C.white, 1.6);
      sphere(q.x, y, q.z, 0.75, C.danger, 1);
    } else sphere(q.x, 0.5, q.z, 0.4 + k * 0.7 + Math.sin(now * 40 * k) * 0.12, C.ember, 1.2);
  }
  for (const q of shocks) {
    if (!q.on) continue;
    const fade = clamp((q.D.reach - q.r) * 1.5, 0, 1);
    decal(1, q.x, q.z, q.r + 0.5, q.r + 0.5, 0, C.danger, 1.3 * fade);
    decal(4, q.x, q.z, q.r * 1.3, q.r * 1.3, now * 2, C.ember, 0.5 * fade);
    decal(1, q.x, q.z, q.r + 0.2, q.r + 0.2, 0, C.white, 0.6 * fade);
  }
  for (const f of fx) {
    if (f.t <= 0) continue;
    f.t -= S.freeze > 0 ? 0 : sim;
    const t = clamp(1 - f.t / f.life, 0, 1),
      r = lerp(f.r0, f.r1, 1 - (1 - t) * (1 - t));
    if (f.kind === 9) sphere(f.x, f.y, f.z, r, f.col, Math.min(1, f.a * (1 - t)));
    else decal(f.kind, f.x, f.z, r, r, 0, f.col, f.kind === 3 ? f.a * (1 - t) : f.a, t);
  }
  S.beamT -= S.freeze > 0 ? 0 : sim;
  for (const m of beam) {
    m.visible = S.beamT > 0;
    if (m.visible) {
      const t = S.beamT / 0.3;
      // with Two-Way Mirror it is one long level beam, starting as far behind as it reaches ahead
      const L = DATA.nova.length,
        back = S.beamBoth ? L : 0;
      m.position.set(
        S.beamX - Math.sin(S.beamA) * back,
        0.95 + (back ? S.beamY * 0.5 : S.beamY),
        S.beamZ - Math.cos(S.beamA) * back,
      );
      m.rotation.set(back ? 0 : Math.atan(S.beamY / L), S.beamA, 0);
      m.scale.set(m.userData.w * t, m.userData.w * t, L + back);
      m.material.opacity = 0.35 + 0.65 * t;
    }
  }
  if (S.beamT > 0) {
    const L = DATA.nova.length / 2;
    for (const s of S.beamBoth ? [1, -1] : [1])
      decal(
        6,
        S.beamX + Math.sin(S.beamA) * L * s,
        S.beamZ + Math.cos(S.beamA) * L * s,
        1.3,
        L,
        S.beamA + (s > 0 ? Math.PI : 0),
        C.star,
        S.beamT * 2,
      );
  }
  let n = 0;
  for (const b of bolts)
    if (b.on)
      (put(boltM, n++, b.x, 1 + (b.y * Math.max(0, b.t)) / 0.6, b.z, Math.atan2(b.vx, b.vz), 0.8, 0.8, 2.6),
        decal(3, b.x, b.z, 0.8, 0.8, 0, C.star, 0.6));
  done(boltM, n);
  n = 0;
  for (const b of shots)
    if (b.on)
      (put(shotM, n++, b.x, 1, b.z, S.clock * 9, 1, 1, 1),
        decal(3, b.x, b.z, 0.9, 0.9, 0, C.danger, 0.95),
        sphere(b.x, 1, b.z, 0.46, C.danger, 0.9));
  done(shotM, n);
  n = 0;
  for (const o of orbs)
    if (o.on && (o.t > 3 || o.t % 0.3 > 0.12))
      (put(orbM, n++, o.x, 0.6 + Math.sin(S.clock * 4 + o.x) * 0.12, o.z, S.clock * 2, 1, 1, 1),
        decal(3, o.x, o.z, 1, 1, 0, C.heal, 0.8),
        decal(1, o.x, o.z, 0.55, 0.55, 0, C.heal, 0.9));
  done(orbM, n);
  /* gear: a turning block under a column of light. The better it is, the taller the light and the more rings. */
  n = 0;
  for (const d of drops) {
    if (!d.on || d.t < 0) continue;
    const r = rarity(d.item),
      rank = DATA.loot.rarities.indexOf(r),
      up = clamp(d.t * 4, 0, 1),
      paint = (k) => gearM.instanceColor.setXYZ(n++, ...r.tint.map((c) => c * k));
    put(gearM, n, d.x, 0.55 + Math.sin(S.clock * 3 + d.x) * 0.08, d.z, S.clock * 1.8, 0.36, 0.36, 0.36, 0.6);
    paint(1.2);
    put(gearM, n, d.x, (r.beam * up) / 2, d.z, S.clock, 0.07, r.beam * up, 0.07);
    paint(1);
    decal(3, d.x, d.z, 1.3, 1.3, 0, r.tint, 0.9);
    decal(1, d.x, d.z, 0.7, 0.7, 0, r.tint, 1);
    if (rank > 1) decal(1, d.x, d.z, 0.95, 0.95, 0, r.tint, 0.8);
    if (rank > 2) decal(4, d.x, d.z, 1.4, 1.4, S.clock * 2, r.tint, 1);
  }
  done(gearM, n, gearM.instanceColor);
  stepParticles(sim);
  drawNumbers(sim);
  fxEnd();
  hud(dt, pulled);
  R.render(scene, cam);
}

// An elite: a turning double ring under it, fire inside if it is Volatile, and while it is Warded
// a violet shell with a line to each escort that keeps it up.
function elite(e, x, z, now) {
  const r = e.D.radius,
    col = e.safe ? C.ward : C.danger;
  decal(4, x, z, r * 2, r * 2, now * 1.4, col, 0.95);
  decal(4, x, z, r * 1.6, r * 1.6, -now * 2, col, 0.7);
  if (e.mods.includes('volatile'))
    sphere(x, e.D.height * 0.5, z, r * (0.75 + Math.sin(now * 7) * 0.12), C.ember, 0.8);
  if (e.mods.includes('frenzied') && Math.random() < 0.4)
    spark(x, e.D.height * 0.7, z, Math.random() * 4 - 2, 3, Math.random() * 4 - 2, C.danger, 0.4, 0.35);
  if (e.mods.includes('phasing')) decal(3, x, z, r * 3, r * 3, 0, C.star, 0.5 + 0.3 * Math.sin(now * 9));
  if (e.mods.includes('splitting'))
    for (const k of [-1, 1])
      sphere(
        x + Math.cos(now * 2) * r * k,
        e.D.height * 0.5,
        z + Math.sin(now * 2) * r * k,
        0.3,
        C.ember,
        0.9,
      );
  if (e.mods.includes('magnetic')) decal(1, x, z, r * 2.6, r * 2.6, 0, C.ward, 0.8);
  if (!e.safe) return;
  sphere(x, e.D.height * 0.45, z, e.D.height * 0.62, C.ward, 1);
  for (const o of en) {
    if (!o.on || !escorts(o)) continue;
    const dx = o.x - x,
      dz = o.z - z,
      m = Math.sqrt(dx * dx + dz * dz) || 1;
    decal(6, x + dx / 2, z + dz / 2, 0.14, m / 2, Math.atan2(dx, dz) + Math.PI, C.ward, 0.9);
    decal(1, o.x, o.z, 1.5, 1.5, 0, C.ward, 1);
  }
}
// Mission markers: glowing arrows to the way on, light at every open door, and the healing station.
const tint = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const V = DATA.looks.vault,
  ON = tint(V.onLight),
  BACK = tint(V.backLight);
function guide(hx, hz, dt) {
  const room = DATA.room,
    st = room.station,
    beat = S.clock % 1;
  gates(M.open, dt);
  let point = null; // where the arrows in front of the hero lead
  if (st) {
    const live = st.kind === 'checkpoint' || !M.run.used.includes(M.run.room),
      col = !live ? C.dim : st.kind === 'heal' ? C.heal : ON;
    decal(1, st.x, st.z, 2, 2, 0, col, live ? 0.9 : 0.4);
    if (live) {
      decal(3, st.x, st.z, 3, 3, 0, col, 0.5 + Math.sin(S.clock * 3) * 0.12);
      sphere(st.x, 1.25, st.z, 0.5 + Math.sin(S.clock * 3) * 0.05, col, 0.9);
      if (st.kind === 'heal') decal(9, st.x, st.z + 2.6, 0.6, 0.6, 0, col, 0.95);
      // whoever or whatever is held here comes before the way out
      else if (st.kind !== 'checkpoint' && !W.on) point = [st.x, st.z];
    }
  }
  if (H.dead) return;
  if (point) lead(...point, hx, hz, beat);
  if (!M.open) return;
  for (const door of room.doors) {
    const [x, z, ox, oz] = doorAt(room, door),
      heal = door.heal || door.find === 'heal',
      col = heal ? C.heal : door.on || door.find ? ON : BACK,
      a = Math.atan2(ox, oz) + Math.PI;
    decal(3, x - ox * 0.6, z - oz * 0.6, 2.6, 2.6, 0, col, door.on || heal || door.find ? 0.7 : 0.35);
    if (heal) decal(9, x - ox * 1.5, z - oz * 1.5, 0.6, 0.6, 0, col, 0.95);
    // rings, like the ones round gear, for a side room with something to find
    else if (door.find)
      for (const r of [0.45, 0.8])
        decal(1, x - ox * 1.5, z - oz * 1.5, r, r, 0, col, 0.7 + 0.3 * Math.sin(S.clock * 4));
    else if (door.on)
      for (let i = 0; i < 3; i++) {
        const k = 3.4 - i * 1.1;
        decal(
          8,
          x - ox * k,
          z - oz * k,
          0.7,
          0.7,
          a,
          col,
          0.35 + 0.65 * Math.max(0, 1 - Math.abs(beat * 3 - i)),
        );
      }
    if (door.on && !point) lead(x - ox * 3, z - oz * 3, hx, hz, beat);
  }
}
// while the next thing to do is far off, arrows run ahead of the hero towards it
function lead(x, z, hx, hz, beat) {
  const dx = x - hx,
    dz = z - hz,
    m = Math.sqrt(dx * dx + dz * dz);
  if (m <= 5) return;
  for (let i = 0; i < 3; i++) {
    const k = 1.9 + i * 0.8;
    decal(
      8,
      hx + (dx / m) * k,
      hz + (dz / m) * k,
      0.5,
      0.5,
      Math.atan2(dx, dz) + Math.PI,
      ON,
      0.2 + 0.6 * Math.max(0, 1 - Math.abs(beat * 3 - i)),
    );
  }
}

export { draw };
