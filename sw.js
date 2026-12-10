// Oflayn iş üçün: tətbiq faylları keşdə saxlanılır.
// Faylları dəyişəndə VERSION-u artırın ki, cihazlar yeni versiyanı yükləsin.
const VERSION = 'chefnuran-v2';
const FILES = [
  './', 'index.html', 'css/style.css', 'js/menu.js', 'js/xlsx.js', 'js/app.js', 'manifest.webmanifest',
  'img/icon.svg', 'img/icon-192.png', 'img/icon-512.png',
  'img/basdirma-toyuq.jpg', 'img/toyuq-doner-corek.jpg', 'img/toyuq-doner-lavas.jpg', 'img/saurma-lavas.jpg',
  'img/saurma-corek.jpg', 'img/porsiya-doner.jpg', 'img/plovustu-doner.jpg', 'img/nagets-fri.jpg',
  'img/kartof-fri.jpg', 'img/merci-supu.jpg', 'img/toyuq-supu.jpg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Əvvəl şəbəkə (yeni versiya varsa onu götür), internet yoxdursa keşdən.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
