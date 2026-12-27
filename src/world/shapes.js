// Builds simple coloured shapes and merges them into one mesh.
import * as T from '../../vendor/three-0.187.0.min.js';

/* Merge simple shapes into one mesh, with colours baked into the corners */
function shape(parts) {
  return T.mergeGeometries(
    parts.map(([g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('uv');
      g.applyMatrix4(
        new T.Matrix4().compose(
          new T.Vector3(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
          new T.Vector3(1, 1, 1),
        ),
      );
      const c = new T.Color(col),
        n = g.attributes.position.count,
        a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        a[i * 3] = c.r;
        a[i * 3 + 1] = c.g;
        a[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new T.BufferAttribute(a, 3));
      return g;
    }),
  );
}
const box = (x, y, z) => new T.BoxGeometry(x, y, z),
  cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n),
  ball = (r, n = 10) => new T.SphereGeometry(r, n, Math.ceil(n * 0.7));
const lit = new T.MeshLambertMaterial({ vertexColors: true });

export { shape, box, cyl, ball, lit };
