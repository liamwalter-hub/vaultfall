// Sound and vibration. Every sound is made in code when play starts, then only played back.
import { TAU, rnd } from './util.js';
import { DATA } from './data.js';
import { S } from './state.js';

let ac = null,
  master = null;
const buf = {},
  last = {};
const SOUNDS = {
  // [wave, start Hz, end Hz, seconds, loudness, delay]
  spark: [
    ['tri', 900, 320, 0.11, 0.5],
    ['noise', 6000, 1500, 0.05, 0.25],
  ],
  hit: [
    ['noise', 2600, 500, 0.07, 0.6],
    ['sine', 210, 90, 0.08, 0.5],
  ],
  kill: [
    ['noise', 3800, 250, 0.24, 0.55],
    ['tri', 420, 70, 0.2, 0.45],
  ],
  nova: [
    ['saw', 1500, 130, 0.42, 0.45],
    ['sine', 140, 38, 0.5, 0.9],
    ['noise', 7000, 700, 0.3, 0.4],
  ],
  flash: [
    ['tri', 260, 1700, 0.12, 0.4],
    ['sine', 170, 42, 0.35, 0.9, 0.1],
    ['noise', 5000, 400, 0.25, 0.5, 0.1],
  ],
  well: [
    ['sine', 52, 150, 2.1, 0.5],
    ['tri', 210, 640, 2.1, 0.13],
  ],
  burst: [
    ['sine', 160, 34, 0.5, 1],
    ['noise', 3500, 180, 0.4, 0.6],
  ],
  flare: [
    ['sine', 120, 26, 0.8, 1],
    ['noise', 6000, 120, 0.7, 0.8],
    ['saw', 620, 60, 0.35, 0.35],
    ['tri', 1300, 2600, 0.3, 0.15, 0.04],
  ],
  corona: [
    ['noise', 500, 5200, 0.45, 0.5],
    ['noise', 1800, 700, 1.4, 0.3, 0.2],
    ['saw', 90, 240, 0.4, 0.3],
  ],
  comet: [
    ['tri', 1900, 260, 0.8, 0.3],
    ['noise', 600, 3000, 0.8, 0.35],
  ],
  impact: [
    ['sine', 130, 24, 0.7, 1],
    ['noise', 4200, 100, 0.6, 0.9],
  ],
  super: [
    ['sine', 60, 480, 0.5, 0.7],
    ['tri', 330, 1320, 0.6, 0.4],
    ['noise', 800, 7000, 0.6, 0.4],
    ['sine', 110, 30, 0.7, 1, 0.45],
  ],
  land: [['sine', 180, 45, 0.3, 0.7]],
  full: [
    ['tri', 660, 660, 0.16, 0.35],
    ['tri', 990, 990, 0.35, 0.35, 0.1],
  ],
  level: [
    ['tri', 392, 392, 0.2, 0.4],
    ['tri', 523, 523, 0.2, 0.4, 0.1],
    ['tri', 659, 659, 0.2, 0.4, 0.2],
    ['tri', 784, 784, 0.7, 0.4, 0.3],
  ],
  block: [
    ['tri', 1500, 1250, 0.09, 0.45],
    ['noise', 5000, 3000, 0.04, 0.4],
  ],
  ward: [
    ['sine', 300, 620, 0.35, 0.35],
    ['sine', 453, 930, 0.35, 0.25],
  ],
  slam: [
    ['sine', 95, 28, 0.5, 1],
    ['noise', 900, 90, 0.35, 0.8],
  ],
  hurt: [
    ['saw', 300, 90, 0.18, 0.5],
    ['noise', 1400, 300, 0.12, 0.5],
  ],
  shot: [['saw', 520, 240, 0.13, 0.28]],
  dodge: [['noise', 900, 4200, 0.16, 0.4]],
  ready: [['sine', 880, 1320, 0.09, 0.22]],
  orb: [
    ['sine', 660, 990, 0.12, 0.35],
    ['sine', 990, 1480, 0.16, 0.3, 0.08],
  ],
  heal: [
    ['sine', 440, 660, 0.3, 0.35],
    ['sine', 660, 990, 0.4, 0.3, 0.12],
    ['tri', 880, 1320, 0.5, 0.18, 0.26],
  ],
  gate: [
    ['noise', 700, 160, 0.3, 0.6],
    ['sine', 70, 45, 0.3, 0.7],
  ],
  clear: [
    ['tri', 330, 330, 0.25, 0.35],
    ['tri', 440, 440, 0.3, 0.35, 0.12],
    ['tri', 660, 660, 0.6, 0.35, 0.24],
  ],
  wave: [
    ['tri', 220, 220, 0.3, 0.4],
    ['tri', 330, 330, 0.5, 0.4, 0.16],
  ],
  loot: [
    ['tri', 520, 780, 0.12, 0.35],
    ['sine', 1040, 1040, 0.18, 0.2, 0.08],
  ],
  treasure: [
    ['tri', 523, 523, 0.3, 0.35],
    ['tri', 784, 784, 0.35, 0.35, 0.12],
    ['tri', 1047, 1047, 0.5, 0.3, 0.24],
    ['sine', 1568, 1568, 0.9, 0.2, 0.36],
  ],
  equip: [
    ['noise', 1800, 500, 0.08, 0.5],
    ['tri', 330, 660, 0.16, 0.4, 0.04],
  ],
  scrap: [
    ['noise', 3200, 500, 0.16, 0.5],
    ['saw', 240, 90, 0.14, 0.25],
  ],
  say: [['tri', 240, 200, 0.06, 0.35]],
  no: [['tri', 150, 120, 0.07, 0.3]],
  hum: [
    ['sine', 55, 55, 7, 0.5],
    ['sine', 82.5, 82.5, 7, 0.28],
    ['sine', 110.6, 110.6, 7, 0.16],
  ],
  shatter: [
    ['tri', 1900, 500, 0.5, 0.4],
    ['noise', 7000, 1200, 0.4, 0.5],
    ['sine', 900, 200, 0.5, 0.3, 0.05],
  ],
  alarm: [
    ['saw', 440, 440, 0.32, 0.22],
    ['saw', 330, 330, 0.4, 0.22, 0.26],
    ['saw', 440, 440, 0.32, 0.22, 0.6],
    ['sine', 60, 45, 0.9, 0.7],
  ],
  stomp: [
    ['sine', 85, 36, 0.2, 0.9],
    ['noise', 700, 150, 0.1, 0.4],
  ],
  charge: [
    ['saw', 60, 190, 0.7, 0.4],
    ['noise', 300, 2200, 0.7, 0.45],
  ],
  launch: [
    ['sine', 240, 60, 0.22, 0.8],
    ['noise', 2600, 500, 0.15, 0.5],
  ],
  crash: [
    ['sine', 110, 22, 1, 1],
    ['noise', 5200, 90, 0.9, 0.9],
    ['tri', 760, 180, 0.6, 0.35],
    ['tri', 517, 140, 0.7, 0.3, 0.05],
  ],
};
function audioOn() {
  if (ac) {
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return;
  }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  ac = new A();
  master = ac.createGain();
  const lim = ac.createDynamicsCompressor();
  master.connect(lim).connect(ac.destination);
  const sr = 22050;
  for (const k in SOUNDS) {
    const len = Math.max(...SOUNDS[k].map((l) => l[3] + (l[5] || 0))) + 0.02,
      b = ac.createBuffer(1, (len * sr) | 0, sr),
      o = b.getChannelData(0);
    for (const [w, f0, f1, dur, g, del = 0] of SOUNDS[k]) {
      let ph = 0,
        lp = 0;
      const n = (dur * sr) | 0,
        s = (del * sr) | 0;
      for (let i = 0; i < n; i++) {
        const t = i / n,
          f = f0 * Math.pow(f1 / f0, t),
          env =
            Math.min(1, i / 60) *
            (k === 'well' || k === 'hum' ? Math.sin(Math.PI * Math.min(1, t * 1.05)) : Math.pow(1 - t, 2));
        ph += f / sr;
        const q = ph % 1;
        let v =
          w === 'sine'
            ? Math.sin(ph * TAU)
            : w === 'tri'
              ? Math.abs(q * 4 - 2) - 1
              : w === 'saw'
                ? q * 2 - 1
                : (lp += (Math.random() * 2 - 1 - lp) * Math.min(1, f / 4000)) * 1.6;
        o[s + i] += v * env * g * 0.6;
      }
    }
    buf[k] = b;
  }
}
function play(k, vol = 1, rate = 1) {
  if (!ac || !DATA.toggles.sound || ac.state !== 'running') return;
  const t = ac.currentTime;
  if (t - (last[k] || -1) < 0.045) return;
  last[k] = t;
  const s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = buf[k];
  s.playbackRate.value = rate * rnd(0.94, 1.06);
  g.gain.value = vol;
  s.connect(g).connect(master);
  s.start();
}
let buzzed = 0;
function buzz(ms) {
  if (S.mode !== 'touch' || !DATA.toggles.vibration || !navigator.vibrate) return;
  const t = performance.now();
  if (t - buzzed < 70) return;
  buzzed = t;
  try {
    navigator.vibrate(ms);
  } catch {}
}
const setVol = () => {
  if (master) master.gain.value = DATA.feel.volume;
};

export { ac, audioOn, play, buzz, setVol };
