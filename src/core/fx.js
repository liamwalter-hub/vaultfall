// Visual effects: ground markers, glowing spheres, the lance beam, particles and damage numbers.
import * as T from '../../vendor/three-0.187.0.min.js';
import { inst, scene, coarse, pointScale, done } from './scene.js';
import { DATA } from './data.js';
import { rnd, TAU, C, clamp } from './util.js';
import { fx, S } from './state.js';

/* ground effects: shadows, rings, markers, aim lines, arrows (8) and crosses (9), all in one draw call */
const G = 220,
  prem = {
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  };
const attr = (g, n, k, s) => {
  const a = new T.InstancedBufferAttribute(new Float32Array(n * s), s);
  a.setUsage(T.DynamicDrawUsage);
  g.setAttribute(k, a);
  return a;
};
const decGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
  dCol = attr(decGeo, G, 'aCol', 4),
  dDat = attr(decGeo, G, 'aDat', 4);
const decMat = new T.ShaderMaterial({
  ...prem,
  vertexShader: `attribute vec4 aCol,aDat;varying vec4 c,d;varying vec2 p;void main(){c=aCol;d=aDat;p=vec2(position.x,-position.z);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec4 c,d;varying vec2 p;void main(){float r=length(p),a=0.,k=d.x,t=d.y;
 if(k>8.5){a=max(step(abs(p.x),.2)*step(abs(p.y),.7),step(abs(p.y),.2)*step(abs(p.x),.7));}
 else if(k>7.5){float q=p.y+abs(p.x)*.8;a=smoothstep(.1,.2,q)*smoothstep(.8,.7,q)*step(abs(p.x),.85);}
 else if(k>5.5){float e=smoothstep(.8,.95,abs(p.x));a=(.22+e*.7)*(k>6.5?step(.45,fract(p.y*4.+.2)):1.)*smoothstep(1.,.7,p.y);}
 else{if(r>1.)discard;
 if(k<.5)a=smoothstep(1.,.35,r);
 else if(k<1.5)a=smoothstep(.55,.93,r)*smoothstep(1.,.95,r)*(1.-t);
 else if(k<2.5)a=max(smoothstep(.9,.93,r),max(r<t?.42:.12,step(.62,fract((p.x+p.y)*3.5))*.34));
 else if(k<3.5)a=(1.-r)*(1.-r);
 else if(k<4.5){a=smoothstep(.72,.78,r)*smoothstep(1.,.94,r);if(p.y>0.&&abs(p.x)<.22)a=0.;}
 else a=pow(1.-r,.8)*(.25+.75*smoothstep(.2,.9,sin(atan(p.y,p.x)*3.+log(r+.05)*6.+t*9.)));}
 a*=c.a;gl_FragColor=vec4(c.rgb*a,a*(1.-d.z));}`,
});
decMat.polygonOffset = true;
decMat.polygonOffsetFactor = -2;
decMat.polygonOffsetUnits = -2;
const decals = inst(decGeo, decMat, G);
decals.renderOrder = 1;
let dn = 0;
const E16 = new Float32Array(16);
function decal(kind, x, z, sx, sz, ang, col, alpha, t = 0, add = 1) {
  if (dn >= G) return;
  const s = Math.sin(ang),
    c = Math.cos(ang),
    m = E16;
  m[0] = c * sx;
  m[1] = 0;
  m[2] = -s * sx;
  m[3] = 0;
  m[4] = 0;
  m[5] = 1;
  m[6] = 0;
  m[7] = 0;
  m[8] = s * sz;
  m[9] = 0;
  m[10] = c * sz;
  m[11] = 0;
  m[12] = x;
  m[13] = 0.03;
  m[14] = z;
  m[15] = 1;
  decals.instanceMatrix.array.set(m, dn * 16);
  const i = dn * 4;
  dCol.array[i] = col[0];
  dCol.array[i + 1] = col[1];
  dCol.array[i + 2] = col[2];
  dCol.array[i + 3] = alpha;
  dDat.array[i] = kind;
  dDat.array[i + 1] = t;
  dDat.array[i + 2] = add;
  dn++;
}

