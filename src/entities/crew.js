// The ship's crew and the people you rescue: the hero's model in other clothes, with hair, tools and so on made here.
// Built the first time they are met.
import * as T from '../../vendor/three-0.187.0.min.js';
import { DATA } from '../core/data.js';
import { scene } from '../core/scene.js';
import { surface } from '../core/materials.js';
import { builder } from '../world/build.js';
import { heroGeo, heroPack, skin } from './models.js';
import { skeleton } from './pose.js';

// where the legs are in the hero's picture
const onLegs = (x, y) =>
  y > 0.43 && x > 0.285 && x < (y < 0.61 ? 0.762 + (y - 0.444) * 0.5 : 0.8 - (y - 0.64) * 0.4);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Repaints the hero's picture. Each colour of the suit becomes a piece of clothing, and keeps its shading.
function clothes(L) {
  const s = document.createElement('canvas'),
    W = (s.width = skin.image.width),
    Q = (s.height = skin.image.height),
    g = s.getContext('2d', { willReadFrequently: true });
  g.drawImage(skin.image, 0, 0);
  const pic = g.getImageData(0, 0, W, Q),
    p = pic.data,
    ink = Object.fromEntries(
      ['coat', 'legs', 'shirt', 'gloves', 'skin', 'hair', 'eyes'].map((k) => [k, hex(L[k])]),
    );
  for (let i = 0; i < p.length; i += 4) {
    const x = ((i / 4) % W) / W,
      y = Math.floor(i / 4 / W) / Q,
      [r, green, b] = [p[i], p[i + 1], p[i + 2]],
      light = (r * 0.3 + green * 0.59 + b * 0.11) / 255;
    let to, usual; // the new colour, and how light the old one usually was
    let even = 0.35; // cloth hides most of the shape underneath
    if (y > 0.935) [to, usual] = [ink.hair, light];
    else if (b > r * 1.4) {
      if (x < 0.37 && y < 0.34) [to, usual, even] = [ink.eyes, 0.27, 0];
      else [to, usual] = [onLegs(x, y) ? ink.legs : ink.coat, 0.28];
    } else if (b > r) [to, usual] = [onLegs(x, y) && light < 0.88 ? ink.legs : ink.shirt, 0.8];
    else if (r > b * 2.6) [to, usual, even] = [ink.gloves, 0.63, 0.7];
    else [to, usual, even] = [ink.skin, 0.55, 0];
    const k = (light / usual) * (1 - even) + even;
    for (let c = 0; c < 3; c++) p[i + c] = to[c] * k;
  }
  g.putImageData(pic, 0, 0);
  const t = new T.CanvasTexture(s);
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}
// what each one wears that the hero doesn't, fixed to a bone. Sizes are metres; up the bone is y, forward is z.
// a piece of cloth round the body, open at the front by some of a turn each side
const wrap = (top, bottom, high, open) =>
  new T.CylinderGeometry(top, bottom, high, 18, 1, true, open, Math.PI * 2 - open * 2);
