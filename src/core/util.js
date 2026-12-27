// Small helpers used everywhere: maths, colours and page lookups.

const $ = (s) => document.querySelector(s),
  DT = 1 / 60,
  TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const angLerp = (a, b, t) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
};
const hyp = (x, z) => Math.sqrt(x * x + z * z);
const raw = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const C = {
  star: raw(0x9fd8ff),
  white: raw(0xffffff),
  gold: raw(0xffcf5a),
  ember: raw(0xff9a3c),
  danger: raw(0xff5a28),
  heal: raw(0x5fe08a),
  ward: raw(0xc08aff),
  dark: raw(0x000000),
  dim: raw(0x6d8597),
};

export { $, DT, TAU, clamp, lerp, rnd, angLerp, hyp, C };
