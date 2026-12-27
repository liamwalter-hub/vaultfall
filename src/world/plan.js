// Turns a job into a mission: which rooms, in what order, which way round, and who is waiting in them.
// The same seed always gives the same mission, so a save only has to remember the seed.
// Everything it chooses from is in data/jobs.json. Cell Zero is written out in full, and never changes.
import { DATA } from '../core/data.js';
import { seeded } from './marks.js';

const ZERO = DATA.mission, // DATA.mission is whichever mission is being played; this one is always Cell Zero
  J = DATA.job,
  FACING = { far: 'near', near: 'far', left: 'right', right: 'left' },
  SWAP = { left: 'right', right: 'left' };
const isMission = (id) => id === ZERO.id || Object.hasOwn(DATA.jobs, id);

// a room as its mirror image, so that a piece met twice doesn't look the same
function mirror(p) {
  const side = ([s, at]) => (SWAP[s] ? [SWAP[s], at] : [s, -at || 0]),
    spot = ([x, z]) => [-x || 0, z];
  return {
    ...p,
    flip: true,
    pillars: p.pillars.map(spot),
    hatches: p.hatches.map(side),
    openings: p.openings.map(side),
    props: (p.props || []).map(([name, x, z, turn, ...how]) => [name, -x, z, -turn, ...how]),
    ...(p.spot && { spot: spot(p.spot) }),
    ...(p.station && { station: { ...p.station, x: -p.station.x } }),
  };
}
function piece(id) {
  const { like, ...p } = DATA.pieces[id];
  if (!like) return p;
  // borrowed from Cell Zero: the room itself, without what happens there
  const { doors, waves, level, elite, again, teach, story, ...room } = ZERO.rooms[like];
  return { ...room, ...p };
}

function shuffled(id, seed, level) {
  const D = DATA.jobs[id],
    rand = seeded(seed),
    pick = (list) => list[Math.floor(rand() * list.length)],
    take = (list) => list.splice(Math.floor(rand() * list.length), 1)[0],
    fights = [...D.fights],
    rooms = {},
    path = []; // the main way through, in order: { id, in, out }
  rand(); // the first number of a small seed is always small

  // two modifiers that go together, a kind of robot, and escorts that aren't the same kind
  const leader = ({ name, tough, mods }) => {
    const kind = pick(J.kinds),
      left = Object.keys(DATA.modifiers),
      chosen = [];
    while (chosen.length < mods) {
      const m = take(left);
      if (!chosen.some((c) => J.never.some((pair) => pair.includes(c) && pair.includes(m)))) chosen.push(m);
    }
    return { kind, name, tough, mods: chosen, escorts: [kind === 'shield' ? 'bruiser' : 'shield'] };
  };
  // fills in who the escorts are; two Bruisers count as three Shieldbearers
  const cast = (waves, elite) =>
    waves.map(({ escort, ...wave }) => {
      if (!escort) return wave;
      const [k] = elite.escorts,
        { then, ...first } = wave;
      return { ...first, [k]: (first[k] || 0) + (k === 'bruiser' ? escort - 1 : escort), then };
    });
  const stock = (room, step, wall = false) => {
    if (step.elite) room.elite = leader(step.elite);
    room.waves = step.mix ? cast(pick(DATA.mixes[step.mix]), room.elite) : [];
    if (step.mix) room.level = level + (step.up || 0);
    if (step.mix && step.mix !== 'early') room.spread = J.spread;
    if (step.captive !== undefined)
      room.station = {
        kind: 'captive',
        who: step.captive,
        x: room.spot[0],
        z: room.spot[1],
        size: 0.9,
        wall,
      };
    return room;
  };

  for (const step of D.steps) {
    if (step.escape) continue;
    const key = step.rooms ? pick(step.rooms.filter((k) => !rooms[k])) : take(fights);
    let room = piece(key);
    if (rand() < 0.5) room = mirror(room);
    const before = path.at(-1),
      free = [...room.openings],
      grab = (fits) => {
        const list = free.filter(fits),
          one = list.length ? pick(list) : null;
        if (one) free.splice(free.indexOf(one), 1);
        return one;
      };
    // come in opposite the door you left by, so the way on seems to carry on
    const into = before && (grab(([s]) => s === FACING[before.out[0]]) || grab(() => true)),
      branch = step.side && grab(([s]) => SWAP[s]),
      out = grab(([s]) => s !== 'near') || grab(() => true) || into;
    stock(room, step, true);
    Object.assign(room, {
      doors: [{ side: out[0], at: out[1], to: '', on: true }],
      ...(step.checkpoint && { checkpoint: true }),
      ...(step.refuge && { refuge: true }),
      ...(step.prize && { held: true }), // shut until the prize is taken
      ...(step.story && { story: step.story }),
    });
    if (into && into !== out) room.doors.push({ side: into[0], at: into[1], to: before.id });
    if (branch) {
      const name = pick(step.side);
      let extra = piece(name);
      if (extra.openings[0][0] !== FACING[branch[0]]) extra = mirror(extra);
      const [side, at] = extra.openings[0];
      stock(extra, { ...step, elite: null, captive: extra.captive });
      extra.doors = [{ side, at, to: key, on: true }];
      extra.waves = extra.waves.slice(0, J.sideWaves);
      rooms[name] = extra;
      room.doors.push({ side: branch[0], at: branch[1], to: name, find: extra.find });
    }
    if (before) rooms[before.id].doors[0].to = key;
    rooms[key] = room;
    path.push({ id: key, in: into, out });
  }
  rooms[path[0].id].story = [D.start];
  rooms[path.at(-1).id].doors[0].to = 'end';

  // the way back: the same rooms from the other end, with the roof coming down
  const back = D.steps.find((s) => s.escape)?.escape || 0,
    way = path.slice(1, -1).filter((p) => rooms[p.id].waves.length);
  let last = path.at(-1).id;
  for (const p of way.reverse().slice(0, back)) {
    const key = p.id + '-out',
      { station, elite, story, waves, ...room } = rooms[p.id];
    rooms[key] = {
      ...room,
      waves: [],
      escape: true,
      story: [],
      doors: [
        { side: p.in[0], at: p.in[1], to: 'end', on: true },
        { side: p.out[0], at: p.out[1], to: last },
      ],
    };
    rooms[last].doors[0].to = key;
    last = key;
  }
  return { id, name: D.name, start: path[0].id, rooms, ending: D.ending };
}

// The mission a run is in: { id, seed, level }. The last few are kept, so the same run always gives the same rooms.
const made = new Map();
function plan({ id, seed = 1, level = 1 }) {
  if (id === ZERO.id) return ZERO;
  const key = [id, seed, level].join();
  if (!made.has(key)) {
    if (made.size > 5) made.delete(made.keys().next().value);
    made.set(key, shuffled(id, seed, level));
  }
  return made.get(key);
}
const newSeed = () => 1 + Math.floor(Math.random() * 2147483645);
// the level a mission would be for this hero: a job keeps up with you, but is never easier than it started
const levelFor = (id, hero) => (id === ZERO.id ? 1 : Math.max(DATA.jobs[id].level, hero));
// the lowest and highest level of robot in it
function levels(id, hero) {
  const all =
    id === ZERO.id
      ? Object.values(ZERO.rooms).flatMap((r) => r.level || [])
      : DATA.jobs[id].steps.filter((s) => s.mix).map((s) => levelFor(id, hero) + (s.up || 0));
  return { low: Math.min(...all), high: Math.max(...all) };
}

export { ZERO, isMission, plan, newSeed, levelFor, levels };
