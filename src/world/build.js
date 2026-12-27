// Puts rooms together from the Vault pieces and merges them, so a whole room's scenery is one draw.
import * as T from '../../vendor/three-0.187.0.min.js';
import { loadPack, metres, colours } from '../core/pack.js';
import { surface, air, WAVE } from '../core/materials.js';
import { DATA } from '../core/data.js';

const pack = await loadPack('vault.bin'),
  P = metres(pack.a.pos, pack.scale),
  K = colours(pack.a.col),
  { nrm, idx } = pack.a;
const scenery = surface({ vertexColors: true, glow: 1.3, alarm: true });
// the same surface, warmed or cooled for a place of its own
const toned = (color) => surface({ vertexColors: true, glow: 1.3, alarm: true, color });
const size = (name) => pack.pieces[name];

function builder() {
  const pos = [],
    nor = [],
    col = [],
    ix = [];
  const M = new T.Matrix4(),
    R = new T.Matrix3(),
    v = new T.Vector3(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  const place = (x, y, z, turn, sx, sy, sz) => {
    M.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new T.Vector3(sx, sy, sz));
    R.getNormalMatrix(M);
  };
  // tint replaces the colour of the glowing parts
  function add(name, x, y, z, turn = 0, sx = 1, sy = sx, sz = sx, tint) {
    const { v: V, i: I } = pack.pieces[name],
      base = pos.length / 3,
      c = tint && new T.Color(tint);
    place(x, y, z, turn, sx, sy, sz);
    for (let i = V[0]; i < V[0] + V[1]; i++) {
      v.fromArray(P, i * 3).applyMatrix4(M);
      pos.push(v.x, v.y, v.z);
      v.set(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2])
        .applyMatrix3(R)
        .normalize();
      nor.push(v.x, v.y, v.z);
      const g = K[i * 4 + 3];
      if (c && g) col.push(c.r * 65535, c.g * 65535, c.b * 65535, g);
      else col.push(K[i * 4], K[i * 4 + 1], K[i * 4 + 2], g);
    }
    for (let i = I[0]; i < I[0] + I[1]; i++) ix.push(base + idx[i]);
  }
  const box = (w, h, d, ...rest) => solid(new T.BoxGeometry(w, h, d), ...rest);
  function solid(g, colour, x, y, z, turn = 0, glow = 0) {
    const base = pos.length / 3,
      c = new T.Color(colour);
    place(x, y, z, turn, 1, 1, 1);
    g.applyMatrix4(M);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++)
      col.push(c.r * 65535, c.g * 65535, c.b * 65535, glow * 65535);
    for (let i = 0, n = g.index?.count ?? g.attributes.position.count; i < n; i++)
      ix.push(base + (g.index ? g.index.array[i] : i));
    g.dispose();
  }
  function mesh(material = scenery) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.BufferAttribute(Uint16Array.from(col), 4, true));
    g.setIndex(ix);
    return new T.Mesh(g, material);
  }
  return { add, box, solid, mesh };
}

// Floor: a repeating picture of the tiles, times a painted map of the whole room's light and marks.
// The alarm lights it from the walls inwards, and only faintly in the middle, where the fighting is.
function floor(w, d, tiles, paint) {
  const s = document.createElement('canvas');
  const m = 1024 / Math.max(w, d, 20); // dots to a metre
  s.width = Math.round(w * m);
  s.height = Math.round(d * m);
  paint(s.getContext('2d'), m, s.height);
  const light = new T.CanvasTexture(s);
  light.anisotropy = 4;
  tiles = tiles.clone(); // each room repeats the same picture a different number of times
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping;
  tiles.repeat.set(w / DATA.looks.vault.floorTile, d / DATA.looks.vault.floorTile);
  const stuff = new T.MeshLambertMaterial({ map: tiles });
  stuff.onBeforeCompile = (q) => {
    q.uniforms.uLight = { value: light };
    q.uniforms.uAir = air;
    q.uniforms.uSize = { value: new T.Vector2(w, d) };
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vL;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvL=uv;');
    q.fragmentShader = q.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vL;uniform sampler2D uLight;uniform vec4 uAir;uniform vec2 uSize;' +
          WAVE,
      )
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb*=texture2D(uLight,vL).rgb*2.;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 vec2 at=(vL-.5)*uSize;float edge=min(min(at.x+uSize.x*.5,uSize.x*.5-at.x),uSize.y*(1.-vL.y));
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(2.2,.05,.13)*wave(vec2(at.x,-at.y))*uAir.y*(.3+.7*smoothstep(7.,0.,edge));`,
      );
  };
  const f = new T.Mesh(new T.PlaneGeometry(w, d), stuff);
  f.rotation.x = -Math.PI / 2;
  f.userData.paint = [light, tiles, stuff]; // this room's own, to throw away with it
  return f;
}

export { builder, floor, size, toned };
