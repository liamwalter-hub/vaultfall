// Draws one frame, smoothing between game steps.
import { lerp, clamp, C } from './util.js';
import { H, S, en, cd, wells, fx, bolts, shots, orbs } from './state.js';
import { fxBegin, decal, glyph, cell, sphere, beam, stepParticles, drawNumbers, fxEnd } from './fx.js';
import { DATA } from './data.js';
import { I } from './input.js';
import { cam, glow, put, done, R, scene } from './scene.js';
import { hero, heroMat, rig, hands, crowd, robots, boltM, shotM, orbM } from '../entities/models.js';
import { robotPose } from '../entities/robotpose.js';
import { hud } from '../ui/hud.js';
import { M } from '../world/mission.js';
import { doorAt, gates } from '../world/room.js';

function draw(al, dt) {
  const now = performance.now() / 1000,
    hx = lerp(H.px, H.x, al),
    hz = lerp(H.pz, H.z, al),
    sim = S.state === 'pause' ? 0 : dt;
  fxBegin();
  /* camera */
  const cc = DATA.camera,
    pr = (cc.pitch * Math.PI) / 180,
    f = 1 - Math.exp(-cc.follow * sim);
  S.leadX = lerp(S.leadX, I.mx * cc.lead, f * 0.5);
  S.leadZ = lerp(S.leadZ, I.mz * cc.lead, f * 0.5);
  const lx = Math.max(0, DATA.room.w / 2 - cc.edge),
    lz = Math.max(0, DATA.room.d / 2 - cc.edge),
    go = S.snap ? 1 : f;
  S.snap = false;
  S.camX = lerp(S.camX, clamp(hx + S.leadX, -lx, lx), go);
  S.camZ = lerp(S.camZ, clamp(hz + S.leadZ, -lz, lz), go);
  if (sim) S.trauma = Math.max(0, S.trauma - dt * 1.9);
  const sh = DATA.toggles.shake && S.state !== 'pause' ? S.trauma * S.trauma * 0.55 * DATA.feel.shake : 0;
  cam.position.set(
    S.camX + Math.sin(now * 71) * sh,
    cc.distance * Math.sin(pr) + Math.sin(now * 93) * sh * 0.7,
    S.camZ + cc.distance * Math.cos(pr) + Math.sin(now * 83) * sh,
  );
  cam.rotation.set(-pr, 0, 0);
  cam.updateMatrixWorld();
  /* hero */
  const still = S.freeze > 0 ? 0 : sim; // everyone holds their pose during a hit freeze
  hero.visible = !H.dead;
  hero.position.set(hx, 0, hz);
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
  glow.position.set(hx, 2, hz);
  glow.intensity = DATA.toggles.flashes ? 26 + clamp(S.beamT * 90, 0, 22) + S.trauma * 18 : 26;
  /* shadows first, so everything else sits on top */
  if (!H.dead) {
    decal(0, hx, hz, 0.62, 0.62, 0, C.dark, 0.6, 0, 0);
  }
  for (const e of en)
    if (e.on)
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
  /* enemies */
  let c0 = 0,
    c1 = 0,
    c2 = 0,
    pulled = false;
  for (const e of en) {
    if (!e.on) continue;
    const x = lerp(e.px, e.x, al),
      z = lerp(e.pz, e.z, al),
      m = crowd[e.k],
      n = e.k === 'swarmer' ? c0++ : e.k === 'shooter' ? c1++ : c2++;
    let s = clamp(1 - e.born / 0.4, 0.05, 1),
      sy = s,
      t = 0,
      look = robots[e.k].look,
      y = look.hover && look.hover + Math.sin(now * 3 + e.i) * 0.08,
      r = 1,
      g = 1,
      b = 1;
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
      if (e.k === 'shooter')
        decal(
          7,
          x + Math.sin(e.a) * 4.5,
          z + Math.cos(e.a) * 4.5,
          0.13,
          4,
          e.a + Math.PI,
          C.danger,
          0.35 + w * 0.65,
          0,
          0.4,
        );
      if (e.k === 'swarmer') decal(1, x, z, 1, 1, 0, C.danger, 0.9);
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
    robotPose(e, n, still);
    s *= look.scale;
    put(m, n, x, y, z, e.a, s, sy * look.scale, s, t);
    m.instanceColor.setXYZ(n, r, g, b);
    if (e.hp < e.max && e.max > 50) {
      const p = clamp(e.hp / e.max, 0, 1);
      glyph(x, 2.75, z, 0, 0, 1.5, 0.2, cell.bar, C.dark, 0.75);
      glyph(x, 2.75, z, -0.72 * (1 - p), 0, 1.44 * p, 0.13, cell.bar, C.danger, 1);
    }
  }
  done(crowd.swarmer, c0, crowd.swarmer.instanceColor, robots.swarmer.anim);
  done(crowd.shooter, c1, crowd.shooter.instanceColor, robots.shooter.anim);
  done(crowd.bruiser, c2, crowd.bruiser.instanceColor, robots.bruiser.anim);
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
      m.position.set(S.beamX, 0.95, S.beamZ);
      m.rotation.y = S.beamA;
      m.scale.set(m.userData.w * t, m.userData.w * t, DATA.nova.length);
      m.material.opacity = 0.35 + 0.65 * t;
    }
  }
  if (S.beamT > 0) {
    const L = DATA.nova.length / 2;
    decal(
      6,
      S.beamX + Math.sin(S.beamA) * L,
      S.beamZ + Math.cos(S.beamA) * L,
      1.3,
      L,
      S.beamA + Math.PI,
      C.star,
      S.beamT * 2,
    );
  }
  let n = 0;
  for (const b of bolts)
    if (b.on)
      (put(boltM, n++, b.x, 1, b.z, Math.atan2(b.vx, b.vz), 0.8, 0.8, 2.6),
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
  stepParticles(sim);
  drawNumbers(sim);
  fxEnd();
  hud(dt, pulled);
  R.render(scene, cam);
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
  if (st) {
    const live = st.kind === 'checkpoint' || !M.run.used.includes(M.run.room),
      col = !live ? C.dim : st.kind === 'heal' ? C.heal : ON;
    decal(1, st.x, st.z, 2, 2, 0, col, live ? 0.9 : 0.4);
    if (live) {
      decal(3, st.x, st.z, 3, 3, 0, col, 0.5 + Math.sin(S.clock * 3) * 0.12);
      sphere(st.x, 1.25, st.z, 0.5 + Math.sin(S.clock * 3) * 0.05, col, 0.9);
      if (st.kind === 'heal') decal(9, st.x, st.z + 2.6, 0.6, 0.6, 0, col, 0.95);
    }
  }
  if (!M.open || H.dead) return;
  for (const door of room.doors) {
    const [x, z, ox, oz] = doorAt(room, door),
      col = door.heal ? C.heal : door.on ? ON : BACK,
      a = Math.atan2(ox, oz) + Math.PI;
    decal(3, x - ox * 0.6, z - oz * 0.6, 2.6, 2.6, 0, col, door.on || door.heal ? 0.7 : 0.35);
    if (door.heal) decal(9, x - ox * 1.5, z - oz * 1.5, 0.6, 0.6, 0, col, 0.95);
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
    if (!door.on) continue;
    // while the way on is far off, arrows run ahead of the hero towards it
    const dx = x - ox * 3 - hx,
      dz = z - oz * 3 - hz,
      m = Math.sqrt(dx * dx + dz * dz);
    if (m > 5)
      for (let i = 0; i < 3; i++) {
        const k = 1.9 + i * 0.8;
        decal(
          8,
          hx + (dx / m) * k,
          hz + (dz / m) * k,
          0.5,
          0.5,
          Math.atan2(dx, dz) + Math.PI,
          col,
          0.2 + 0.6 * Math.max(0, 1 - Math.abs(beat * 3 - i)),
        );
      }
  }
}

export { draw };
