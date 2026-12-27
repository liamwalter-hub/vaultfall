// One step of the game, run 60 times a second.
import { S, W } from './state.js';
import { DT } from './util.js';
import { stepHero } from '../entities/hero.js';
import { stepWells } from '../combat/powers.js';
import { stepCoronas, stepComets, stepSuper } from '../combat/starfire.js';
import { combos, stepFlares } from '../combat/damage.js';
import { stepShots, stepOrbs } from '../entities/projectiles.js';
import { stepCrowd } from '../entities/enemies.js';
import { stepStrikes } from '../combat/strikes.js';
import { stepWaves } from '../world/waves.js';
import { stepEffects } from '../combat/effects.js';
import { stepDrops } from '../world/loot.js';
import { M, stepMission } from '../world/mission.js';
import { stepShip } from '../world/ship.js';

function step() {
  if (S.aboard) return stepShip();
  if (M.run && stepMission()) return; // between rooms, everything waits
  S.clock += DT;
  W.time += DT;
  stepHero();
  stepSuper();
  stepWells();
  stepCoronas();
  stepComets();
  combos();
  stepFlares();
  stepShots();
  stepOrbs();
  stepCrowd();
  stepStrikes();
  stepEffects();
  stepDrops();
  stepWaves();
}

export { step };
