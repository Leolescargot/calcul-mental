/* Calcul mental : service worker.
   Met en cache tous les fichiers de l'app à l'installation, puis sert le cache en priorité.
   À CHAQUE MODIFICATION DE L'APP, AUGMENTEZ VERSION DE 1 : c'est ce qui déclenche la mise à jour. */
const VERSION = 4;
const PREFIXE = "calcul-mental-v";
const CACHE = PREFIXE + VERSION;

const FICHIERS = [
  "./",
  "./index.html",
  "./styles.css",
  "./manifest.webmanifest",
  "./js/app.js",
  "./js/mise-a-jour.js",
  "./js/partie.js",
  "./js/questions.js",
  "./js/scores.js",
  "./js/selection.js",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

/* Installation : tout télécharger d'un coup (en contournant le cache HTTP du navigateur).
   Si un seul fichier manque, l'installation échoue et l'ancienne version reste en place. */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" }))))
  );
  // Pas de skipWaiting ici : la page décide du bon moment (jamais pendant une partie).
});

/* Activation : supprimer les anciennes versions du cache. */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n.startsWith(PREFIXE) && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

/* La page demande d'activer la nouvelle version quand l'enfant est sur l'écran d'accueil. */
self.addEventListener("message", (event) => {
  if (event.data === "activer-nouvelle-version") self.skipWaiting();
});

/* Le cache d'abord, le réseau en secours. */
self.addEventListener("fetch", (event) => {
  const requete = event.request;
  if (requete.method !== "GET" || new URL(requete.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const enCache = requete.mode === "navigate"
        ? await cache.match("./")
        : await cache.match(requete, { ignoreSearch: true });
      return enCache || fetch(requete);
    })
  );
});
