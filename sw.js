// Keeps the app working without internet.
// App files: newest version when online, saved copy otherwise. Illustrations: saved once.
const APP = 'app-v1', IMG = 'img-v1';
let weak = 0; // until when the signal counts as weak
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'js/app.js', 'js/account.js', 'js/art.js', 'js/bossfight.js', 'js/bossworlds.js', 'js/config.js', 'js/cutscene.js', 'js/dev.js', 'js/intro.js', 'js/live3d.js', 'js/flesh.js', 'js/levels.js', 'js/tree.js', 'js/skilltree.js', 'img/live/man.bin', 'img/live/woman.bin', 'js/body.js', 'js/engine.js', 'js/exercises.js', 'js/sfx.js', 'js/store.js', 'js/week.js', 'js/families.js', 'js/tags.js', 'js/programs.js',
  ...['squatzilla', 'squatzilla-roar', 'rustking', 'rustking-roar', 'rustking-shade', 'benchkong', 'benchkong-roar', 'benchkong-shade', 'sergeant', 'sergeant-roar', 'sergeant-shade', 'reaper', 'reaper-roar', 'reaper-shade', 'nukem', 'nukem-roar', 'nukem-shade', 'barserker', 'barserker-roar', 'barserker-shade', 'regieleki', 'regieleki-roar', 'regieleki-shade', 'quagmire', 'quagmire-roar', 'quagmire-shade', 'bravo', 'bravo-roar', 'bravo-shade', 'strongbob', 'strongbob-roar', 'strongbob-shade', 'chunlegs', 'chunlegs-roar', 'chunlegs-shade', 'stretch', 'stretch-roar', 'stretch-shade', 'mewtwo', 'mewtwo-roar', 'mewtwo-shade', 'mewtwo-bar', 'floor', 'room0l', 'room0r', 'room1l', 'room1r', 'room2l', 'room2r', 'room3l', 'room3r'].map((n) => `img/boss/${n}.webp`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== APP && k !== IMG).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(IMG).then(async (c) => {
      const hit = await c.match(request.url);
      if (hit) return hit;
      const res = await fetch(request.url, { mode: 'cors' });
      if (res.ok) c.put(request.url, res.clone());
      return res;
    }));
  } else if (url.origin === location.origin && url.pathname.includes('/img/')) {
    // Pictures and 3D files: the saved copy at once, and a newer one behind for next time.
    e.respondWith((async () => {
      const c = await caches.open(APP), hit = await c.match(request, { ignoreSearch: true });
      const net = fetch(request).then(async (res) => { if (res.status === 200) await c.put(request, res.clone()); return res; });
      if (!hit) return net;
      e.waitUntil(net.catch(() => {})); return hit;
    })());
  } else if (url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(APP);
      const saved = () => c.match(request, { ignoreSearch: true }).then((r) => r || (request.mode === 'navigate' ? c.match('index.html') : undefined));
      const net = fetch(request, { cache: 'no-cache' }).then((res) => { if (res.ok) c.put(request, res.clone()); return res; });
      let came = false;
      net.then(() => { came = true; }, () => {}); // an error is handled below
      // Weak signal in the gym: after 1.5 seconds, use the saved copy, and for the next files do not wait again.
      const slow = new Promise((r) => setTimeout(r, Date.now() < weak ? 0 : 1500)).then(async () => { const hit = await saved(); if (hit && !came) weak = Date.now() + 15000; return hit; });
      try { return (await Promise.race([net, slow])) || (await net); } catch { return (await saved()) || Response.error(); }
    })());
  }
});
