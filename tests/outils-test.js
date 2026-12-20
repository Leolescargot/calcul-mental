/* Petit outil de test sans dépendance, pour le moteur JavaScript intégré à macOS
   (JavaScriptCore, commande `jsc`). Lancer les tests : ./tests/lancer-tests.sh */

const afficher = typeof print === "function" ? print : (s) => console.log(s);
const tests = [];

export function test(nom, fn) {
  tests.push({ nom, fn });
}

export function verifier(condition, message) {
  if (!condition) throw new Error(message);
}

export function egal(obtenu, attendu, message) {
  if (obtenu !== attendu) throw new Error(message + " (obtenu : " + obtenu + ", attendu : " + attendu + ")");
}

/* Générateur pseudo-aléatoire reproductible (mulberry32). */
export function rngGraine(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lancer(titre) {
  afficher("\n" + titre);
  let echecs = 0;
  for (const t of tests) {
    try {
      t.fn();
      afficher("  ok    " + t.nom);
    } catch (e) {
      echecs++;
      afficher("  ÉCHEC " + t.nom + "\n        " + e.message);
    }
  }
  afficher("\n" + (tests.length - echecs) + " réussi(s), " + echecs + " échec(s) sur " + tests.length + " test(s).");
  // Une exception non rattrapée donne un code de sortie non nul.
  if (echecs > 0) throw new Error(echecs + " test(s) en échec");
}
