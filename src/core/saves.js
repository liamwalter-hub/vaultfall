// Three save slots on this device, each with a backup of the save before it, plus export and import.
import { DATA } from './data.js';
import { clamp } from './util.js';
import { SET, healthIn, scale, tidy } from './levels.js';
import { tidyGear } from './gear.js';
import { ZERO, isMission, plan } from '../world/plan.js';

const VERSION = 5, // raise this when the format changes, and add a step to MIGRATE
  SLOTS = [1, 2, 3],
  // MIGRATE[n] turns a version n save into version n + 1
  MIGRATE = {
    // Before levels existed, everyone had the first three powers. Start old heroes where the third unlocks,
    // so nobody loses one, with the same share of their health.
    1: (s) => {
      const level = Math.max(...SET.powers.slice(0, 3).map((id) => DATA[id].unlock)),
        up = (r) => (isMap(r) ? { ...r, hp: r.hp * scale(level) } : r);
      return { ...s, hero: { ...(isMap(s.hero) ? s.hero : {}), level, xp: 0 }, mission: up(s.mission) };
    },
    // Before loot existed, nobody had any. Everyone starts with nothing worn, no Scrap, and their first item close.
    2: (s) => ({ ...s, gear: { equipped: {}, bag: [] }, scrap: 0 }),
    // Before the ship, a run had nothing to lose. Everything found so far counts as safe.
    3: (s) => ({
      ...s,
      ship: { crew: [], upgrades: [] },
      mission: isMap(s.mission)
        ? { ...s.mission, home: false, scrap: 0, bank: { level: s.hero?.level, xp: s.hero?.xp } }
        : null,
    }),
    // Before there were other missions, ordinary properties were half as strong. What people own keeps its worth.
    4: (s) => {
      const twice = (i) =>
          isMap(i) && Array.isArray(i.props)
            ? { ...i, props: i.props.map((p) => (Array.isArray(p) ? [p[0], p[1] * 2] : p)) }
            : i,
        g = isMap(s.gear) ? s.gear : {},
        worn = isMap(g.equipped) ? g.equipped : {};
      return {
        ...s,
        gear: {
          ...g,
          equipped: Object.fromEntries(Object.entries(worn).map(([k, i]) => [k, twice(i)])),
          bag: Array.isArray(g.bag) ? g.bag.map(twice) : [],
        },
      };
    },
  },
  TAG = 'VAULTFALL';

const blank = () => ({
  version: VERSION,
  saved: 0,
  played: 0,
  hero: { name: '', origin: 'cosmic', sets: ['starfire'], level: 1, xp: 0 },
  loadout: { powers: tidy([], 1), ultimate: null, branches: {} },
  gear: tidyGear(),
  scrap: 0,
  ship: { crew: [], upgrades: [] },
  story: { act: 1, missionsDone: [], flags: {} },
  mission: null,
});

/* Checks a save from storage or from a person, and returns a sound copy. Throws if it cannot be used. */
const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, least, most, or) => (Number.isFinite(v) ? clamp(v, least, most) : or);
const words = (v, allowed) =>
  Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && (!allowed || allowed(x))))] : [];
