// A mission: which room we are in, which are clear, the checkpoint, and when to save.
import { DATA } from '../core/data.js';
import { H, S, W } from '../core/state.js';
import { I } from '../core/input.js';
import { C, DT, hyp } from '../core/util.js';
import { clearField, placeHero, finished } from '../core/flow.js';
import { play, buzz } from '../core/audio.js';
import { puff, ring } from '../core/fx.js';
import { mend } from '../combat/powers.js';
import { say, tip, tell } from '../ui/hud.js';
import { SET, fill, has, most, need, words } from '../core/levels.js';
import { doorAt, showRoom } from './room.js';
import { store } from '../core/saves.js';
import { wear } from '../core/gear.js';
import { gather } from './loot.js';

// run is the part that is saved. It is only brought up to date at safe moments (entering a room,
// clearing it, using a station), so coming back mid-fight restarts that one fight fairly.
const M = { slot: 0, save: null, run: null, going: null, t: 0, near: false, open: false, waking: false };

const newRun = () => ({
  id: DATA.mission.id,
  room: DATA.mission.start,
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
  checkpoint: null,
});
const isOpen = () => M.run.cleared.includes(M.run.room);
function keep() {
  const r = M.run;
  if (!r) return;
  M.save.played += W.time - r.time;
  r.time = W.time;
  if (M.open)
    Object.assign(r, { hp: H.hp, heals: H.heals, charge: H.charge, kills: W.kills, flares: W.flares });
  // levels are never taken back, even if this fight is
  Object.assign(M.save.hero, { level: H.level, xp: H.xp });
  Object.assign(M.save.loadout, { powers: [...H.slots], ultimate: H.ult || null });
  M.save.gear.equipped = { ...H.gear };
  M.save.mission = r;
  store(M.slot, M.save);
}
function startMission(slot, save, fresh = false) {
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
  M.run = (!fresh && save.mission) || newRun();
  const r = M.run;
  Object.assign(H, { hp: r.hp, heals: r.heals, charge: r.charge });
  Object.assign(W, { time: r.time, kills: r.kills, flares: r.flares });
  enter(r.room, r.from);
}
function leaveMission() {
  gather();
  keep();
  M.run = M.save = M.going = null;
  M.near = M.waking = false;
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
  M.open = isOpen();
  showRoom(room, M.open);
  const door = room.doors.find((d) => d.to === from);
  if (door) {
    const [x, z, ox, oz] = doorAt(room, door),
      k = DATA.doors.stepIn;
    placeHero(x - ox * k, z - oz * k, Math.atan2(-ox, -oz));
  } else placeHero(0, 1, Math.PI);
  Object.assign(W, {
    on: !M.open,
    level: room.level || 1,
    of: room.waves.length,
    n: 0,
    left: 0,
    then: null,
    gap: DATA.doors.firstWave,
  });
  M.near = false;
  const first = (room.checkpoint || room.station?.kind === 'checkpoint') && r.checkpoint?.room !== id;
  if (first) checkpoint(room);
  if (!r.cleared.includes(id) || !room.waves.length) story(id, room);
  say(first ? 'Checkpoint' : M.open && room.hello ? room.hello : room.name);
  S.skip = true;
  keep();
}
// a few lines the first time a save reaches a room, and what to press the first time it matters
function story(id, room) {
  const flags = M.save.story.flags;
  if (flags['saw-' + id]) return;
  flags['saw-' + id] = true;
  if (id === DATA.mission.start) {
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
  r.checkpoint = { room: r.room, from: r.from, cleared: [...r.cleared], used: [...r.used] };
  ring(1, x, z, 0.5, 5, 0.9, C.gold, 1.3);
  ring(3, x, z, 1, 5, 1.1, C.gold, 1);
  play('heal');
}
function roomClear() {
  M.run.cleared.push(M.run.room);
  M.open = true;
  say('Clear');
  play('clear');
  play('gate', 0.7);
  keep();
}
/* experience, levels and what they unlock */
function earn(xp) {
  const { cap, pace } = DATA.levels;
  if (!M.run || H.level >= cap) return;
  H.xp += xp * pace;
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
// After a defeat: back to the checkpoint, or to the first room if there isn't one yet.
function fallBack() {
  const r = M.run,
    c = r.checkpoint;
  r.defeats++;
  M.open = false;
  gather();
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
  keep();
  const r = M.run,
    done = M.save.story.missionsDone;
  if (!done.includes(r.id)) done.push(r.id);
  M.run = null;
  M.save.mission = null;
  store(M.slot, M.save);
  W.n = 0;
  finished(r);
}
function use() {
  if (!M.near) return;
  M.run.used.push(M.run.room);
  M.near = false;
  H.heals = DATA.healing.charges;
  mend(most());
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
  if (!M.open) return false;
  const room = DATA.room,
    st = room.station;
  M.near =
    st?.kind === 'heal' && !M.run.used.includes(M.run.room) && hyp(H.x - st.x, H.z - st.z) < D.stationReach;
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

export { M, startMission, leaveMission, stepMission, roomClear, fallBack, use, keep, earn, meet };
