// What makes each room feel like a place: its light, alarms, damage, and whatever is moving in its air.
// Everything is described in data/moods.json. It never touches the fight: nothing here can be bumped into or hit.
import * as T from '../../vendor/three-0.187.0.min.js';
import { DATA } from '../core/data.js';
import { S } from '../core/state.js';
import { TAU, clamp, lerp } from '../core/util.js';
import { hemi, inst, put, done, scene, sun } from '../core/scene.js';
import { air as shared, WAVE } from '../core/materials.js';
import { decal, spark, sphere } from '../core/fx.js';
import { seeded } from './marks.js';

function moodOf(room) {
  const mood = { ...DATA.moods.base, ...DATA.moods[room.mood] };
  if (room.flip) mirror(mood);
  // the way out of a place that is falling down: full alarm, whether or not anyone is fighting
  if (room.escape)
    Object.assign(mood, { alarm: 1.25, calm: 1, air: [...mood.air, ['embers', 14], ['dust', 22]] });
  return mood;
}
// everything in the room moves to the other side; lettering still reads the right way round
function mirror(mood) {
  const wall = ([side, at, ...how]) =>
      side === 'far' ? [side, -at, ...how] : [side === 'left' ? 'right' : 'left', at, ...how],
    turns = { panel: 3, chair: 3, bedroll: 3, tipped: 3, drag: 4, claws: 4 }; // where each keeps its angle
  mood.beacons = mood.beacons.map(wall);
  mood.pools = mood.pools.map(([x, ...how]) => [-x, ...how]);
  mood.air = mood.air.map(([kind, x, ...how]) => (how.length ? [kind, -x, ...how] : [kind, x]));
  mood.bits = mood.bits.map(([kind, ...how]) => {
    if (typeof how[0] === 'string') return [kind, ...wall(how)];
    const b = [kind, -how[0], ...how.slice(1)];
    if (turns[kind]) b[turns[kind]] = -b[turns[kind]];
    return b;
  });
  mood.marks = mood.marks.map((mark) => {
    const m = [...mark];
    m[m[0] === 'text' ? 2 : 1] *= -1;
    if (turns[m[0]]) m[turns[m[0]]] = -m[turns[m[0]]];
    return m;
  });
}
const RED = '#ff2417';

