// What the save remembers: named flags, the conditions that read them, and which conversation comes next.
import { DATA } from '../core/data.js';
import { M } from './mission.js';

const D = DATA.dialogue,
  flags = () => M.save.story.flags;
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const seen = (id) => flags()['talk-' + id];
// is this ship upgrade fitted? Gives its numbers, or nothing. Never true in the endless fight.
const perk = (id) => (M.save?.ship.upgrades.includes(id) ? DATA.ship.upgrades[id] : null);

/* Every part of a condition must hold:
   after    these conversations have been had
   since    you have been away and back since that conversation
   done     this mission has been finished at least once
   undone   this mission has never been finished
   last     this is the mission you have just come back from
   flag     these flags have these values, and "not" that they don't
   scrap    you have at least this much
   fitted   this ship upgrade is in place */
function fits(c) {
  if (!c) return true;
  const f = flags(),
    same = ([k, v]) => f[k] === v;
  return (
    list(c.after).every(seen) &&
    list(c.since).every((id) => seen(id) && f.trips > seen(id)) &&
    list(c.done).every((id) => M.save.story.missionsDone.includes(id)) &&
    !M.save.story.missionsDone.includes(c.undone) &&
    (!c.last || f.last === c.last) &&
    Object.entries(c.flag || {}).every(same) &&
    !Object.entries(c.not || {}).some(same) &&
    M.save.scrap >= (c.scrap || 0) &&
    list(c.fitted).every(perk)
  );
}
// the next conversation someone wants to have, or nothing
const nextScene = (who) =>
  Object.keys(D.scenes).find((id) => D.scenes[id].with === who && !seen(id) && fits(D.scenes[id].if));
// "seen" holds the trip it happened on, so that "since" can tell when you have been away
const markSeen = (id) => (flags()['talk-' + id] = flags().trips || 1);
// a line of small talk, a different one each time
const turn = {};
function chat(who) {
  const lines = D.chat[who].filter((l) => fits(l.if));
  turn[who] = ((turn[who] ?? -1) + 1) % lines.length;
  return lines[turn[who]].text;
}

export { flags, fits, nextScene, markSeen, chat, perk };
