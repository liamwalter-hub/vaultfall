// The Stubborn Mercy: walking about on board, what can be used there, its crew, and paying for repairs.
import { DATA } from '../core/data.js';
import { H, S, W } from '../core/state.js';
import { I } from '../core/input.js';
import { C, DT, angLerp, clamp, hyp } from '../core/util.js';
import { root } from '../core/scene.js';
import { clearField, pause, placeHero } from '../core/flow.js';
import { most } from '../core/levels.js';
import { play, buzz } from '../core/audio.js';
import { decal, glyph, cell, ring, puff } from '../core/fx.js';
import { stepHero } from '../entities/hero.js';
import { crewModel } from '../entities/crew.js';
import { say, tell } from '../ui/hud.js';
import { talkTo } from '../ui/talk.js';
import { M, dress, keep } from './mission.js';
import { fitted, showRoom } from './room.js';
import { fits, flags, nextScene, perk } from './story.js';

const D = DATA.ship,
  crew = {}; // the people on board, by name: { x, z, a, body }
const PALE = [1, 0.91, 0.63];
const aboard = () => Object.keys(D.crew).filter((id) => M.save.story.missionsDone.includes(D.crewJoin[id]));

function enterShip(slot, save) {
  dress(slot, save);
  M.run = null;
  Object.assign(H, { hp: most(), heals: DATA.healing.charges, charge: 0 });
  Object.assign(W, { on: false, n: 0, of: 0, left: 0, then: null, chase: null });
  clearField();
  showRoom(D.room);
  refit();
  S.aboard = true;
  root.classList.add('aboard');
  placeHero(...D.arrive, Math.PI);
  S.fade = 1;
  S.skip = true;
  for (const id of aboard()) {
    const c = D.crew[id];
    crew[id] = { ...c, id, a: (c.turn * Math.PI) / 180, body: crewModel(id) };
  }
  D.room.solid = Object.values(crew).map((c) => [c.x, c.z, 0.45]); // people don't stand in each other
  const f = flags(),
    lines = (DATA.dialogue.arrive[f.back] || []).filter((l) => fits(l.if));
  f.trips ||= 1;
  f.back = '';
  keep();
  if (nextScene('juno') === 'juno-intro') return talkTo('juno');
  say(D.room.name);
  if (lines.length) tell(lines[f.trips % lines.length].text);
}
// shows the upgrades that change how the ship looks
const refit = () => Object.keys(D.upgrades).forEach((id) => fitted(id, !!perk(id)));

const spots = () => [...Object.values(crew).map((c) => ({ ...c, label: 'Talk' })), ...D.spots];
function stepShip() {
  S.clock += DT;
  M.save.played += DT;
  const wants = I.queue === 'use';
  I.queue = I.preview = '';
  I.fire = I.aim = false; // nobody fires on board
  stepHero();
  let best = null,
    far = D.reach;
  for (const s of spots()) {
    const m = hyp(H.x - s.x, H.z - s.z);
    if (m < far) [best, far] = [s, m];
  }
  M.near = best ? best.label : '';
  if (!best || !wants) return;
  if (best.page) pause(best.page);
  else talkTo(best.id);
}

/* repairs */
const canPay = (id) => !perk(id) && M.save.scrap >= D.upgrades[id].cost;
function repair(id) {
  if (!canPay(id)) return play('no', 0.5);
  M.save.scrap -= D.upgrades[id].cost;
  M.save.ship.upgrades.push(id);
  refit();
  keep();
  play('level', 0.6);
  play('equip');
  buzz(30);
  ring(1, H.x, H.z, 0.4, 3, 0.6, C.gold, 1.1);
  puff(H.x, 0.8, H.z, 18, 4, C.gold, 0.35, 0.6);
}

// called every frame on board: people breathe and look at you, and things that can be used have a marker
function drawShip(hx, hz, dt) {
  if (S.state !== 'pause') S.fade = Math.max(0, S.fade - dt / D.fade);
  const talking = S.state === 'talk',
    beat = Math.sin(S.clock * 3);
  for (const c of Object.values(crew)) {
    const near = talking || hyp(hx - c.x, hz - c.z) < 3.4,
      want = near ? Math.atan2(hx - c.x, hz - c.z) : (c.turn * Math.PI) / 180;
    c.a = talking ? want : angLerp(c.a, want, clamp(dt * 6, 0, 1));
    c.body.step(c.x, c.z, c.a, dt);
    decal(0, c.x, c.z, 0.7, 0.7, 0, C.dark, 0.6, 0, 0);
    if (talking) continue;
    decal(1, c.x, c.z, 1, 1, 0, PALE, 0.55);
    if (!nextScene(c.id)) continue;
    // something new to say: a bouncing mark overhead
    const y = 2.75 + beat * 0.08;
    glyph(c.x, y, c.z, 0, 0.16, 0.24, 0.5, cell.bar, C.dark, 0.8);
    glyph(c.x, y, c.z, 0, 0.16, 0.14, 0.4, cell.bar, C.gold, 1);
    glyph(c.x, y, c.z, 0, -0.24, 0.24, 0.24, cell.bar, C.dark, 0.8);
    glyph(c.x, y, c.z, 0, -0.24, 0.14, 0.14, cell.bar, C.gold, 1);
  }
  if (perk('lamps')) for (const x of [-5.5, 0, 5.5]) decal(3, x, 0.5, 5.5, 5, 0, [1, 0.68, 0.36], 0.3);
  if (talking) return;
  for (const s of D.spots) {
    decal(3, s.x, s.z, 1.5, 1.5, 0, PALE, 0.4 + beat * 0.08);
    decal(4, s.x, s.z, 0.8, 0.8, S.clock, PALE, 0.9);
  }
}
function leaveShip() {
  S.aboard = false;
  root.classList.remove('aboard');
  for (const id in crew) {
    crew[id].body.hide();
    delete crew[id];
  }
}

export { crew, aboard, enterShip, leaveShip, stepShip, drawShip, canPay, repair };