/* lights that flicker, turn or breathe. How a part behaves is kept in its glow: 0 steady, 1 faulty, 2 alarm, 3 breathing */
const as = (kind, phase = 0) => (kind + 0.1 + phase * 0.8) / 8;
const lights = new T.ShaderMaterial({
  uniforms: { uAir: shared },
  vertexShader: `attribute vec4 color;uniform vec4 uAir;varying vec3 c;${WAVE}
 void main(){vec4 w=modelMatrix*vec4(position,1.);float k=color.a*8.,p=fract(k),v=1.;k=floor(k);
 if(k>2.5)v=.75+.25*sin(uAir.w*1.4+p*6.3);
 else if(k>1.5)v=.25+1.5*wave(w.xz)*uAir.y;
 else if(k>.5){float t=uAir.w+p*40.;v=mix(step(.05,sin(t*7.3)*sin(t*3.1)+sin(t*1.3)*.9+.55)*.85+.12,.6,uAir.z);}
 c=color.rgb*v;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 c;void main(){gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
});

/* the turning beams of the alarm lamps, all in one draw */
const MOST = 8,
  fan = new T.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0).rotateX(Math.PI / 2);
const beams = inst(
  fan,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { uAir: shared },
    vertexShader: `varying vec2 u;void main(){u=uv;vec3 p=position;p.x*=.12+uv.y;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec4 uAir;varying vec2 u;void main(){float a=pow(1.-u.y,1.6)*(1.-pow(abs(u.x*2.-1.),2.));gl_FragColor=vec4(vec3(1.,.13,.08)*a*.75*uAir.y,1.);}`,
  }),
  MOST * 2,
);
beams.renderOrder = 2;

// a spot on a wall: [side, how far along] gives x, z, and the turn that faces into the room
function onWall({ w, d }, side, at, gap) {
  if (side === 'far') return [at, -d / 2 - gap + 0.3, 0];
  return side === 'left' ? [-w / 2 - gap + 0.3, at, Math.PI / 2] : [w / 2 + gap - 0.3, at, -Math.PI / 2];
}

/* things left lying about: b collects still parts, l the ones that light up */
const BITS = {
  debris(b, l, rand, room, x, z, n, r) {
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU,
        far = r * Math.sqrt(rand()),
        s = 0.08 + rand() * 0.26,
        g = new T.BoxGeometry(s * (1 + rand() * 1.8), s * 0.6, s).rotateZ((rand() - 0.5) * 0.9);
      b.solid(
        g,
        ['#59656f', '#3b454e', '#7d8993', '#2a3138'][i % 4],
        x + Math.cos(a) * far,
        s * 0.22,
        z + Math.sin(a) * far,
        rand() * 6,
      );
    }
  },
  // a sheet of wall that has come off
  panel(b, l, rand, room, x, z, turn) {
    const t = (turn * Math.PI) / 180;
    b.solid(new T.BoxGeometry(1.5, 0.07, 1).rotateZ(0.1), '#66737f', x, 0.12, z, t);
    b.solid(new T.BoxGeometry(1.2, 0.03, 0.12).rotateZ(0.1), '#c98a1c', x, 0.17, z, t);
  },
  chair(b, l, rand, room, x, z, turn) {
    // on its back
    const g = [
      [new T.BoxGeometry(0.6, 0.6, 0.1).translate(0, 0.42, 0.1), '#39434d'],
      [new T.BoxGeometry(0.56, 0.1, 0.75).translate(0, 0.1, -0.3), '#4b5863'],
      [new T.CylinderGeometry(0.05, 0.05, 0.5, 6).rotateX(Math.PI / 2).translate(0, 0.42, 0.38), '#7d8993'],
      [new T.CylinderGeometry(0.3, 0.3, 0.06, 5).rotateX(Math.PI / 2).translate(0, 0.42, 0.64), '#7d8993'],
    ];
    for (const [q, c] of g) b.solid(q, c, x, 0, z, (turn * Math.PI) / 180);
  },
  mug(b, l, rand, room, x, y, z) {
    b.solid(new T.CylinderGeometry(0.13, 0.11, 0.26, 10), '#d8d2c4', x, y + 0.13, z);
    b.solid(new T.CylinderGeometry(0.11, 0.11, 0.02, 10), '#3a2416', x, y + 0.26, z);
    b.solid(new T.TorusGeometry(0.075, 0.025, 5, 8), '#d8d2c4', x + 0.15, y + 0.13, z);
  },
  bedroll(b, l, rand, room, x, z, turn) {
    const t = (turn * Math.PI) / 180;
    b.box(1.1, 0.14, 2.3, '#3f5a4c', x, 0.07, z, t);
    b.box(1.16, 0.18, 1.2, '#7a4a36', x, 0.1, z + 0.45, t);
    b.box(0.8, 0.2, 0.4, '#b8b09c', x, 0.2, z - 0.85, t);
  },
  lantern(b, l, rand, room, x, z) {
    b.solid(new T.CylinderGeometry(0.2, 0.24, 0.1, 8), '#3a3f45', x, 0.05, z);
    b.solid(new T.CylinderGeometry(0.19, 0.19, 0.07, 8), '#3a3f45', x, 0.55, z);
    l.solid(new T.CylinderGeometry(0.14, 0.14, 0.4, 8), '#ffc26a', x, 0.31, z, 0, as(3));
  },
  // a medical capsule on its side
  tipped(b, l, rand, room, x, z, turn) {
    const t = (turn * Math.PI) / 180;
    b.solid(new T.CylinderGeometry(0.5, 0.5, 1.6, 10).rotateZ(Math.PI / 2), '#7d8993', x, 0.48, z, t);
    b.solid(
      new T.CylinderGeometry(0.56, 0.56, 0.2, 10).rotateZ(Math.PI / 2).translate(0.8, 0, 0),
      '#3b454e',
      x,
      0.48,
      z,
      t,
    );
    l.solid(new T.BoxGeometry(0.9, 0.06, 0.3).translate(-0.1, 0.5, 0), '#8ff0c4', x, 0.48, z, t, as(1, 0.4));
  },
  // a torn cable hanging down a wall
  cable(b, l, rand, room, side, at, long) {
    const [x, z] = onWall(room, side, at, DATA.looks.vault.wallDepth),
      pts = [
        [0, 4.3, 0.1],
        [0.15, 4.2 - long * 0.5, 0.35],
        [-0.1, 4.2 - long, 0.3],
      ];
    b.solid(
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 10, 0.055, 5),
      '#15181c',
      x,
      0,
      z,
    );
    l.box(0.09, 0.09, 0.09, '#bfe8ff', x - 0.1, 4.15 - long, z + 0.3, 0, as(1, rand()));
  },
  pipe(b, l, rand, room, side, at) {
    const [x, z] = onWall(room, side, at, DATA.looks.vault.wallDepth);
    b.solid(new T.CylinderGeometry(0.16, 0.16, 3.4, 8).rotateX(Math.PI / 2), '#7a5a44', x, 0.9, z);
    for (const k of [-1.2, 1.2])
      b.solid(new T.CylinderGeometry(0.22, 0.22, 0.2, 8).rotateX(Math.PI / 2), '#3b454e', x, 0.9, z + k);
  },
};

// Called while a room is being built. b gets what stands still, l what lights up.
function dressRoom(room, mood, b, l, gap) {
  mood.beacons.forEach(([side, at]) => {
    const [x, z, turn] = onWall(room, side, at, gap),
      out = side === 'far' ? [0, 0.25] : [side === 'left' ? 0.25 : -0.25, 0];
    b.box(0.5, 0.5, 0.3, '#2a3138', x, 3.75, z, turn);
    l.solid(new T.CylinderGeometry(0.2, 0.22, 0.34, 8), RED, x + out[0], 3.75, z + out[1], 0, as(2));
  });
  mood.bits.forEach(([kind, ...how], i) => BITS[kind](b, l, seeded(211 + i * 577), room, ...how));
}
// the colour for the next lamp on a wall: working, on emergency power, or dead
const lampPicker = (mood) => {
  const rand = seeded(4021 + mood.beacons.length);
  return () => {
    const r = rand();
    if (r < mood.deadLamps) return '#0d1318';
    return r < mood.deadLamps + mood.redLamps ? RED : mood.lamp;
  };
};

/* what is in the air */
const mix = seeded(777), // its own numbers, so the fight's are never disturbed
  r = (a, b) => a + mix() * (b - a);
const PALE = [0.07, 0.08, 0.09],
  SOOT = [0.07, 0.065, 0.06],
  HOT = [1, 0.72, 0.36],
  FIRE = [1, 0.36, 0.08],
  DUST = [0.3, 0.32, 0.34];
const AIR = {
  // every: seconds between bursts
  sparks(a, dt, x, y, z, every) {
    a.t -= dt;
    if (a.t > 0) return;
    a.t = a.n++ % 3 ? 0.09 : every * r(0.6, 1.5); // a crackle of three, then quiet
    for (let i = 0; i < 6; i++)
      spark(x, y, z, r(-1.6, 1.6), r(0.4, 2.6), r(0.2, 2.4), HOT, r(0.08, 0.17), r(0.4, 0.8));
    a.lit = 0.12;
  },
  steam: (a, dt, x, y, z, every) =>
    each(a, dt, every, () => {
      // out from a wall, then up
      const side = Math.abs(x) > DATA.room.w / 2 - 1 ? -Math.sign(x) : 0;
      spark(
        x,
        y,
        z,
        side * r(1.6, 3) + r(-0.2, 0.2),
        r(0.7, 1.4),
        side ? r(-0.3, 0.3) : r(0.3, 0.9),
        PALE,
        r(1.1, 1.8),
        r(1, 1.7),
        -0.9,
      );
    }),
  smoke: (a, dt, x, y, z, every) =>
    each(a, dt, every, () =>
      spark(x + r(-0.4, 0.4), y, z + r(-0.3, 0.3), 0, 1.2, 0, SOOT, r(1.2, 2), r(1.4, 2.2), -1),
    ),
  // from something hot to drink
  wisp: (a, dt, x, y, z, every) =>
    each(a, dt, every, () => spark(x, y, z, r(-0.08, 0.08), 0.4, 0, PALE, r(0.2, 0.34), r(0.9, 1.5), -0.5)),
  fire(a, dt, x, z, size) {
    each(a, dt, 0.055, () =>
      spark(
        x + r(-0.4, 0.4) * size,
        0.15,
        z + r(-0.3, 0.3) * size,
        r(-0.2, 0.2),
        r(1, 2),
        0,
        FIRE,
        r(0.4, 0.75) * size,
        r(0.35, 0.65),
        -2,
      ),
    );
    const k = shared.value.z ? 0.6 : 0.55 + 0.12 * Math.sin(S.clock * 13) + 0.1 * Math.sin(S.clock * 7.7);
    decal(3, x, z, 3 * size, 3 * size, 0, FIRE, k * 0.75);
  },
  // these two drift all over the part of the room in view
  embers: (a, dt, n) => drift(a, dt, n, FIRE, 0.09, -0.45),
  dust: (a, dt, n) => drift(a, dt, n, DUST, 0.07, -0.08),
};
const each = (a, dt, every, f) => {
  a.t -= dt;
  if (a.t > 0) return;
  a.t = every * r(0.7, 1.3);
  f();
};
const drift = (a, dt, n, colour, size, fall) =>
  each(a, dt, 3 / n, () =>
    spark(
      S.camX + r(-9, 9),
      r(0.2, 2.4),
      S.camZ + r(-7, 5),
      r(-0.5, 0.5),
      r(0, 0.4),
      r(-0.3, 0.3),
      colour,
      size * r(0.7, 1.4),
      r(2, 3.6),
      fall,
    ),
  );

/* the room in view */
let mood = moodOf(DATA.arena),
  sources = [],
  spots = [];
function setMood(room) {
  mood = moodOf(room);
  scene.background.set(mood.fog);
  scene.fog.color.set(mood.fog);
  hemi.color.set(mood.sky);
  hemi.groundColor.set(mood.ground);
  hemi.intensity = mood.ambient;
  sun.color.set(mood.sunColour);
  sun.intensity = mood.sun;
  const gap = DATA.looks.vault.wallDepth;
  spots = mood.beacons.slice(0, MOST).map(([side, at]) => onWall(room, side, at, gap));
  sources = mood.air.map(([kind, ...how]) => ({ kind, how, t: mix(), n: 0, lit: 0 }));
  shared.value.y = 0;
}
// once a frame. calm: the room is clear, so its alarm dies down
function stepMood(calm, dt) {
  const u = shared.value;
  u.w = S.clock % 1000;
  u.x = (S.clock * DATA.moods.turn) % TAU;
  u.z = DATA.toggles.flashes ? 0 : 1; // with flashes off, nothing flickers or sweeps
  u.y = lerp(u.y, mood.alarm * (calm ? mood.calm : 1), clamp(dt * 1.6, 0, 1));
  let n = 0;
  if (!u.z && u.y > 0.02)
    for (const [x, z, turn] of spots) {
      const a = u.x + x * 0.4 + z * 0.3;
      for (const k of [0, Math.PI]) {
        const into = Math.cos(a + k - turn); // a beam is only seen while it points into the room
        if (into > 0.05)
          put(
            beams,
            n++,
            x + Math.sin(turn) * 0.3,
            3.75,
            z + Math.cos(turn) * 0.3,
            a + k,
            2,
            1,
            5.5 * Math.min(1, into * 2),
            0.3,
          );
      }
    }
  beams.visible = n > 0;
  if (n) done(beams, n);
  if (!dt) return;
  for (const s of sources) {
    // nothing is made where it can't be seen
    const at = s.kind === 'fire' ? [s.how[0], s.how[1]] : s.how.length > 2 ? [s.how[0], s.how[2]] : null;
    if (at && (Math.abs(at[0] - S.camX) > 15 || Math.abs(at[1] - S.camZ) > 14)) continue;
    AIR[s.kind](s, dt, ...s.how);
    if (s.lit <= 0) continue;
    s.lit -= dt;
    if (!u.z) sphere(s.how[0], s.how[1], s.how[2], 0.35, [0.7, 0.88, 1], 0.9);
  }
}

export { moodOf, dressRoom, lampPicker, setMood, stepMood, lights };
