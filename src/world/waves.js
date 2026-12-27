// Endless waves and what each one contains.
import { DATA } from '../core/data.js';
import { W } from '../core/state.js';
import { say } from '../ui/hud.js';
import { play } from '../core/audio.js';
import { DT } from '../core/util.js';
import { alive } from '../combat/damage.js';
import { spawn } from '../entities/enemies.js';

function nextWave() {
  const D = DATA.waves,
    n = ++W.n,
    total = D.first + D.perWave * (n - 1);
  W.b = n >= D.bruiserFrom ? Math.min(D.bruiserMax, 1 + Math.floor((n - D.bruiserFrom) / D.bruiserEvery)) : 0;
  W.s = n >= D.shooterFrom ? Math.round(total * D.shooterShare) : 0;
  W.left = Math.max(W.b + W.s, total);
  W.spawn = 0;
  say('Wave ' + n);
  play('wave', 0.8);
}
function stepWaves() {
  if (W.left > 0) {
    W.spawn -= DT;
    if (W.spawn <= 0 && alive() < DATA.waves.maxAlive) {
      W.spawn = DATA.waves.spawnEvery;
      let k = 'swarmer';
      if (Math.random() < (W.b + W.s) / W.left) k = Math.random() < W.b / (W.b + W.s) ? 'bruiser' : 'shooter';
      if (spawn(k)) {
        W.left--;
        if (k === 'bruiser') W.b--;
        if (k === 'shooter') W.s--;
      }
    }
    W.gap = DATA.waves.gap;
  } else if (alive() === 0) {
    W.gap -= DT;
    if (W.gap <= 0) nextWave();
  }
}

export { stepWaves };
