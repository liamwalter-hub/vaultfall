// The game's one surface style: soft light, a bright edge, and parts that glow.
import * as T from '../../vendor/three-0.187.0.min.js';

// Shared by everything in a room: how far round the alarm lamps are, how loud the alarm is (0 to 1),
// 1 when nothing may flash, and the time.
const air = { value: new T.Vector4(0, 0, 0, 0) };
// red light sweeping along the walls and floor as the lamps turn
const WAVE = `
float wave(vec2 p){float s=.5+.5*sin(uAir.x+p.x*.24+p.y*.17);return mix(s*s*s,.4,uAir.z);}`;
// rim: colour of the bright edge. The alpha of each corner's colour says how much it glows.
// alarm: the alarm lamps light it up
function surface({ rim = 0, rimPower = 3, glow = 1, alarm, vertex, uniforms = {}, ...rest } = {}) {
  const m = new T.MeshLambertMaterial(rest),
    u = {
      uRim: { value: new T.Color(rim) },
      uRimP: { value: rimPower },
      uGlow: { value: glow },
      ...uniforms,
    };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    if (vertex) {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\n' + vertex.head)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + vertex.normal)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex.position);
    }
    if (alarm) {
      s.uniforms.uAir = air;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvAt=(modelMatrix*vec4(transformed,1.)).xyz;',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;uniform vec4 uAir;' + WAVE)
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.5,.05,.09)*wave(vAt.xz)*uAir.y*smoothstep(-.5,3.5,vAt.y);`,
        );
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;uniform float uRimP,uGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 ${rest.vertexColors ? 'totalEmissiveRadiance+=vColor.rgb*vColor.a*uGlow;' : ''}
 ${rim ? 'totalEmissiveRadiance+=uRim*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),uRimP);' : ''}`,
      );
  };
  m.customProgramCacheKey = () => [!!rim, !!rest.vertexColors, !!alarm, vertex?.head ?? ''].join();
  return m;
}

export { surface, air, WAVE };
