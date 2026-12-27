// Conversations: one line at a time, sometimes with a choice that the save remembers. Words are in data/dialogue.json.
import { $ } from '../core/util.js';
import { DATA } from '../core/data.js';
import { H, S } from '../core/state.js';
import { releaseAll } from '../core/input.js';
import { placeHero } from '../core/flow.js';
import { play } from '../core/audio.js';
import { root } from '../core/scene.js';
import { M, keep } from '../world/mission.js';
import { crew } from '../world/ship.js';
import { chat, fits, flags, markSeen, nextScene } from '../world/story.js';
import { hushTips } from './hud.js';

const box = $('#talk'),
  nameEl = $('#talkName'),
  textEl = $('#talkText'),
  picks = $('#talkPicks'),
  skipEl = $('#talkSkip');
let steps = [], // what is still to be said
  scene = '',
  asking = null,
  steady = 0; // when the next tap counts, so a double tap can't answer a question

function talkTo(who) {
  if (!crew[who]) return;
  scene = nextScene(who) || '';
  steps = scene ? [...DATA.dialogue.scenes[scene].steps] : [[who, chat(who)]];
  releaseAll();
  hushTips();
  // the two stand side by side, facing the camera a little
  const c = crew[who];
  placeHero(c.x + 1.5, c.z + 0.25, -Math.PI / 2 + 0.35);
  look(c.x + 0.75, c.z);
  S.state = 'talk';
  root.classList.add('talking');
  box.classList.add('on');
  next();
}
// the picture cuts to another place on board. Nobody moves.
function look(x, z) {
  S.talk = { x, z };
  S.fade = 0.8;
}
const lookAt = (c) => c && look(c.x, c.z);
function next() {
  asking = null;
  picks.replaceChildren();
  const s = steps.shift();
  if (!s) return finish(true);
  if (s.then) {
    // a part that depends on what has happened
    if (fits(s.if)) steps.unshift(...s.then);
    return next();
  }
  if (s.look) {
    lookAt(crew[s.look]);
    return next();
  }
  if (s.ask) return ask(s.ask);
  speak(s);
}
// with nobody named, it is the story being told rather than somebody talking
function speak([who, text]) {
  const c = DATA.ship.crew[who];
  nameEl.textContent = c?.name || '';
  box.dataset.who = who;
  textEl.textContent = text;
  skipEl.textContent = 'Skip';
  if (c) play('say', 0.5, c.voice);
}
// the last line stays up while you choose an answer
function ask(list) {
  asking = list;
  steady = performance.now() + 350;
  skipEl.textContent = 'Leave';
  picks.replaceChildren(
    ...list.map((a, i) => {
      const b = document.createElement('button'),
        tone = document.createElement('b'),
        dear = a.cost > M.save.scrap;
      tone.textContent = a.cost ? `${a.tone}, ${a.cost} Scrap` : a.tone;
      if (dear) tone.textContent += ` (you have ${M.save.scrap})`;
      b.append(tone, a.text);
      b.disabled = dear;
      b.onclick = () => pick(i);
      return b;
    }),
  );
}
function pick(i) {
  const a = asking?.[i];
  if (!a || a.cost > M.save.scrap || performance.now() < steady) return;
  M.save.scrap -= a.cost || 0;
  Object.assign(flags(), a.set);
  // the choice is made, so the conversation counts from here on even if the rest is skipped
  markSeen(scene);
  keep();
  steps.unshift(...(a.then || []));
  play('equip', 0.4);
  next();
}
// Skip runs on to the next choice, or to the end. At a choice it leaves, and they will ask again.
function skip() {
  if (asking) return finish(false);
  let last = null;
  while (steps.length && !steps[0].ask) {
    const s = steps.shift();
    if (s.look) lookAt(crew[s.look]);
    else if (!s.then) last = s;
    else if (fits(s.if)) steps.unshift(...s.then);
  }
  if (last && steps.length) speak(last); // the question itself
  next();
}
function finish(heard) {
  if (S.state !== 'talk') return;
  if (heard && scene) markSeen(scene);
  asking = null;
  S.talk = null;
  S.state = 'play';
  S.fade = 0.8;
  S.snap = true;
  H.a = Math.PI;
  root.classList.remove('talking');
  box.classList.remove('on');
  document.activeElement?.blur();
  keep();
}
box.onclick = (e) => {
  if (!asking && !e.target.closest('button')) next();
};
skipEl.onclick = skip;
// returns true if the key meant something here
function talkKey(code) {
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
  if (code === 'Escape') skip();
  else if (n && asking) pick(n - 1);
  else if (/^(Space|Enter|KeyE)$/.test(code) && !asking) next();
  else return /^(Space|Enter)$/.test(code) && !document.activeElement?.closest('#talk');
  return true;
}

export { talkTo, talkKey };
