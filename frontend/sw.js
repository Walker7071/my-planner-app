/* Keeps the pages of the program on the phone. The build puts the version and the list of files in (vite.config.js); the data is kept by src/lib/phone.js. */
const CACHE = 'planner-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  // Past the cache of the browser, so that the files belong together.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { method, mode, url } = event.request;
  const { origin, pathname } = new URL(url);
  if (method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api/')) return;
  // Every address of the planner is the same page.
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(mode === 'navigate' ? '/' : pathname)).then((kept) => kept ?? fetch(event.request)));
});
