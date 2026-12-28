/* ApolloQLabs service worker (build 0.9.0-202612281835).
   Caches the app shell so the home-screen app opens fast and pages already loaded still show offline.
   Rules:
   - Only same-origin GET requests inside this site are ever cached. Firebase, Google sign-in, TradingView and every
     other host go straight to the network and are never stored (the worker does not even answer them).
   - Never cached even on this site: anything with an Authorization header, /__/auth paths, videos (members-only and
     large), and requests the page marks no-store.
   - Navigation requests, including the app page (index.html), are network-first: the worker fetches a fresh copy
     and stores it, and uses the cached copy only as the offline fallback. A new deploy ships a new worker (new
     build id), which stores the new page and its files when it installs. Hashed lazy files are cache-first
     (their names change with every build); the files every visit loads are stored when the worker installs.
   - Every build gets its own cache name (aq-shell-<build>); older caches are deleted when this worker activates. */
'use strict';
var BUILD = '0.9.0-202612281835';
var CACHE = 'aq-shell-' + BUILD;
var SHELL = ['./', './growth-flags.js?v=' + BUILD, './mobile2.css?v=' + BUILD, './mobile2.js?v=' + BUILD, './practice2.css?v=' + BUILD, './practice2.js?v=' + BUILD, './games/arcade3d.html?v=' + BUILD, './games/tycoon.html?v=' + BUILD, './manifest.webmanifest?v=' + BUILD, './icon-192.png?v=' + BUILD, './icon-512.png?v=' + BUILD, './apple-touch-icon.png?v=' + BUILD, './favicon.ico?v=' + BUILD, './fonts/roboto-var-latin.woff2', './arcade/arcade-app.css?v=' + BUILD, './arcade/arcade-app.js?v=' + BUILD, './arcade/theta-td.js?v=' + BUILD, './arcade/debtris.js?v=' + BUILD, './arcade/candle-runner.js?v=' + BUILD, './arcade/risk-map.js?v=' + BUILD, './arcade/risk-engine.js?v=' + BUILD, './arcade/risk-render.js?v=' + BUILD, './arcade/risk-game.js?v=' + BUILD, './arcade/assets/risk-world-terrain.webp?v=' + BUILD, './brand/png/emblem-header-96.png?v=' + BUILD, './arcade/assets/joey.webp', './arcade/assets/joey-jupiter.webp', './arcade/assets/jupiter.webp', './brand/store/nft-genesis-001.webp'];
var PRE = ["./lazy/data.a557d001353b.js", "./lazy/app.ff8fcc0131f6.js", "./lazy/charts.c1c4cb62d743.js", "./lazy/symbols.e32f0a3b545d.js", "./lazy/investors.5e8d4a82dfa1.js"];                                   // this build's hashed files that every visit loads
var SECF = /\/sec-filings\.json$/;
var DATA = /\/(watch-videos|news|markets-strip|calendar|sectors|flow|dividends|vix|daily-report|expected-moves)\.json$/;
var NEVER = /\/(videos|track-record)\/|\/__\/(auth|firebase)\//;
var SCOPE = self.registration ? self.registration.scope : self.location.href.replace(/sw\.js.*$/, '');

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); })
      .concat(PRE.map(function (u) { return c.add(new Request(u)).catch(function () {}); })));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('aq-shell-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('message', function (e) { if (e.data === 'aq-sw-build') e.source && e.source.postMessage({ type: 'aq-sw-build', build: BUILD, cache: CACHE }); });

function cacheable(req) {
  if (req.method !== 'GET') return false;
  var u; try { u = new URL(req.url); } catch (_) { return false; }
  if (u.origin !== self.location.origin) return false;          // Firebase, auth, TradingView, data APIs: never touched
  if (req.url.indexOf(SCOPE) !== 0) return false;                // only this site's folder
  if (NEVER.test(u.pathname)) return false;
  if (req.headers.has('authorization') || req.headers.has('range')) return false;
  if (req.cache === 'no-store') return false;
  return true;
}
function put(req, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return res;
  var cc = res.headers.get('cache-control') || ''; if (/no-store|private/i.test(cc)) return res;
  var copy = res.clone(); caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () {});
  return res;
}
function networkFirst(req, fallbackKey) {
  return fetch(req.mode === 'navigate' ? new Request(req, { cache: 'reload' }) : req).then(function (res) { return put(fallbackKey || req, res); }).catch(function () {
    return caches.open(CACHE).then(function (c) { return c.match(fallbackKey || req, { ignoreSearch: !!fallbackKey }); }).then(function (hit) { return hit || Response.error(); });
  });
}
function staleWhileRevalidate(req, key) {
  return caches.open(CACHE).then(function (c) {
    return c.match(key).then(function (hit) {
      var net = fetch(req).then(function (res) { return put(key, res); });
      if (!hit) return net.catch(function () { return Response.error(); });
      net.catch(function () {});
      return hit;
    });
  });
}
function cacheFirst(req) {
  return caches.open(CACHE).then(function (c) { return c.match(req); }).then(function (hit) { return hit || fetch(req).then(function (res) { return put(req, res); }); });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (!cacheable(req)) return;                                   // not answered: the browser handles it as if there were no worker
  var path = new URL(req.url).pathname;
  if (req.mode === 'navigate') {
    var root = new URL(SCOPE).pathname, isApp = path === root || path === root + 'index.html';
    e.respondWith(isApp ? networkFirst(req, new Request(SCOPE)) : networkFirst(req)); return; // network-first: new build visible immediately, cache is offline fallback   // the app page is stored once, under the site root
  }
  if (/\/lazy\/[a-z]+\.[0-9a-f]{12}\.js$/.test(path)) { e.respondWith(cacheFirst(req)); return; }
  if (SECF.test(path) && new URL(req.url).searchParams.get('v') === BUILD) { e.respondWith(cacheFirst(req)); return; }   // filings file, keyed by build
  if (DATA.test(path) || /\.(png|ico|webmanifest)$/.test(path)) { e.respondWith(networkFirst(req)); return; }
});

/* Device notification click (NB-109): bring an open ApolloQLabs window forward and hand it the alert id, or open the app
   with the alert id in the address (?aqAlert=...), which the page reads once on load. */
self.addEventListener('notificationclick', function (e) {
  var key = '';
  try { key = String((e.notification.data && e.notification.data.aqAlert) || '').replace(/[^\w.:-]/g, '').slice(0, 160); } catch (_) {}
  try { e.notification.close(); } catch (_) {}
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    var mine = list.filter(function (c) { try { return c.url.indexOf(SCOPE) === 0; } catch (_) { return false; } });
    var c = mine.filter(function (x) { return x.focused; })[0] || mine.filter(function (x) { return x.visibilityState === 'visible'; })[0] || mine[0];
    if (c) {
      var send = function (fc) { try { (fc || c).postMessage({ type: 'aq-alert-click', key: key }); } catch (_) {} return fc || c; };
      try { return Promise.resolve(c.focus ? c.focus() : c).then(send, function () { return send(c); }); } catch (_) { return send(c); }
    }
    var url = new URL(SCOPE); url.searchParams.set('aqAlert', key);
    return self.clients.openWindow ? self.clients.openWindow(url.href) : null;
  }));
});
