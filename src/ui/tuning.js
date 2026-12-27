// The pause panel: the mission, the player's settings, and the numbers for tuning the fight.
import { DATA, first, SETTINGS, TUNING, get, set } from '../core/data.js';
import { setVol } from '../core/audio.js';
import { root, coarse } from '../core/scene.js';
import { H, S } from '../core/state.js';
import { clamp, $ } from '../core/util.js';
import { alive } from '../combat/damage.js';
import { spawn } from '../entities/enemies.js';
import { pause, resume, beginEndless, beginMission, toShip, toTitle, clock } from '../core/flow.js';
import { lowAll, playT } from './perf.js';
import { M, hasShip } from '../world/mission.js';
import { missionsPage, repairsPage } from './ship.js';
import { most } from '../core/levels.js';
import { powersPage } from './loadout.js';
import { gearPage } from './gear.js';

// Settings belong to the device, not to a save: a phone and a laptop need different ones.
const STORE = 'vaultfall-tuning-' + DATA.version,
  ROWS = [...SETTINGS, ...TUNING].filter((r) => r.length > 1),
  orig = (p) => p.split('.').reduce((o, k) => o[k], first),
  refresh = [];
const changed = () =>
  Object.fromEntries(ROWS.filter(([, p]) => get(p) !== orig(p)).map(([, p]) => [p, get(p)]));
function applied() {
  setVol();
  root.style.setProperty('--s', DATA.feel.buttons);
  root.style.setProperty('--in', DATA.feel.inset + 'px');
  root.style.setProperty('--up', DATA.feel.lift + 'px');
  root.classList.toggle('lefty', DATA.toggles.lefty);
  root.classList.toggle('nocount', !DATA.toggles.counter);
  H.hp = Math.min(H.hp, most());
  try {
    localStorage.setItem(STORE, JSON.stringify(changed()));
  } catch {}
}
try {
  const o = JSON.parse(localStorage.getItem(STORE) || '{}');
  for (const [, path, least, most] of ROWS)
    if (typeof o[path] === typeof orig(path))
      set(path, typeof o[path] === 'number' ? clamp(o[path], least, most) : o[path]);
} catch {}

const make = (tag, text = '', name = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = name;
  return e;
};
const actions = (...list) => {
  const box = make('div', '', 'acts');
  for (const [text, act] of list) {
    const b = make('button', text);
    b.onclick = () => act(b);
    box.append(b);
  }
  return box;
};
function switchRow([label, path]) {
  const r = make('label', '', 'row tog'),
    i = make('input');
  i.type = 'checkbox';
  i.onchange = () => {
    set(path, i.checked);
    applied();
  };
  r.append(make('span', label), i);
  refresh.push(() => (i.checked = get(path)));
  return r;
}
function sliderRow([label, path, min, max, step, unit]) {
  const r = make('label', '', 'row'),
    o = make('output'),
    i = make('input');
  Object.assign(i, { type: 'range', min, max, step });
  const show = () => {
    o.textContent = +(+get(path)).toFixed(2) + unit;
    r.classList.toggle('ch', get(path) !== orig(path));
  };
  i.oninput = () => {
    set(path, +i.value);
    show();
    applied();
  };
  r.append(make('span', label), o, i);
  refresh.push(() => {
    i.value = get(path);
    show();
  });
  return r;
}
const fill = (page, rows) =>
  page.append(
    ...rows.map((r) => (r.length < 2 ? make('h3', r[0]) : r.length < 3 ? switchRow(r) : sliderRow(r))),
  );
const restore = (rows) => () => {
  for (const [, p] of rows) if (p) set(p, orig(p));
  applied();
  refresh.forEach((f) => f());
};
const wide = [
  'Full screen',
  () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  },
];

