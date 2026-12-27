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
  downT: 0,
  beamT: 0,
  beamX: 0,
  beamZ: 0,
  beamA: 0,
  gx: 0,
  gz: 0,
  acc: 0,
  scale: 1,
  maxScale: 1,
  fade: 0,
  snap: false, // the camera should jump, not glide
  skip: false, // the next frame follows a pause we caused, so do not time it
};
const N = DATA.budget.enemyPool,
  KINDS = ['swarmer', 'shooter', 'bruiser'];
const H = {
  x: 0,
  z: 3,
  px: 0,
  pz: 3,
  vx: 0,
  vz: 0,
  a: 0,
  hp: 100,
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
  target: null,
  dead: false,
};
const cd = { nova: 0, flash: 0, well: 0, dodge: 0 },
  cdMax = {
    nova: () => DATA.nova.cooldown,
    flash: () => DATA.flash.cooldown,
    well: () => DATA.well.cooldown,
    dodge: () => DATA.dodge.cooldown,
  };
const en = Array.from({ length: N }, (_, i) => ({
  i,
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
  side: 1,
  ring: 4,
  born: 0,
  mx: 0,
  mz: 0,
  did: false,
  bob: 0,
}));
const bolts = Array.from({ length: 32 }, () => ({ on: false, x: 0, z: 0, vx: 0, vz: 0, t: 0, e: null })),
  shots = Array.from({ length: 64 }, () => ({ on: false, x: 0, z: 0, vx: 0, vz: 0, t: 0 }));
const orbs = Array.from({ length: 24 }, () => ({ on: false, x: 0, z: 0, t: 0 })),
  wells = Array.from({ length: 4 }, () => ({ on: false, x: 0, z: 0, t: 0 })),
  flares = Array.from({ length: 12 }, () => ({ on: false, x: 0, z: 0, t: 0 }));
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
// The current fight. "of" is how many waves the room holds; 0 means they never end.
const W = { on: true, of: 0, n: 0, left: 0, b: 0, s: 0, spawn: 0, gap: 0, kills: 0, flares: 0, time: 0 };

export { S, N, KINDS, H, cd, cdMax, en, bolts, shots, orbs, wells, flares, fx, W };
