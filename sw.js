// Oflayn iş üçün: tətbiq faylları keşdə saxlanılır.
// Faylları dəyişəndə həm buradakı VERSION-u, həm də index.html-dəki "?v=" nömrəsini artırın
// ki, bütün cihazlar eyni anda yeni versiyanı yükləsin (köhnə və yeni fayllar qarışmasın).
const VERSION = 'chefnuran-v11';
const FILES = [
  './', 'index.html', 'css/style.css', 'js/menu.js', 'js/xlsx.js', 'js/sync.js', 'js/app.js', 'manifest.webmanifest',
  'img/icon.svg', 'img/icon-192.png', 'img/icon-512.png',
  'img/basdirma-toyuq.jpg', 'img/toyuq-doner-corek.jpg', 'img/toyuq-doner-lavas.jpg', 'img/saurma-lavas.jpg',
  'img/saurma-corek.jpg', 'img/porsiya-doner.jpg', 'img/plovustu-doner.jpg', 'img/nagets-fri.jpg',
  'img/kartof-fri.jpg', 'img/merci-supu.jpg', 'img/toyuq-supu.jpg',
  'img/kombo-doner-merci.jpg', 'img/kombo-mektebli.jpg', 'img/kombo-basdirma-3.jpg', 'img/kombo-lavas-3.jpg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Əvvəl şəbəkə (həmişə serverdən yoxla — telefonun köhnə nüsxəsini götürmə),
// internet yoxdursa keşdən.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
