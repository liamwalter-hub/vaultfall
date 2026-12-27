// The ship's pages in the panel: missions and crew, and repairs. Everything on board can be done from here too.
import { $ } from '../core/util.js';
import { DATA } from '../core/data.js';
import { M } from '../world/mission.js';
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
    levels = Object.values(DATA.mission.rooms).flatMap((r) => r.level || []),
    start = (fresh) => () => beginMission(M.slot, M.save, fresh);
  for (const [id, m] of Object.entries(D.missions)) {
    const here = waiting?.id === id,
      done = M.save.story.missionsDone.includes(id),
      acts = buttons(
        ...(here
          ? [button('Carry on', start(false)), button('Start again', start(true))]
          : [button('Go', start(true))]),
      );
    acts.firstChild.className = 'main';
    parts.push(
      entry(
        m.name,
        words(m.says, { low: Math.min(...levels), high: Math.max(...levels) }),
        here
          ? `Waiting for you at the ${DATA.mission.rooms[waiting.room].name}, ${clock(waiting.time)} in.`
          : done
            ? 'Cleared'
            : '',
        acts,
      ),
    );
  }
  parts.push(make('p', 'Juno is still working out where to go after this.', 'hint'), make('h3', 'Crew'));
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
