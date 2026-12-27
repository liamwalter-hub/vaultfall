// Health bar, wave text and power buttons.
import { $, clamp } from '../core/util.js';
import { H, W, S, cd, cdMax } from '../core/state.js';
import { DATA } from '../core/data.js';
import { btn } from '../core/input.js';
import { M } from '../world/mission.js';

const hpEl = $('#hp'),
  hpI = $('#hp i'),
  waveEl = $('#wave'),
  hurtEl = $('#hurt'),
  callEl = $('#call'),
  statsEl = $('#stats'),
  fadeEl = $('#fade'),
  healEl = btn.heal.el,
  useEl = btn.use.el;
let oh = -1,
  ow = '',
  ohv = -1,
  of = 0,
  oc = -1,
  on = null;
function say(t) {
  callEl.textContent = t;
  callEl.classList.remove('on');
  void callEl.offsetWidth;
  callEl.classList.add('on');
}
function hud(dt, pulled) {
  const h = clamp(H.hp / DATA.hero.health, 0, 1);
  if (h !== oh) {
    oh = h;
    hpI.style.transform = `scaleX(${h})`;
    hpEl.classList.toggle('low', h < 0.3);
  }
  const w = !M.run
    ? W.n
      ? `Wave ${W.n}, ${W.kills} beaten`
      : ''
    : M.open || !W.n
      ? DATA.room.name
      : `${DATA.room.name}, wave ${W.n} of ${W.of}`;
  if (w !== ow) waveEl.textContent = ow = w;
  if (S.state !== 'pause') S.hurtV = Math.max(0, S.hurtV - dt * 3);
  const v = DATA.toggles.flashes
    ? Math.round(Math.max(S.hurtV * 0.8, h < 0.3 && S.state === 'play' ? 0.3 : 0) * 20) / 20
    : 0;
  if (v !== ohv) hurtEl.style.opacity = ohv = v;
  if (S.fade !== of) fadeEl.style.opacity = of = S.fade;
  if (H.heals !== oc) {
    oc = H.heals;
    btn.heal.num.textContent = oc > 1 ? oc : '';
    healEl.classList.toggle('cool', !oc);
  }
  const near = !!M.run && M.near;
  if (near !== on) useEl.hidden = !(on = near);
  for (const k in cd) {
    const b = btn[k],
      c = Math.max(0, cd[k]),
      q = Math.ceil((c / cdMax[k]()) * 40) / 40,
      t = c > 0 ? (c < 1 ? c.toFixed(1) : String(Math.ceil(c))) : '';
    if (q !== b.q) {
      b.q = q;
      b.el.style.setProperty('--cd', Math.min(1, q));
    }
    if (t !== b.txt) b.num.textContent = b.txt = t;
    if (c > 0 !== b.cool) {
      b.cool = c > 0;
      b.el.classList.toggle('cool', b.cool);
    }
  }
  const cb = pulled && cd.nova <= 0;
  if (cb !== btn.nova.combo) {
    btn.nova.combo = cb;
    btn.nova.el.classList.toggle('combo', cb);
  }
}

export { statsEl, say, hud };
