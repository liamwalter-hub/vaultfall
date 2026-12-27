// Reads the model files made by tools/build-models.mjs: a JSON header, then raw numbers.
import * as T from '../../vendor/three-0.187.0.min.js';

const KIND = { Int8Array, Uint8Array, Int16Array, Uint16Array, Float32Array };
async function loadPack(name) {
  const r = await fetch(new URL('../../assets/models/' + name, import.meta.url));
  if (!r.ok) throw new Error('Could not load assets/models/' + name);
  const b = await r.arrayBuffer(),
    len = new DataView(b).getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, len)));
  const a = {};
  for (const [k, d] of Object.entries(head.arrays)) a[k] = new KIND[d.type](b, 4 + len + d.at, d.length);
  return { ...head, a };
}
// positions back to metres, colours back from square roots
const metres = (a, scale) => Float32Array.from(a, (v) => (v / 32767) * scale);
const colours = (a) => Uint16Array.from(a, (v) => (v / 255) ** 2 * 65535);
function geometry(p) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(metres(p.a.pos, p.scale), 3));
  // three numbers in four bytes would be misaligned on some phones, so normals are widened
  g.setAttribute(
    'normal',
    new T.BufferAttribute(
      Float32Array.from(p.a.nrm, (v) => v / 127),
      3,
    ),
  );
  if (p.a.col) g.setAttribute('color', new T.BufferAttribute(colours(p.a.col), 4, true));
  g.setIndex(new T.BufferAttribute(p.a.idx, 1));
  return g;
}
const loadPicture = async (name) => {
  const t = await new T.TextureLoader().loadAsync(
    new URL('../../assets/models/' + name, import.meta.url).href,
  );
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

export { loadPack, loadPicture, geometry, metres, colours };
