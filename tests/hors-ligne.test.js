/* Tests du fonctionnement hors ligne : le service worker met-il en cache tout ce dont l'app a besoin ?
   (lecture des fichiers avec readFile, fourni par le moteur JavaScript de macOS) */
import { test, verifier, egal, lancer } from "./outils-test.js";

const lireTexte = (chemin) => readFile(chemin);
function existe(chemin) {
  try { readFile(chemin, "binary"); return true; } catch (e) { return false; }
}

const sw = lireTexte("sw.js");
const html = lireTexte("index.html");
const manifeste = JSON.parse(lireTexte("manifest.webmanifest"));
const listeSw = JSON.parse("[" + sw.split("const FICHIERS = [")[1].split("];")[0].replace(/,\s*$/, "") + "]");
const enCache = new Set(listeSw.map((f) => f.replace(/^\.\//, "")));

/* Modules JavaScript atteints depuis index.html, en suivant les import. */
function modulesUtilises() {
  const vus = new Set();
  const aVoir = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  while (aVoir.length) {
    const f = aVoir.pop();
    if (vus.has(f)) continue;
    vus.add(f);
    const dossier = f.includes("/") ? f.slice(0, f.lastIndexOf("/") + 1) : "";
    for (const m of lireTexte(f).matchAll(/\bfrom\s+"(\.\/[^"]+)"/g)) aVoir.push(dossier + m[1].slice(2));
  }
  return [...vus];
}

test("Tous les fichiers chargés par la page sont mis en cache", () => {
  verifier(enCache.has(""), "la racine ./ doit être en cache");
  const references = [...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map((m) => m[1]);
  for (const f of references.concat(modulesUtilises())) verifier(enCache.has(f), f + " absent du cache");
  for (const i of manifeste.icons) verifier(enCache.has(i.src), i.src + " (manifeste) absent du cache");
});

test("Chaque fichier mis en cache existe", () => {
  for (const f of enCache) if (f !== "") verifier(existe(f), f + " introuvable");
});

test("Chemins relatifs partout (site servi dans un sous-dossier)", () => {
  for (const f of listeSw) verifier(f.startsWith("./"), f + " devrait commencer par ./");
  const absolus = [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1]);
  egal(absolus.length, 0, "chemins absolus dans index.html : " + absolus.join(", "));
  egal(manifeste.start_url, "./", "start_url");
  egal(manifeste.scope, "./", "scope");
});

test("Aucune ressource externe", () => {
  const textes = [html, lireTexte("styles.css"), sw].concat(modulesUtilises().map(lireTexte));
  for (const t of textes) verifier(!/https?:\/\//.test(t.replace(/<!--[\s\S]*?-->/g, "")), "adresse externe trouvée");
});

test("Manifeste et balises iOS", () => {
  egal(manifeste.name, "Calcul mental", "nom");
  egal(manifeste.display, "standalone", "display");
  const tailles = manifeste.icons.map((i) => i.sizes + "/" + i.purpose).sort().join(" ");
  egal(tailles, "192x192/any 512x512/any 512x512/maskable", "icônes");
  for (const balise of ['name="apple-mobile-web-app-capable" content="yes"', 'name="mobile-web-app-capable" content="yes"',
    'name="apple-mobile-web-app-title" content="Calcul mental"', 'rel="apple-touch-icon" sizes="180x180"', 'rel="manifest"']) {
    verifier(html.includes(balise), "balise manquante : " + balise);
  }
});

test("Le nom du cache contient un numéro de version", () => {
  verifier(/const VERSION = \d+;/.test(sw), "VERSION numérique introuvable dans sw.js");
  verifier(sw.includes("const CACHE = PREFIXE + VERSION;"), "nom du cache sans version");
});

test("Les icônes sont de vrais PNG aux bonnes dimensions", () => {
  for (const [f, taille] of [["icons/apple-touch-icon.png", 180], ["icons/icon-192.png", 192], ["icons/icon-512.png", 512], ["icons/icon-maskable-512.png", 512]]) {
    const o = readFile(f, "binary");
    egal([o[1], o[2], o[3]].map((c) => String.fromCharCode(c)).join(""), "PNG", f + " signature");
    const largeur = (o[16] << 24) | (o[17] << 16) | (o[18] << 8) | o[19];
    const hauteur = (o[20] << 24) | (o[21] << 16) | (o[22] << 8) | o[23];
    egal(largeur + "x" + hauteur, taille + "x" + taille, f + " dimensions");
  }
});

lancer("Fonctionnement hors ligne");
