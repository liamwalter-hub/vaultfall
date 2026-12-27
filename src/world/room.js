// The rooms: Vault walls, doors, columns and floor, laid out from the numbers in data/missions.json.
// Hatches are where robots come in. Doors are where the hero goes through.
import { DATA } from '../core/data.js';
import { scene, matte } from '../core/scene.js';
import { loadPicture } from '../core/pack.js';
import { builder, floor, toned } from './build.js';
import { dressRoom, lampPicker, lights, moodOf, setMood, stepMood } from './mood.js';
import { paintMarks } from './marks.js';
import { furnish } from './shipmodel.js';
import { TAU } from '../core/util.js';
import * as T from '../../vendor/three-0.187.0.min.js';

/* what stands in the middle of a room, for something to get behind. Low enough to see over. */
const LOOKS = {
  // boxes, stacked in a hurry. Plain ones, because the detailed crate has too many corners to use by the dozen.
  stack(b, L, x, z, r, i) {
    [
      [-0.46, -0.4, 0.38, 0.1, '#5f6b75'],
      [0.48, -0.36, 0.38, -0.12, '#7a5a3e'],
      [-0.4, 0.5, 0.38, 0.22, '#6c5136'],
      [0.5, 0.48, 0.38, 0.05, '#55636b'],
      [0.04, 0.02, 1.12, 0.5, '#7d8a94'],
    ].forEach(([dx, dz, y, turn, colour], k) => {
      const s = r * (k > 3 ? 0.86 : 0.82),
        at = [x + dx * r, z + dz * r],
        a = turn + i * 0.4;
      b.box(s, 0.74, s, colour, at[0], y, at[1], a);
      b.box(s * 1.04, 0.09, s * 1.04, '#2c353d', at[0], y - 0.3, at[1], a);
      b.box(s * 1.04, 0.09, s * 1.04, '#2c353d', at[0], y + 0.31, at[1], a);
      b.box(s * 0.2, 0.7, s * 1.05, k % 2 ? '#c98a1c' : '#3a454e', at[0], y, at[1], a);
    });
  },
  // a tank with a warm band round it
  boiler(b, L, x, z, r) {
    b.solid(new T.CylinderGeometry(r, r * 1.06, 0.25, 18), '#2f3942', x, 0.12, z);
    b.solid(new T.CylinderGeometry(r * 0.86, r * 0.86, 1.15, 18), '#6f7d86', x, 0.8, z);
    b.solid(new T.CylinderGeometry(r * 0.89, r * 0.89, 0.14, 18), L.coolLight, x, 0.72, z, 0, 0.8);
    b.solid(new T.SphereGeometry(r * 0.86, 18, 6, 0, TAU, 0, 1.35).scale(1, 0.38, 1), '#84929b', x, 1.36, z);
    b.solid(new T.CylinderGeometry(0.1, 0.1, 0.5, 8), '#a06a35', x + r * 0.4, 1.7, z);
    b.solid(new T.TorusGeometry(0.2, 0.045, 6, 12).rotateX(Math.PI / 2), '#c2452a', x + r * 0.4, 1.92, z);
  },
  // a press that stamps out robot parts
  press(b, L, x, z, r) {
    b.box(r * 1.75, 0.55, r * 1.55, '#39444e', x, 0.27, z);
    b.box(r * 1.45, 0.1, r * 1.25, L.coolLight, x, 0.59, z, 0, 0.55);
    for (const k of [-1, 1]) b.box(0.22, 0.8, r * 1.1, '#66737f', x + k * r * 0.74, 0.92, z);
    b.box(r * 1.75, 0.4, r * 1.25, '#7d8a94', x, 1.42, z);
    b.box(r * 1.77, 0.1, r * 1.27, '#c98a1c', x, 1.3, z);
    b.box(r * 0.8, 0.45, r * 0.7, '#2a333b', x, 1.02, z);
  },
  // two seats, with glass between them
  booth(b, L, x, z, r) {
    b.box(r * 1.9, 0.75, 0.7, '#4a5560', x, 0.37, z);
    b.box(r * 1.95, 0.08, 0.95, '#8b98a2', x, 0.79, z);
    b.box(r * 1.8, 0.85, 0.07, '#5f93a8', x, 1.24, z, 0, 0.3);
    b.box(r * 1.9, 0.08, 0.14, '#c2ccd4', x, 1.7, z);
    for (const k of [-1, 1]) {
      b.box(0.1, 0.95, 0.14, '#c2ccd4', x + k * r * 0.94, 1.22, z);
      b.solid(new T.CylinderGeometry(0.3, 0.3, 0.12, 12), '#b5642c', x, 0.5, z + k * r * 0.85);
      b.solid(new T.CylinderGeometry(0.07, 0.07, 0.5, 8), '#2f3942', x, 0.25, z + k * r * 0.85);
    }
  },
};
/* what is there until you use it, and gone afterwards */
const KEEPS = {
  // a cell made of light
  captive(b, L, x, z) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      b.box(0.05, 2.2, 0.05, L.onLight, x + Math.cos(a) * 0.82, 1.2, z + Math.sin(a) * 0.82, 0, 0.9);
    }
    for (const y of [0.2, 2.3])
      b.solid(new T.TorusGeometry(0.82, 0.06, 6, 24).rotateX(Math.PI / 2), '#c2ccd4', x, y, z);
  },
  cache(b, L, x, z) {
    b.add('chest', x, 0.2, z, 0, 1.5, 1.5, 1.5, L.onLight);
  },
  // a crate that somebody has been very careful with
  prize(b, L, x, z) {
    b.box(1.15, 0.8, 0.85, '#7a5a3a', x, 0.72, z, 0.2);
    b.box(1.2, 0.1, 0.9, L.onLight, x, 0.72, z, 0.2, 0.9);
    b.box(0.12, 0.84, 0.9, '#3a3f45', x - 0.36, 0.72, z - 0.07, 0.2);
    b.box(0.12, 0.84, 0.9, '#3a3f45', x + 0.36, 0.72, z + 0.07, 0.2);
  },
};

