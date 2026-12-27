// Health bar, wave text and power buttons.
import { $, clamp } from '../core/util.js';
import { H, W, S, cd } from '../core/state.js';
import { DATA } from '../core/data.js';
import { btn } from '../core/input.js';
import { M } from '../world/mission.js';
import { most, need } from '../core/levels.js';
import { buttons } from './loadout.js';
import { stepCard } from './gear.js';
import { wait } from '../core/gear.js';

const hpEl = $('#hp'),
  hpI = $('#hp i'),
  waveEl = $('#wave'),
  hurtEl = $('#hurt'),
  callEl = $('#call'),
  statsEl = $('#stats'),
  fadeEl = $('#fade'),
  healEl = btn.heal.el,
  useEl = btn.use.el,
  useText = useEl.querySelector('span'),
  tipEl = $('#tip'),
  xpEl = $('#xp'),
  xpI = $('#xp i'),
  levelEl = $('#level'),
  SLOTS = ['p0', 'p1', 'p2', 'dodge'];
let oh = -1,
  ow = '',
  ohv = -1,
  of = 0,
  oc = -1,
  on = null,
  ox = -1,
  ol = -1,
  tipT = 0;
const tips = [],
  leadEl = $('#lead'),
  leadI = $('#lead i'),
  leadName = $('#lead span');
let lead = null,
  lh = -1,
  ls = null;
function say(t) {
  callEl.textContent = t;
  callEl.classList.remove('on');
  void callEl.offsetWidth;
  callEl.classList.add('on');
}
// a sentence of help, shown for a few seconds; several wait their turn
function tip(text) {
  // help comes before any story still waiting, and hurries along a line that is showing
  const at = tips.findIndex((t) => t.story);
  tips.splice(at < 0 ? tips.length : at, 0, { text });
  if (tipEl.classList.contains('story')) tipT = Math.min(tipT, 1.5);
}
// a line of the story, or a first lesson in the controls; dropped if the hero has already moved on
function tell(text, lesson = false) {
  tips.push({ text, room: DATA.room, story: !lesson });
}
function hushTips() {
  tips.length = tipT = 0;
  tipEl.classList.remove('on');
}
function showTips(dt) {
  if (S.state !== 'play' || (tipT -= dt) > 0) return;
  if (tipT > -0.4) return tipEl.classList.remove('on'); // a short gap between one and the next
  if (!tips.length) return;
  const t = tips.shift();
  if (t.room && t.room !== DATA.room) return;
  tipEl.textContent = t.text;
  tipEl.classList.toggle('story', !!t.story);
  tipEl.classList.add('on');
  tipT = DATA.feel.tipTime;
}
// the elite's or boss's health, in place of the line about the room
function leader() {
  const e = S.lead;
  if (e !== lead) {
    lead = e;
    lh = -1;
    leadEl.hidden = !e;
    waveEl.hidden = !!e;
    if (e) {
      leadName.textContent = e.mods
        ? `${e.D.name}: ${e.mods.map((m) => DATA.modifiers[m].name).join(', ')}`
        : e.D.name;
      leadEl.style.setProperty('--marks', e.D.boss ? e.D.phases.length + 1 : 1);
    }
  }
  if (!e) return;
  const h = Math.ceil(clamp(e.hp / e.max, 0, 1) * 400) / 400;
  if (h !== lh) leadI.style.transform = `scaleX(${(lh = h)})`;
  if (e.safe !== ls) leadEl.classList.toggle('safe', (ls = e.safe));
}
function hud(dt, pulled) {
  buttons();
  showTips(dt);
  stepCard(dt);
  const h = clamp(H.hp / most(), 0, 1);
  if (h !== oh) {
    oh = h;
    hpI.style.transform = `scaleX(${h})`;
    hpEl.classList.toggle('low', h < 0.3);
  }
  const x = !M.run ? 0 : H.level < DATA.levels.cap ? Math.floor((H.xp / need(H.level)) * 200) / 200 : 1;
  if (x !== ox) xpI.style.transform = `scaleX(${(ox = x)})`;
  const l = M.run ? H.level : 0;
  if (l !== ol) {
    levelEl.textContent = ol = l;
    levelEl.hidden = xpEl.hidden = !l;
  }
  const w = S.aboard
    ? `${DATA.room.name}: ${M.save.scrap} Scrap`
    : !M.run
      ? W.n
        ? `Wave ${W.n}, ${W.kills} beaten`
        : ''
      : M.open || !W.n
        ? DATA.room.name
        : `${DATA.room.name}, wave ${W.n} of ${W.of}`;
  if (w !== ow) waveEl.textContent = ow = w;
  leader();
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
  if (M.near !== on) {
    on = M.near;
    useEl.hidden = !on;
    if (on) useText.textContent = on;
  }
  for (const p of SLOTS) {
    const k = p === 'dodge' ? p : H.slots[p[1]];
    if (!k) continue;
    const b = btn[p],
      c = Math.max(0, cd[k]),
      q = Math.ceil((c / wait(k)) * 40) / 40,
      t = c > 0 ? (c < 1 ? c.toFixed(1) : String(Math.ceil(c))) : '';
    if (q !== b.q) {
      b.q = q;
      b.el.style.setProperty('--cd', Math.min(1, q));
    }
    if (t !== b.txt) b.num.textContent = b.txt = t;
    const back = k === 'flash' && H.backT > 0; // a second press goes back
    if ((c > 0 && !back) !== b.cool) {
      b.cool = c > 0 && !back;
      b.el.classList.toggle('cool', b.cool);
    }
    const cb = back || (k === 'nova' && pulled && c <= 0);
    if (cb !== b.combo) {
      b.combo = cb;
      b.el.classList.toggle('combo', cb);
    }
  }
  if (H.ult) {
    // fills up as it charges, then empties during the flight
    const b = btn.ult,
      full = H.charge >= 1,
      q = Math.ceil((H.fly > 0 ? Math.max(0, 1 - H.fly / DATA[H.ult].duration) : 1 - H.charge) * 40) / 40;
    if (q !== b.q) b.el.style.setProperty('--cd', (b.q = q));
    if (full !== b.combo) {
      b.combo = full;
      b.el.classList.toggle('combo', full);
      b.el.classList.toggle('cool', !full);
    }
  }
}

export { statsEl, say, tip, tell, hushTips, hud };
