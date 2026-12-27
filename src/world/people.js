// People in a mission: whoever is locked in, and those you have let out, waiting to be taken off.
// They are never part of the fight. Robots walk round them, and nothing can hurt them.
import { DATA } from '../core/data.js';
import { C, angLerp, clamp, hyp } from '../core/util.js';
import { decal } from '../core/fx.js';
import { crewModel } from '../entities/crew.js';
import { doorAt } from './room.js';

const here = []; // { x, z, a, to, body }
const captives = (rooms) => Object.entries(rooms).filter(([, q]) => q.station?.kind === 'captive');
const freed = (run) => captives(DATA.mission.rooms).filter(([id]) => run.used.includes(id));

// Called on the way into a room, or with nothing to clear everyone away.
function people(room, run) {
  for (const p of here) p.body.hide();
  here.length = 0;
  if (!room) return;
  const put = (who, x, z) => here.push({ x, z, a: 0, to: null, body: crewModel(DATA.people[who].look) });
  const st = room.station;
  if (st?.kind === 'captive' && !run.used.includes(run.room)) put(st.who, st.x, st.z);
  if (!room.refuge) return;
  freed(run).forEach(([, q], i) =>
    put(q.station.who, room.spot[0] + (i - 1) * 1.15, room.spot[1] - (i % 2) * 0.5),
  );
  room.solid = here.map((p) => [p.x, p.z, 0.5]);
}
// let out: off they run, the way you came in
function gone(room) {
  const back = room.doors.find((q) => !q.on && !q.find) || room.doors[0],
    [x, z, ox, oz] = doorAt(room, back);
  for (const p of here) p.to = [x + ox * 1.5, z + oz * 1.5];
}
// once a frame
function drawPeople(hx, hz, dt) {
  for (let i = here.length - 1; i >= 0; i--) {
    const p = here[i];
    let want = Math.atan2(hx - p.x, hz - p.z); // they watch you
    if (p.to) {
      const dx = p.to[0] - p.x,
        dz = p.to[1] - p.z,
        m = hyp(dx, dz) || 1;
      want = Math.atan2(dx, dz);
      p.x += (dx / m) * DATA.job.runs * dt;
      p.z += (dz / m) * DATA.job.runs * dt;
      if (m < 0.3) {
        p.body.hide();
        here.splice(i, 1);
        continue;
      }
    }
    p.a = angLerp(p.a, want, clamp(dt * 8, 0, 1));
    p.body.step(p.x, p.z, p.a, dt, !!p.to);
    decal(0, p.x, p.z, 0.7, 0.7, 0, C.dark, 0.6, 0, 0);
  }
}
// how many were locked in, and how many got out
const rescued = (run) => [freed(run).length, captives(DATA.mission.rooms).length];

export { people, gone, drawPeople, rescued };
