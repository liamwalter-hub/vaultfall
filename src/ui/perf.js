// Frame counter and automatic sharpness.
import { S } from '../core/state.js';
import { DATA } from '../core/data.js';
import { resize, R } from '../core/scene.js';
import { statsEl } from './hud.js';
import { alive } from '../combat/damage.js';

const FT = new Float32Array(300).fill(0);
let fn = 0,
  ftN = 0,
  statT = 0,
  scT = 0,
  scSum = 0,
  scN = 0,
  lowAll = 999,
  playT = 0;
function measure(ms) {
  FT[fn] = ms;
  fn = (fn + 1) % 300;
  ftN = Math.min(300, ftN + 1);
  statT += ms;
  if (S.state !== 'play') return;
  playT += ms;
  scT += ms;
  scSum += ms;
  scN++;
  if (scT > 1500) {
    const avg = scSum / scN,
      goal = DATA.toggles.saver ? 33.4 : 16.7;
    if (DATA.toggles.autoScale) {
      if (avg > goal * 1.14 && S.scale > DATA.budget.scaleMin) {
        S.scale = Math.max(DATA.budget.scaleMin, S.scale - 0.15);
        resize();
      } else if (avg < goal * 1.03 && S.scale < S.maxScale && playT > upAfter) {
        S.scale = Math.min(S.maxScale, S.scale + 0.1);
        upAfter = playT + 12000;
        resize();
      }
    }
    scT = scSum = scN = 0;
  }
}
let upAfter = 8000;
const sorted = new Float32Array(300);
function stats() {
  if (statT < 500 || !ftN) return;
  statT = 0;
  let s = 0;
  const m = Math.min(ftN, 60);
  for (let i = 1; i <= m; i++) s += FT[(fn - i + 300) % 300];
  sorted.set(FT);
  sorted.sort();
  const low = 1000 / sorted[299 - Math.floor(ftN * 0.01)],
    fps = (1000 * m) / s;
  if (S.state === 'play' && playT > 6000) lowAll = Math.min(lowAll, fps);
  statsEl.innerHTML = `<b>${Math.round(fps)} fps</b>\nworst frames ${Math.round(low)}, lowest ${lowAll < 999 ? Math.round(lowAll) : '...'}\n${alive()} enemies, ${R.info.render.calls} draws\nsharpness ${S.scale.toFixed(2)}, ${Math.floor(playT / 60000)} min`;
  statsEl.classList.toggle('bad', fps < 30);
}

export { lowAll, playT, measure, stats };
