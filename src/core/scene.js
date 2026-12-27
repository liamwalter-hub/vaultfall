// Renderer, camera and lights, plus helpers for drawing many copies of one shape in a single call.
import * as T from '../../vendor/three-0.187.0.min.js';
import { $ } from './util.js';
import { DATA } from './data.js';
import { S } from './state.js';

const root = $('#game'),
  canvas = $('#c');
const coarse = matchMedia('(pointer:coarse)').matches;
const R = new T.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
const scene = new T.Scene(),
  A = DATA.looks.vault; // colours and light of the area
scene.background = new T.Color(A.fog);
scene.fog = new T.Fog(A.fog, A.fogNear, A.fogFar);
const cam = new T.PerspectiveCamera(DATA.camera.fov, 2, 1, 80);
const hemi = new T.HemisphereLight(A.sky, A.ground, A.ambient);
scene.add(hemi);
const sun = new T.DirectionalLight(0xffffff, A.sun);
sun.position.set(-6, 14, 7);
scene.add(sun);
const glow = new T.PointLight(0x8fd0ff, 30, 9, 1.8);
scene.add(glow);
S.maxScale = S.scale = Math.min(
  devicePixelRatio || 1,
  coarse ? DATA.budget.scaleMaxTouch : DATA.budget.scaleMaxLaptop,
);
function resize() {
  const w = root.clientWidth,
    h = root.clientHeight;
  if (!w || !h) return;
  R.setPixelRatio(S.scale);
  R.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  pointScale.value = (h * S.scale) / (2 * Math.tan((cam.fov * Math.PI) / 360));
}
const matte = new T.MeshBasicMaterial({ vertexColors: true }); // plain bright colour, for lights
const pointScale = { value: 400 };
const inst = (g, m, n) => {
  const i = new T.InstancedMesh(g, m, n);
  i.frustumCulled = false;
  i.instanceMatrix.setUsage(T.DynamicDrawUsage);
  i.count = 0;
  scene.add(i);
  return i;
};
const V = new T.Vector3();
function put(mesh, n, x, y, z, a, sx, sy, sz, tilt = 0) {
  const s = Math.sin(a),
    c = Math.cos(a),
    q = Math.sin(tilt),
    p = Math.cos(tilt),
    m = mesh.instanceMatrix.array,
    i = n * 16; // turn, then lean forward
  m[i] = c * sx;
  m[i + 1] = 0;
  m[i + 2] = -s * sx;
  m[i + 3] = 0;
  m[i + 4] = s * q * sy;
  m[i + 5] = p * sy;
  m[i + 6] = c * q * sy;
  m[i + 7] = 0;
  m[i + 8] = s * p * sz;
  m[i + 9] = -q * sz;
  m[i + 10] = c * p * sz;
  m[i + 11] = 0;
  m[i + 12] = x;
  m[i + 13] = y;
  m[i + 14] = z;
  m[i + 15] = 1;
}
const done = (m, n, ...as) => {
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
  for (const a of as) a.needsUpdate = true;
};

export {
  matte,
  root,
  canvas,
  coarse,
  R,
  scene,
  cam,
  hemi,
  sun,
  glow,
  resize,
  pointScale,
  inst,
  V,
  put,
  done,
};