/* glowing spheres and beams */
const SN = 64,
  sphGeo = new T.IcosahedronGeometry(1, 3),
  sCol = attr(sphGeo, SN, 'aCol', 4);
const sph = inst(
  sphGeo,
  new T.ShaderMaterial({
    ...prem,
    vertexShader: `attribute vec4 aCol;varying vec4 c;varying float f;void main(){c=aCol;vec4 m=viewMatrix*instanceMatrix*vec4(position,1.);vec3 n=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal);f=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec4 c;varying float f;void main(){float a=c.a>1.?1.:mix(pow(1.-f,1.5),.35,.3)*c.a;gl_FragColor=vec4(c.rgb*a,0.);}`,
  }),
  SN,
);
sph.renderOrder = 3;
let sn = 0;
function sphere(x, y, z, r, col, a) {
  if (sn >= SN) return;
  const m = sph.instanceMatrix.array,
    i = sn * 16;
  m.fill(0, i, i + 16);
  m[i] = m[i + 5] = m[i + 10] = r;
  m[i + 12] = x;
  m[i + 13] = y;
  m[i + 14] = z;
  m[i + 15] = 1;
  const j = sn * 4;
  sCol.array[j] = col[0];
  sCol.array[j + 1] = col[1];
  sCol.array[j + 2] = col[2];
  sCol.array[j + 3] = a;
  sn++;
}
const beamG = new T.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const beam = [
  [0x4fb4ff, 0.8],
  [0xffffff, 0.32],
].map(([c, w]) => {
  const m = new T.Mesh(
    beamG,
    new T.MeshBasicMaterial({
      color: c,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  m.userData.w = w;
  m.visible = false;
  m.renderOrder = 3;
  m.rotation.order = 'YXZ'; // turn first, then tip down
  scene.add(m);
  return m;
});
/* rings of fire: a short open tube, with flames drawn on it */
const FN = 5, // four Coronas and a Cracked Halo
  tubeGeo = new T.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, 0.5, 0),
  fDat = attr(tubeGeo, FN, 'aDat', 2);
const tubes = inst(
  tubeGeo,
  new T.ShaderMaterial({
    ...prem,
    side: T.DoubleSide,
    vertexShader: `attribute vec2 aDat;varying vec2 d,u;void main(){d=aDat;u=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 d,u;void main(){float a=u.x*6.2831853,t=d.x;
 float h=.5+.2*sin(a*9.+t*5.)+.17*sin(a*17.-t*9.)+.13*sin(a*31.+t*14.);
 float f=smoothstep(h,h*.25,u.y);f*=d.y;
 gl_FragColor=vec4(mix(vec3(1.,.34,.08),vec3(1.,.86,.45),smoothstep(.55,0.,u.y/max(h,.1)))*f,f*.25);}`,
  }),
  FN,
);
tubes.renderOrder = 3;
let fn = 0;
function flames(x, z, r, h, t, a) {
  if (fn >= FN) return;
  const m = tubes.instanceMatrix.array,
    i = fn * 16;
  m.fill(0, i, i + 16);
  m[i] = m[i + 10] = r;
  m[i + 5] = h;
  m[i + 12] = x;
  m[i + 14] = z;
  m[i + 15] = 1;
  fDat.setXY(fn++, t, a);
}
/* particles: a fixed pool */
const PN = coarse ? DATA.budget.particlesTouch : DATA.budget.particlesLaptop,
  pp = new Float32Array(PN * 3),
  pc = new Float32Array(PN * 3),
  ps = new Float32Array(PN);
const pv = new Float32Array(PN * 3),
  pl = new Float32Array(PN),
  pm = new Float32Array(PN),
  pk = new Float32Array(PN * 3),
  pz = new Float32Array(PN),
  pf = new Float32Array(PN); // how hard each one falls; less than nothing means it rises
let pi = 0;
const pg = new T.BufferGeometry();
for (const [k, a, s] of [
  ['position', pp, 3],
  ['aC', pc, 3],
  ['aS', ps, 1],
]) {
  const b = new T.BufferAttribute(a, s);
  b.setUsage(T.DynamicDrawUsage);
  pg.setAttribute(k, b);
}
const partMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  uniforms: { uS: pointScale },
  vertexShader: `attribute vec3 aC;attribute float aS;uniform float uS;varying vec3 c;void main(){c=aC;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=aS*uS/-m.z;}`,
  fragmentShader: `varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c*(1.-r)*1.6,1.);}`,
});
const parts = new T.Points(pg, partMat);
parts.frustumCulled = false;
parts.renderOrder = 4;
scene.add(parts);
function spark(x, y, z, vx, vy, vz, col, size, life, fall = 5) {
  const i = pi,
    j = i * 3;
  pi = (pi + 1) % PN;
  pp[j] = x;
  pp[j + 1] = y;
  pp[j + 2] = z;
  pv[j] = vx;
  pv[j + 1] = vy;
  pv[j + 2] = vz;
  pk[j] = col[0];
  pk[j + 1] = col[1];
  pk[j + 2] = col[2];
  pz[i] = size;
  pf[i] = fall;
  pl[i] = pm[i] = life;
}
function puff(x, y, z, n, sp, col, size = 0.3, life = 0.5) {
  for (let i = 0; i < n; i++) {
    const a = rnd(TAU),
      v = rnd(0.3, 1) * sp;
    spark(
      x,
      y,
      z,
      Math.cos(a) * v,
      rnd(0.2, 1) * sp * 0.7,
      Math.sin(a) * v,
      col,
      rnd(0.6, 1.2) * size,
      rnd(0.6, 1.2) * life,
    );
  }
}