const VAULT = DATA.looks.vault,
  tiles = await loadPicture('floor.webp');
function build(room) {
  const { w, d, pillars, pillarR, props = [] } = room,
    group = new T.Group(),
    b = builder(),
    l = builder(), // the lights that flicker, turn or breathe
    mood = moodOf(room),
    lamp = lampPicker(mood),
    L = { ...VAULT, ...mood.look, ...room.look }, // a place can have its own colours and walls
    gap = L.wallDepth;
  let turnOf = 0;
  // fills a straight run with wall pieces, stretched slightly so they always fit
  const run = (from, to, put) => {
    if (to - from < 0.1) return;
    const n = Math.max(1, Math.round((to - from) / 4)),
      each = (to - from) / n;
    for (let i = 0; i < n; i++) put(L.walls[turnOf++ % L.walls.length], from + each * (i + 0.5), each / 4);
  };
  // one side of the room: walls between the openings, and a doorway at each opening
  const side = (from, to, openings, put) => {
    let a = from;
    for (const [x, door] of openings) {
      run(a, x - 2, put);
      put('doorway', x, 1, door);
      a = x + 2;
    }
    run(a, to, put);
  };
  const on = (which) =>
    [
      ...room.hatches.filter(([s]) => s === which).map(([, at]) => [at, false]),
      ...(room.doors || []).filter((q) => q.side === which).map((q) => [q.at, true]),
    ].sort((p, q) => p[0] - q[0]);
  const zFar = -d / 2 - gap,
    xSide = w / 2 + gap;
  side(-xSide, xSide, on('far'), (n, x, s, door) => {
    b.add(n, x, 0, zFar, 0, s, 1, 1, lamp());
    if (n !== 'doorway') return;
    b.box(3, 3, 0.1, '#080b0f', x, 1.5, zFar - 0.95);
    if (door) return;
    b.box(2.5, 0.12, 0.1, L.dangerLight, x, 3.3, zFar + 0.34, 0, 1);
  });
  for (const k of [-1, 1])
    side(zFar, d / 2 + gap, on(k < 0 ? 'left' : 'right'), (n, z, s, door) => {
      b.add(n, k * xSide, 0, z, (-k * Math.PI) / 2, s, 1, 1, lamp());
      if (n !== 'doorway') return;
      b.box(0.1, 3, 3, '#080b0f', k * (xSide + 0.95), 1.5, z);
      if (door) return;
      b.box(0.1, 0.12, 2.5, L.dangerLight, k * (xSide - 0.34), 3.3, z, 0, 1);
    });
  for (const { at, lock } of room.doors || []) {
    if (!lock) continue; // a heavy lock beside a door in the far wall
    b.box(0.62, 0.95, 0.24, '#59656f', at + 1.95, 1.45, zFar + 0.42);
    b.box(0.1, 0.5, 0.14, '#c98a1c', at + 1.95, 1.5, zFar + 0.6);
    b.box(0.3, 0.07, 0.1, L.onLight, at + 1.95, 1.12, zFar + 0.56, 0, 1);
  }
  /* the near side is only a low kerb, so nothing hides the hero */
  const near = d / 2 + gap;
  let a = -xSide;
  for (const [x, door] of [...on('near'), [Infinity]]) {
    const end = Math.min(x - 1.7, xSide);
    b.box(end - a, 0.5, 0.7, '#66737f', (a + end) / 2, 0.25, near);
    b.box(end - a, 0.08, 0.8, '#aab6c0', (a + end) / 2, 0.52, near);
    if (x < Infinity && !door) b.box(3.2, 0.08, 0.2, L.dangerLight, x, 0.06, near, 0, 1);
    a = x + 1.7;
  }
  /* skirting between floor and wall, with vents and pipes for scale */
  b.box(w + 2 * gap, 0.06, gap, '#2b3640', 0, 0.02, -d / 2 - gap / 2);
  for (const k of [-1, 1]) b.box(gap, 0.06, d + gap, '#2b3640', (k * (w + gap)) / 2, 0.02, 0);
  /* columns are containment cores: low enough to see over, lit so they are easy to find */
  pillars.forEach(([x, z], i) => {
    const s = (pillarR * 1.08) / 1.198,
      out = mood.broken.includes(i); // whatever was in it has gone
    if (room.pillarLook) return LOOKS[room.pillarLook](b, L, x, z, pillarR, i);
    b.add('base', x, 0, z, 0, s, 1.3, s, out ? '#ff5a28' : L.coolLight);
    b.add('core', x, 0.36, z, 0.3, 1.45, out ? 0.8 : 1.25, 1.45, out ? '#5a1c10' : L.coolLight);
    if (out) b.box(0.75, 0.1, 0.75, '#0a0c0e', x, 0.76, z, 0.3);
    else b.box(0.75, 0.1, 0.75, L.coolLight, x, 1.12, z, 0.3, 1);
  });
  for (const [name, x, z, turn, scale] of props)
    if (name) b.add(name, x, 0, z, (turn * Math.PI) / 180, scale);
  const st = room.station;
  const keeps = st && KEEPS[st.kind]; // somebody or something held here
  if (keeps) b.add('base', st.x, 0, st.z, 0, 0.8, 0.7, 0.8, L.onLight);
  else if (st) {
    const c = st.kind === 'heal' ? L.healLight : L.onLight;
    b.add('base', st.x, 0, st.z, 0, 0.75, 0.8, 0.75, c);
    b.add('vessel', st.x, 0.24, st.z, 0, 2.2, 2, 2.2, c);
  }
  dressRoom(room, mood, b, l, gap);
  group.add(l.mesh(lights));
  const paint = L.tone && toned(L.tone);
  group.add(b.mesh(paint));
  const extras = room.ship ? furnish(room, paint) : {}; // parts that can be shown or hidden
  if (keeps) {
    const k = builder();
    keeps(k, L, st.x, st.z);
    extras.locked = k.mesh(paint || undefined);
  }
  for (const part of Object.values(extras)) group.add(part);

  group.add(
    floor(w, d, tiles, (g, m, h) => {
      const W = w * m;
      g.fillStyle = L.floorLight;
      g.fillRect(0, 0, W, h);
      const pool = (x, z, r, colour) => {
        const X = (x + w / 2) * m,
          Z = (z + d / 2) * m,
          q = g.createRadialGradient(X, Z, 0, X, Z, r * m);
        q.addColorStop(0, colour);
        q.addColorStop(1, colour.slice(0, 7) + '00');
        g.fillStyle = q;
        g.fillRect(0, 0, W, h);
      };
      // darker towards the walls
      for (const [x0, y0, x1, y1] of [
        [0, 0, 0, 3.5 * m],
        [0, h, 0, h - 1.5 * m],
        [0, 0, 3 * m, 0],
        [W, 0, W - 3 * m, 0],
      ]) {
        const q = g.createLinearGradient(x0, y0, x1, y1);
        q.addColorStop(0, '#10151cb0');
        q.addColorStop(1, '#10151c00');
        g.fillStyle = q;
        g.fillRect(0, 0, W, h);
      }
      pool(0, 0, 9, L.floorPool);
      for (const [x, z] of places(room)) pool(x * 1.04, z * 1.06, 3.4, L.dangerLight + '90');
      for (const p of mood.pools) pool(...p);
      pillars.forEach(([x, z], i) => {
        if (!mood.broken.includes(i)) pool(x, z, 3, L.coolLight + 'a0');
        pool(x, z, pillarR * 1.5, '#0c1117c0');
      });
      for (const [, x, z, , , size] of props) pool(x, z, size * 1.9, '#0c1117a0');
      g.save();
      g.scale(m, m);
      g.translate(w / 2, d / 2);
      paintMarks(g, mood.marks);
      g.restore();
    }),
  );

  /* doors: gates that drop when the room is clear, and lights that change with them */
  let gates = null,
    shut = null,
    open = null;
  if (room.doors) {
    const g = builder(),
      lights = [builder(), builder()];
    for (const q of room.doors) {
      const [x, z, ox, oz] = doorAt(room, q),
        turn = Math.atan2(-ox, -oz),
        wx = x + ox * gap,
        wz = z + oz * gap;
      const colour = q.find === 'heal' || q.heal ? L.healLight : q.on || q.find ? L.onLight : L.backLight;
      if (q.side === 'near') g.box(3.2, 0.9, 0.3, '#59656f', wx, 0.45, wz);
      else g.add('door', wx, 0, wz, turn, 1.12);
      lights.forEach((l, i) => {
        const c = i ? colour : L.dangerLight;
        if (q.side === 'near') l.box(3.2, 0.1, 0.4, c, wx, i ? 0.06 : 0.96, wz);
        else l.box(2.5, 0.14, 0.12, c, wx - ox * 0.36, 3.3, wz - oz * 0.36, turn);
      });
    }
    gates = g.mesh();
    [shut, open] = lights.map((l) => l.mesh(matte));
    group.add(gates, shut, open);
  }
  group.visible = false;
  scene.add(group);
  return { group, gates, shut, open, extras, down: 0 };
}

