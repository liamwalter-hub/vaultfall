// Touch, mouse and keyboard. Everything ends up in I, so the game never needs to know which was used.
import { S } from './state.js';
import { DATA } from './data.js';
import { root, coarse, V, cam } from './scene.js';
import { $ } from './util.js';
import { pause, resume } from './flow.js';
import { named } from './levels.js';
import { closePanel } from '../ui/tuning.js';
import { useCard } from '../ui/gear.js';
import { talkKey } from '../ui/talk.js';

const I = {
    mx: 0,
    mz: 0,
    fire: false,
    ax: 0,
    az: 0,
    aim: false,
    queue: '',
    qT: 0,
    qx: 0,
    qz: 0,
    qd: 0,
    qAim: false,
    ndx: 0,
    ndy: 0,
    preview: '',
    pvx: 0,
    pvz: 0,
    pvd: 0,
  },
  keys = new Set();
const INSTANT = ['dodge', 'heal', 'use', 'ult']; // these act on touch, with nothing to aim
function setMode(m) {
  if (m === S.mode) return;
  S.mode = m;
  root.classList.toggle('touch', m === 'touch');
  root.classList.toggle('keys', m !== 'touch');
  keys.clear();
  releaseAll();
}
let stickId = null,
  sx = 0,
  sy = 0;
const held = new Map(),
  stickEl = $('#stick'),
  nub = $('#stick i'),
  btn = {};
document
  .querySelectorAll('.btn')
  .forEach(
    (b) =>
      (btn[b.dataset.b] = { el: b, num: b.querySelector('b'), q: -1, txt: '', cool: false, combo: false }),
  );
