// The card that appears when gear is found, and the Gear page in the pause panel.
import { $ } from '../core/util.js';
import { DATA } from '../core/data.js';
import { H, S } from '../core/state.js';
import { L, SLOTS, RANK, compare, effectOf, kindOf, nameOf, rarity, score, special } from '../core/gear.js';
import { change, choose, scrap } from '../world/loot.js';
import { M, hasShip } from '../world/mission.js';

const LINE =
  'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  focus: `<g ${LINE}><circle cx="12" cy="12" r="8.5"/><path d="M12 6.5l4 5.5-4 5.5-4-5.5z" fill="currentColor"/></g>`,
  suit: `<g ${LINE}><path d="M8 3L3 6.5 5 11l2-1v11h10V10l2 1 2-4.5L16 3c-1 2.4-7 2.4-8 0z"/><path d="M12 10v6" /></g>`,
  gauntlets: `<g ${LINE}><path d="M7 21v-6l-2-4V6.5a1.5 1.5 0 013 0V10 4.5a1.5 1.5 0 013 0V9 3.5a1.5 1.5 0 013 0V9 5a1.5 1.5 0 013 0v7l-2 4v5z"/><path d="M7 17.5h8"/></g>`,
  boots: `<g ${LINE}><path d="M7 3h6v9l6 3.5c1.5 1 1.5 2.5 1.5 4.5H7z"/><path d="M7 16.5h7"/></g>`,
  relic: `<g ${LINE}><path d="M12 2.5l6.5 6L12 21.5 5.5 8.5z"/><path d="M5.5 8.5h13M12 2.5v19"/></g>`,
};
const icon = (slot) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[slot]}</svg>`;
const make = (tag, text = '', name = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = name;
  return e;
};
const VERDICT = {
  3: ['◆ Better numbers, no effect', 'even'],
  2: ['★ Changes how you play', 'new'],
  1: ['▲ Better', 'up'],
  0: ['= About the same', 'even'],
  '-1': ['▼ Worse', 'down'],
};
const bare = ['▲ Better: empty slot', 'up'];
const verdictOf = (item) => {
  const worn = H.gear[item.slot],
    c = compare(item, worn),
    [text, name] = !worn && !item.effect ? bare : VERDICT[c.verdict];
  return { ...c, text, name };
};
// what the item gives, and how that differs from what is worn now
function lines(item, c) {
  const list = make('ul', '', 'props');
  for (const { k, v, by } of c && H.gear[item.slot]
    ? c.rows
    : item.props.map(([k, v]) => ({ k, v, by: 0 }))) {
    const li = make('li', v ? `+${v}% ${L.props[k].says}` : `No ${L.props[k].says}`);
    if (by) li.append(make('span', by > 0 ? ` ▲${by}` : ` ▼${-by}`, by > 0 ? 'up' : 'down'));
    list.append(li);
  }
  return list;
}

/* the card: one item at a time, with the one thing most likely to be wanted on its button */
const card = $('#loot'),
  cardAct = $('#lootAct'),
  cardText = $('#lootText'),
  queue = [];
let showing = null,
  left = 0,
  act = null,
  steady = 0; // a moment in which a tap meant for the last card does nothing
function found(item) {
  queue.push(item);
  if (showing) left = Math.min(left, L.drops.cardNext);
}
function fillCard() {
  const c = verdictOf(showing),
    top = make('b', nameOf(showing));
  card.style.setProperty('--q', rarity(showing).colour);
  $('#lootPic').innerHTML = icon(showing.slot);
  const parts = [top, make('em', c.text, c.name)];
  if (showing.effect) parts.push(make('p', effectOf(showing)));
  else parts.push(lines(showing, c));
  if (c.loses) parts.push(make('p', 'You would lose ' + c.loses, 'down'));
  cardText.replaceChildren(...parts);
  const junk = c.verdict < 0;
  cardAct.querySelector('span').textContent = junk ? `Scrap +${rarity(showing).scrap}` : 'Wear';
  act = junk ? () => scrap(showing) : () => change(showing.slot, showing);
}
function hideCard() {
  showing = act = null;
  card.classList.remove('on');
}
function hushCard() {
  queue.length = 0;
  hideCard();
}
// what is worn has changed, so the card may no longer be right
function refreshCard() {
  if (!showing) return;
  if (M.save?.gear.bag.includes(showing)) fillCard();
  else hideCard();
}
function stepCard(dt) {
  if (S.state !== 'play') return;
  steady -= dt;
  if (showing && (left -= dt) <= 0) hideCard();
  if (showing) return;
  while (queue.length && !M.save?.gear.bag.includes(queue[0])) queue.shift();
  if (!queue.length) return;
  showing = queue.shift();
  left = queue.length ? L.drops.cardNext : L.drops.card;
  if (special(showing.rarity)) left = L.drops.card * 1.5;
  steady = 0.35;
  fillCard();
  card.classList.add('on');
}
function useCard() {
  if (showing && steady <= 0 && S.state === 'play') act();
}
cardAct.onclick = useCard;

/* the Gear page */
// in the endless fight there is no loot, but every special item is there to try
const middle = (k, r) => Math.round(((L.props[k].range[0] + L.props[k].range[1]) / 2) * r.strength);
const RACK = Object.entries(L.effects).map(([effect, E]) => {
  const r = L.rarities[RANK[E.rarity]],
    D = L.slots[E.slot];
  return {
    slot: E.slot,
    rarity: E.rarity,
    kind: 0,
    props: [D.main, ...D.more].slice(0, r.props).map((k) => [k, middle(k, r)]),
    effect,
  };
});
const button = (text, act, label = text) => {
  const b = make('button', text);
  b.setAttribute('aria-label', label);
  b.onclick = () => act(b);
  return b;
};
function itemRow(item, worn) {
  const r = make('div', '', 'item'),
    pic = make('i'),
    text = make('div'),
    acts = make('div', '', 'acts'),
    c = worn ? null : verdictOf(item);
  r.style.setProperty('--q', rarity(item).colour);
  pic.innerHTML = icon(item.slot);
  text.append(make('b', nameOf(item)), make('small', kindOf(item)));
  if (c) text.append(make('em', c.text, c.name));
  if (item.effect) text.append(make('p', effectOf(item)));
  const E = L.effects[item.effect];
  if (E?.needs && !H.free && DATA[E.needs].unlock > H.level)
    text.append(make('p', `Needs ${DATA[E.needs].name}, from level ${DATA[E.needs].unlock}.`, 'down'));
  else if (E?.needs && E.needs !== 'super' && item.effect !== 'halo' && !H.slots.includes(E.needs))
    text.append(make('p', `Only works while you carry ${DATA[E.needs].name}.`, 'down'));
  text.append(lines(item, c));
  if (c?.loses) text.append(make('p', 'You would lose ' + c.loses, 'down'));
  const again = (f) => () => {
    f();
    gearPage();
  };
  if (worn)
    acts.append(
      button(
        'Take off',
        again(() => change(item.slot, null)),
        'Take off ' + nameOf(item),
      ),
    );
  else {
    acts.append(
      button(
        'Wear',
        again(() => change(item.slot, item)),
        'Wear ' + nameOf(item),
      ),
    );
    if (M.save) {
      const gone = again(() => scrap(item)),
        b = button('Scrap +' + rarity(item).scrap, gone, 'Scrap ' + nameOf(item));
      // one tap for ordinary gear; anything with an effect asks twice
      if (item.effect)
        b.onclick = () => {
          b.textContent = 'Tap again';
          b.onclick = gone;
        };
      acts.append(b);
    }
  }
  r.append(pic, text, acts);
  return r;
}
function gearPage() {
  const page = $('#pageGear'),
    at = $('#list').scrollTop,
    bag = M.save ? M.save.gear.bag : RACK.filter((i) => H.gear[i.slot] !== i),
    order = (i) => (i.effect ? 1e3 : 0) + score(i) - score(H.gear[i.slot]),
    worse = M.save ? bag.filter((i) => !i.effect && verdictOf(i).verdict < 0) : [],
    worth = worse.reduce((n, i) => n + rarity(i).scrap, 0);
  const parts = [
    make(
      'p',
      M.save
        ? `${M.save.scrap} Scrap. ${hasShip() ? 'Brannoch can use it for repairs.' : 'It will pay for work on the ship, once you have one.'}`
        : 'There is no loot in the endless fight. Every special item is here to try instead.',
      'hint',
    ),
    make('h3', 'Worn'),
  ];
  for (const s of SLOTS)
    if (H.gear[s]) parts.push(itemRow(H.gear[s], true));
    else {
      const r = make('div', '', 'item none'),
        pic = make('i');
      pic.innerHTML = icon(s);
      r.append(pic, make('p', `${L.slots[s].name}: nothing worn`));
      parts.push(r);
    }
  parts.push(make('h3', M.save ? `Bag (${bag.length} of ${L.drops.bag})` : 'Special items'));
  if (worse.length) {
    const box = make('div', '', 'acts');
    box.append(
      button(`Scrap everything worse (${worse.length}) for ${worth}`, () => {
        scrap(...worse);
        gearPage();
      }),
    );
    parts.push(box);
  }
  const loose = M.run && hasShip() ? bag.filter((i) => i.loose).length : 0;
  if (loose)
    parts.push(
      make(
        'p',
        `${loose} found since your last checkpoint. A defeat takes back what you aren't wearing.`,
        'hint',
      ),
    );
  if (!bag.length)
    parts.push(make('p', 'Empty. Robots sometimes drop gear, and elites and bosses always do.', 'hint'));
  parts.push(...[...bag].sort((a, b) => order(b) - order(a)).map((i) => itemRow(i, false)));
  page.replaceChildren(...parts);
  $('#list').scrollTop = at;
}

/* after a job: three to choose from, on the last screen. The way out waits until one is taken. */
function offerPage() {
  const box = $('#offer'),
    list = M.save?.gear.offer || [];
  $('#again').hidden = $('#overTitle').hidden = list.length > 0;
  $('#over').classList.toggle('choosing', list.length > 0);
  box.replaceChildren(
    ...list.map((item) => {
      const b = make('button'),
        pic = make('i'),
        text = make('div');
      b.style.setProperty('--q', rarity(item).colour);
      pic.innerHTML = icon(item.slot);
      text.append(make('b', nameOf(item)), make('small', kindOf(item)));
      if (item.effect) text.append(make('p', effectOf(item)));
      text.append(lines(item));
      const worn = H.gear[item.slot];
      if (worn?.effect) text.append(make('small', `Goes in your bag. You're wearing ${nameOf(worn)}.`));
      b.append(pic, text);
      b.onclick = () => {
        choose(item);
        offerPage();
        $('#sum').textContent = `${nameOf(item)} is ${H.gear[item.slot] === item ? 'on' : 'in your bag'}.`;
      };
      return b;
    }),
  );
}

export { offerPage, found, refreshCard, hushCard, stepCard, useCard, gearPage };