function check(raw) {
  if (!isMap(raw) || !Number.isInteger(raw.version)) throw new Error("That isn't a Vaultfall save.");
  if (raw.version > VERSION)
    throw new Error('That save is from a newer version of the game. Update this one first.');
  let s = structuredClone(raw);
  while (s.version < VERSION) {
    if (!MIGRATE[s.version]) throw new Error('That save is too old to read.');
    s = { ...MIGRATE[s.version](s), version: s.version + 1 };
  }
  const b = blank(),
    part = (k) => ({ ...b[k], ...(isMap(s[k]) ? s[k] : {}) });
  const out = {
    ...b,
    saved: num(s.saved, 0, 8e15, 0),
    played: num(s.played, 0, 1e9, 0),
    hero: part('hero'),
    loadout: part('loadout'),
    gear: tidyGear(s.gear),
    scrap: Math.round(num(s.scrap, 0, 1e9, 0)),
    ship: part('ship'),
    story: part('story'),
    mission: null,
  };
  out.hero.level = Math.round(num(out.hero.level, 1, DATA.levels.cap, 1));
  out.hero.xp = num(out.hero.xp, 0, 1e9, 0);
  out.loadout.powers = tidy(out.loadout.powers, out.hero.level);
  // a flag is a yes, a number or a short word
  out.story.flags = Object.fromEntries(
    Object.entries(isMap(out.story.flags) ? out.story.flags : {}).filter(
      ([, v]) => v === true || Number.isFinite(v) || (typeof v === 'string' && v.length < 40),
    ),
  );
  out.ship = {
    ...out.ship,
    upgrades: words(out.ship.upgrades, (id) => Object.hasOwn(DATA.ship.upgrades, id)),
  };
  out.mission = checkRun(s.mission, healthIn(out.hero.level, out.gear.equipped), out.hero);
  out.story.missionsDone = words(out.story.missionsDone);
  return out;
}
// A mission that no longer matches the game's rooms is dropped, and the rest of the save is kept.
function checkRun(r, health, hero) {
  if (!isMap(r) || typeof r.id !== 'string' || !isMission(r.id)) return null;
  const whole = (v, most) => (Number.isInteger(v) ? clamp(v, 1, most) : 1),
    about =
      r.id === ZERO.id
        ? { id: r.id, seed: 0, level: 1 }
        : { id: r.id, seed: whole(r.seed, 2147483646), level: whole(r.level, 99) },
    { rooms } = plan(about),
    real = (id) => typeof id === 'string' && Object.hasOwn(rooms, id);
  if (!real(r.room)) return null;
  const c = isMap(r.checkpoint) && real(r.checkpoint.room) ? r.checkpoint : null,
    count = (v) => Math.round(num(v, 0, 1e9, 0));
  const place = (p) => ({
    room: p.room,
    from: real(p.from) ? p.from : '',
    cleared: words(p.cleared, real),
    used: words(p.used, real),
  });
  return {
    ...about,
    ...place(r),
    hp: num(r.hp, 1, health, health),
    heals: Math.round(num(r.heals, 0, DATA.healing.charges, 0)),
    charge: num(r.charge, 0, 1, 0),
    time: num(r.time, 0, 1e9, 0),
    kills: count(r.kills),
    flares: count(r.flares),
    defeats: count(r.defeats),
    found: count(r.found),
    scrap: count(r.scrap),
    bank: {
      level: Math.round(num(r.bank?.level, 1, hero.level, hero.level)),
      xp: num(r.bank?.xp, 0, 1e9, 0),
    },
    home: r.home === true && !!c,
    checkpoint: c && place(c),
  };
}

/* storage: a copy in memory for the menus, and IndexedDB behind it */
const saves = { 1: null, 2: null, 3: null },
  health = { ok: true }; // ok turns false if this browser refuses to keep saves
const done = (r) =>
  new Promise((yes, no) => {
    r.onsuccess = () => yes(r.result);
    r.onerror = () => no(r.error);
  });
let db = null;
async function openSaves() {
  try {
    const r = indexedDB.open('vaultfall-saves', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('saves');
    db = await done(r);
    db.onversionchange = () => db.close();
    for (const n of SLOTS) {
      const box = db.transaction('saves').objectStore('saves');
      const [now, before] = await Promise.all([done(box.get(n)), done(box.get('backup' + n))]);
      for (const raw of [now, before]) {
        if (!raw || saves[n]) continue;
        try {
          saves[n] = check(raw);
        } catch (e) {
          console.warn('Save in slot ' + n + ' could not be read:', e.message);
        }
      }
    }
  } catch (e) {
    health.ok = false;
    console.warn('Saves are not available in this browser:', e);
  }
}
function change(job) {
  return new Promise((yes) => {
    const fail = (e) => {
      health.ok = false;
      console.warn('Could not save:', e);
      yes(false);
    };
    if (!db) return yes(false);
    try {
      const t = db.transaction('saves', 'readwrite');
      t.oncomplete = () => {
        health.ok = true;
        yes(true);
      };
      t.onabort = () => fail(t.error);
      job(t.objectStore('saves'));
    } catch (e) {
      fail(e);
    }
  });
}
function store(n, save) {
  save.saved = Date.now();
  const copy = structuredClone(save);
  saves[n] = copy;
  return change((box) => {
    const was = box.get(n);
    was.onsuccess = () => {
      try {
        if (was.result) box.put(check(was.result), 'backup' + n);
      } catch {} // a broken save never replaces a good backup
      box.put(copy, n);
    };
  });
}
function wipe(n) {
  saves[n] = null;
  return change((box) => {
    box.delete(n);
    box.delete('backup' + n);
  });
}
const latest = () => SLOTS.filter((n) => saves[n]).sort((a, b) => saves[b].saved - saves[a].saved)[0] || 0;

/* a save as text: a tag, a checksum that catches a bad copy, then the save itself */
const sum = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};
function toText(save) {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  const body = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
  return `${TAG}.${sum(body)}.${body}.END`;
}
function fromText(text) {
  const m = /VAULTFALL\.([0-9a-z]+)\.([\w-]+)\.END/.exec(String(text).replace(/\s/g, ''));
  if (!m) throw new Error("That isn't a complete Vaultfall save code.");
  if (sum(m[2]) !== m[1]) throw new Error('That code has been changed or cut short. Copy it again.');
  const bytes = Uint8Array.from(atob(m[2].replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  return check(JSON.parse(new TextDecoder().decode(bytes)));
}

export { SLOTS, saves, health, blank, check, openSaves, store, wipe, latest, toText, fromText };
