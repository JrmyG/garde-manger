// Service worker : garde toute l'app en cache pour l'ouvrir sans réseau.
// scripts/build-sw.mjs remplace les deux valeurs ci-dessous après chaque build.
const VERSION = '__VERSION__'
const FILES = ['__FILES__']

// Les autres apps du même compte GitHub Pages partagent ces caches :
// le préfixe évite de supprimer les leurs.
const CACHE_PREFIX = 'garde-manger-shell-'
const CACHE = CACHE_PREFIX + VERSION

self.addEventListener('install', (event) => {
  // cache: 'reload' contourne le cache HTTP : GitHub Pages garde les fichiers 10 minutes.
  // Si un seul fichier manque, l'installation échoue et l'ancienne version reste en place.
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }))
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
          .map((name) => caches.delete(name)),
      ),
    ),
  )
})

// Une nouvelle version attend l'accord de l'utilisateur (bandeau de l'app) avant de démarrer.
self.addEventListener('message', (event) => {
  if (event.data === 'activate-update') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  event.respondWith(respond(request))
})

async function respond(request) {
  const cache = await caches.open(CACHE)
  // Ouvrir l'app = une navigation : toujours la même page, la suite de l'adresse est après le #.
  const cached = await cache.match(request.mode === 'navigate' ? './' : request, {
    ignoreVary: true,
  })
  return cached ?? fetch(request)
}
