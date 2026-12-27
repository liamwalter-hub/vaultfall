// Starting, pausing, resuming, defeat and leaving.
import {
  en,
  bolts,
  shots,
  orbs,
  wells,
  flares,
  coronas,
  comets,
  strikes,
  shocks,
  drops,
  gifts,
  fx,
  cd,
  H,
  W,
  S,
} from './state.js';
import { DATA } from './data.js';
import { I, releaseAll } from './input.js';
import { root } from './scene.js';
import { audioOn, setVol, ac } from './audio.js';
import { $ } from './util.js';
import { showRoom } from '../world/room.js';
import { M, startMission, leaveMission, fallBack, hasShip, keep, retreat } from '../world/mission.js';
import { enterShip, leaveShip } from '../world/ship.js';
import { SET, most } from './levels.js';
import { nameOf, trial, wear } from './gear.js';
import { gather } from '../world/loot.js';
import { hushCard, offerPage } from '../ui/gear.js';
import { rescued } from '../world/people.js';
import { hushTips } from '../ui/hud.js';
import { refreshTitle } from '../ui/title.js';
import { openPanel, closePanel } from '../ui/tuning.js';

// empties the room of everything but the hero
function clearField() {
  for (const l of [en, bolts, shots, orbs, wells, flares, coronas, comets, strikes, shocks, drops, gifts])
    for (const o of l) o.on = false;
  for (const f of fx) f.t = 0;
  H.target = S.lead = null;
  H.backT = H.fuse = 0;
  S.freeze = S.trauma = S.beamT = S.acc = 0;
  I.queue = '';
}
function placeHero(x, z, a) {
  Object.assign(H, { x, z, px: x, pz: z, a, vx: 0, vz: 0, kx: 0, kz: 0, dodge: 0, inv: 1 });
  S.leadX = S.leadZ = S.leanX = S.leanZ = 0;
  S.snap = true;
}
const practice = SET.powers.slice(0, 3); // the powers in hand in the endless fight, until the page closes
// a fresh hero, in the arena
function reset() {
  clearField();
  leaveShip();
  hushTips();
  hushCard();
  wear(trial.gear);
  Object.assign(H, { free: true, level: 1, xp: 0, slots: practice, ult: SET.ultimate, charge: 0, fly: 0 });
  S.lift = 0;
  for (const k in cd) cd[k] = 0;
  Object.assign(H, {
    x: 0,
    z: 3,
    px: 0,
    pz: 3,
    vx: 0,
    vz: 0,
    kx: 0,
    kz: 0,
    a: Math.PI,
    hp: most(),
    heals: DATA.healing.charges,
    inv: 1,
    mercy: 0,
    dodge: 0,
    spark: 0,
    flash: 0,
    punch: 0,
    dead: false,
  });
  Object.assign(W, {
    on: true,
    level: 1,
    of: 0,
    n: 0,
    left: 0,
    then: null,
    chase: null,
    gap: 0.8,
    kills: 0,
    flares: 0,
    time: 0,
  });
  S.hurtV = 0;
  showRoom(DATA.arena);
}
function start() {
  root.classList.remove('title');
  for (const c of document.querySelectorAll('.cover')) c.classList.remove('on');
  audioOn();
  setVol();
  reset();
  S.state = 'play';
  full();
}
function beginEndless() {
  leaveMission();
  start();
}
function beginMission(slot, save, fresh, id) {
  gather();
  if (M.run) keep(); // experience from the run being left still counts
  start();
  startMission(slot, save, fresh, id);
}
// picks up a save where it was left: in the middle of a mission, on the ship, or at the very beginning
function carryOn(slot, save) {
  if (!hasShip(save) || (save.mission && !save.mission.home)) return beginMission(slot, save);
  start();
  enterShip(slot, save);
  // closed the game before choosing? The three are still waiting.
  if (save.gear.offer.length) chooseOne();
}
function toShip() {
  retreat();
  carryOn(M.slot, M.save);
}
// carries on after a defeat or a win, whichever kind of play it was
function again() {
  if (M.save) carryOn(M.slot, M.save);
  else beginEndless();
}
function full() {
  if (S.mode !== 'touch' || document.fullscreenElement) return;
  const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  p?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
// "page" is the tab to open, if not the first
function pause(page) {
  if (S.state !== 'play') return;
  S.state = 'pause';
  releaseAll();
  openPanel(typeof page === 'string' ? page : 'game');
  if (ac) ac.suspend().catch(() => {});
}
function resume() {
  if (S.state !== 'pause') return;
  unsure();
  closePanel();
  S.state = 'play';
  audioOn();
  setVol();
  full();
  if (document.activeElement) document.activeElement.blur();
}

/* the end of a fight: one screen, with words to suit */
const clock = (t) => {
  const m = Math.floor(t / 60),
    s = Math.floor(t % 60);
  return m ? `${m} min ${s} s` : `${s} s`;
};
const flareText = (n) => `${n} Flare${n === 1 ? '' : 's'}`;
function ending(title, text, button, story = '') {
  S.state = 'over';
  releaseAll();
  $('#over h2').textContent = title;
  $('#sum').textContent = text;
  $('#epilogue').textContent = story;
  $('#again').textContent = button;
  $('#over').classList.add('on');
  offerPage();
}
// the three to choose from, on their own, for anyone who closed the game before choosing
const chooseOne = () => ending('Choose one', '', 'Back to the ship', DATA.loot.drops.offerSays);
function defeated() {
  if (!M.run) {
    ending(
      'You went down',
      `Wave ${W.n}, ${W.kills} beaten, ${flareText(W.flares)}. Last hit: ${S.lastHit}.`,
      'Go again',
    );
    return;
  }
  const where = DATA.room.name,
    foe = S.lead?.on
      ? ` ${S.lead.D.name} had ${Math.max(1, Math.round((S.lead.hp / S.lead.max) * 100))}% of its health left.`
      : '';
  const lost = fallBack();
  if (lost)
    return ending(
      'You went down',
      `${where}. Last hit: ${S.lastHit}.${foe} ${lossText(lost)}`,
      'Back to the ship',
    );
  ending(
    'You went down',
    `${where}. Last hit: ${S.lastHit}.${foe} ` +
      (M.run.checkpoint
        ? 'Everything up to the checkpoint is safe.'
        : "You hadn't reached the checkpoint yet, so the mission starts over."),
    M.run.checkpoint ? 'Back to the checkpoint' : 'Try again',
  );
}
// what a defeat cost, once there is a ship to come back to
function lossText({ items, scrap, xp, kept }) {
  const parts = [
    items && `${items} piece${items === 1 ? '' : 's'} of gear`,
    scrap && `${scrap} Scrap`,
    xp && 'some experience',
  ].filter(Boolean);
  const last = parts.pop(),
    all = parts.length ? parts.join(', ') + ' and ' + last : last;
  return (
    (last ? `You lost ${all} from since your last checkpoint.` : 'You lost nothing.') +
    (kept ? ` The lockbox saved ${nameOf(kept)}.` : '') +
    ' Your level and what you wear are always safe.'
  );
}
function finished(r, first) {
  S.fade = 0;
  const gear = r.found ? `, ${r.found} piece${r.found === 1 ? '' : 's'} of gear` : '',
    [out, all] = rescued(r),
    saved = all ? ` You got out ${out} of the ${all} people locked in.` : '',
    falls = r.defeats ? `, went down ${r.defeats} time${r.defeats === 1 ? '' : 's'}` : ', never went down';
  const { title, text, again, button } = DATA.mission.ending;
  ending(
    title,
    `${clock(r.time)}, ${r.kills} beaten, ${flareText(r.flares)}${gear}${falls}.${saved}`,
    first && button ? button : 'Back to the ship',
    first ? text : again,
  );
}

// Exit asks twice. Browsers only let a page close itself in some cases, such as an installed app,
// so if the window is still here we show a farewell screen instead.
let sure = 0;
function exit() {
  if (S.state !== 'pause') return;
  const b = $('#exit');
  if (!sure) {
    b.textContent = 'Tap again to exit';
    sure = setTimeout(unsure, 3000);
    return;
  }
  unsure();
  toTitle();
  $('#start').classList.remove('on');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  window.close();
  setTimeout(() => $('#bye').classList.add('on'), 300); // only seen if the window did not close
}
function unsure() {
  clearTimeout(sure);
  sure = 0;
  $('#exit').textContent = 'Exit Game';
}
function toTitle() {
  leaveMission();
  reset();
  S.state = 'title';
  root.classList.add('title');
  for (const c of document.querySelectorAll('.cover')) c.classList.remove('on');
  $('#start').classList.add('on');
  refreshTitle();
}

export {
  reset,
  clearField,
  placeHero,
  beginEndless,
  beginMission,
  carryOn,
  toShip,
  again,
  pause,
  resume,
  defeated,
  finished,
  exit,
  toTitle,
  clock,
};
