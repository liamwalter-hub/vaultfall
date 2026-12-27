// Start-up and the game loop.
import { DATA } from './core/data.js';
import { measure, stats } from './ui/perf.js';
import { S, W, H, en, cd, wells, shots, flares } from './core/state.js';
import { DT, $ } from './core/util.js';
import { step } from './core/step.js';
import { releaseAll, setMode, I, press } from './core/input.js';
import { draw } from './core/draw.js';
import { begin, resume, pause, reset, exit, toTitle } from './core/flow.js';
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
  if (!prev) {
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
    if (S.downT <= 0) {
      S.state = 'over';
      $('#sum').textContent =
        `Wave ${W.n}, ${W.kills} beaten, ${W.flares} Flare${W.flares === 1 ? '' : 's'}. Last hit: ${S.lastHit}.`;
      $('#over').classList.add('on');
      releaseAll();
    }
  }
  draw(S.state === 'play' ? Math.min(1, S.acc / DT) : 1, dt);
  stats();
}
$('#go').onclick = begin;
$('#again').onclick = begin;
$('#resume').onclick = resume;
$('#menu').onclick = pause;
$('#exit').onclick = exit;
$('#back').onclick = toTitle;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
addEventListener('blur', pause);
addEventListener('pagehide', pause);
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
$('#go').textContent = 'Fight';
$('#go').disabled = false;
$('#ver').textContent = 'Version ' + DATA.build;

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
  DATA,
  step,
  draw,
  spawn,
  press,
  reset,
  alive,
  info: R.info,
};
