/* Service Worker for Saad Hasan Ibrahim (grade3-study) PWA — cache v3 + collapse/uncollapse */
'use strict';

var CACHE_NAME = 'saad-hasan-study-pwa-v3';

var CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './css/print.css',
  './collapse-delegation.css',
  './collapse-delegation.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './data/registry.js',
  './data/moral.js',
  './data/pva.js',
  './data/hpe.js',
  './data/es.js',
  './data/maths.js',
  './data/amharic.js',
  './data/english.js',
  './data/spoken-english.js',
  './data/ict.js',
  './data/arabic.js',
  './js/storage-db.js',
  './js/auth.js',
  './js/quiz-engine.js',
  './js/media-center.js',
  './js/app.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(CORE_ASSETS.map(function (url) {
        return fetch(url, { cache: 'reload' }).then(function (response) {
          if (response && response.ok) return cache.put(url, response);
        }).catch(function () {});
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) {
          return caches.delete(k);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function isFreshFirst(request) {
  try {
    if (request.mode === 'navigate') return true;
    var url = new URL(request.url);
    var path = url.pathname;
    return /\/data\/[^/]+\.js$/.test(path) || /\/index\.html$/.test(path) || /\/manifest\.json$/.test(path);
  } catch (e) {
    return false;
  }
}

function handleFreshFirst(request) {
  return fetch(request, { cache: 'no-cache' }).then(function (response) {
    if (response && response.status === 200 && response.type === 'basic') {
      var clone = response.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        cache.put(request, clone);
      });
    }
    return response;
  }).catch(function () {
    return caches.match(request).then(function (cached) {
      if (cached) return cached;
      if (request.mode === 'navigate') return caches.match('./index.html');
      return new Response('', { status: 503, statusText: 'Offline' });
    });
  });
}

function handleCacheFirst(request) {
  return caches.match(request).then(function (cached) {
    if (cached) return cached;
    return fetch(request).then(function (response) {
      if (response && response.status === 200 && response.type === 'basic') {
        var clone = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(request, clone);
        });
      }
      return response;
    }).catch(function () {
      if (request.mode === 'navigate') return caches.match('./index.html');
      return new Response('', { status: 503, statusText: 'Offline' });
    });
  });
}

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var reqUrl = event.request.url || '';
  if (reqUrl.indexOf('http://') !== 0 && reqUrl.indexOf('https://') !== 0) return;

  if (isFreshFirst(event.request)) {
    event.respondWith(handleFreshFirst(event.request));
  } else {
    event.respondWith(handleCacheFirst(event.request));
  }
});
