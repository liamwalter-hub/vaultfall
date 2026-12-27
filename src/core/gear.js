// Gear: what the hero wears, what it adds up to, and how two items compare. Numbers are in data/loot.json.
// An item is { slot, rarity, kind, props: [[name, percent], ...], effect }. Everything else follows from those.
// One found since the last checkpoint also has loose: true, because a defeat can still take it.
import { DATA } from './data.js';
import { H, cd } from './state.js';
import { clamp } from './util.js';

const L = DATA.loot,
  SLOTS = Object.keys(L.slots),
  RANK = Object.fromEntries(L.rarities.map((r, i) => [r.id, i])),
  rarity = (item) => L.rarities[RANK[item.rarity]],
  special = (id) => RANK[id] >= RANK.relic; // the qualities that carry an effect

/* totals: G.damage and the rest are fractions to add, so 0.06 is 6% more. G.fx holds the effects being worn. */
const total = (worn) => {
  const t = Object.fromEntries(Object.keys(L.props).map((k) => [k, 0]));
  for (const item of Object.values(worn)) for (const [k, v] of item.props) t[k] += v / 100;
  t.fx = {};
  for (const item of Object.values(worn)) if (item.effect) t.fx[item.effect] = L.effects[item.effect];
  // how many times the usual health
  t.body = (1 + t.health) * (t.fx.regret ? 1 - t.fx.regret.cost / 100 : 1);
  return t;
};
const G = total({});
// the gear being tried in the endless fight, until the page closes
const trial = { gear: {} };
function wear(worn) {
  H.gear = worn;
  Object.assign(G, total(worn));
}
// how long a power, or the dodge, takes to come back
function wait(k) {
  const t = DATA[k].cooldown;
  if (k === 'dodge') return G.fx.rent ? G.fx.rent.wait : t / (1 + G.dodge);
  return ((k === 'well' && G.fx.sun ? G.fx.sun.wait : 1) * t) / (1 + G.recharge);
}
// takes time off every power that is still coming back
function hasten(time) {
  for (const k in cd) if (k !== 'dodge' && cd[k] > 0) cd[k] = Math.max(0.01, cd[k] - time);
}

/* words */
const nameOf = (item) =>
  item.effect ? L.effects[item.effect].name : `${rarity(item).name} ${L.slots[item.slot].items[item.kind]}`;
const kindOf = (item) => `${L.slots[item.slot].name}, ${rarity(item).name}`;
const effectOf = (item) => {
  const E = L.effects[item.effect];
  return E ? E.says.replace(/\{(\w+)\}/g, (_, k) => E[k]) : '';
};

/* comparing: each property counts by how good a roll it is, so 5% health and 3% speed can be weighed */
const worth = ([k, v]) => (v * 2) / (L.props[k].range[0] + L.props[k].range[1]);
const score = (item) => (item ? item.props.reduce((n, p) => n + worth(p), 0) : 0);
// verdict: 1 better, -1 worse, 0 much the same, 2 an effect to try, 3 better numbers but it costs you an effect. rows: what each property does to your total.
function compare(item, worn) {
  const old = Object.fromEntries(worn ? worn.props : []),
    rows = item.props.map(([k, v]) => ({ k, v, by: v - (old[k] || 0) }));
  for (const k in old) if (!item.props.some((p) => p[0] === k)) rows.push({ k, v: 0, by: -old[k] });
  const d = score(item) - score(worn);
  const verdict =
    item.effect !== worn?.effect && (item.effect || worn?.effect)
      ? item.effect
        ? 2
        : d > 0
          ? 3
          : -1
      : Math.abs(d) < 0.08
        ? 0
        : Math.sign(d);
  return { verdict, rows, loses: worn?.effect && worn.effect !== item.effect ? nameOf(worn) : '' };
}

/* A sound copy of an item from a save, or null. A save can come from another person, or an older version. */
function tidyItem(raw) {
  const D = L.slots[raw?.slot],
    r = L.rarities[RANK[raw?.rarity]];
  if (!D || !r || !Object.hasOwn(L.slots, raw.slot) || !Array.isArray(raw.props)) return null;
  const allowed = [D.main, ...D.more],
    props = [];
  for (const p of raw.props) {
    if (!Array.isArray(p) || !allowed.includes(p[0]) || !Number.isFinite(p[1])) continue;
    if (props.length === r.props || props.some((q) => q[0] === p[0])) continue;
    props.push([p[0], clamp(Math.round(p[1]), 1, Math.round(L.props[p[0]].range[1] * r.strength))]);
  }
  if (!props.length) return null;
  const E = Object.hasOwn(L.effects, raw.effect) ? L.effects[raw.effect] : null,
    good = !!E && E.slot === raw.slot && E.rarity === raw.rarity;
  if (special(raw.rarity) && !good) return null;
  const kind = Number.isInteger(raw.kind) ? clamp(raw.kind, 0, D.items.length - 1) : 0;
  const item = { slot: raw.slot, rarity: raw.rarity, kind, props, effect: good ? raw.effect : '' };
  if (raw.loose === true) item.loose = true;
  return item;
}
function tidyGear(raw) {
  const worn = {},
    from = raw?.equipped && typeof raw.equipped === 'object' ? raw.equipped : {};
  for (const s of SLOTS) {
    const item = Object.hasOwn(from, s) && tidyItem(from[s]);
    if (item && item.slot === s) worn[s] = item;
  }
  const list = (v, most) => (Array.isArray(v) ? v : []).map(tidyItem).filter(Boolean).slice(0, most);
  const count = (v, most, or) => (Number.isFinite(v) ? clamp(Math.round(v), 0, most) : or);
  return {
    equipped: worn,
    bag: list(raw?.bag, L.drops.bag),
    offer: list(raw?.offer, L.drops.offer), // three to choose from, after a job
    luck: count(raw?.luck, L.drops.luck, 0),
    since: count(raw?.since, L.drops.sure, L.drops.start),
  };
}

// each quality's colour, as the effects want it
for (const r of L.rarities) r.tint = [1, 3, 5].map((i) => parseInt(r.colour.slice(i, i + 2), 16) / 255);

export {
  L,
  SLOTS,
  RANK,
  G,
  trial,
  rarity,
  special,
  total,
  wear,
  wait,
  hasten,
  nameOf,
  kindOf,
  effectOf,
  score,
  compare,
  tidyItem,
  tidyGear,
};
