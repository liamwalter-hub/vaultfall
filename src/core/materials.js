// The game's one surface style: soft light, a bright edge, and parts that glow.
import * as T from '../../vendor/three-0.187.0.min.js';

// rim: colour of the bright edge. The alpha of each corner's colour says how much it glows.
function surface({ rim = 0, rimPower = 3, glow = 1, vertex, uniforms = {}, ...rest } = {}) {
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
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;uniform float uRimP,uGlow;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 ${rest.vertexColors ? 'totalEmissiveRadiance+=vColor.rgb*vColor.a*uGlow;' : ''}
 ${rim ? 'totalEmissiveRadiance+=uRim*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),uRimP);' : ''}`,
      );
  };
  m.customProgramCacheKey = () => [!!rim, !!rest.vertexColors, vertex?.head ?? ''].join();
  return m;
}

export { surface };
