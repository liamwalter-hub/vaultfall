// Levels, what they unlock, and which powers are in hand.
import { DATA } from './data.js';
import { H } from './state.js';
import { G, total } from './gear.js';

const SET = DATA.sets.starfire,
  SLOTS = 3;
// how much stronger a level is than level 1; heroes and robots grow alike
const scale = (level) => DATA.levels.growth ** (level - 1);
const healthAt = (level, body = 1) => Math.round(DATA.hero.health * scale(level) * body);
const healthIn = (level, worn) => healthAt(level, total(worn).body); // with a set of gear on
const most = () => healthAt(H.level, G.body); // the hero's full health
const need = (level) => Math.round(DATA.levels.first * level ** DATA.levels.curve); // experience to the next level

const has = (id, level = H.level) => H.free || DATA[id].unlock <= level;
// Three places, each holding the name of a power or ''. Anything unknown, locked or repeated is left out.
function tidy(list, level) {
  const out = Array(SLOTS).fill('');
  if (Array.isArray(list))
    for (let i = 0; i < SLOTS; i++)
      if (SET.powers.includes(list[i]) && DATA[list[i]].unlock <= level && !out.includes(list[i]))
        out[i] = list[i];
  return fill(out, level);
}
// puts unlocked powers into any places still empty
function fill(slots, level) {
  for (const id of SET.powers) {
    const gap = slots.indexOf('');
    if (gap < 0) break;
    if (DATA[id].unlock <= level && !slots.includes(id)) slots[gap] = id;
  }
  return slots;
}
// puts a power in a place; if it was already in another, the two change over
function equip(id, place) {
  const from = H.slots.indexOf(id);
  if (from >= 0) H.slots[from] = H.slots[place];
  H.slots[place] = id;
}
// the power behind a button: p0, p1, p2 and ult are places, anything else is already a name
const named = (b) => (b === 'ult' ? H.ult : /^p\d$/.test(b) ? H.slots[b[1]] : b);

// a power's description, with its own numbers filled in
const words = (id) => DATA[id].says.replace(/\{(\w+)\}/g, (_, k) => DATA[id][k]);

export { SET, words, scale, healthIn, most, need, has, tidy, fill, equip, named };
