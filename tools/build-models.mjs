// Turns the original Quaternius downloads into the small files in assets/models/.
// Only needed when a model changes; the game never runs this. See tools/README.md.
import fs from 'node:fs';
import path from 'node:path';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

globalThis.self = globalThis;
globalThis.ProgressEvent = class extends Event {};
await MeshoptSimplifier.ready;

const [SRC, OUT] = process.argv.slice(2);
if (!OUT) throw new Error('Use: node build-models.mjs <folder of originals> <assets/models>');
fs.mkdirSync(OUT, { recursive: true });
const src = (f) => path.join(SRC, f);

/* ---------- reading ---------- */
async function load(file) {
  let b = fs.readFileSync(file);
  if (file.endsWith('.gltf')) {
    const j = JSON.parse(b);
    for (const x of j.buffers)
      x.uri =
        'data:application/octet-stream;base64,' +
        fs.readFileSync(path.join(path.dirname(file), decodeURIComponent(x.uri))).toString('base64');
    delete j.images;
    delete j.textures;
    delete j.samplers;
    j.materials = j.materials.map((m) => ({ name: m.name }));
    b = Buffer.from(JSON.stringify(j));
  }
  const g = await new Promise((ok, no) =>
    new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, no),
  );
  g.scene.updateMatrixWorld(true);
  return g;
}
const meshes = (g) => {
  const l = [];
  g.scene.traverse((o) => o.isMesh && l.push(o));
  return l;
};

/* ---------- writing: one JSON header, then raw numbers ---------- */
class Pack {
  constructor() {
    this.head = { arrays: {} };
    this.parts = [];
    this.size = 0;
  }
  add(name, a, n) {
    const type = a.constructor.name;
    this.head.arrays[name] = { type, at: this.size, length: a.length, n };
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    const pad = (4 - (b.length % 4)) % 4;
    this.parts.push(b, Buffer.alloc(pad));
    this.size += b.length + pad;
  }
  save(file) {
    let j = Buffer.from(JSON.stringify(this.head));
    j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
    const len = Buffer.alloc(4);
    len.writeUInt32LE(j.length);
    fs.writeFileSync(path.join(OUT, file), Buffer.concat([len, j, ...this.parts]));
    console.log(file, ((4 + j.length + this.size) / 1024).toFixed(0) + ' KB');
  }
}
// positions as 16-bit steps inside the model's own box
function packPos(pack, name, pos) {
  let m = 0;
  for (const v of pos) m = Math.max(m, Math.abs(v));
  pack.add(
    name,
    Int16Array.from(pos, (v) => Math.round((v / m) * 32767)),
    3,
  );
  return m;
}
const packNrm = (pack, name, n) =>
  pack.add(
    name,
    Int8Array.from(n, (v) => Math.round(v * 127)),
    3,
  );

// colours are kept as square roots, which spends the 8 bits where dark tones need them
const store = (x) => Math.round(Math.sqrt(x) * 255);

