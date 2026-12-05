const cacheName = 'vaatsathi-shell-v3.0.8';
const shell = [
  '/', '/app.js', '/strings.js', '/style.css', '/mobility.css', '/mobility.mjs', '/network.mjs',
  '/station-data.mjs', '/favicon.ico', '/favicon.png', '/icon.svg', '/apple-touch-icon.png',
  '/icon-192.png', '/icon-512.png', '/practice-sign.png', '/metro-hub.css', '/metro-hub.mjs',
  '/vaatsarthi-wordmark-dark.webp', '/vaatsarthi-wordmark-light.webp',
  '/commute-core.mjs', '/metro.webmanifest'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    key.startsWith('vaatsathi-shell-') && key !== cacheName).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !shell.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) return response;
    return caches.match(url.pathname, { cacheName }).then(cached => cached || response);
  }).catch(async () => await caches.match(url.pathname, { cacheName }) || Response.error()));
});
