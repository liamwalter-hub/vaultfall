// The pause panel: sliders, switches and copying settings.
import { DATA, first, SLIDERS, get, TOGGLES, set } from '../core/data.js';
import { setVol } from '../core/audio.js';
import { root, coarse } from '../core/scene.js';
import { H, S } from '../core/state.js';
import { clamp, $ } from '../core/util.js';
import { alive } from '../combat/damage.js';
import { spawn } from '../entities/enemies.js';
import { resume, begin } from '../core/flow.js';
import { lowAll, playT } from './perf.js';

const STORE = 'vaultfall-tuning-' + DATA.version,
  orig = (p) => p.split('.').reduce((o, k) => o[k], first),
  rows = [];
const changed = () => {
  const o = {};
  for (const s of SLIDERS) if (s[1] && get(s[1]) !== orig(s[1])) o[s[1]] = get(s[1]);
  for (const [, k] of TOGGLES) if (DATA.toggles[k] !== first.toggles[k]) o['toggles.' + k] = DATA.toggles[k];
  return o;
};
function applied() {
  setVol();
  root.style.setProperty('--s', DATA.feel.buttons);
  H.hp = Math.min(H.hp, DATA.hero.health);
  try {
    localStorage.setItem(STORE, JSON.stringify(changed()));
  } catch {}
}
try {
  const o = JSON.parse(localStorage.getItem(STORE) || '{}');
  for (const s of SLIDERS) if (s[1] && typeof o[s[1]] === 'number') set(s[1], clamp(o[s[1]], s[2], s[3]));
  for (const [, k] of TOGGLES)
    if (typeof o['toggles.' + k] === 'boolean') DATA.toggles[k] = o['toggles.' + k];
} catch {}
{
  const L = $('#list'),
    acts = document.createElement('div');
  acts.className = 'acts';
  const add = (t, f) => {
    const b = document.createElement('button');
    b.textContent = t;
    b.onclick = () => f(b);
    acts.append(b);
  };
  add('Fill the room', () => {
    let g = 60;
    while (alive() < DATA.waves.maxAlive && g--)
      spawn(Math.random() < 0.2 ? 'shooter' : Math.random() < 0.1 ? 'bruiser' : 'swarmer');
    resume();
  });
  add('Copy my settings', (b) => {
    const o = changed(),
      t =
        'Vaultfall tuning, ' +
        DATA.version +
        '\n' +
        (Object.keys(o)
          .map((k) => `${k} = ${o[k]} (was ${orig(k)})`)
          .join('\n') || 'No changes') +
        `\n${coarse ? 'Phone' : 'Laptop'}: lowest ${lowAll < 999 ? Math.round(lowAll) : '?'} fps in ${Math.floor(playT / 60000)} min, sharpness ${S.scale.toFixed(2)}`;
    const out = $('#out');
    out.value = t;
    const show = () => {
      out.style.display = 'block';
      out.focus();
      out.select();
    };
    navigator.clipboard?.writeText
      ? navigator.clipboard.writeText(t).then(() => {
          b.textContent = 'Copied';
        }, show)
      : show();
    setTimeout(() => (b.textContent = 'Copy my settings'), 1800);
  });
  add('Reset settings', () => {
    for (const s of SLIDERS) if (s[1]) set(s[1], orig(s[1]));
    Object.assign(DATA.toggles, first.toggles);
    applied();
    rows.forEach((f) => f());
  });
  add('Restart from wave 1', begin);
  add('Full screen', () => {
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen?.().catch(() => {});
  });
  const out = document.createElement('textarea');
  out.id = 'out';
  out.readOnly = true;
  out.setAttribute('aria-label', 'Settings text');
  L.append(acts, out);
  for (const s of SLIDERS) {
    if (!s[1]) {
      const h = document.createElement('h3');
      h.textContent = s[0];
      L.append(h);
      continue;
    }
    const [label, path, min, max, st, unit] = s,
      r = document.createElement('label');
    r.className = 'row';
    const n = document.createElement('span'),
      o = document.createElement('output'),
      i = document.createElement('input');
    n.textContent = label;
    Object.assign(i, { type: 'range', min, max, step: st });
    r.append(n, o, i);
    L.append(r);
    const f = () => {
        i.value = get(path);
        show();
      },
      show = () => {
        o.textContent = +(+get(path)).toFixed(2) + unit;
        r.classList.toggle('ch', get(path) !== orig(path));
      };
    i.oninput = () => {
      set(path, +i.value);
      show();
      applied();
    };
    f();
    rows.push(f);
  }
  const h = document.createElement('h3');
  h.textContent = 'Switches';
  L.append(h);
  for (const [label, k] of TOGGLES) {
    const r = document.createElement('label');
    r.className = 'row tog';
    const n = document.createElement('span'),
      i = document.createElement('input');
    n.textContent = label;
    i.type = 'checkbox';
    r.append(n, i);
    L.append(r);
    const f = () => {
      i.checked = DATA.toggles[k];
    };
    i.onchange = () => {
      DATA.toggles[k] = i.checked;
      applied();
    };
    f();
    rows.push(f);
  }
  const v = document.createElement('div');
  v.id = 'ver';
  L.append(v);
}

export { applied };