/* ---------- geometry ---------- */
// Join equal corners. `key` picks what must match besides position.
function weld(verts, key) {
  const map = new Map(),
    out = [],
    idx = [];
  for (const v of verts) {
    const k = v.p.map((x) => Math.round(x * 1e4)).join() + '|' + key(v);
    let i = map.get(k);
    if (i === undefined) {
      i = out.length;
      out.push(v);
      map.set(k, i);
    }
    idx.push(i);
  }
  return [out, idx];
}
// Fresh normals: smooth across gentle bends, crisp across sharp ones.
function creased(verts, idx, degrees) {
  const cos = Math.cos((degrees * Math.PI) / 180),
    faces = [],
    at = new Map(),
    out = [];
  const pk = (v) => v.p.map((x) => Math.round(x * 1e4)).join();
  for (let i = 0; i < idx.length; i += 3) {
    const t = [verts[idx[i]], verts[idx[i + 1]], verts[idx[i + 2]]],
      [a, b, c] = t.map((v) => new T.Vector3(...v.p)),
      n = b.sub(a).cross(c.sub(a)),
      area = n.length();
    if (area < 1e-9) continue;
    const f = { t, n: n.divideScalar(area), area };
    faces.push(f);
    for (const v of t) (at.get(pk(v)) ?? at.set(pk(v), []).get(pk(v))).push(f);
  }
  for (const f of faces)
    for (const v of f.t) {
      const n = new T.Vector3();
      for (const g of at.get(pk(v))) if (g.n.dot(f.n) > cos) n.addScaledVector(g.n, g.area);
      n.normalize();
      out.push({ ...v, n: n.toArray() });
    }
  return out;
}
function simplify(verts, idx, target, attrs, weights, lock, error = 0.08) {
  if (idx.length / 3 <= target) return idx;
  const pos = new Float32Array(verts.flatMap((v) => v.p)),
    at = new Float32Array(verts.flatMap(attrs));
  const [r] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(idx),
    pos,
    3,
    at,
    weights.length,
    weights,
    lock ? Uint8Array.from(verts, lock) : null,
    target * 3,
    error,
    [],
  );
  return [...r];
}
/* ---------- robots: every pose baked, so a whole crowd is one draw ---------- */
const FPS = 30;
const SWARM = { Main: 0xb4532f, Main2: 0x7d868f, Edge: 0xa9b3bc, Dark: 0x23282e, Eye: 0xff4a1c };
const GUN = {
  'Material.001': 0x8f7a3c,
  Main: 0x8f7a3c,
  'Material.002': 0x7f8286,
  Main2: 0x7f8286,
  'Material.004': 0xb9bdc0,
  Edge: 0xb9bdc0,
  'Material.003': 0x23282e,
  Material: 0xff4a1c,
  Grey: 0x3f464d,
  LightGrey: 0x59626b,
};
const BRUTE = { Main: 0x8a2f26, Main2: 0x6b7178, Edge: 0x8d949b, Dark: 0x1b1e23, Eye: 0xff4a1c };
const GLOW = 0xff4a1c;
const ROBOTS = {
  swarmer: ['Enemy_2Legs.glb', 1300, SWARM, { idle: 'Idle', run: 'Run', attack: 'Attack', fall: 'Jump' }],
  shooter: ['Enemy_Flying_Gun.glb', 1500, GUN, { idle: 'Idle', run: 'Run', attack: 'Shoot', fall: 'Attack' }],
  bruiser: ['Enemy_Large.glb', 1500, BRUTE, { idle: 'Idle', run: 'Walk', attack: 'Attack', fall: 'Jump' }],
};
for (const [kind, [file, tris, colours, clips]] of Object.entries(ROBOTS)) {
  const g = await load(src('cyberpunk_pack/' + file)),
    bones = [],
    verts = [];
  for (const m of meshes(g)) {
    const ge = m.geometry,
      A = ge.attributes,
      ids = m.skeleton.bones.map((b, i) => {
        const inv = m.skeleton.boneInverses[i],
          k = bones.findIndex(
            (q) => q.b === b && q.inv.elements.every((v, j) => Math.abs(v - inv.elements[j]) < 1e-5),
          );
        return k >= 0 ? k : bones.push({ b, inv }) - 1;
      });
    const hex = colours[m.material.name];
    if (hex === undefined) throw new Error(kind + ': no colour for ' + m.material.name);
    const c = new T.Color(hex);
    for (const i of ge.index.array) {
      let best = 0;
      for (let k = 1; k < 4; k++)
        if (A.skinWeight.getComponent(i, k) > A.skinWeight.getComponent(i, best)) best = k;
      verts.push({
        p: [A.position.getX(i), A.position.getY(i), A.position.getZ(i)],
        c: [c.r, c.g, c.b, hex === GLOW ? 1 : 0],
        b: ids[A.skinIndex.getComponent(i, best)],
      });
    }
  }
  // standing pose, so sizes mean metres
  const pose = (v) =>
    new T.Vector3(...v.p).applyMatrix4(bones[v.b].inv).applyMatrix4(bones[v.b].b.matrixWorld);
  let [w, ix] = weld(verts, (v) => v.b + '/' + v.c);
  w.forEach((v) => (v.p = pose(v).toArray()));
  const rest = bones.map((q) => q.b.matrixWorld.clone().multiply(q.inv));
  ix = simplify(w, ix, tris, (v) => [...v.c, v.b], [0.5, 0.5, 0.5, 1, 1], null, 0.2);
  const soup = creased(w, ix, 42);
  const [fv, fi] = weld(soup, (v) => v.b + '/' + v.c + '/' + v.n.map((x) => Math.round(x * 20)));
  const pack = new Pack();
  const scale = packPos(
    pack,
    'pos',
    fv.flatMap((v) => v.p),
  );
  packNrm(
    pack,
    'nrm',
    fv.flatMap((v) => v.n),
  );
  pack.add('col', Uint8Array.from(fv.flatMap((v) => v.c.map(store))), 4);
  pack.add(
    'bone',
    Uint8Array.from(fv, (v) => v.b),
    1,
  );
  pack.add('idx', Uint16Array.from(fi), 1);
  // each frame: three rows of a matrix per bone, as half floats
  const data = [],
    list = {},
    mix = new T.AnimationMixer(g.scene);
  let frame = 0;
  for (const [name, clip] of Object.entries(clips)) {
    const a = g.animations.find((a) => a.name.endsWith('|' + clip)),
      n = Math.max(2, Math.round(a.duration * FPS));
    mix.stopAllAction();
    mix.clipAction(a).reset().play();
    for (let f = 0; f < n; f++) {
      mix.setTime((a.duration * f) / n);
      g.scene.updateMatrixWorld(true);
      bones.forEach((q, i) => {
        const m = q.b.matrixWorld.clone().multiply(q.inv).multiply(rest[i].clone().invert()).elements;
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 4; c++) data.push(T.DataUtils.toHalfFloat(m[c * 4 + r]));
      });
    }
    list[name] = [frame, n];
    frame += n;
  }
  pack.add('anim', Uint16Array.from(data), 4);
  Object.assign(pack.head, { scale, bones: bones.length, frames: frame, fps: FPS, clips: list });
  pack.save(kind + '.bin');
  console.log(
    ' ',
    kind,
    fi.length / 3,
    'triangles',
    fv.length,
    'corners',
    bones.length,
    'bones',
    frame,
    'frames',
  );
}

