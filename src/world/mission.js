// A mission: which room we are in, which are clear, the checkpoint, and when to save.
import { DATA } from '../core/data.js';
import { H, S, W } from '../core/state.js';
import { I } from '../core/input.js';
import { C, DT, hyp } from '../core/util.js';
import { clearField, placeHero, finished } from '../core/flow.js';
import { play } from '../core/audio.js';
import { ring } from '../core/fx.js';
import { mend } from '../combat/powers.js';
import { say } from '../ui/hud.js';
import { doorAt, showRoom } from './room.js';
import { store } from '../core/saves.js';

// run is the part that is saved. It is only brought up to date at safe moments (entering a room,
// clearing it, using a station), so coming back mid-fight restarts that one fight fairly.
const M = { slot: 0, save: null, run: null, going: null, t: 0, near: false, open: false };

const newRun = () => ({
  id: DATA.mission.id,
  room: DATA.mission.start,
  from: '',
  cleared: [],
  used: [],
  hp: DATA.hero.health,
  heals: DATA.healing.charges,
  time: 0,
  kills: 0,
  flares: 0,
  defeats: 0,
  checkpoint: null,
});
const isOpen = () => M.run.cleared.includes(M.run.room);
function keep() {
  const r = M.run;
  if (!r) return;
  M.save.played += W.time - r.time;
  r.time = W.time;
  if (M.open) Object.assign(r, { hp: H.hp, heals: H.heals, kills: W.kills, flares: W.flares });
  M.save.mission = r;
  store(M.slot, M.save);
}
function startMission(slot, save, fresh = false) {
  M.slot = slot;
  M.save = save;
  M.run = (!fresh && save.mission) || newRun();
  const r = M.run;
  Object.assign(H, { hp: r.hp, heals: r.heals });
  Object.assign(W, { time: r.time, kills: r.kills, flares: r.flares });
  enter(r.room, r.from);
}
function leaveMission() {
  keep();
  M.run = M.save = M.going = null;
  M.near = false;
  S.fade = 0;
}
function enter(id, from) {
  const r = M.run,
    room = DATA.mission.rooms[id];
  // health as it is on the way in, which is what a return to this fight should start with
  Object.assign(r, { room: id, from, hp: H.hp, heals: H.heals, kills: W.kills, flares: W.flares });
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
    of: room.waves.length,
    n: 0,
    left: 0,
    b: 0,
    s: 0,
    gap: DATA.doors.firstWave,
  });
  M.near = false;
  const first = room.station?.kind === 'checkpoint' && r.checkpoint?.room !== id;
  if (first) checkpoint(room);
  say(first ? 'Checkpoint' : M.open && room.hello ? room.hello : room.name);
  S.skip = true;
  keep();
}
function checkpoint({ station }) {
  const r = M.run;
  H.hp = DATA.hero.health;
  H.heals = DATA.healing.charges;
  r.checkpoint = { room: r.room, from: r.from, cleared: [...r.cleared], used: [...r.used] };
  ring(1, station.x, station.z, 0.5, 5, 0.9, C.gold, 1.3);
  ring(3, station.x, station.z, 1, 5, 1.1, C.gold, 1);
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
// After a defeat: back to the checkpoint, or to the first room if there isn't one yet.
function fallBack() {
  const r = M.run,
    c = r.checkpoint;
  r.defeats++;
  M.open = false;
  Object.assign(r, {
    room: c ? c.room : DATA.mission.start,
    from: c ? c.from : '',
    cleared: c ? [...c.cleared] : [],
    used: c ? [...c.used] : [],
    hp: DATA.hero.health,
    heals: DATA.healing.charges,
    kills: W.kills,
    flares: W.flares,
  });
  keep();
}
function complete() {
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
  mend(DATA.hero.health);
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
  S.fade = Math.max(0, S.fade - DT / D.fade);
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

export { M, startMission, leaveMission, stepMission, roomClear, fallBack, use, keep };
