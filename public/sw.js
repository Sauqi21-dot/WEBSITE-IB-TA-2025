const CACHE_VERSION = "v2";
const STATIC_CACHE = `ib-2025-static-${CACHE_VERSION}`;
const PAGES_CACHE = `ib-2025-pages-${CACHE_VERSION}`;
const VALID_CACHES = [STATIC_CACHE, PAGES_CACHE];

const STATIC_ASSETS = [
  "/",
  "/jadwal",
  "/mahasiswa",
  "/galeri",
  "/ulang-tahun",
  "/manifest.json",
];

const NO_CACHE_PATHS = ["/api/", "/login", "/profil", "/ganti-password", "/admin"];

function shouldBypassCache(url) {
  if (url.hostname === "supabase.co" || url.hostname.endsWith(".supabase.co")) {
    return true;
  }
  if (url.origin !== self.location.origin) {
    return true;
  }
  return NO_CACHE_PATHS.some(
    (prefix) => url.pathname === prefix || url.pathname.startsWith(prefix)
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGES_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn("SW precache failed for some assets:", err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (!VALID_CACHES.includes(key)) {
              return caches.delete(key);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return;
  }

  if (shouldBypassCache(url)) {
    return;
  }

  // Aset statis Next.js & aset publik statis: cache-first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/avatars/") ||
    url.pathname === "/manifest.json"
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) {
          return cached;
        }
        const networkResponse = await fetch(event.request);
        if (networkResponse && networkResponse.status === 200) {
          cache.put(event.request, networkResponse.clone());
        }
        return networkResponse;
      })
    );
    return;
  }

  // Halaman HTML publik: network-first (cache hanya cadangan offline)
  const acceptHeader = event.request.headers.get("accept") || "";
  if (event.request.mode === "navigate" || acceptHeader.includes("text/html")) {
    event.respondWith(
      caches.open(PAGES_CACHE).then(async (cache) => {
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === "basic") {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cached = await cache.match(event.request);
          if (cached) {
            return cached;
          }
          throw new Error("Jaringan offline dan halaman belum tersimpan di cache.");
        }
      })
    );
  }
});
