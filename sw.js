/* الشبكة أولاً، ثم النسخة المحفوظة عند انقطاع الإنترنت */
const CACHE = "appwaha-v2";
const CORE = ["./", "index.html", "style.css", "app.js", "common.js", "i18n.js", "firebase.js", "apps.json", "icons/192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch:true })));
});
