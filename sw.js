// Keeps the app's own files on the phone so it opens offline.
// Tilawa keeps its listening files in its own cache; recitation audio is not stored.
const CACHE = "subcis-v19";
const FILES = ["./", "index.html", "style.css", "app.js", "quran.json", "surahs.json", "adhkar.json", "similar.json", "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "fonts/amiri-quran-arabic.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("subcis-") && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // Network first, so updates arrive; the saved copy when offline.
  // Ask the server whether each file changed (never a stale copy from the browser's own cache).
  const req = e.request.mode === "navigate" ? e.request : new Request(e.request.url, { cache: "no-cache", credentials: "same-origin" });
  e.respondWith(fetch(req).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || caches.match("index.html"))));
});