/* damage numbers and small bars: a glyph sheet made in code */
const TN = 200,
  cell = {};
const sheet = (() => {
  const s = document.createElement('canvas');
  s.width = 1024;
  s.height = 256;
  const g = s.getContext('2d');
  g.font = '700 92px Bahnschrift,Roboto,Arial,sans-serif';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 16;
  g.strokeStyle = '#0a0f14';
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  const put = (t, x, y, w) => {
    g.strokeText(t, x + w / 2, y + 58);
    g.fillText(t, x + w / 2, y + 58);
    cell[t] = [x / 1024, 1 - (y + 112) / 256, w / 1024, 112 / 256, w / 112];
  };
  for (let i = 0; i < 10; i++) put(String(i), i * 74, 4, 74);
  put('FLARE', 0, 132, 400);
  g.fillRect(900, 150, 60, 60);
  cell.bar = [920 / 1024, 1 - 190 / 256, 10 / 1024, 10 / 256, 1];
  const t = new T.CanvasTexture(s);
  return t;
})();
const DIG = Array.from({ length: 10 }, (_, i) => cell[i]);
const txtGeo = new T.PlaneGeometry(1, 1),
  tPos = attr(txtGeo, TN, 'aPos', 3),
  tOff = attr(txtGeo, TN, 'aOff', 4),
  tCell = attr(txtGeo, TN, 'aCell', 4),
  tCol = attr(txtGeo, TN, 'aCol', 4);
