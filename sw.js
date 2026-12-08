// Service worker : tout Ishrak est gardé sur le téléphone pour lire sans connexion.
// Pense à changer VERSION à chaque mise en ligne d'une nouvelle version de l'app.
const VERSION = 'v3';
const SHELL = `ishrak-shell-${VERSION}`;
const DATA = 'ishrak-data-v2'; // le texte du Coran ne change pas : ce cache survit aux mises à jour

const SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/store.js',
  './js/icons.js',
  './fonts/fonts.css',
  './fonts/AmiriQuran-arabic-normal-400.woff2',
  './fonts/ScheherazadeNew-arabic-normal-400.woff2',
  './fonts/ScheherazadeNew-arabic-normal-700.woff2',
  './fonts/Fraunces-latin-normal-300-800.woff2',
  './fonts/Fraunces-latin-italic-300-800.woff2',
  './fonts/Fraunces-latin-ext-normal-300-800.woff2',
  './fonts/Fraunces-latin-ext-italic-300-800.woff2',
  './fonts/DMMono-latin-normal-400.woff2',
  './fonts/DMMono-latin-normal-500.woff2',
  './fonts/DMMono-latin-ext-normal-400.woff2',
  './fonts/DMMono-latin-ext-normal-500.woff2',
  './fonts/Caveat-latin-normal-400-700.woff2',
  './fonts/Caveat-latin-ext-normal-400-700.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

const DATA_FILES = ['./data/surahs.json'];
for (let n = 1; n <= 114; n++) DATA_FILES.push(`./data/s/${n}.json`);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    await shell.addAll(SHELL_FILES);
    // Les 114 sourates : on télécharge ce qui manque, sans bloquer l'installation.
    const data = await caches.open(DATA);
    await Promise.allSettled(DATA_FILES.map(async (url) => {
      if (!(await data.match(url))) await data.add(url);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== SHELL && k !== DATA).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res.ok) {
        const cache = await caches.open(url.pathname.includes('/data/') ? DATA : SHELL);
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      if (req.mode === 'navigate') return caches.match('./index.html');
      throw err;
    }
  })());
});
