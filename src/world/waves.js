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
    W.mix = { ...DATA.room.waves[n - 1] };
    W.left = Object.values(W.mix).reduce((a, b) => a + b, 0);
    if (n > 1) play('wave', 0.6);
    return;
  }
  const D = DATA.waves,
    total = D.first + D.perWave * (n - 1),
    // from one wave on, one more every so many waves, up to a limit
    some = (from, every, most) => (n >= from ? Math.min(most, 1 + Math.floor((n - from) / every)) : 0);
  const m = (W.mix = {
    bruiser: some(D.bruiserFrom, D.bruiserEvery, D.bruiserMax),
    shield: some(D.shieldFrom, D.shieldEvery, D.shieldMax),
    support: some(D.supportFrom, D.supportEvery, D.supportMax),
    shooter: n >= D.shooterFrom ? Math.round(total * D.shooterShare) : 0,
  });
  const special = m.bruiser + m.shield + m.support + m.shooter;
  W.left = Math.max(special, total);
  m.swarmer = W.left - special;
  say('Wave ' + n);
  play('wave', 0.8);
}
function stepWaves() {
  if (!W.on) return;
  if (W.left > 0) {
    W.spawn -= DT;
    if (W.spawn <= 0 && alive() < DATA.waves.maxAlive) {
      W.spawn = DATA.waves.spawnEvery;
      let at = Math.random() * W.left,
        k = 'swarmer';
      for (const [kind, n] of Object.entries(W.mix)) {
        k = kind;
        if ((at -= n) < 0) break;
      }
      if (W.mix.elite) k = 'elite'; // it leads its escorts in
      if (spawn(k)) {
        W.left--;
        W.mix[k]--;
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
