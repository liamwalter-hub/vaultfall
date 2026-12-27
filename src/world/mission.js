// A mission: which room we are in, which are clear, the checkpoint, and when to save.
import { DATA } from '../core/data.js';
import { H, S, W } from '../core/state.js';
import { I } from '../core/input.js';
import { C, DT, hyp } from '../core/util.js';
import { clearField, placeHero, finished } from '../core/flow.js';
import { play, buzz } from '../core/audio.js';
import { puff, ring, shake } from '../core/fx.js';
import { mend } from '../combat/powers.js';
import { say, tip, tell } from '../ui/hud.js';
import { SET, fill, has, most, need, words } from '../core/levels.js';
import { doorAt, fitted, showRoom, tidyRooms } from './room.js';
import { store } from '../core/saves.js';
import { score, wear } from '../core/gear.js';
import { drop, gather, offer, roll } from './loot.js';
import { ZERO, isMission, levelFor, newSeed, plan } from './plan.js';
import { gone, people } from './people.js';
import { fits, perk } from './story.js';

// run is the part that is saved. It is only brought up to date at safe moments (entering a room,
// clearing it, using a station), so coming back mid-fight restarts that one fight fairly.
const M = { slot: 0, save: null, run: null, going: null, t: 0, near: '', open: false, waking: false };
// M.open means the hero may leave the room

const newRun = (id) => {
  const about = { id, seed: id === ZERO.id ? 0 : newSeed(), level: levelFor(id, H.level) };
  return { ...about, room: plan(about).start, ...freshRun() };
};
const freshRun = () => ({
  from: '',
  cleared: [],
  used: [],
  hp: most(),
  heals: DATA.healing.charges,
  charge: 0,
  time: 0,
  kills: 0,
  flares: 0,
  defeats: 0,
  found: 0,
  scrap: 0, // from gear found since the last checkpoint
  bank: { level: H.level, xp: H.xp }, // experience as it was at the last checkpoint
  home: false, // left at its checkpoint while the hero is on the ship
  checkpoint: null,
});
const isClear = () => M.run.cleared.includes(M.run.room),
  isUsed = () => M.run.used.includes(M.run.room),
  // a room that holds something back stays shut until it has been taken
  isOpen = () => isClear() && !DATA.room.escape && (!DATA.room.held || isUsed());
