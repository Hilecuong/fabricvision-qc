// Only the public portfolio and its three static sample images are cached.
// Staff pages, APIs, QC records and camera frames never enter this cache.
const root = new URL(self.registration.scope);
const key = new URL("index.html", root).href;
const images = ["hole.jpg", "clean-thumb.jpg", "false-review-thumb.jpg"]
  .map(name => new URL("samples/" + name, root).href);
const name = "fabricvision-home-v1-" + root.pathname;

async function update(cache, url, mode) {
  const response = await fetch(url, {cache:mode, credentials:"omit"});
  const type = response.headers.get("content-type") || "";
  if (response.status === 200 && !response.redirected &&
      type.startsWith(url === key ? "text/html" : "image/jpeg")) {
    await cache.put(url, response.clone()).catch(()=>{});
  }
  return response;
}
self.addEventListener("install", event => {
  event.waitUntil(caches.open(name).then(cache =>
    Promise.all([key,...images].map(url => update(cache,url,"default")))));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("authorization") ||
      request.headers.has("range")) return;
  const url = new URL(request.url);
  const home = request.mode === "navigate" && url.origin === root.origin &&
    (url.pathname === root.pathname || url.pathname === new URL(key).pathname) &&
    ["","?lang=en","?lang=vi"].includes(url.search);
  if (!home && !images.includes(url.href)) return;
  const target = home ? key : url.href;
  const cache = caches.open(name);
  const hit = cache.then(store => store.match(target)).catch(()=>undefined);
  const fresh = cache.then(store => update(store,target,home?"no-cache":"default"));
  event.waitUntil(fresh.catch(()=>{}));
  event.respondWith(hit.then(saved =>
    saved && request.cache !== "reload" ? saved : fresh.catch(()=>saved || fetch(request))));
});
