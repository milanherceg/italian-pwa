const CACHE_VERSION = "parla-pwa-v1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const AUDIO_CACHE = `${CACHE_VERSION}-audio`;

const PRECACHE_URLS = [
  "/offline.html",
  "/favicon.svg",
  "/apple-touch-icon.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

const NAVIGATION_TIMEOUT_MS = 4500;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: "reload" }))
        )
      )
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/favicon.ico" ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com" ||
    /\.(?:woff2?|ttf|otf|svg|png|jpg|jpeg|webp|ico)$/i.test(url.pathname)
  );
}

function isTtsAudioAsset(url) {
  return (
    url.pathname.includes("/storage/v1/object/public/tts-audio/") ||
    url.pathname.includes("/storage/v1/object/sign/tts-audio/") ||
    url.pathname.endsWith(".mp3")
  );
}

function isUnsafeApiOrAuth(url) {
  if (url.pathname.startsWith("/api/")) return true;
  if (url.hostname.includes("supabase") && !isTtsAudioAsset(url)) return true;
  return false;
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }
  const networkResponse = await fetchPromise;
  if (networkResponse) return networkResponse;
  return new Response("", { status: 504, statusText: "Offline" });
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(PAGE_CACHE);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);

  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);

    const url = new URL(response.url || request.url);
    if (
      response.ok &&
      response.type === "basic" &&
      !url.pathname.startsWith("/login")
    ) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    clearTimeout(timeoutId);
    const cached = await cache.match(request);
    if (cached) return cached;

    const offlineFallback = await caches.match("/offline.html");
    if (offlineFallback) return offlineFallback;

    return new Response("Offline", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  if (isTtsAudioAsset(url)) {
    event.respondWith(cacheFirst(request, AUDIO_CACHE));
    return;
  }

  if (isUnsafeApiOrAuth(url)) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isStaticAsset(url)) {
    if (url.pathname === "/manifest.webmanifest") {
      event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
    } else {
      event.respondWith(cacheFirst(request, STATIC_CACHE));
    }
  }
});
