// Photographs the floor tiles from straight above, so the game's floor costs two triangles.
// See tools/README.md. Needs Playwright with Chromium, and a web server on the folder that holds node_modules and the originals.
import { chromium } from 'playwright';
import sharp from 'sharp';

const [URL_, OUT] = process.argv.slice(2);
if (!OUT) throw new Error('Use: node bake-floor.mjs <http address of the originals> <assets/models>');
const b = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const p = await b.newPage();
p.on('pageerror', (e) => console.error(e));
await p.goto(URL_ + '/package.json');
await p.setContent(
  `<script type="importmap">{"imports":{"three":"${URL_}/node_modules/three/build/three.module.js"}}</script>`,
);
const png = await p.evaluate(async (base) => {
  const s = document.createElement('script');
  s.type = 'module';
  s.textContent = `import * as T from 'three';import {GLTFLoader} from '${base}/node_modules/three/examples/jsm/loaders/GLTFLoader.js';window.T=T;window.G=GLTFLoader;`;
  document.head.append(s);
  while (!window.G) await new Promise((r) => setTimeout(r, 50));
  const T = window.T,
    L = new window.G(),
    N = 4, // tiles along each edge of the picture; each is 2 m
    COL = {
      Main: 0x6f7b87,
      DarkGrey: 0x55616d,
      Accent: 0x485664,
      DarkAccent: 0x36424e,
      Black: 0x222a33,
      Light: 0x9fb4c6,
    };
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffffff, 0x8899aa, 2.2));
  const sun = new T.DirectionalLight(0xffffff, 2);
  sun.position.set(-3, 5, -4);
  scene.add(sun);
  const base2 = await L.loadAsync(base + '/src/modular_sci_fi/FloorTile_Basic.glb'),
    vent = await L.loadAsync(base + '/src/modular_sci_fi/FloorTile_Basic2.glb'),
    plain = await L.loadAsync(base + '/src/modular_sci_fi/FloorTile_Empty.glb');
  const plan = ['bbpb', 'pbbv', 'bvbb', 'bbpb'];
  for (let z = -1; z <= N; z++)
    for (let x = -1; x <= N; x++) {
      const k = plan[(z + N) % N][(x + N) % N],
        o = { b: base2, v: vent, p: plain }[k].scene.clone(),
        box = new T.Box3().setFromObject(o),
        c = box.getCenter(new T.Vector3()),
        holder = new T.Group();
      o.position.sub(new T.Vector3(c.x, box.max.y, c.z));
      holder.add(o);
      holder.position.set(x * 2 + 1, 0, z * 2 + 1);
      holder.rotation.y = (((x + z * 3 + 8) % 4) * Math.PI) / 2;
      o.traverse((m) => {
        if (m.isMesh) m.material = new T.MeshLambertMaterial({ color: COL[m.material.name] ?? 0x6f7b87 });
      });
      scene.add(holder);
    }
  const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  R.setSize(2048, 2048);
  const cam = new T.OrthographicCamera(0, N * 2, 0, -N * 2, 0.1, 50);
  cam.position.set(0, 20, 0);
  cam.rotation.x = -Math.PI / 2;
  R.render(scene, cam);
  return R.domElement.toDataURL('image/png');
}, URL_);
await b.close();
await sharp(Buffer.from(png.split(',')[1], 'base64'))
  .resize(1024)
  .webp({ quality: 82 })
  .toFile(OUT + '/floor.webp');
