// The test room: floor, walls, pillars and doors.
import * as T from '../../vendor/three-0.187.0.min.js';
import { DATA } from '../core/data.js';
import { scene } from '../core/scene.js';
import { box, cyl, shape, lit } from './shapes.js';

/* room */
{
  const { w, d, pillars, pillarR } = DATA.room,
    s = document.createElement('canvas');
  s.width = s.height = 512;
  const g = s.getContext('2d');
  g.fillStyle = '#3d4a57';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * 256,
      y = (i >> 1) * 256;
    g.fillStyle = ['#43515f', '#3f4c59', '#404e5b', '#465462'][i];
    g.fillRect(x + 4, y + 4, 248, 248);
    g.strokeStyle = '#55677788';
    g.lineWidth = 2;
    g.strokeRect(x + 14, y + 14, 228, 228);
    g.fillStyle = '#2f3a45';
    for (const [a, b] of [
      [24, 24],
      [224, 24],
      [24, 224],
      [224, 224],
    ]) {
      g.beginPath();
      g.arc(x + a + 4, y + b + 4, 5, 0, 7);
      g.fill();
    }
  }
  const tx = new T.CanvasTexture(s);
  tx.wrapS = tx.wrapT = T.RepeatWrapping;
  tx.repeat.set(w / 5, d / 5);
  tx.colorSpace = T.SRGBColorSpace;
  tx.anisotropy = 4;
  const floor = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: tx }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const P = [],
    steel = 0x5b6b7a,
    dark = 0x2a343f,
    pale = 0xc9d6e0;
  const wall = (x, z, ry, len, h) => {
    const c = Math.cos(ry),
      q = Math.sin(ry);
    P.push([box(len, h, 0.8), steel, x, h / 2, z, 0, ry]);
    P.push([box(len, 0.25, 1), pale, x, h, z, 0, ry]);
    if (h > 2)
      for (let i = -len / 2 + 1.5; i < len / 2; i += 3)
        P.push([box(0.35, h, 0.3), dark, x + c * i + q * 0.5, h / 2, z - q * i + c * 0.5, 0, ry]);
  };
  wall(0, -d / 2 - 0.4, 0, w + 1.6, 3.4);
  wall(-w / 2 - 0.4, 0, Math.PI / 2, d, 0.5);
  wall(w / 2 + 0.4, 0, -Math.PI / 2, d, 0.5);
  /* only the far wall is tall, so nothing hides the hero */ wall(0, d / 2 + 0.4, 0, w + 1.6, 0.5);
  for (const [x, z] of pillars) {
    P.push([cyl(pillarR, pillarR * 1.12, 1.25, 8), steel, x, 0.62, z]);
    P.push([cyl(pillarR * 0.8, pillarR, 0.18, 8), pale, x, 1.32, z]);
    P.push([cyl(pillarR * 1.2, pillarR * 1.25, 0.16, 8), dark, x, 0.08, z]);
  }
  scene.add(new T.Mesh(shape(P), lit));
  const L = [];
  for (const [x, z] of doors())
    if (Math.abs(z) > d / 2 - 1.5) {
      if (z < 0) {
        L.push([box(3, 2.6, 0.1), 0x140c0c, x, 1.3, -d / 2 + 0.06]);
        L.push([box(3.3, 0.14, 0.2), 0xff6a3c, x, 2.7, -d / 2 + 0.1]);
      } else L.push([box(3.2, 0.1, 0.2), 0xff6a3c, x, 0.56, d / 2 + 0.1]);
    } else {
      const k = Math.sign(x);
      L.push([box(0.2, 0.1, 3.2), 0xff6a3c, k * (w / 2 + 0.1), 0.56, z]);
    }
  for (const [x, z] of pillars) L.push([cyl(pillarR * 0.5, pillarR * 0.5, 0.06, 8), 0xe9f4ff, x, 1.43, z]);
  scene.add(new T.Mesh(shape(L), new T.MeshBasicMaterial({ vertexColors: true })));
}
function doors() {
  const { w, d } = DATA.room;
  return [
    [-9, -d / 2 + 1],
    [9, -d / 2 + 1],
    [w / 2 - 1, 0],
    [-w / 2 + 1, 0],
    [0, d / 2 - 1],
  ];
}

export { doors };