const txt = inst(
  txtGeo,
  new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { m: { value: sheet } },
    vertexShader: `attribute vec3 aPos;attribute vec4 aOff,aCell,aCol;varying vec2 u;varying vec4 c;void main(){c=aCol;u=aCell.xy+uv*aCell.zw;vec4 m=viewMatrix*vec4(aPos,1.);m.xy+=aOff.xy+position.xy*aOff.zw;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform sampler2D m;varying vec2 u;varying vec4 c;void main(){gl_FragColor=texture2D(m,u)*c;}`,
  }),
  TN,
);
txt.renderOrder = 6;
let tn = 0;
function glyph(x, y, z, ox, oy, w, h, ce, col, a) {
  if (tn >= TN) return;
  tPos.setXYZ(tn, x, y, z);
  tOff.setXYZW(tn, ox, oy, w, h);
  tCell.setXYZW(tn, ce[0], ce[1], ce[2], ce[3]);
  tCol.setXYZW(tn, col[0], col[1], col[2], a);
  tn++;
}
const nums = Array.from({ length: 48 }, () => ({
  t: 0,
  life: 1,
  v: 0,
  x: 0,
  y: 0,
  z: 0,
  s: 1,
  col: C.white,
  ox: 0,
}));
let ni = 0;
function number(x, y, z, v, col, s, life = 0.7) {
  const n = nums[ni];
  ni = (ni + 1) % nums.length;
  n.t = n.life = life;
  n.v = v;
  n.x = x;
  n.y = y;
  n.z = z;
  n.col = col;
  n.s = s;
  n.ox = rnd(-0.35, 0.35);
}
let fi = 0;
const ring = (kind, x, z, r0, r1, life, col, a = 1, y = 0.8) => {
  const f = fx[fi];
  fi = (fi + 1) % fx.length;
  f.kind = kind;
  f.x = x;
  f.z = z;
  f.r0 = r0;
  f.r1 = r1;
  f.t = f.life = life;
  f.col = col;
  f.a = a;
  f.y = y;
}; // kind 1 floor ring, 3 floor glow, 9 sphere
const shake = (v) => {
    S.trauma = Math.min(1, S.trauma + v);
  },
  stop = (ms) => {
    S.freeze = Math.max(S.freeze, ms / 1000);
  };
function fxBegin() {
  dn = sn = tn = fn = 0;
}
function fxEnd() {
  done(decals, dn, dCol, dDat);
  done(sph, sn, sCol);
  tubes.visible = fn > 0;
  done(tubes, fn, fDat);
  done(txt, tn, tPos, tOff, tCell, tCol);
}
function stepParticles(sim) {
  if (sim && S.freeze <= 0) {
    for (let i = 0; i < PN; i++) {
      if (pl[i] <= 0) {
        ps[i] = 0;
        continue;
      }
      pl[i] -= sim;
      const j = i * 3,
        k = Math.max(0, pl[i] / pm[i]),
        dr = 1 - 2.4 * sim;
      pv[j] *= dr;
      pv[j + 1] = pv[j + 1] * dr - pf[i] * sim;
      pv[j + 2] *= dr;
      pp[j] += pv[j] * sim;
      pp[j + 1] = Math.max(0.05, pp[j + 1] + pv[j + 1] * sim);
      pp[j + 2] += pv[j + 2] * sim;
      ps[i] = pz[i] * (0.4 + 0.6 * k);
      pc[j] = pk[j] * k;
      pc[j + 1] = pk[j + 1] * k;
      pc[j + 2] = pk[j + 2] * k;
    }
    pg.attributes.position.needsUpdate = pg.attributes.aC.needsUpdate = pg.attributes.aS.needsUpdate = true;
  }
}
function drawNumbers(sim) {
  for (const q of nums) {
    if (q.t <= 0) continue;
    q.t -= sim;
    const k = 1 - q.t / q.life,
      h = 0.62 * q.s * (k < 0.12 ? 1.5 - k * 4 : 1),
      a = clamp((q.t / q.life) * 2.5, 0, 1),
      y = q.y + k * 1.1;
    if (q.v < 0) {
      glyph(q.x, y, q.z, 0, 0, h * cell.FLARE[4], h, cell.FLARE, q.col, a);
      continue;
    }
    let len = q.v > 99 ? 3 : q.v > 9 ? 2 : 1,
      v = q.v,
      w = h * 0.66 * 0.8;
    for (let i = len - 1; i >= 0; i--) {
      glyph(q.x, y, q.z, q.ox + (i - (len - 1) / 2) * w, 0, h * 0.66, h, DIG[v % 10], q.col, a);
      v = (v / 10) | 0;
    }
  }
}

export {
  decal,
  sphere,
  flames,
  beam,
  spark,
  puff,
  cell,
  glyph,
  number,
  ring,
  shake,
  stop,
  fxBegin,
  fxEnd,
  stepParticles,
  drawNumbers,
};
