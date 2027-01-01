// Keeps the app's own files on the phone so it opens offline.
// Tilawa keeps its listening files in its own cache; recitation audio is not stored.
const CACHE = "subcis-v37";
const FILES = ["./", "index.html", "style.css", "app.js", "quran.json", "surahs.json", "adhkar.json", "similar.json", "ruleidx.json", "manifest.webmanifest",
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

// ---- daily reminders (Periodic Background Sync, no server) ----
const RSTATE = "reminders-state";
const rRead = async (u) => { try { const r = await (await caches.open(RSTATE)).match(u); return r ? await r.json() : null; } catch { return null; } };
const rWrite = async (u, o) => { try { await (await caches.open(RSTATE)).put(u, new Response(JSON.stringify(o))); } catch {} };
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
async function remind() {
  const st = await rRead("./__reminders.json"); if (!st || !st.on) return;
  const now = new Date(), h = now.getHours(), dk = dayKey(now);
  const shown = (await rRead("./__shown.json")) || {};
  const lines = []; let hifz = false;
  if (st.kinds.hifz && h >= 5 && h < 22 && shown.hifz !== dk && st.doneDate !== dk) { lines.push(st.hifz); shown.hifz = dk; hifz = true; }
  if (st.kinds.morning && h >= 4 && h < 12 && shown.morning !== dk) { lines.push(st.morning); shown.morning = dk; }
  if (st.kinds.evening && h >= 15 && h < 23 && shown.evening !== dk) { lines.push(st.evening); shown.evening = dk; }
  const go = hifz ? "hifz" : "adhkar";
  if (!lines.length) return;
  await rWrite("./__shown.json", shown);
  await self.registration.showNotification(st.title || "Subcis", { body: lines.join("\n"), icon: "icon-192.png", badge: "icon-192.png", tag: "subcis-daily", data: { go } });
}
self.addEventListener("periodicsync", (e) => { if (e.tag === "subcis-remind") e.waitUntil(remind()); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const go = e.notification.data?.go || "hifz";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ("focus" in c) { c.postMessage({ go }); return c.focus(); } }
    return self.clients.openWindow("./?go=" + go);
  }));
});