/* ---------- hero ---------- */
{
  const g = await load(src('hero/Superhero_Male_FullBody.gltf')),
    hair = await load(src('hair/Hair_SimpleParted.gltf')),
    one = await load(src('UAL1_Standard.glb')),
    two = await load(src('UAL2_Standard.glb'));
  const all = [];
  const root = g.scene.getObjectByName('root');
  root.traverse((o) => o.isBone && all.push(o));
  // fingers become part of the hand, toe tips part of the foot
  const keep = all.filter((b) => !/index_|middle_|ring_|pinky_|thumb_|leaf/.test(b.name)),
    id = (b) => {
      while (!keep.includes(b)) b = b.parent;
      return keep.indexOf(b);
    };
  const inv = keep.map((b) => b.matrixWorld.clone().invert());
  const at = (b) => keep[id(b)];
  // curl the fingers using a real pose, then bake that into the hands
  const curl = new Map(),
    before = all.map((b) => b.quaternion.clone()),
    m2 = new T.AnimationMixer(g.scene);
  const clip = (lib, n) => lib.animations.find((a) => a.name === n);
  const rot = (a) => {
    const c = a.clone();
    c.tracks = c.tracks.filter((t) => t.name.endsWith('.quaternion'));
    return c;
  };
  m2.clipAction(rot(clip(one, 'Jog_Fwd_Loop'))).play();
  m2.setTime(0.1);
  g.scene.updateMatrixWorld(true);
  for (const b of all)
    if (at(b) !== b) curl.set(b.name, at(b).matrixWorld.clone().invert().multiply(b.matrixWorld));
  m2.stopAllAction();
  all.forEach((b, i) => b.quaternion.copy(before[i]));
  g.scene.updateMatrixWorld(true);

  const STRIP = 1 / 16; // plain colours live in a strip at the foot of the picture
  const verts = [];
  const take = (o, part) => {
    const ge = o.geometry,
      A = ge.attributes,
      p = new T.Vector3(),
      q = new T.Vector3();
    const bs = o.skeleton.bones.map((b) => all.find((k) => k.name === b.name));
    for (const i of ge.index.array) {
      p.fromBufferAttribute(A.position, i);
      const out = new T.Vector3(),
        w = new Map();
      for (let k = 0; k < 4; k++) {
        const x = A.skinWeight.getComponent(i, k);
        if (!x) continue;
        const j = A.skinIndex.getComponent(i, k),
          b = bs[j];
        q.copy(p).applyMatrix4(o.skeleton.boneInverses[j]);
        if (curl.has(b.name)) q.applyMatrix4(curl.get(b.name)).applyMatrix4(at(b).matrixWorld);
        else q.applyMatrix4(b.matrixWorld);
        out.addScaledVector(q, x);
        w.set(id(b), (w.get(id(b)) || 0) + x);
      }
      const s = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4),
        sum = s.reduce((a, b) => a + b[1], 0);
      while (s.length < 4) s.push([0, 0]);
      const u = A.uv.getX(i),
        v = A.uv.getY(i);
      verts.push({
        p: out.toArray(),
        u: part === 'body' ? [u, v * (1 - STRIP)] : [part === 'hair' ? 0.25 : 0.75, 1 - STRIP / 2],
        j: s.map((x) => x[0]),
        w: s.map((x) => x[1] / sum),
        part,
      });
    }
  };
  for (const m of meshes(g))
    if (!/Hair/.test(m.material.name)) take(m, /Eye/.test(m.material.name) ? 'eye' : 'body');
  for (const m of meshes(hair)) take(m, 'hair');

  /* paint the suit: walk every triangle of the body in the picture and colour by where it sits */
  const S = 1024,
    H = Math.round(S * (1 - STRIP)),
    img = new Float32Array(S * S * 3),
    glow = new Float32Array(S * S),
    hit = new Uint8Array(S * S);
  const skin = await sharp(src('hero/T_Superhero_Male_Ligh.png')).resize(S, H).removeAlpha().raw().toBuffer();
  const grey = await sharp(src('hero/T_Superhero_Male_Ligh.png'))
    .resize(S, H)
    .removeAlpha()
    .greyscale()
    .raw()
    .toBuffer();
  const soft = await sharp(src('hero/T_Superhero_Male_Ligh.png'))
    .resize(S, H)
    .removeAlpha()
    .greyscale()
    .blur(40)
    .raw()
    .toBuffer();
  const hx = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const PALE = hx(0xbccbda),
    NAVY = hx(0x2b4a74),
    DEEP = hx(0x1b2f4d),
    GOLD = hx(0xd29a30),
    STAR = hx(0xbfe8ff);
  const name = (v) => keep[v.j[0]].name;
  const joint = (n) => new T.Vector3().setFromMatrixPosition(all.find((b) => b.name === n).matrixWorld);
  const Y = {
      hip: joint('thigh_l').y,
      knee: joint('calf_l').y,
      ankle: joint('foot_l').y,
      chest: joint('spine_03').y,
      neck: joint('neck_01').y,
      head: joint('Head').y,
    },
    X = {
      shoulder: Math.abs(joint('upperarm_l').x),
      elbow: Math.abs(joint('lowerarm_l').x),
      wrist: Math.abs(joint('hand_l').x),
    };
  const paint = (p, b) => {
    const x = Math.abs(p.x),
      y = p.y,
      z = p.z;
    if (/hand|lowerarm/.test(b)) {
      const cuff = X.elbow + (X.wrist - X.elbow) * 0.42;
      if (x > cuff + 0.022) return [GOLD, 0];
      if (x > cuff) return [STAR, 0.8];
      return [NAVY, 0];
    }
    if (/upperarm|clavicle/.test(b) && x > X.shoulder * 0.8)
      return x < X.shoulder + 0.07 ? [PALE, 0] : [NAVY, 0];
    if (/foot|ball|calf/.test(b)) {
      const top = Y.knee - 0.07 + (z > 0 ? z * 0.9 : 0);
      if (y < top - 0.022) return [GOLD, 0];
      if (y < top) return [STAR, 0.8];
      return [NAVY, 0];
    }
    if (/Head/.test(b) || y > Y.head) {
      if (z > 0.03 && y > Y.head + 0.075 && y < Y.head + 0.125) return [DEEP, 0]; // mask
      return null;
    }
    if (/neck/.test(b) && y > Y.neck + 0.035) return null;
    if (y < Y.hip + 0.075 && y > Y.hip + 0.03) return [GOLD, 0]; // belt
    if (y <= Y.hip + 0.03) return [x > 0.17 && y < Y.hip - 0.02 ? PALE : NAVY, 0];
    // four-pointed star on the chest
    const sx = x,
      sy = Math.abs(y - (Y.chest + 0.115)),
      d = Math.sqrt(sx) + Math.sqrt(sy);
    if (z > 0 && d < 0.315) return [STAR, 1];
    if (z > 0 && d < 0.36) return [DEEP, 0];
    const v = 0.055 + (y - Y.hip) * 0.27; // a pale V from waist to shoulders
    return x < v ? [PALE, 0] : [NAVY, 0];
  };
  const body = verts.filter((v) => v.part === 'body');
  for (let t = 0; t < body.length; t += 3) {
    const f = body.slice(t, t + 3),
      P = f.map((v) => new T.Vector3(...v.p)),
      U = f.map((v) => [v.u[0] * S, v.u[1] * S]);
    const [a, b, c] = U,
      det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(det) < 1e-9) continue;
    const x0 = Math.floor(Math.min(a[0], b[0], c[0])) - 1,
      x1 = Math.ceil(Math.max(a[0], b[0], c[0])) + 1,
      y0 = Math.floor(Math.min(a[1], b[1], c[1])) - 1,
      y1 = Math.ceil(Math.max(a[1], b[1], c[1])) + 1;
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(S - 1, x1); x++) {
        const px = x + 0.5 - a[0],
          py = y + 0.5 - a[1],
          s = (px * (c[1] - a[1]) - py * (c[0] - a[0])) / det,
          r = (py * (b[0] - a[0]) - px * (b[1] - a[1])) / det,
          q = 1 - s - r,
          m = Math.min(s, r, q);
        const i = y * S + x;
        if (m < -0.15 || (m < 0 && hit[i])) continue;
        const near = s > r ? (s > q ? 1 : 0) : r > q ? 2 : 0,
          pos = new T.Vector3().addScaledVector(P[0], q).addScaledVector(P[1], s).addScaledVector(P[2], r),
          k = paint(pos, name(f[near]));
        const shade = Math.min(1.25, Math.max(0.55, 1 + ((grey[i] - soft[i]) / (soft[i] + 1)) * 1.6)); // keeps the muscle shading
        for (let ch = 0; ch < 3; ch++) img[i * 3 + ch] = k ? k[0][ch] * (k[1] ? 1 : shade) : skin[i * 3 + ch];
        glow[i] = k ? k[1] : 0;
        hit[i] = m >= 0 ? 2 : hit[i] || 1;
      }
  }
  // spread colour outwards so seams stay clean when the picture is shrunk
  for (let pass = 0; pass < 12; pass++) {
    const was = hit.slice();
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < S - 1; x++) {
        const i = y * S + x;
        if (was[i]) continue;
        const n = [i - 1, i + 1, i - S, i + S].find((k) => was[k]);
        if (n === undefined) continue;
        for (let ch = 0; ch < 3; ch++) img[i * 3 + ch] = img[n * 3 + ch];
        hit[i] = 1;
      }
  }
  for (let y = H; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x,
        c = x < S / 2 ? hx(0xc9d4e2) : STAR;
      for (let ch = 0; ch < 3; ch++) img[i * 3 + ch] = c[ch];
      glow[i] = x < S / 2 ? 0 : 1;
    }
  const raw = (channels) => ({ raw: { width: S, height: S, channels } });
  await sharp(Buffer.from(Uint8ClampedArray.from(img)), raw(3))
    .resize(512)
    .webp({ quality: 88 })
    .toFile(path.join(OUT, 'hero.webp'));
  await sharp(
    Buffer.from(Uint8ClampedArray.from({ length: S * S * 3 }, (_, i) => glow[(i / 3) | 0] * STAR[i % 3])),
    raw(3),
  )
    .resize(256)
    .webp({ quality: 80 })
    .toFile(path.join(OUT, 'hero-glow.webp'));

  const key = (v) => v.u.map((x) => Math.round(x * 4096)) + '/' + v.part;
  const out = [];
  for (const [part, target] of [
    ['body', 6600],
    ['hair', 700],
    ['eye', 120],
  ]) {
    const [w, ix] = weld(
      verts.filter((v) => v.part === part),
      key,
    );
    const r = simplify(w, ix, target, (v) => v.u, [1.2, 1.2], null, 0.05);
    out.push(...creased(w, r, 75));
  }
  const [fv, fi] = weld(out, (v) => key(v) + '/' + v.n.map((x) => Math.round(x * 24)));
  const pack = new Pack(),
    scale = packPos(
      pack,
      'pos',
      fv.flatMap((v) => v.p),
    );
  packNrm(
    pack,
    'nrm',
    fv.flatMap((v) => v.n),
  );
  pack.add(
    'uv',
    Uint16Array.from(fv.flatMap((v) => v.u.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 65535)))),
    2,
  );
  pack.add('joint', Uint8Array.from(fv.flatMap((v) => v.j)), 4);
  const whole = (w) => {
    const r = w.map((x) => Math.round(x * 255));
    r[0] += 255 - r.reduce((a, b) => a + b, 0); // must add up exactly
    return r;
  };
  pack.add('weight', Uint8Array.from(fv.flatMap((v) => whole(v.w))), 4);
  pack.add('idx', Uint16Array.from(fi), 1);
  const q8 = (a) => a.map((x) => +x.toFixed(5));
  // joints above the root (the file's own axis change) are folded into the root
  const world = root.parent.matrixWorld.clone();
  pack.head.up = q8(world.toArray());
  pack.head.bones = keep.map((b, i) => ({
    name: b.name,
    parent: b === root ? -1 : id(b.parent),
    p: q8(b.position.toArray()),
    q: q8(b.quaternion.toArray()),
    inv: q8(inv[i].toArray()),
  }));
  /* clips: 16-bit turns per bone, plus where the hips are */
  const CLIPS = {
      idle: [one, 'Idle_Loop', 15],
      run: [one, 'Jog_Fwd_Loop', 30],
      ready: [one, 'Spell_Simple_Idle_Loop', 15],
      spark: [one, 'Spell_Simple_Shoot', 30],
      nova: [one, 'Punch_Cross', 30],
      well: [two, 'OverhandThrow', 30],
      roll: [one, 'Roll', 30],
      land: [two, 'NinjaJump_Land', 30],
      hurt: [one, 'Hit_Chest', 30],
    },
    turns = [],
    hips = [],
    list = {};
  let frame = 0;
  const lift =
    joint('pelvis').y /
    new T.Vector3().setFromMatrixPosition(one.scene.getObjectByName('pelvis').matrixWorld).y;
  for (const [n, [lib, from, fps]] of Object.entries(CLIPS)) {
    const a = clip(lib, from),
      count = Math.max(2, Math.round(a.duration * fps)),
      m = new T.AnimationMixer(lib.scene),
      map = keep.map((b) => lib.scene.getObjectByName(b.name));
    m.clipAction(a).play();
    for (let f = 0; f < count; f++) {
      m.setTime(Math.min(a.duration * 0.9999, f / fps));
      for (const b of map) turns.push(...b.quaternion.toArray().map((x) => Math.round(x * 32767)));
      const h = map[1].position;
      hips.push(h.x * lift, h.y * lift, h.z * lift);
    }
    list[n] = [frame, count, fps];
    frame += count;
  }
  pack.add('turns', Int16Array.from(turns), 4);
  pack.add('hips', Float32Array.from(hips), 3);
  Object.assign(pack.head, { scale, frames: frame, clips: list });
  pack.save('hero.bin');
  console.log(
    '  hero',
    fi.length / 3,
    'triangles',
    fv.length,
    'corners',
    keep.length,
    'bones',
    frame,
    'frames',
  );
}

