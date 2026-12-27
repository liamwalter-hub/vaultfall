// The hero, the robots, and the bolts and orbs.
import * as T from '../../vendor/three-0.187.0.min.js';
import { scene, inst } from '../core/scene.js';
import { DATA } from '../core/data.js';
import { surface } from '../core/materials.js';
import { loadPack, loadPicture, geometry } from '../core/pack.js';
import { KINDS, N } from '../core/state.js';
import { skeleton } from './pose.js';
import { builder } from '../world/build.js';

const L = DATA.looks;
const [heroPack, skin, shine, ...robotPacks] = await Promise.all([
  loadPack('hero.bin'),
  loadPicture('hero.webp'),
  loadPicture('hero-glow.webp'),
  ...KINDS.map((k) => loadPack(k + '.bin')),
]);

/* hero: one skeleton, drawn once solid and once as a silhouette behind things */
skin.flipY = shine.flipY = false;
const heroGeo = geometry(heroPack);
heroGeo.setAttribute('uv', new T.BufferAttribute(heroPack.a.uv, 2, true));
heroGeo.setAttribute('skinIndex', new T.BufferAttribute(heroPack.a.joint, 4));
heroGeo.setAttribute('skinWeight', new T.BufferAttribute(heroPack.a.weight, 4, true));
const heroMat = surface({
  color: L.hero.tone,
  map: skin,
  emissiveMap: shine,
  emissive: 0xffffff,
  rim: L.hero.rim,
  rimPower: 2.4,
});
const hero = new T.Group(),
  rig = skeleton(heroPack);
hero.scale.setScalar(L.hero.scale);
hero.rotation.order = 'YXZ'; // turn first, then lean
hero.add(rig.top);
const seen = new T.SkinnedMesh(
  heroGeo,
  new T.MeshBasicMaterial({ color: 0x6fc0ff, depthFunc: T.GreaterDepth, depthWrite: false }),
);
seen.renderOrder = 1;
const body = new T.SkinnedMesh(heroGeo, heroMat);
body.renderOrder = 2;
for (const m of [seen, body]) {
  m.frustumCulled = false;
  m.bind(rig.skel, new T.Matrix4());
  hero.add(m);
}
scene.add(hero);
const hands = ['hand_l', 'hand_r'].map((n) => rig.bones.find((b) => b.name === n));

/* robots: every pose is stored in a small picture, so a whole crowd of one kind is a single draw */
const POSES = {
  head: `uniform highp sampler2D uPose;attribute float aBone;attribute vec3 aAnim;
 mat4 pose(float f){int x=int(aBone+.5)*3,y=int(f+.5);vec4 a=texelFetch(uPose,ivec2(x,y),0),b=texelFetch(uPose,ivec2(x+1,y),0),c=texelFetch(uPose,ivec2(x+2,y),0);
 return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}`,
  normal:
    'mat4 P=pose(aAnim.x);if(aAnim.z>0.)P=P*(1.-aAnim.z)+pose(aAnim.y)*aAnim.z;objectNormal=mat3(P)*objectNormal;',
  position: 'transformed=(P*vec4(transformed,1.)).xyz;',
};
const crowd = {},
  robots = {};
KINDS.forEach((k, i) => {
  const p = robotPacks[i],
    g = geometry(p);
  g.setAttribute('aBone', new T.BufferAttribute(Float32Array.from(p.a.bone), 1));
  const anim = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  anim.setUsage(T.DynamicDrawUsage);
  g.setAttribute('aAnim', anim);
  const t = new T.DataTexture(p.a.anim, p.bones * 3, p.frames, T.RGBAFormat, T.HalfFloatType);
  t.needsUpdate = true;
  const m = (crowd[k] = inst(
    g,
    surface({
      vertexColors: true,
      rim: L.robots.rim,
      rimPower: 2.6,
      glow: L.robots.glow,
      vertex: POSES,
      uniforms: { uPose: { value: t } },
    }),
    N,
  ));
  m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  robots[k] = { clips: p.clips, fps: p.fps, anim, look: L.robots[k] };
});

// The Shieldbearer is the Bruiser's body, smaller and paler, with a shield made here. "body" says which model to use.
robots.shield = { ...robots.bruiser, look: L.robots.shield };
crowd.shield = crowd.bruiser;

/* made in code: the Shieldbearer's shield, and the Support drone */
const made = (b, tint) => {
  const m = inst(
    b.mesh().geometry,
    surface({ vertexColors: true, rim: L.robots.rim, rimPower: 2.6, glow: L.robots.glow }),
    N,
  );
  if (tint) {
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
    m.instanceColor.setUsage(T.DynamicDrawUsage);
  }
  return m;
};
const plate = builder();
{
  const { plate: steel, edge } = L.robots.shield;
  for (const [x, turn, w] of [
    [0, 0, 0.8],
    [-0.62, -0.5, 0.55],
    [0.62, 0.5, 0.55],
  ]) {
    const z = x ? -0.13 : 0;
    plate.box(w, 1.35, 0.09, steel, x, 0, z, turn);
    plate.box(w, 0.07, 0.12, edge, x, 0.7, z, turn, 1);
    plate.box(w, 0.07, 0.12, edge, x, -0.7, z, turn, 1);
  }
  plate.box(0.12, 0.8, 0.13, edge, 0, 0, 0.02, 0, 1);
}
const plateM = made(plate, true);
const drone = builder();
{
  const { metal, light } = L.robots.support;
  drone.solid(new T.OctahedronGeometry(0.27, 1), light, 0, 0, 0, 0, 1);
  drone.solid(new T.TorusGeometry(0.52, 0.07, 6, 20).rotateX(Math.PI / 2), metal, 0, 0, 0);
  drone.solid(new T.ConeGeometry(0.17, 0.5, 6).rotateX(Math.PI), metal, 0, -0.42, 0);
  drone.solid(new T.CylinderGeometry(0.05, 0.12, 0.3, 6), metal, 0, 0.36, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3,
      x = Math.sin(a),
      z = Math.cos(a);
    drone.box(0.07, 0.42, 0.3, metal, x * 0.68, 0.06, z * 0.68, a);
    drone.box(0.09, 0.1, 0.2, light, x * 0.7, 0.3, z * 0.7, a, 1);
  }
}
const droneM = made(drone, true);

const boltM = inst(new T.OctahedronGeometry(0.2), new T.MeshBasicMaterial({ color: 0xcfeaff }), 32);
const shotM = inst(new T.OctahedronGeometry(0.26), new T.MeshBasicMaterial({ color: 0xff6a30 }), 64);
const gearM = inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffffff }), 32);
gearM.instanceColor = new T.InstancedBufferAttribute(new Float32Array(32 * 3).fill(1), 3);
gearM.instanceColor.setUsage(T.DynamicDrawUsage);
const orbM = inst(new T.IcosahedronGeometry(0.24, 1), new T.MeshBasicMaterial({ color: 0x6bf09a }), 24);

export {
  heroPack,
  heroGeo,
  skin,
  hero,
  heroMat,
  rig,
  hands,
  crowd,
  robots,
  plateM,
  droneM,
  boltM,
  shotM,
  orbM,
  gearM,
};
