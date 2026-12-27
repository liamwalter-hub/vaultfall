// Loads every number from data/. Balance changes belong there, not in the code.
// Distances are metres, times are seconds, freezes are milliseconds.
const load = async (n) => {
  const r = await fetch(new URL('../../data/' + n + '.json', import.meta.url));
  if (!r.ok) throw new Error('Could not load data/' + n + '.json');
  return r.json();
};
const parts = await Promise.all(
  ['hero', 'powers', 'enemies', 'missions', 'settings', 'looks', 'tuning'].map(load),
);
const { sliders: SLIDERS, toggles: TOGGLES } = parts.pop();
const DATA = Object.assign({}, ...parts);
const first = structuredClone(DATA); // the numbers as shipped, for "Reset settings"
const get = (p) => p.split('.').reduce((o, k) => o[k], DATA);
const set = (p, v) => {
  const k = p.split('.');
  const l = k.pop();
  k.reduce((o, q) => o[q], DATA)[l] = v;
};
export { DATA, SLIDERS, TOGGLES, first, get, set };