/* ---------- Vault pieces ---------- */
{
  const COLOURS = {
    Main: 0x8f9ba6,
    DarkGrey: 0x5d6975,
    Accent: 0x3c4b5b,
    DarkAccent: 0x2b3743,
    Black: 0x1a2027,
    Pipes: 0x161b21,
    Light: 0xd8ecff,
    Glass: 0xa8d4f2,
  };
  const PIECES = {
    wall1: 'Wall_1',
    wall2: 'Wall_2',
    wall3: 'Wall_3',
    wall4: 'Wall_4',
    wall5: 'Wall_5',
    wallPlain: 'Wall_Empty',
    wallLights: 'ThreeWindows_Wall_SideA',
    wallWindow: 'LongWindow_Wall_SideA',
    doorway: 'DoorDouble_Wall_SideA',
    door: 'Door_Double',
    column: 'Column_3',
    base: 'Props_Base',
    core: 'Props_Teleporter_1',
    pod: 'Props_Pod',
    capsule: 'Props_Capsule',
    crate: 'Props_Crate',
    crateLong: 'Props_CrateLong',
    chest: 'Props_Chest',
    vessel: 'Props_Vessel',
    computer: 'Props_ComputerSmall',
    pipes: 'Details_Pipes_Long',
    vent: 'Details_Vent_5',
    arrow: 'Details_Arrow_2',
  };
  const pack = new Pack();
  pack.head.pieces = {};
  const pos = [],
    nrm = [],
    col = [],
    idx = [];
  for (const [n, f] of Object.entries(PIECES)) {
    const g = await load(src('modular_sci_fi/' + f + '.glb')),
      verts = [];
    for (const m of meshes(g)) {
      const hex = COLOURS[m.material.name];
      if (hex === undefined) throw new Error(f + ': no colour for ' + m.material.name);
      const c = new T.Color(hex),
        A = m.geometry.attributes,
        glow = /Light|Glass/.test(m.material.name) ? 1 : 0;
      for (const i of m.geometry.index.array)
        verts.push({
          p: new T.Vector3().fromBufferAttribute(A.position, i).applyMatrix4(m.matrixWorld).toArray(),
          c: [c.r, c.g, c.b, glow],
        });
    }
    const [w, ix] = weld(verts, (v) => v.c.join());
    const full = ix.length / 3,
      r = simplify(w, ix, Math.max(120, Math.round(full * 0.6)), (v) => v.c, [0.3, 0.3, 0.3, 1], null, 0.015);
    const [fv, fi] = weld(creased(w, r, 35), (v) => v.c + '/' + v.n.map((x) => Math.round(x * 20)));
    const box = new T.Box3().setFromPoints(fv.map((v) => new T.Vector3(...v.p)));
    pack.head.pieces[n] = {
      v: [pos.length / 3, fv.length],
      i: [idx.length, fi.length],
      min: box.min.toArray().map((x) => +x.toFixed(3)),
      max: box.max.toArray().map((x) => +x.toFixed(3)),
    };
    pos.push(...fv.flatMap((v) => v.p));
    nrm.push(...fv.flatMap((v) => v.n));
    col.push(...fv.flatMap((v) => v.c.map(store)));
    idx.push(...fi);
    console.log(
      '  ',
      n,
      full,
      '->',
      fi.length / 3,
      JSON.stringify(pack.head.pieces[n].min),
      JSON.stringify(pack.head.pieces[n].max),
    );
  }
  pack.head.scale = packPos(pack, 'pos', pos);
  packNrm(pack, 'nrm', nrm);
  pack.add('col', Uint8Array.from(col), 4);
  pack.add('idx', Uint16Array.from(idx), 1);
  pack.save('vault.bin');
}
