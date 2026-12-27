// The ship's pages in the panel: missions and crew, and repairs. Everything on board can be done from here too.
import { $ } from '../core/util.js';
import { DATA } from '../core/data.js';
import { M } from '../world/mission.js';
import { levels, plan } from '../world/plan.js';
import { beginMission, clock, resume, toTitle } from '../core/flow.js';
import { crew, canPay, repair } from '../world/ship.js';
import { nextScene, perk } from '../world/story.js';
import { talkTo } from './talk.js';

const D = DATA.ship;
const make = (tag, text = '', name = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = name;
  return e;
};
const button = (text, act, off = false) => {
  const b = make('button', text);
  b.disabled = off;
  b.onclick = () => act(b);
  return b;
};
const buttons = (...list) => {
  const box = make('div', '', 'acts');
  box.append(...list);
  return box;
};
const words = (says, from) => says.replace(/\{(\w+)\}/g, (_, k) => from[k]);
function entry(name, text, note, act) {
  const r = make('div', '', 'job'),
    t = make('div');
  t.append(make('b', name), make('p', text));
  if (note) t.append(make('em', note));
  r.append(t, act);
  return r;
}

function missionsPage(wide) {
  const parts = [make('h3', 'Missions')],
    waiting = M.save.mission, // a run you left at its checkpoint
    { missionsDone } = M.save.story,
    start = (fresh, id) => () => beginMission(M.slot, M.save, fresh, id);
  let next = ''; // only the nearest locked one is shown
  // what is waiting comes first, then what is new, then the rest
  const place = ([id, m]) =>
    waiting?.id === id
      ? 0
      : missionsDone.includes(id)
        ? 2
        : !m.needs || missionsDone.includes(m.needs)
          ? 1
          : 3;
  for (const [id, m] of Object.entries(D.missions).sort((a, b) => place(a) - place(b))) {
    if (m.needs && !missionsDone.includes(m.needs)) {
      if (!next) parts.push(entry(m.name, `Opens after ${D.missions[m.needs].name}.`, '', buttons()));
      next ||= id;
      continue;
    }
    const here = waiting?.id === id,
      done = missionsDone.includes(id),
      kind = DATA.jobs[id]?.kind,
      acts = buttons(
        ...(here
          ? [button('Carry on', start(false)), button('Start again', start(true, id))]
          : [button('Go', start(true, id))]),
      );
    acts.firstChild.className = 'main';
    parts.push(
      entry(
        kind ? `${m.name} (${kind})` : m.name,
        words(m.says + ' Robots of level {low} to {high}.', levels(id, M.save.hero.level)),
        here
          ? `Waiting for you at the ${plan(waiting).rooms[waiting.room].name}, ${clock(waiting.time)} in.`
          : done
            ? kind
              ? 'Cleared. The rooms change every time.'
              : 'Cleared'
            : 'New',
        acts,
      ),
    );
  }
  if (waiting) {
    const { name } = D.missions[waiting.id];
    parts.splice(1, 0, make('p', `Setting off on anything else gives up your place in ${name}.`, 'hint'));
  }
  if (!next) parts.push(make('p', 'Juno is still working out where to go after this.', 'hint'));
  parts.push(make('h3', 'Crew'));
  for (const c of Object.values(crew)) {
    const talk = button('Talk', () => {
      resume();
      talkTo(c.id);
    });
    talk.setAttribute('aria-label', 'Talk to ' + c.name);
    parts.push(entry(c.name, c.role, nextScene(c.id) ? '! Has something to say' : '', buttons(talk)));
  }
  parts.push(make('h3', 'Leave'), buttons(button('Save and go to title', toTitle), button(...wide)));
  $('#pageGame').replaceChildren(...parts);
}
function repairsPage() {
  const page = $('#pageRepairs');
  page.replaceChildren(
    make('p', `${M.save.scrap} Scrap. Turn gear you don't want into more on the Gear page.`, 'hint'),
    ...Object.entries(D.upgrades).map(([id, u]) => {
      const has = !!perk(id),
        short = u.cost - M.save.scrap,
        b = button(
          has ? 'Fitted' : `Fit for ${u.cost}`,
          () => {
            repair(id);
            repairsPage();
          },
          !canPay(id),
        );
      b.setAttribute('aria-label', has ? u.name + ', fitted' : `Fit ${u.name} for ${u.cost} Scrap`);
      if (!has && short <= 0) b.className = 'main';
      return entry(
        u.name,
        words(u.says, u),
        !has && short > 0 ? `${short} more Scrap needed` : '',
        buttons(b),
      );
    }),
  );
}

export { missionsPage, repairsPage };
