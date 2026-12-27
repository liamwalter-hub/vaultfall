// Starting, pausing, resuming and restarting.
import { en, bolts, shots, orbs, wells, flares, fx, cd, H, W, S } from './state.js';
import { DATA } from './data.js';
import { I, releaseAll } from './input.js';
import { root } from './scene.js';
import { audioOn, setVol, ac } from './audio.js';
import { $ } from './util.js';

function reset() {
  for (const l of [en, bolts, shots, orbs, wells, flares]) for (const o of l) o.on = false;
  for (const f of fx) f.t = 0;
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
    hp: DATA.hero.health,
    inv: 1,
    mercy: 0,
    dodge: 0,
    spark: 0,
    flash: 0,
    punch: 0,
    target: null,
    dead: false,
  });
  Object.assign(W, { n: 0, left: 0, b: 0, s: 0, gap: 0.8, kills: 0, flares: 0, time: 0 });
  S.freeze = S.trauma = S.beamT = S.hurtV = S.acc = 0;
  I.queue = '';
}
function begin() {
  root.classList.remove('title');
  audioOn();
  setVol();
  reset();
  $('#start').classList.remove('on');
  $('#over').classList.remove('on');
  $('#panel').classList.remove('on');
  S.state = 'play';
  full();
}
function full() {
  if (S.mode !== 'touch' || document.fullscreenElement) return;
  const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  p?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
function pause() {
  if (S.state !== 'play') return;
  S.state = 'pause';
  releaseAll();
  $('#panel').classList.add('on');
  if (ac) ac.suspend().catch(() => {});
}
function resume() {
  if (S.state !== 'pause') return;
  $('#panel').classList.remove('on');
  S.state = 'play';
  audioOn();
  setVol();
  full();
  if (document.activeElement) document.activeElement.blur();
}

export { reset, begin, pause, resume };