/* the pages */
const pages = {
    game: $('#pageGame'),
    repairs: $('#pageRepairs'),
    powers: $('#pagePowers'),
    gear: $('#pageGear'),
    settings: $('#pageSettings'),
    tuning: $('#pageTuning'),
  },
  tabs = document.querySelectorAll('#tabs button');
{
  pages.settings.append(actions(wide, ['Reset settings', restore(SETTINGS)]));
  fill(pages.settings, SETTINGS);
  const v = make('div', 'Version ' + DATA.build);
  v.id = 'ver';
  pages.settings.append(v);

  const out = make('textarea');
  out.id = 'out';
  out.readOnly = true;
  out.setAttribute('aria-label', 'Tuning text');
  pages.tuning.append(
    make('p', 'These change the balance of the fight itself. They are here for testing.', 'hint'),
    actions(['Fill the room', crowdIn], ['Copy my settings', copyOut], ['Reset tuning', restore(TUNING)]),
    out,
  );
  fill(pages.tuning, TUNING);
  refresh.forEach((f) => f());
}
function crowdIn() {
  if (S.state !== 'pause') return;
  let g = 60;
  while (alive() < DATA.waves.maxAlive && g--)
    spawn(['shooter', 'shooter', 'bruiser', 'shield', 'support'][(Math.random() * 14) | 0] || 'swarmer');
  resume();
}
function copyOut(b) {
  const o = changed(),
    t =
      `Vaultfall ${DATA.build}\n` +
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
  if (navigator.clipboard?.writeText)
    navigator.clipboard.writeText(t).then(() => (b.textContent = 'Copied'), show);
  else show();
  setTimeout(() => (b.textContent = 'Copy my settings'), 1800);
}
// the first page says where you are, and offers the ways out
function gamePage() {
  if (S.aboard) return missionsPage(wide);
  const r = M.run,
    home = r && hasShip();
  const twice = (warning, act) => (b) => {
    if (b.dataset.sure) return act();
    b.dataset.sure = 1;
    b.textContent = warning;
  };
  pages.game.replaceChildren(
    make(
      'p',
      r
        ? `${DATA.room.name}. ${clock(M.run.time)} at the last save. ` +
            (M.open
              ? 'This room is saved.'
              : 'If you leave now, this room starts again when you come back. Everything before it is saved.')
        : 'Endless fight. Nothing here is saved.',
      'hint',
    ),
    actions(
      r
        ? ['Restart mission', twice('Tap again to restart', () => beginMission(M.slot, M.save, true, r.id))]
        : ['Restart from wave 1', beginEndless],
      ['Save and go to title', toTitle],
      wide,
    ),
    ...(home
      ? [
          make(
            'p',
            M.open
              ? 'Or go back to the ship. You keep everything you have found, and can return to your last checkpoint.'
              : 'You can go back to the ship once this room is clear.',
            'hint',
          ),
          actions(['Back to the ship', twice('Tap again to leave', toShip)]),
        ]
      : []),
    make('h3', 'Controls'),
    ...[...document.querySelectorAll('#start dl')].map((d) => d.cloneNode(true)),
  );
  if (home) pages.game.querySelectorAll('.acts')[1].firstChild.disabled = !M.open;
  if (!r) pages.game.querySelectorAll('.acts button')[1].textContent = 'Go to title';
}
function tab(name) {
  for (const [k, p] of Object.entries(pages)) p.hidden = k !== name;
  for (const t of tabs) t.setAttribute('aria-pressed', t.dataset.t === name);
  $('#list').scrollTop = 0;
}
for (const t of tabs)
  t.onclick = () => {
    if (S.aboard && t.dataset.t === 'repairs') repairsPage(); // Scrap may have come in from the Gear page
    tab(t.dataset.t);
  };
function openPanel(page) {
  const paused = S.state === 'pause';
  const aboard = paused && S.aboard;
  $('#panel h2').textContent = aboard ? DATA.ship.short : paused ? 'Paused' : 'Settings';
  $('#resume').textContent = aboard ? 'Close' : paused ? 'Resume' : 'Done';
  $('#exit').hidden = !paused;
  for (const t of tabs) {
    const k = t.dataset.t;
    t.hidden = k === 'repairs' ? !aboard : k === 'tuning' ? aboard : k !== 'settings' && !paused;
    if (k === 'game') t.textContent = aboard ? 'Missions' : 'Game';
  }
  if (paused) {
    gamePage();
    powersPage();
    gearPage();
    if (aboard) repairsPage();
  }
  tab(paused ? page : 'settings');
  $('#panel').classList.add('on');
}
function closePanel() {
  $('#panel').classList.remove('on');
}
$('#resume').onclick = () => (S.state === 'pause' ? resume() : closePanel());
$('#toSettings').onclick = () => openPanel();
$('#lootSee').onclick = () => pause('gear');

export { applied, openPanel, closePanel };
