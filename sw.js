/* 離線用：第一次打開就把整個 App 存進手機，之後沒網路也能開。
   發新版時改 VERSION（跟頁面上的 ?v= 同一個戳記），手機下次打開會出現「有新版本了。更新」。 */
var VERSION = "202612010920";
var CACHE = "wt-" + VERSION;
var PAGES = ["today", "record", "history", "day", "exercises", "backup", "coach", "coach-record", "coach-detail", "week", "week-day"];
var FILES = ["./", "index.html", "app.css", "app.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"]
  .concat(PAGES.map(function (p) { return p + ".html"; }), PAGES.map(function (p) { return p + ".js"; }));

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); }));
  }));
});

// 舊版的快取清掉
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("wt-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// 使用者按「更新」才換新版，不會在記錄到一半時突然換掉
self.addEventListener("message", function (e) { if (e.data === "skipWaiting") self.skipWaiting(); });

// 先拿手機裡的；?id=、?v= 這類參數不影響找哪個檔。手機裡沒有才上網拿
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).catch(function () {
        if (req.mode === "navigate") return c.match("today.html");
        return Response.error();
      });
    });
  }));
});