function shoes(on, colour) {
  for (const k of 'lr')
    on('foot_' + k).solid(new T.SphereGeometry(1, 10, 8).scale(0.058, 0.16, 0.055), colour, 0, 0.12, 0);
}
const EXTRAS = {
  juno(on, L) {
    const head = on('Head');
    // goggles pushed up, and hair tied back
    head.solid(
      new T.TorusGeometry(0.105, 0.018, 6, 18).rotateX(1.35).scale(1, 1, 1.18),
      L.strap,
      0,
      0.17,
      0.01,
    );
    for (const x of [-0.042, 0.042])
      head.solid(
        new T.CylinderGeometry(0.034, 0.038, 0.035, 12).rotateX(1.25),
        L.lens,
        x,
        0.185,
        0.128,
        0,
        0.5,
      );
    head.solid(new T.SphereGeometry(0.062, 10, 8), L.hair, 0, 0.15, -0.13);
    head.solid(new T.ConeGeometry(0.052, 0.3, 8).rotateX(Math.PI - 0.35), L.hair, 0, 0.0, -0.18);
    const chest = on('spine_03');
    // a short jacket, open at the front
    chest.solid(wrap(0.165, 0.175, 0.34, 0.75).scale(1.08, 1, 0.92), L.coat, 0, 0.04, -0.005);
    chest.solid(new T.TorusGeometry(0.1, 0.035, 7, 16).rotateX(1.45), L.scarf, 0, 0.215, 0.0);
    chest.box(0.08, 0.17, 0.03, L.scarf, 0.045, 0.12, 0.12);
    shoes(on, L.gloves);
    const hip = on('pelvis');
    hip.box(0.09, 0.13, 0.12, L.strap, 0.19, -0.03, 0.02);
  },
  brannoch(on, L) {
    const head = on('Head');
    head.solid(new T.SphereGeometry(0.082, 12, 10).scale(1, 1.15, 0.72), L.hair, 0, 0.0, 0.062);
    head.box(0.1, 0.022, 0.03, L.hair, 0, 0.062, 0.118);
    shoes(on, L.gloves);
    const chest = on('spine_02');
    chest.solid(
      new T.CylinderGeometry(0.15, 0.17, 0.36, 10, 1, false, -0.85, 1.7).scale(1, 1, 0.92),
      L.apron,
      0,
      0.05,
      0.012,
    );
    const hip = on('pelvis');
    hip.solid(new T.CylinderGeometry(0.18, 0.24, 0.44, 12, 1, false, -1.25, 2.5), L.apron, 0, -0.16, 0.0);
    hip.solid(
      new T.TorusGeometry(0.175, 0.025, 6, 18).rotateX(Math.PI / 2).scale(1, 1, 0.9),
      L.strap,
      0,
      0.05,
      0,
    );
    hip.box(0.07, 0.16, 0.07, L.strap, -0.2, -0.05, 0.03);
    hip.box(0.03, 0.2, 0.03, L.steel, -0.2, 0.05, 0.03);
    // the one plate he kept from his old armour
    const arm = on('upperarm_l');
    arm.solid(
      new T.SphereGeometry(0.115, 12, 6, 0, Math.PI * 2, 0, 1.6).scale(1, 0.9, 1),
      L.steel,
      0,
      0.0,
      0,
    );
  },
  // people from the Vault, in what they had on
  inmate(on, L) {
    on('Head').solid(new T.SphereGeometry(0.086, 12, 10).scale(1, 0.7, 0.75), L.hair, 0, -0.02, 0.06);
    on('spine_03').box(0.2, 0.09, 0.02, L.patch, 0, 0.1, -0.15);
    shoes(on, L.gloves);
  },
  cook(on, L) {
    on('Head').solid(new T.CylinderGeometry(0.115, 0.095, 0.13, 12), L.apron, 0, 0.23, 0);
    on('spine_02').solid(
      new T.CylinderGeometry(0.155, 0.175, 0.36, 10, 1, false, -0.85, 1.7).scale(1, 1, 0.92),
      L.apron,
      0,
      0.05,
      0.012,
    );
    on('pelvis').solid(
      new T.CylinderGeometry(0.18, 0.23, 0.36, 12, 1, false, -1.25, 2.5),
      L.apron,
      0,
      -0.12,
      0,
    );
    shoes(on, L.gloves);
  },
  warden(on, L) {
    const head = on('Head');
    head.solid(new T.CylinderGeometry(0.125, 0.11, 0.07, 12), L.coat, 0, 0.2, 0);
    head.solid(new T.CylinderGeometry(0.08, 0.1, 0.02, 12).scale(1, 1, 0.8), L.strap, 0, 0.17, 0.1);
    for (const k of 'lr')
      on('upperarm_' + k).solid(new T.SphereGeometry(0.1, 12, 6, 0, Math.PI * 2, 0, 1.6), L.steel, 0, 0, 0);
    shoes(on, L.strap);
  },
};

const made = {};
function crewModel(id) {
  if (made[id]) return made[id];
  const L = DATA.looks.crew[id],
    rig = skeleton(heroPack),
    group = new T.Group(),
    body = new T.SkinnedMesh(heroGeo, surface({ map: clothes(L), rim: L.rim, rimPower: 2.6 }));
  body.frustumCulled = false;
  body.bind(rig.skel, new T.Matrix4());
  group.add(rig.top, body);
  const [wide, tall, deep] = L.size;
  group.scale.set(wide, tall, deep);
  const bone = (name) => rig.bones.find((b) => b.name === name);
  for (const [name, by] of Object.entries(L.bones || {})) bone(name).scale.set(...by);
  const parts = {};
  EXTRAS[id]((name) => (parts[name] ||= builder()), L);
  for (const [name, b] of Object.entries(parts)) {
    const m = b.mesh();
    m.frustumCulled = false;
    bone(name).add(m);
  }
  rig.stand(L.offset);
  return (made[id] = {
    step(x, z, a, dt, running) {
      if (!group.parent) scene.add(group);
      group.position.set(x, 0, z);
      group.rotation.y = a;
      rig.stand(dt, running);
    },
    // taken right out of the scene, so that nobody's bones are worked out during a fight
    hide() {
      group.removeFromParent();
    },
  });
}

export { crewModel };
