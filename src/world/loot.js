// Finding gear: what drops, picking it up, wearing it and turning it into Scrap. Only a mission has loot.
import { DATA } from '../core/data.js';
import { H, drops } from '../core/state.js';
import { L, SLOTS, RANK, rarity, score, special, trial, wear } from '../core/gear.js';
import { DT, clamp, hyp, rnd } from '../core/util.js';
import { has, most } from '../core/levels.js';
import { play, buzz } from '../core/audio.js';
import { puff, ring } from '../core/fx.js';
import { found, refreshCard } from '../ui/gear.js';
import { M, keep, meet } from './mission.js';
import { perk } from './story.js';

const D = L.drops,
  pick = (list) => list[(Math.random() * list.length) | 0];
// one of a list, by weight
function weighted(list, weight) {
  let at = Math.random() * list.reduce((n, x) => n + weight(x), 0);
  return list.find((x) => (at -= weight(x)) < 0) || list.at(-1);
}
// everything the hero has, including what is still on the floor
const owned = () => [
  ...Object.values(H.gear),
  ...M.save.gear.bag,
  ...drops.filter((d) => d.on).map((d) => d.item),
];
// Makes an item, of at least the quality asked for. "from" limits it to some slots.
function roll(least = 'salvaged', from = SLOTS) {
  const gear = M.save.gear;
  if (gear.luck >= D.luck - 1 && RANK[least] < RANK.relic) least = 'relic';
  const r = weighted(
      L.rarities.filter((q) => RANK[q.id] >= RANK[least]),
      (q) => q.weight,
    ),
    mine = owned();
  gear.luck = special(r.id) ? 0 : gear.luck + 1;
  let slot,
    effect = '';
  if (special(r.id)) {
    // an effect for a power the hero already has, and a new one while there are any
    const fits = Object.keys(L.effects).filter(
        (k) =>
          L.effects[k].rarity === r.id &&
          from.includes(L.effects[k].slot) &&
          (!L.effects[k].needs || has(L.effects[k].needs)),
      ),
      fresh = fits.filter((k) => !mine.some((i) => i.effect === k));
    effect = pick(fresh.length ? fresh : fits);
    slot = L.effects[effect].slot;
  } else {
    const empty = from.filter((s) => !mine.some((i) => i.slot === s));
    slot = pick(empty.length && Math.random() < D.newSlot ? empty : from);
  }
  const { main, more, items } = L.slots[slot],
    names = [main],
    rest = [...more];
  while (names.length < r.props && rest.length)
    names.push(rest.splice((Math.random() * rest.length) | 0, 1)[0]);
  const props = names.map((k) => {
    const [low, high] = L.props[k].range;
    return [k, Math.round(rnd(low, high) * r.strength)];
  });
  return { slot, rarity: r.id, kind: (Math.random() * items.length) | 0, props, effect };
}
// Finishing a job: three items for different slots, and you keep one. The first time, all three are special.
// They wait in the save until one is chosen.
function offer(first) {
  const gear = M.save.gear,
    { luck } = gear,
    left = [...SLOTS];
  gear.offer = [];
  while (gear.offer.length < D.offer) {
    gear.luck = 0; // the odds here are their own, and don't use up any luck
    const least = first || Math.random() < D.offerSpecial ? D.first : D.offerLeast,
      item = roll(least, left);
    left.splice(left.indexOf(item.slot), 1);
    gear.offer.push(item);
  }
  gear.luck = luck;
}
// takes one, and puts it on unless that would cost you an effect
function choose(item) {
  const gear = M.save.gear;
  gear.offer = [];
  gear.bag.push(item);
  if (!H.gear[item.slot]?.effect) change(item.slot, item);
  if (gear.bag.length > D.bag) lighten();
  keep();
}
function drop(x, z, item, wait = D.wait) {
  const d = drops.find((d) => !d.on),
    { w, d: deep } = DATA.room;
  if (!d) return take(item); // the floor is full, so it goes straight in the bag
  Object.assign(d, {
    on: true,
    x: clamp(x, 1 - w / 2, w / 2 - 1),
    z: clamp(z, 1 - deep / 2, deep / 2 - 1),
    t: -wait,
    item,
  });
}
// called for every robot beaten
function spoils(e) {
  if (!M.run) return;
  const gear = M.save.gear,
    flags = M.save.story.flags,
    lead = e.D.boss ? 'boss' : e.mods ? 'elite' : '';
  if (!lead) {
    if (++gear.since < D.sure && Math.random() >= D.chance) return;
    gear.since = 0;
    return drop(e.x, e.z, roll());
  }
  // the first boss of a save gives something special, and the first elite something good
  const first = !flags['beat-' + lead];
  flags['beat-' + lead] = true;
  // never lie in the middle of a blast that is still to come
  const wait = e.mods?.includes('volatile') ? DATA.modifiers.volatile.delay + D.wait : D.wait;
  for (let i = 0; i < D[lead]; i++) {
    const least = i
        ? 'salvaged'
        : e.D.boss
          ? first
            ? D.first
            : D.bossLeast
          : first
            ? D.firstElite
            : D.eliteLeast,
      a = i * 2.1 + 0.5,
      r = D[lead] > 1 ? 2.4 : 0;
    drop(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, roll(least), wait + i * 0.25);
  }
}
const lighten = () =>
  scrap(
    M.save.gear.bag.reduce((a, b) =>
      score(b) + (b.effect ? 99 : 0) < score(a) + (a.effect ? 99 : 0) ? b : a,
    ),
  );
