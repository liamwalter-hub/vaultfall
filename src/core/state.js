// Everything that changes during a fight. S holds single values; the pools are fixed-size lists, so nothing is created mid-fight.
import { DATA } from './data.js';
import { C } from './util.js';

const S = {
  state: 'title',
  mode: '',
  freeze: 0,
  trauma: 0,
  clock: 0,
  hurtV: 0,
  lastHit: '',
  camX: 0,
  camZ: 2,
  leadX: 0,
  leadZ: 0,
  leanX: 0,
  leanZ: 0,
  downT: 0,
  beamT: 0,
  beamX: 0,
  beamZ: 0,
  beamA: 0,
  beamY: 0,
  beamBoth: false, // Two-Way Mirror: the beam runs behind as well
  lead: null, // the elite or boss in the room, which has its health at the top of the screen
  lift: 0, // how high the hero is drawn; the fight itself stays on the ground
  gx: 0,
  gz: 0,
  acc: 0,
  scale: 1,
  maxScale: 1,
  fade: 0,
  aboard: false, // walking about on the ship
  talk: null, // during a conversation, the spot the camera looks at
  snap: false, // the camera should jump, not glide
  skip: false, // the next frame follows a pause we caused, so do not time it
};
const N = DATA.budget.enemyPool,
  KINDS = ['swarmer', 'shooter', 'bruiser']; // the robots that have a model file
const H = {
  x: 0,
  z: 3,
  px: 0,
  pz: 3,
  vx: 0,
  vz: 0,
  a: 0,
  hp: 100,
  level: 1,
  xp: 0,
  free: false, // every power is open, whatever the level (the endless fight)
  slots: ['', '', ''],
  ult: '',
  gear: {}, // what is worn: a slot's name, then the item
  charge: 0, // the ultimate is ready at 1
  fly: 0,
  extra: 0, // flight time added by Sleepless Star
  backX: 0, // where a second Flashstep would return to, and for how long it may
  backZ: 0,
  backT: 0,
  fuse: 0, // until Short Fuse can work again
  heals: 0,
  inv: 0,
  mercy: 0,
  dodge: 0,
  ddx: 0,
  ddz: 0,
  spark: 0,
  flash: 0,
  kx: 0,
  kz: 0,
  punch: 0,
  wake: false, // about to get up from the floor
  target: null,
  dead: false,
};
const cd = { nova: 0, flash: 0, well: 0, corona: 0, comet: 0, dodge: 0 };
const en = Array.from({ length: N }, (_, i) => ({
  i,
  id: 0, // different for every robot that arrives
  on: false,
  k: 'swarmer',
  D: null,
  x: 0,
  z: 0,
  px: 0,
  pz: 0,
  vx: 0,
  vz: 0,
  kx: 0,
  kz: 0,
  a: 0,
  hp: 0,
  max: 1,
  st: 'move',
  t: 0,
  token: false,
  wait: 0,
  again: 0,
  hold: 0,
  flash: 0,
  pull: 0,
  inWell: false,
  burn: 0,
  burnT: 0,
  ward: 0, // damage a Support's shield will still soak up
  wardT: 0,
  open: 0, // time left with a Shieldbearer's shield knocked aside, or with a boss stunned
  mods: null, // an elite's modifiers
  trick: 0, // until a Phasing or Magnetic elite does it again
  safe: false, // nothing can hurt it for now
  floor: 0, // a boss's health stops here until its next phase begins
  side: 1,
  ring: 4,
  born: 0,
  mx: 0,
  mz: 0,
  did: false,
  bob: 0,
}));
const bolts = Array.from({ length: 32 }, () => ({
    on: false,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    t: 0,
    e: null,
    y: 0,
  })),
  shots = Array.from({ length: 64 }, () => ({ on: false, x: 0, z: 0, vx: 0, vz: 0, t: 0 }));
const orbs = Array.from({ length: 24 }, () => ({ on: false, x: 0, z: 0, t: 0 })),
  wells = Array.from({ length: 4 }, () => ({ on: false, x: 0, z: 0, t: 0 })),
  flares = Array.from({ length: 12 }, () => ({ on: false, x: 0, z: 0, t: 0 })),
  coronas = Array.from({ length: 4 }, () => ({ on: false, x: 0, z: 0, t: 0, tick: 0, lit: new Set() })),
  comets = Array.from({ length: 6 }, () => ({ on: false, x: 0, z: 0, t: 0 }));
// marked spots that are about to be hit, and rings that spread along the floor
const strikes = Array.from({ length: 24 }, () => ({
    on: false,
    x: 0,
    z: 0,
    t: 0,
    wind: 1,
    r: 1,
    hit: 0,
    name: '',
    falls: false, // something drops on it
    robots: 0, // damage to robots caught in it
  })),
  shocks = Array.from({ length: 3 }, () => ({ on: false, x: 0, z: 0, r: 0, did: false, D: null }));
// gear lying on the floor, and robots about to explode from Parting Gift
const drops = Array.from({ length: 16 }, () => ({ on: false, x: 0, z: 0, t: 0, item: null })),
  gifts = Array.from({ length: 32 }, () => ({ on: false, x: 0, z: 0, t: 0 }));
const fx = Array.from({ length: 48 }, () => ({
  t: 0,
  life: 1,
  kind: 0,
  x: 0,
  z: 0,
  r0: 0,
  r1: 1,
  col: C.star,
  y: 0,
  a: 1,
}));
// The current fight. "of" is how many waves the room holds; 0 means they never end. "mix" is who is still to come.
const W = {
  on: true,
  level: 1,
  of: 0,
  n: 0,
  left: 0,
  mix: {},
  then: null, // a second pack, still to come in this wave
  chase: null, // while escaping: robots and falling steel that never wait for a wave
  spawn: 0,
  gap: 0,
  kills: 0,
  flares: 0,
  time: 0,
};

export {
  S,
  N,
  KINDS,
  H,
  cd,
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
  W,
};