// where robots arrive, just inside each hatch
function places({ w, d, hatches }) {
  return hatches.map(([side, at]) =>
    side === 'far'
      ? [at, -d / 2 + 1]
      : side === 'near'
        ? [at, d / 2 - 1]
        : [side === 'left' ? -w / 2 + 1 : w / 2 - 1, at],
  );
}
const hatches = () => places(DATA.room);
// the middle of a door on the edge of the floor, and the direction out through it
function doorAt({ w, d }, { side, at }) {
  if (side === 'far') return [at, -d / 2, 0, -1];
  if (side === 'near') return [at, d / 2, 0, 1];
  return side === 'left' ? [-w / 2, at, -1, 0] : [w / 2, at, 1, 0];
}

// Rooms are built the first time they are seen, then kept.
const built = new Map();
let shown = null;
function showRoom(room, isOpen = true) {
  DATA.room = room;
  if (!built.has(room)) built.set(room, build(room));
  if (shown) shown.group.visible = false;
  shown = built.get(room);
  shown.group.visible = true;
  shown.down = isOpen ? 1 : 0;
  gates(isOpen, 0);
  setMood(room);
}
function gates(isOpen, dt) {
  if (!shown?.gates) return;
  shown.down = Math.max(0, Math.min(1, shown.down + ((isOpen ? 1 : -1) * dt) / DATA.doors.gate));
  shown.gates.visible = shown.down < 1;
  shown.gates.scale.y = Math.max(0.01, 1 - shown.down);
  shown.open.visible = isOpen;
  shown.shut.visible = !isOpen;
}
// once a frame: the alarm dies down when the room is clear
const stir = (dt) => stepMood(!shown.shut?.visible, dt);
// shows or hides a part of the room in view
function fitted(id, on) {
  if (shown.extras[id]) shown.extras[id].visible = on;
}
// lets go of rooms from missions that are over, which would otherwise pile up in the phone's memory
function tidyRooms() {
  const keep = [DATA.arena, DATA.ship.room, ...Object.values(DATA.mission.rooms)];
  for (const [room, r] of built) {
    if (keep.includes(room) || r === shown) continue;
    r.group.traverse((o) => {
      o.geometry?.dispose();
      if (o.userData.paint) for (const p of o.userData.paint) p.dispose();
    });
    r.group.removeFromParent();
    built.delete(room);
  }
}
showRoom(DATA.arena);

export { hatches, doorAt, showRoom, gates, stir, fitted, tidyRooms };