function keep() {
  const r = M.run;
  if (!M.save) return;
  if (r) {
    M.save.played += W.time - r.time;
    r.time = W.time;
    M.save.mission = r;
  }
  if (r && M.open)
    Object.assign(r, { hp: H.hp, heals: H.heals, charge: H.charge, kills: W.kills, flares: W.flares });
  // levels are never taken back, even if this fight is
  Object.assign(M.save.hero, { level: H.level, xp: H.xp });
  Object.assign(M.save.loadout, { powers: [...H.slots], ultimate: H.ult || null });
  M.save.gear.equipped = { ...H.gear };
  store(M.slot, M.save);
}
// makes the hero the one in this save
function dress(slot, save) {
  M.slot = slot;
  M.save = save;
  Object.assign(H, {
    free: false,
    level: save.hero.level,
    xp: save.hero.xp,
    slots: [...save.loadout.powers],
  });
  H.ult = has(SET.ultimate) ? SET.ultimate : '';
  wear(save.gear.equipped);
}
// "id" is the mission to start afresh; without one, the run in the save carries on
function startMission(slot, save, fresh = false, id = save.mission?.id || ZERO.id) {
  const was = save.mission;
  dress(slot, save);
  M.run = (!fresh && was) || newRun(isMission(id) ? id : ZERO.id);
  DATA.mission = plan(M.run);
  tidyRooms();
  const r = M.run;
  // starting over in the middle of a run doesn't make what you were carrying safe
  if (fresh && was && !was.home) Object.assign(r, { scrap: was.scrap, bank: was.bank });
  if (r.home) Object.assign(r, { home: false, hp: most(), heals: DATA.healing.charges });
  Object.assign(H, { hp: r.hp, heals: r.heals, charge: r.charge });
  Object.assign(W, { time: r.time, kills: r.kills, flares: r.flares });
  enter(r.room, r.from);
}
function leaveMission() {
  gather();
  keep();
  M.run = M.save = M.going = null;
  people(null);
  M.near = '';
  M.waking = false;
  S.fade = 0;
}
function enter(id, from) {
  gather();
  const r = M.run,
    room = DATA.mission.rooms[id];
  // health as it is on the way in, which is what a return to this fight should start with
  Object.assign(r, {
    room: id,
    from,
    hp: H.hp,
    heals: H.heals,
    charge: H.charge,
    kills: W.kills,
    flares: W.flares,
  });
  clearField();
  if (!room.waves.length && !r.cleared.includes(id)) r.cleared.push(id);
  DATA.room = room;
  M.open = isOpen();
  showRoom(room, M.open);
  fitted('locked', !isUsed());
  people(room, r);
  // a room with one door is left by the way you came in
  const door = room.doors.find((d) => d.to === from) || (from && room.doors.length === 1 && room.doors[0]);
  if (door) {
    const [x, z, ox, oz] = doorAt(room, door),
      k = DATA.doors.stepIn;
    placeHero(x - ox * k, z - oz * k, Math.atan2(-ox, -oz));
  } else placeHero(0, 1, Math.PI);
  Object.assign(W, {
    on: !isClear(),
    chase: room.escape ? { ...DATA.job.escape.robots, t: 0.5, fall: 0.8, for: 0 } : null,
    level: room.level || 1,
    of: room.waves.length,
    n: 0,
    left: 0,
    then: null,
    gap: DATA.doors.firstWave,
  });
  M.near = '';
  const first = (room.checkpoint || room.station?.kind === 'checkpoint') && r.checkpoint?.room !== id;
  if (first) checkpoint(room);
  if (!r.cleared.includes(id) || !room.waves.length) story(id, room);
  say(
    first
      ? 'Checkpoint'
      : room.escape
        ? DATA.job.escape.hurry
        : M.open && room.hello
          ? room.hello
          : room.name,
  );
  S.skip = true;
  keep();
}
// a few lines the first time a save reaches a room, and what to press the first time it matters
function story(id, room) {
  const flags = M.save.story.flags;
  // small things that change because of what you chose, once each
  for (const n of room.again || []) {
    if (flags['note-' + n.id] || !fits(n.if)) continue;
    flags['note-' + n.id] = true;
    tell(n.text);
    if (n.drop) drop(n.drop.x, n.drop.z, roll(n.drop.least));
  }
  const { tips, escape } = DATA.job;
  if (room.station && !isUsed() && tips[room.station.kind]) meet(room.station.kind, tips[room.station.kind]);
  if (room.escape && room.doors[1].to.indexOf('-out') < 0) {
    for (const t of escape.story) tell(t);
    meet('escape', escape.tip);
  }
  // the first room of a job says something every time; the rest only once for each save
  if (flags['saw-' + id] && (id !== DATA.mission.start || DATA.mission === ZERO)) return;
  flags['saw-' + id] = true;
  if (room.wake) {
    S.fade = 1;
    M.waking = true;
    H.wake = true;
    play('hum');
  }
  for (const t of room.story || []) tell(t);
  if (room.teach) tell(room.teach[S.mode], true);
}
function checkpoint({ station }) {
  const r = M.run,
    { x, z } = station || H;
  H.hp = most();
  H.heals = DATA.healing.charges;
  Object.assign(r, { hp: H.hp, heals: H.heals });
  settle();
  r.checkpoint = { room: r.room, from: r.from, cleared: [...r.cleared], used: [...r.used] };
  ring(1, x, z, 0.5, 5, 0.9, C.gold, 1.3);
  ring(3, x, z, 1, 5, 1.1, C.gold, 1);
  play('heal');
}
// while escaping, each door takes a while to wind open
function unjam() {
  M.open = true;
  say(DATA.job.escape.go);
  play('gate');
  keep();
}
function roomClear() {
  M.run.cleared.push(M.run.room);
  M.open = isOpen();
  say('Clear');
  play('clear');
  if (M.open) play('gate', 0.7);
  keep();
}
/* experience, levels and what they unlock */
function earn(xp) {
  const { cap, pace } = DATA.levels;
  if (!M.run || H.level >= cap) return;
  H.xp += xp * pace * W.level; // tougher robots are worth more
  let up = false;
  while (H.level < cap && H.xp >= need(H.level)) {
    H.xp -= need(H.level);
    levelUp();
    up = true;
  }
  if (H.level >= cap) H.xp = 0;
  if (up) keep();
}
function levelUp() {
  const was = H.level++;
  H.hp = Math.min(most(), H.hp + most() * DATA.levels.mend);
  fill(H.slots, H.level);
  say('Level ' + H.level);
  for (const id of SET.powers)
    if (has(id) && !has(id, was))
      tip(
        `New power: ${DATA[id].name}. ` +
          (H.slots.includes(id)
            ? words(id)
            : 'Your three buttons are full, so choose what to carry in Pause, Powers.'),
      );
  if (has(SET.ultimate) && !H.ult) {
    H.ult = SET.ultimate;
    H.charge = 1; // the first one is ready at once
    tip(`New ultimate: ${DATA[H.ult].name}. It's ready now. Press the gold button.`);
  }
  ring(1, H.x, H.z, 0.5, 4.5, 0.8, C.gold, 1.3);
  ring(3, H.x, H.z, 1, 4.5, 1, C.gold, 1);
  puff(H.x, 0.6, H.z, 40, 6, C.gold, 0.45, 0.9);
  play('level');
  buzz(50);
}
// explains a new kind of robot, once for each save
function meet(kind, text) {
  const flags = M.save?.story.flags;
  if (!M.run || flags['met-' + kind]) return;
  flags['met-' + kind] = true;
  tip(text);
}
/* the ship: once there is one, a defeat costs whatever wasn't safe yet, and every way out of a mission leads there */
const hasShip = (save = M.save) => save.story.missionsDone.includes(DATA.ship.opens);
// everything found so far is safe from now on
function settle() {
  for (const item of [...M.save.gear.bag, ...Object.values(H.gear)]) delete item.loose;
  Object.assign(M.run, { scrap: 0, bank: { level: H.level, xp: H.xp } });
}
// takes back what was found since the checkpoint, except what is being worn. Levels are never lost.
function forfeit() {
  const r = M.run,
    { gear } = M.save,
    value = (i) => score(i) + (i.effect ? 99 : 0);
  let loose = gear.bag.filter((i) => i.loose),
    kept = null;
  if (perk('lockbox') && loose.length) {
    kept = loose.reduce((a, b) => (value(b) > value(a) ? b : a));
    loose = loose.filter((i) => i !== kept);
  }
  gear.bag = gear.bag.filter((i) => !loose.includes(i));
  const scrap = Math.min(r.scrap, M.save.scrap),
    before = H.xp;
  M.save.scrap -= scrap;
  H.xp = H.level > r.bank.level ? 0 : Math.min(H.xp, r.bank.xp);
  const lost = { items: loose.length, scrap, xp: before > H.xp, kept };
  settle();
  return lost;
}
// how: done, defeat or retreat. The run waits at its checkpoint, if it reached one.
function goHome(how, id = M.run?.id) {
  const { flags } = M.save.story;
  flags.trips = (flags.trips || 0) + 1;
  flags.back = how;
  flags.last = id;
  if (M.run) {
    M.run.home = true;
    if (!M.run.checkpoint) M.save.mission = null;
  }
  M.run = null;
  store(M.slot, M.save);
}
// leaving on your own feet: you keep what you found
function retreat() {
  gather();
  settle();
  rewind();
  goHome('retreat');
}
// After a defeat: back to the checkpoint, or to the first room if there isn't one yet.
// With a ship, says what was lost.
function fallBack() {
  M.run.defeats++;
  M.open = false;
  gather();
  const lost = hasShip() ? forfeit() : null;
  rewind();
  if (lost) goHome('defeat');
  return lost;
}
function rewind() {
  const r = M.run,
    c = r.checkpoint;
  M.open = false;
  Object.assign(r, {
    room: c ? c.room : DATA.mission.start,
    from: c ? c.from : '',
    cleared: c ? [...c.cleared] : [],
    used: c ? [...c.used] : [],
    hp: most(),
    heals: DATA.healing.charges,
    charge: H.charge,
    kills: W.kills,
    flares: W.flares,
  });
  keep();
}
function complete() {
  gather();
  settle();
  keep();
  const r = M.run,
    done = M.save.story.missionsDone,
    first = !done.includes(r.id);
  if (first) done.push(r.id);
  if (r.id !== ZERO.id) offer(first);
  M.run = M.save.mission = null;
  goHome('done', r.id);
  W.n = 0;
  finished(r, first);
}
// the one thing in a room that can be used
const USE = {
  heal() {
    H.heals = DATA.healing.charges;
    mend(most());
  },
  // somebody locked in: they say who they are, leave you something, and go back the way you came
  captive({ who, x, z }) {
    const P = DATA.people[who],
      flags = M.save.story.flags,
      known = flags['freed-' + who];
    flags['freed-' + who] = (known || 0) + 1;
    tell(known ? P.others[(known - 1) % P.others.length] : P.line);
    drop(x, z + 1.2, roll(DATA.job.gift));
    gone(DATA.room);
    play('gate', 0.6);
    play('clear', 0.6);
  },
  cache({ x, z }) {
    drop(x, z + 1.4, roll(DATA.job.cache));
    play('gate', 0.6);
  },
  // what you came for. The doors open, the roof starts to come down, and a defeat from here costs only the escape.
  prize() {
    checkpoint(DATA.room);
    play('alarm');
    play('gate', 0.7);
    shake(0.7);
  },
};
function use() {
  if (!M.near) return;
  const st = DATA.room.station;
  M.run.used.push(M.run.room);
  M.near = '';
  M.open = isOpen();
  USE[st.kind](st);
  fitted('locked', false);
  if (DATA.job.says[st.kind]) say(DATA.job.says[st.kind]);
  keep();
}
// Returns true while the screen is dark between rooms.
function stepMission() {
  const D = DATA.doors;
  if (M.going) {
    S.fade = Math.min(1, S.fade + DT / D.fade);
    if (S.fade < 1) return true;
    const to = M.going;
    M.going = null;
    if (to === 'end') complete();
    else enter(to, M.run.room);
    return true;
  }
  S.fade = Math.max(0, S.fade - DT / (M.waking ? D.wake : D.fade));
  if (!S.fade) M.waking = false;
  const room = DATA.room,
    st = room.station;
  M.near =
    st && !W.on && !isUsed() && hyp(H.x - st.x, H.z - st.z) < D.stationReach
      ? DATA.job.labels[st.kind] || ''
      : '';
  if (!M.open) return false;
  for (const door of room.doors) {
    const [x, z, ox, oz] = doorAt(room, door),
      out = (H.x - x) * ox + (H.z - z) * oz,
      along = Math.abs((H.x - x) * oz) + Math.abs((H.z - z) * ox),
      push = H.dodge > 0 ? H.ddx * ox + H.ddz * oz : I.mx * ox + I.mz * oz;
    if (out > -DATA.hero.radius - 0.3 && along < D.width && push > 0.3) {
      M.going = door.to;
      play('gate', 0.5);
      return true;
    }
  }
  return false;
}

export {
  M,
  dress,
  hasShip,
  retreat,
  startMission,
  leaveMission,
  stepMission,
  roomClear,
  unjam,
  fallBack,
  use,
  keep,
  earn,
  meet,
};