function releaseAll() {
  stickId = null;
  stickEl.style.display = 'none';
  for (const h of held.values()) btn[h.b].el.classList.remove('held');
  held.clear();
  keys.clear();
  I.fire = false;
  I.aim = false;
  I.preview = '';
  I.queue = '';
  I.mx = I.mz = 0;
}
// b is a button (p0 to p2, ult) or the name of a power
function press(b, aim = false, x = 0, z = 0, d = 1) {
  b = named(b);
  if (!b) return;
  I.queue = b;
  I.qT = 0.25;
  I.qAim = aim;
  I.qx = x;
  I.qz = z;
  I.qd = d;
}
// A tap that began in the game must not also press whatever has opened under the finger by the time it lifts,
// such as the first line of a conversation or a button on a page.
const begun = new Set(); // the pointers that went down in the game
root.addEventListener(
  'click',
  (e) => {
    if (!begun.has(e.pointerId)) return;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
root.addEventListener(
  'pointerdown',
  (e) => {
    const page = e.target.closest('.cover,#menu,#loot');
    if (begun.size > 20) begun.clear();
    if (page) begun.delete(e.pointerId);
    else begun.add(e.pointerId);
    if (page) {
      if (e.pointerType === 'touch') setMode('touch');
      return;
    }
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      setMode('keys');
      point(e);
      if (S.aboard && e.target.closest('.btn')) press('use');
      else if (e.button === 0 && S.state === 'play') I.fire = true;
      return;
    }
    setMode('touch');
    if (S.state !== 'play') return;
    const b = e.target.closest('.btn');
    if (b) {
      const k = b.dataset.b,
        r = b.getBoundingClientRect();
      b.classList.add('held');
      held.set(e.pointerId, {
        b: k,
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
        sx: e.clientX,
        sy: e.clientY,
        drag: false,
        dx: 0,
        dy: 0,
      });
      if (k === 'attack') I.fire = true;
      if (INSTANT.includes(k)) press(k);
    } else if (onStickSide(e.clientX / root.clientWidth) && stickId === null) {
      stickId = e.pointerId;
      sx = e.clientX;
      sy = e.clientY;
      stickEl.style.display = 'block';
      stickMove(e);
    }
  },
  { passive: false },
);
const onStickSide = (x) => (DATA.toggles.lefty ? x > 0.52 : x < 0.48);
function stickMove(e) {
  let dx = e.clientX - sx,
    dy = e.clientY - sy;
  const m = Math.hypot(dx, dy),
    max = 52;
  if (m > max) {
    sx += dx * (1 - max / m);
    sy += dy * (1 - max / m);
    dx *= max / m;
    dy *= max / m;
  }
  stickEl.style.transform = `translate(${sx}px,${sy}px)`;
  nub.style.transform = `translate(${dx}px,${dy}px)`;
  const k = Math.min(1, m / max),
    s = k < 0.16 ? 0 : Math.min(1, k / 0.65);
  I.mx = m ? (dx / Math.min(m, max)) * s : 0;
  I.mz = m ? (dy / Math.min(m, max)) * s : 0;
}
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    if (e.movementX || e.movementY) {
      if (S.mode === 'touch' && coarse) return;
      setMode('keys');
    }
    point(e);
    return;
  }
  if (e.pointerId === stickId) {
    stickMove(e);
    return;
  }
  const h = held.get(e.pointerId);
  if (!h || INSTANT.includes(h.b)) return;
  const dx = e.clientX - h.sx,
    dy = e.clientY - h.sy,
    m = Math.hypot(dx, dy);
  if (m > 16) h.drag = true;
  h.dx = dx;
  h.dy = dy;
  h.m = m;
  if (h.b === 'attack') {
    I.aim = h.drag && m > 10;
    if (I.aim) {
      I.ax = dx / m;
      I.az = dy / m;
    }
  } else if (h.drag) {
    I.preview = m > 12 ? named(h.b) : '';
    if (m > 12) {
      I.pvx = dx / m;
      I.pvz = dy / m;
      I.pvd = Math.min(1, m / 90);
    }
  }
});
function up(e) {
  if (e.pointerType === 'mouse') {
    if (e.button === 0) I.fire = false;
    return;
  }
  if (e.pointerId === stickId) {
    stickId = null;
    stickEl.style.display = 'none';
    I.mx = I.mz = 0;
    return;
  }
  const h = held.get(e.pointerId);
  if (!h) return;
  held.delete(e.pointerId);
  btn[h.b].el.classList.remove('held');
  if (h.b === 'attack') {
    I.fire = false;
    I.aim = false;
  } else if (!INSTANT.includes(h.b)) {
    I.preview = '';
    if (e.type === 'pointercancel') return;
    if (!h.drag) press(h.b);
    else if (h.m > 12) press(h.b, true, h.dx / h.m, h.dy / h.m, Math.min(1, h.m / 90));
  }
}
addEventListener('pointerup', up);
addEventListener('pointercancel', up);
const point = (e) => {
  I.ndx = (e.clientX / root.clientWidth) * 2 - 1;
  I.ndy = 1 - (e.clientY / root.clientHeight) * 2;
};
const KEY = {
  Digit1: 'p0',
  Digit2: 'p1',
  Digit3: 'p2',
  Numpad1: 'p0',
  Numpad2: 'p1',
  Numpad3: 'p2',
  KeyR: 'ult',
  Space: 'dodge',
  KeyQ: 'heal',
  KeyE: 'use',
};
addEventListener('keydown', (e) => {
  if (S.state === 'talk') {
    if (!e.repeat && talkKey(e.code)) e.preventDefault();
    return;
  }
  if (e.code === 'Escape') {
    if (S.state === 'play') pause();
    else if (S.state === 'pause') resume();
    else closePanel();
    return;
  }
  if (S.state !== 'play') return;
  if (e.code === 'KeyG') {
    pause('gear');
    return;
  }
  if (/^(Key[WASDQERF]|Arrow|Digit[123]|Numpad[123]|Space)/.test(e.code)) {
    e.preventDefault();
    setMode('keys');
  } else return;
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyF') return useCard();
  const k = KEY[e.code];
  if (k) press(k);
});
addEventListener('keyup', (e) => keys.delete(e.code));
for (const t of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick'])
  document.addEventListener(t, (e) => {
    if (!e.target.closest?.('textarea')) e.preventDefault(); // long-press must still offer Paste there
  });
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.cancelable && (!e.target.closest || !e.target.closest('.scroll'))) e.preventDefault();
  },
  { passive: false },
);
function mouseGround() {
  V.set(I.ndx, I.ndy, 0.5).unproject(cam).sub(cam.position);
  const t = (0.9 - cam.position.y) / V.y;
  S.gx = cam.position.x + V.x * t;
  S.gz = cam.position.z + V.z * t;
}

export { I, keys, setMode, btn, releaseAll, press, mouseGround };
