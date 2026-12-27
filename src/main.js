// Start-up and the game loop.
import { DATA } from './core/data.js';
import { measure, stats } from './ui/perf.js';
import { S, W, H, en, cd, wells, shots, flares, strikes, shocks } from './core/state.js';
import { DT, $ } from './core/util.js';
import { step } from './core/step.js';
import { setMode, I, press } from './core/input.js';
import { draw } from './core/draw.js';
import { beginEndless, again, pause, reset, exit, toTitle, defeated } from './core/flow.js';
import { openSaves, saves } from './core/saves.js';
import { M, keep } from './world/mission.js';
import { gather, roll, drop } from './world/loot.js';
import { G } from './core/gear.js';
import { refreshTitle } from './ui/title.js';
import { resize, root, canvas, coarse, R } from './core/scene.js';
import { applied } from './ui/tuning.js';
import { spawn } from './entities/enemies.js';
import { alive } from './combat/damage.js';
import './world/room.js';

let prev = 0,
  due = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const gap = 1000 / (DATA.toggles.saver ? 30 : 60);
  if (t < due - 2) return;
  due = Math.max(due + gap, t - gap * 0.5);
  if (!prev || S.skip) {
    S.skip = false;
    prev = t;
    return;
  }
  const ms = t - prev;
  prev = t;
  const dt = Math.min(0.1, ms / 1000);
  if (ms < 1000) measure(ms);
  if (S.state === 'play' || S.state === 'down') {
    if (S.freeze > 0) S.freeze -= dt;
    else {
      S.acc += dt;
      let n = 0;
      while (S.acc >= DT && n < 6 && S.freeze <= 0) {
        S.acc -= DT;
        n++;
        if (S.state === 'play') step();
      }
      if (n === 6 || S.freeze > 0) S.acc = Math.min(S.acc, DT * 0.99);
    }
  }
  if (S.state === 'down') {
    S.downT -= dt;
    if (S.downT <= 0) defeated();
  }
  draw(S.state === 'play' ? Math.min(1, S.acc / DT) : 1, dt);
  stats();
}
$('#endless').onclick = beginEndless;
$('#again').onclick = again;
$('#overTitle').onclick = toTitle;
$('#menu').onclick = pause;
$('#exit').onclick = exit;
$('#back').onclick = toTitle;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaving();
});
// Android may close a hidden page without warning, so save on the way out
function leaving() {
  pause();
  gather();
  keep();
}
addEventListener('blur', pause);
addEventListener('pagehide', leaving);
addEventListener('resize', resize);
new ResizeObserver(resize).observe(root);
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  pause();
});
setMode(coarse ? 'touch' : 'keys');
reset();
applied();
resize();
requestAnimationFrame(frame);
await openSaves();
refreshTitle();
$('#go').disabled = $('#endless').disabled = false;

// used by the automatic tests
window.VF = {
  S,
  H,
  W,
  I,
  en,
  cd,
  wells,
  shots,
  flares,
  strikes,
  shocks,
  DATA,
  step,
  draw,
  spawn,
  press,
  reset,
  alive,
  info: R.info,
  M,
  G,
  roll,
  drop,
  saves,
};
