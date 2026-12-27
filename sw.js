// Keeps a copy of the whole game on the device, so it runs with no connection.
// When any file changes, raise VERSION here and "build" in data/settings.json.
const VERSION = '0.10.0';
const PREFIX = 'vaultfall-files-'; // other games share this address, so only ever touch our own copies
const CACHE = PREFIX + VERSION;
const FILES = [
  './',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/models/bruiser.bin',
  'assets/models/floor.webp',
  'assets/models/hero-glow.webp',
  'assets/models/hero.bin',
  'assets/models/hero.webp',
  'assets/models/shooter.bin',
  'assets/models/swarmer.bin',
  'assets/models/vault.bin',
  'data/dialogue.json',
  'data/enemies.json',
  'data/hero.json',
  'data/jobs.json',
  'data/looks.json',
  'data/loot.json',
  'data/missions.json',
  'data/moods.json',
  'data/powers.json',
  'data/settings.json',
  'data/ship.json',
  'data/tuning.json',
  'index.html',
  'manifest.webmanifest',
  'src/boot.js',
  'src/combat/damage.js',
  'src/combat/effects.js',
  'src/combat/powers.js',
  'src/combat/starfire.js',
  'src/combat/strikes.js',
  'src/combat/targeting.js',
  'src/core/audio.js',
  'src/core/data.js',
  'src/core/draw.js',
  'src/core/flow.js',
  'src/core/fx.js',
  'src/core/gear.js',
  'src/core/input.js',
  'src/core/levels.js',
  'src/core/materials.js',
  'src/core/pack.js',
  'src/core/saves.js',
  'src/core/scene.js',
  'src/core/state.js',
  'src/core/step.js',
  'src/core/util.js',
  'src/entities/boss.js',
  'src/entities/bossmodel.js',
  'src/entities/crew.js',
  'src/entities/enemies.js',
  'src/entities/hero.js',
  'src/entities/models.js',
  'src/entities/pose.js',
  'src/entities/projectiles.js',
  'src/entities/robotpose.js',
  'src/main.js',
  'src/ui/gear.js',
  'src/ui/hud.js',
  'src/ui/loadout.js',
  'src/ui/perf.js',
  'src/ui/ship.js',
  'src/ui/talk.js',
  'src/ui/title.js',
  'src/ui/tuning.js',
  'src/world/build.js',
  'src/world/collision.js',
  'src/world/loot.js',
  'src/world/marks.js',
  'src/world/mission.js',
  'src/world/mood.js',
  'src/world/people.js',
  'src/world/plan.js',
  'src/world/room.js',
  'src/world/shapes.js',
  'src/world/ship.js',
  'src/world/shipmodel.js',
  'src/world/story.js',
  'src/world/waves.js',
  'style.css',
  'vendor/three-0.187.0.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('message', (e) => {
  if (e.data === 'use-new-version') self.skipWaiting();
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    caches
      .open(CACHE)
      .then((c) => c.match(e.request, { ignoreSearch: true }))
      .then((hit) => hit || fetch(e.request)),
  );
});
