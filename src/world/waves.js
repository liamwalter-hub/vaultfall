// Sends in the robots: endless waves in the arena, or a room's own list during a mission.
import { DATA } from '../core/data.js';
import { W } from '../core/state.js';
import { say } from '../ui/hud.js';
import { play } from '../core/audio.js';
import { DT } from '../core/util.js';
import { alive } from '../combat/damage.js';
import { spawn } from '../entities/enemies.js';
import { roomClear } from './mission.js';

function nextWave() {
  const n = ++W.n;
  W.spawn = 0;
  if (W.of) {
    const { swarmer = 0, shooter = 0, bruiser = 0 } = DATA.room.waves[n - 1];
    W.b = bruiser;
    W.s = shooter;
    W.left = swarmer + shooter + bruiser;
    if (n > 1) play('wave', 0.6);
    return;
  }
  const D = DATA.waves,
    total = D.first + D.perWave * (n - 1);
  W.b = n >= D.bruiserFrom ? Math.min(D.bruiserMax, 1 + Math.floor((n - D.bruiserFrom) / D.bruiserEvery)) : 0;
  W.s = n >= D.shooterFrom ? Math.round(total * D.shooterShare) : 0;
  W.left = Math.max(W.b + W.s, total);
  say('Wave ' + n);
  play('wave', 0.8);
}
function stepWaves() {
  if (!W.on) return;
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
    W.gap = W.of ? DATA.doors.nextWave : DATA.waves.gap;
  } else if (alive() === 0) {
    if (W.of && W.n === W.of) {
      W.on = false;
      roomClear();
      return;
    }
    W.gap -= DT;
    if (W.gap <= 0) nextWave();
  }
}

export { stepWaves };
