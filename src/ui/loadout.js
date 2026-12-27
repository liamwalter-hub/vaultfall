// The power buttons, and the page in the pause panel where the player chooses which powers go on them.
import { $ } from '../core/util.js';
import { DATA } from '../core/data.js';
import { H } from '../core/state.js';
import { btn } from '../core/input.js';
import { SET, equip, has, need, words } from '../core/levels.js';
import { M, keep } from '../world/mission.js';

const LINE =
  'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  nova: `<g ${LINE}><path d="M3 21L21 3M8 21L21 8M3 16L16 3"/></g>`,
  flash: `<g ${LINE}><path d="M3 5l7 7-7 7M12 5l7 7-7 7"/></g>`,
  well: `<g ${LINE}><circle cx="12" cy="12" r="3.4" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M5 19l2-2"/></g>`,
  corona: `<g ${LINE}><circle cx="12" cy="13" r="8"/><path d="M12 17c-3 0-3-3-1-5 .3 1.2 1 1.5 1.5 1.5C13 12 12.5 10.5 13 9c3 2.5 3 8-1 8z" fill="currentColor" stroke="none"/></g>`,
  comet: `<g ${LINE}><circle cx="8" cy="16" r="4.5" fill="currentColor"/><path d="M13 11l8-8M9 8l5-5M16 15l5-5"/></g>`,
  super: `<g ${LINE}><path d="M12 7l1.5 3.5L17 12l-3.5 1.5L12 17l-1.5-3.5L7 12l3.5-1.5z" fill="currentColor"/><circle cx="12" cy="12" r="10"/></g>`,
};
const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>`;
const PLACES = ['p0', 'p1', 'p2', 'ult'],
  shown = {};
// keeps the buttons in step with the powers in hand; called every frame, so it only acts on a change
function buttons() {
  for (const p of PLACES) {
    const id = p === 'ult' ? H.ult : H.slots[p[1]];
    if (shown[p] === id) continue;
    shown[p] = id;
    const { el } = btn[p];
    el.hidden = !id;
    if (!id) continue;
    el.querySelector('i').innerHTML = icon(id);
    el.querySelector('span').textContent = DATA[id].short;
  }
}

const make = (tag, text = '', name = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = name;
  return e;
};
function row(id, acts) {
  const D = DATA[id],
    r = make('div', '', 'power'),
    pic = make('i'),
    text = make('p');
  pic.innerHTML = icon(id);
  text.append(make('b', D.name), words(id));
  r.append(pic, text, acts);
  r.classList.toggle('locked', !has(id));
  return r;
}
function powersPage() {
  const busy = !!M.run && !M.open,
    page = $('#pagePowers'),
    top = !M.save
      ? 'Every power is open in the endless fight.'
      : H.level < DATA.levels.cap
        ? `Level ${H.level}. ${Math.floor(H.xp)} of ${need(H.level)} experience to level ${H.level + 1}.`
        : `Level ${H.level}, the highest for now.`,
    how = busy
      ? 'You can change powers once this room is clear.'
      : 'Tap a number to put a power on that button. On the phone, 1 is the lowest of the three and 3 is the highest.';
  page.replaceChildren(
    make('p', top, 'hint'),
    make('p', how, 'hint'),
    ...SET.powers.map((id) => {
      const acts = make('div', '', 'acts');
      if (!has(id)) acts.append(make('span', 'Level ' + DATA[id].unlock));
      else
        for (let i = 0; i < H.slots.length; i++) {
          const b = make('button', i + 1);
          b.disabled = busy;
          b.setAttribute('aria-label', `${DATA[id].name} on button ${i + 1}`);
          b.setAttribute('aria-pressed', H.slots[i] === id);
          b.onclick = () => {
            equip(id, i);
            keep();
            powersPage();
          };
          acts.append(b);
        }
      return row(id, acts);
    }),
    make('h3', 'Ultimate'),
    row(
      SET.ultimate,
      make('span', has(SET.ultimate) ? 'Ready to use' : 'Level ' + DATA[SET.ultimate].unlock),
    ),
  );
}

export { buttons, powersPage };
