// The title screen and the three save slots.
import { $ } from '../core/util.js';
import { DATA } from '../core/data.js';
import { hasShip } from '../world/mission.js';
import { plan } from '../world/plan.js';
import { SLOTS, saves, health, blank, latest, store, wipe, toText, fromText } from '../core/saves.js';
import { carryOn, clock } from '../core/flow.js';

const list = $('#slots'),
  box = $('#code'),
  note = $('#note');
let into = 0; // the slot an import will go to

const place = (s) => {
  if (hasShip(s) && (!s.mission || s.mission.home)) return 'aboard the ' + DATA.ship.short;
  if (s.mission) return plan(s.mission).rooms[s.mission.room].name;
  return 'Not started';
};
function refreshTitle() {
  const n = latest(),
    s = saves[n];
  $('#go').textContent = s && (s.mission || hasShip(s)) ? 'Continue' : 'Play';
  $('#where').textContent = !health.ok
    ? "This browser won't keep saves. Export yours before you close the game."
    : s
      ? `Slot ${n}: level ${s.hero.level}, ${place(s)}, ${clock(s.played)} played`
      : 'New game, saved in slot 1';
  drawSlots();
}
function playSlot(n) {
  // Android clears unprotected storage when space runs short, so ask to be kept
  navigator.storage?.persist?.().catch(() => {});
  carryOn(n, saves[n] ? structuredClone(saves[n]) : blank());
}
const button = (text, act, off = false) => {
  const b = document.createElement('button');
  b.textContent = text;
  b.disabled = off;
  b.onclick = () => act(b);
  return b;
};
// for anything that throws a save away: the first tap warns, the second does it
const twice = (warning, act) => (b) => {
  if (b.dataset.sure) return act();
  const was = b.textContent;
  b.dataset.sure = 1;
  b.textContent = warning;
  setTimeout(() => {
    delete b.dataset.sure;
    b.textContent = was;
  }, 3000);
};
function drawSlots() {
  list.replaceChildren(
    ...SLOTS.map((n) => {
      const s = saves[n],
        row = document.createElement('div'),
        text = document.createElement('p'),
        name = document.createElement('b');
      row.className = 'slot';
      name.textContent = 'Slot ' + n;
      const when =
        s && new Date(s.saved).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
      text.append(
        name,
        s ? `Level ${s.hero.level}, ${place(s)}, ${clock(s.played)} played. Saved ${when}` : 'Empty',
      );
      const acts = document.createElement('div');
      acts.className = 'acts';
      acts.append(button(s ? (s.mission ? 'Continue' : 'Play') : 'New game', () => playSlot(n)));
      if (s) acts.append(button('Export', () => showExport(n)));
      acts.append(button('Import', () => showImport(n)));
      if (s)
        acts.append(
          button(
            'Delete',
            twice('Tap again to delete', async () => {
              await wipe(n);
              refreshTitle();
            }),
          ),
        );
      row.append(text, acts);
      return row;
    }),
  );
}
function openSlots() {
  drawSlots();
  showList();
  $('#saves').classList.add('on');
}
function showList() {
  $('#transfer').hidden = true;
  list.hidden = false;
  $('#saves h2').textContent = 'Saves';
}
function showTransfer(title, text, acts, readOnly) {
  list.hidden = true;
  $('#transfer').hidden = false;
  $('#saves h2').textContent = title;
  note.textContent = '';
  box.value = text;
  box.readOnly = readOnly;
  $('#transferActs').replaceChildren(...acts, button('Back to saves', showList));
}
function showExport(n) {
  const text = toText(saves[n]);
  showTransfer(
    'Export slot ' + n,
    text,
    [
      button('Save as a file', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
        a.download = `vaultfall-slot-${n}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        note.textContent = 'The file is in your downloads.';
      }),
      button('Copy the code', () => {
        const byHand = () => {
          box.focus();
          box.select();
          note.textContent = 'Copy the selected code.';
        };
        if (!navigator.clipboard?.writeText) return byHand();
        navigator.clipboard.writeText(text).then(() => (note.textContent = 'Copied.'), byHand);
      }),
    ],
    true,
  );
  note.textContent = 'On the other device, open Saves and choose Import.';
}
function showImport(n) {
  into = n;
  const use = button(saves[n] ? 'Replace slot ' + n : 'Import to slot ' + n, () => bringIn(box.value));
  showTransfer('Import to slot ' + n, '', [use, button('Choose a file', () => $('#file').click())], false);
  note.textContent =
    'Paste a save code above, or choose a save file.' +
    (saves[n] ? ` This replaces what is in slot ${n}.` : '');
}
async function bringIn(text) {
  let save;
  try {
    save = fromText(text);
  } catch (e) {
    note.textContent = e instanceof SyntaxError ? "That save can't be read." : e.message;
    return;
  }
  await store(into, save);
  refreshTitle();
  showList();
}
$('#file').onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.size > 1e6) {
    note.textContent = 'That file is too big to be a save.';
    return;
  }
  // put it in the box first, so replacing a save still takes a deliberate tap
  box.value = await f.text();
  note.textContent = `${f.name} is ready. Tap the first button to use it.`;
};
$('#savesDone').onclick = () => $('#saves').classList.remove('on');
$('#toSaves').onclick = openSlots;
$('#go').onclick = () => playSlot(latest() || 1);

export { refreshTitle };