function take(item) {
  const gear = M.save.gear;
  M.run.found++;
  if (DATA.room.waves?.length) item.loose = true; // what turns up in a room with no fight is safe
  gear.bag.push(item);
  // a full bag lets go of its plainest item, never one with an effect while there is anything else
  if (gear.bag.length > D.bag) lighten();
  if (gear.bag.includes(item)) found(item);
  meet('gear', L.tip);
}
// picks up everything still on the floor, on the way out of a room
function gather() {
  if (!M.run) return;
  for (const d of drops) {
    if (!d.on) continue;
    d.on = false;
    take(d.item);
  }
}
function stepDrops() {
  const reach = D.reach * (perk('magnet')?.times || 1);
  for (const d of drops) {
    if (!d.on) continue;
    const was = d.t;
    d.t += DT;
    if (d.t < 0) continue;
    const r = rarity(d.item),
      fine = special(r.id);
    if (was < 0) {
      play(fine ? 'treasure' : 'loot', 0.8);
      ring(1, d.x, d.z, 0.3, fine ? 3.5 : 1.6, 0.5, r.tint, 1.2);
      puff(d.x, 0.6, d.z, fine ? 34 : 8, fine ? 7 : 3, r.tint, 0.4, 0.6);
      if (fine) buzz(40);
    }
    const dx = H.x - d.x,
      dz = H.z - d.z,
      m = hyp(dx, dz) || 0.01;
    // once the room is clear, everything comes to you
    if (M.open || m < reach) {
      const s = Math.min(m, D.pull * (M.open ? 1.5 : 1) * DT);
      d.x += (dx / m) * s;
      d.z += (dz / m) * s;
    }
    if (m > 0.7) continue;
    d.on = false;
    puff(H.x, 0.9, H.z, 12, 4, r.tint, 0.35, 0.5);
    play('orb', 0.8);
    buzz(15);
    take(d.item);
    keep();
  }
}

/* wearing and scrapping */
// puts on an item, or takes off what is in a slot when there is none. Health keeps its share of the new full amount.
function change(slot, item) {
  const worn = { ...H.gear },
    old = worn[slot],
    was = most();
  delete worn[slot];
  if (item) worn[slot] = item;
  wear(worn);
  const k = most() / was;
  H.hp = clamp(H.hp * k, 1, most());
  if (M.save) {
    if (M.run) M.run.hp = clamp(M.run.hp * k, 1, most());
    const bag = M.save.gear.bag;
    if (item) bag.splice(bag.indexOf(item), 1);
    if (old) bag.push(old);
    keep();
  } else trial.gear = H.gear;
  refreshCard();
  play('equip');
  if (item) ring(1, H.x, H.z, 0.4, 2.4, 0.4, rarity(item).tint, 1.1);
}
function scrap(...items) {
  const gear = M.save.gear;
  for (const item of items) {
    const at = gear.bag.indexOf(item);
    if (at < 0) continue;
    gear.bag.splice(at, 1);
    M.save.scrap += rarity(item).scrap;
    if (item.loose && M.run) M.run.scrap += rarity(item).scrap;
  }
  keep();
  refreshCard();
  play('scrap');
}

export { roll, offer, choose, drop, spoils, gather, stepDrops, change, scrap };
