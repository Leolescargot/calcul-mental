/* Tests du parcours Papa : 10 000 tirages par famille de calculs.
   Les bornes ci-dessous sont recopiées du cahier des charges, pas du code testé. */
import { test, verifier, egal, rngGraine, lancer } from "./outils-test.js";
import { PARCOURS, genererQuestion, estJuste, tirerParChiffres, niveauxDe } from "../js/questions.js";

const TIRAGES = 10000;
const MOINS = "\u2212", FOIS = "\u00d7", DIVISE = "\u00f7";
const CONSIGNE = "Donne seulement le quotient.";

const SPEC = {
  chaine: { termesMin: 3, termesMax: 4, min: 1, max: 999, resultatMin: -2996, resultatMax: 3996 },
  multiplication: { min: 2, max: 99 },
  division: { diviseurMin: 2, diviseurMax: 99, dividendeMax: 999 },
  carre: { min: 1, max: 25 },
  cube: { min: 1, max: 12 },
  reponseMin: -2996,
  reponseMax: 9801,
  chiffresMax: 4
};
const FAMILLES = ["chaine", "multiplication", "division", "puissance"];

const dans = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const chiffres = (n) => String(n).length;
const config = (ops) => ({ parcours: "papa", niveau: 3, operations: ops });

/* Vérifie une question de Papa ; renvoie un message d'erreur ou null. */
function erreurPapa(q) {
  if (q.parcours !== "papa" || q.niveau !== 3) return "parcours ou niveau inattendu";
  if (q.propositions !== null) return "Papa répond au pavé : pas de propositions";
  if (!dans(q.reponse, SPEC.reponseMin, SPEC.reponseMax)) return "réponse hors de [−2 996, 9 801] : " + q.reponse;
  if (chiffres(Math.abs(q.reponse)) > SPEC.chiffresMax) return "réponse de plus de 4 chiffres";
  const t = q.termes;
  switch (q.variante) {
    case "chaine": {
      const s = SPEC.chaine;
      if (t.length < s.termesMin || t.length > s.termesMax) return "nombre de termes : " + t.length;
      if (!t.every((n) => dans(n, s.min, s.max))) return "nombre hors de [1, 999]";
      if (q.signes.length !== t.length - 1 || !q.signes.every((x) => x === "+" || x === "-")) return "signes incorrects";
      let attendu = t[0], texte = String(t[0]);
      for (let i = 1; i < t.length; i++) {
        attendu = q.signes[i - 1] === "+" ? attendu + t[i] : attendu - t[i]; // de gauche à droite
        texte += (q.signes[i - 1] === "+" ? " + " : " " + MOINS + " ") + t[i];
      }
      if (q.reponse !== attendu) return "résultat faux (attendu " + attendu + ")";
      if (q.texte !== texte) return "écriture incorrecte";
      if (!dans(q.reponse, s.resultatMin, s.resultatMax)) return "résultat hors de [−2 996, 3 996]";
      if (q.consigne !== null) return "consigne inattendue";
      return null;
    }
    case "multiplication":
      if (!dans(t[0], SPEC.multiplication.min, SPEC.multiplication.max) || !dans(t[1], SPEC.multiplication.min, SPEC.multiplication.max)) return "facteur hors de [2, 99]";
      if (q.reponse !== t[0] * t[1]) return "produit faux";
      if (q.texte !== t[0] + " " + FOIS + " " + t[1]) return "écriture incorrecte";
      return null;
    case "division": {
      const [dividende, diviseur] = t;
      if (!dans(diviseur, SPEC.division.diviseurMin, SPEC.division.diviseurMax)) return "diviseur hors de [2, 99]";
      if (!dans(dividende, diviseur, SPEC.division.dividendeMax)) return "dividende hors de [diviseur, 999]";
      const quotient = Math.floor(dividende / diviseur);
      if (quotient < 1) return "quotient inférieur à 1";
      if (q.reponse !== quotient) return "la réponse attendue n'est pas le quotient";
      if (q.reste !== dividende - quotient * diviseur) return "reste incohérent";
      if (q.consigne !== CONSIGNE) return "consigne « quotient » absente";
      if (q.texte !== dividende + " " + DIVISE + " " + diviseur) return "écriture incorrecte";
      return null;
    }
    case "carre":
      if (!dans(t[0], SPEC.carre.min, SPEC.carre.max)) return "carré hors de [1, 25]";
      if (q.reponse !== t[0] * t[0]) return "carré faux";
      if (q.texte !== t[0] + "\u00b2") return "écriture incorrecte";
      return null;
    case "cube":
      if (!dans(t[0], SPEC.cube.min, SPEC.cube.max)) return "cube hors de [1, 12]";
      if (q.reponse !== t[0] * t[0] * t[0]) return "cube faux";
      if (q.texte !== t[0] + "\u00b3") return "écriture incorrecte";
      return null;
  }
  return "variante inconnue : " + q.variante;
}

/* Tire TIRAGES questions d'une famille en vérifiant chacune ; renvoie la liste. */
function tirer(ops, graine) {
  const rng = rngGraine(graine);
  const liste = [];
  let prec = null;
  for (let i = 0; i < TIRAGES; i++) {
    const q = genererQuestion(config(ops), prec, rng);
    const e = erreurPapa(q);
    if (e) throw new Error(e + " → " + q.texte + " = " + q.reponse);
    verifier(estJuste(q, q.reponse) && !estJuste(q, q.reponse + 1), "estJuste incohérent → " + q.texte);
    if (prec) {
      verifier(q.cle !== prec.cle, "même question deux fois de suite : " + q.texte);
      if (q.variante === "multiplication" && prec.variante === "multiplication") {
        verifier(!(q.termes[0] === prec.termes[1] && q.termes[1] === prec.termes[0]), "87 × 96 puis 96 × 87 : " + q.texte);
      }
    }
    liste.push(q);
    prec = q;
  }
  return liste;
}

function proportion(liste, condition) {
  return liste.filter(condition).length / liste.length;
}

function environ(valeur, cible, ecart, message) {
  verifier(Math.abs(valeur - cible) < ecart, message + " : " + (100 * valeur).toFixed(1) + " % au lieu d'environ " + (100 * cible).toFixed(0) + " %");
}

test("Papa : un seul niveau (3, « Niveau Ganon »), 4 familles", () => {
  egal(niveauxDe("papa").join(","), "3", "niveaux");
  egal(PARCOURS.papa.niveaux[3], "Niveau Ganon", "nom du niveau");
  egal(PARCOURS.papa.operations.map((o) => o.id).join(","), FAMILLES.join(","), "familles");
  for (const n of [1, 2]) {
    let refuse = false;
    try { genererQuestion({ parcours: "papa", niveau: n, operations: FAMILLES }); } catch (e) { refuse = true; }
    verifier(refuse, "Papa niveau " + n + " accepté à tort");
  }
});

test("Tirage par nombre de chiffres : même chance pour chaque longueur", () => {
  const rng = rngGraine(5);
  const compte = { 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < 30000; i++) {
    const n = tirerParChiffres(rng, 1, 999);
    verifier(dans(n, 1, 999), "hors bornes : " + n);
    compte[chiffres(n)]++;
  }
  for (const k of [1, 2, 3]) environ(compte[k] / 30000, 1 / 3, 0.02, k + " chiffre(s)");
  for (let i = 0; i < 5000; i++) {
    const n = tirerParChiffres(rng, 57, 999);
    verifier(dans(n, 57, 999), "57 à 999 : " + n);
  }
  egal(tirerParChiffres(() => 0, 2, 99), 2, "plus petite valeur");
  egal(tirerParChiffres(() => 0.999999, 2, 99), 99, "plus grande valeur");
});

test("Chaînes : " + TIRAGES + " tirages", () => {
  const l = tirer(["chaine"], 11);
  environ(proportion(l, (q) => q.termes.length === 3), 0.5, 0.03, "chaînes de 3 nombres");
  const signes = l.flatMap((q) => q.signes);
  environ(signes.filter((s) => s === "+").length / signes.length, 0.5, 0.02, "signes +");
  verifier(l.some((q) => q.signes.includes("+") && q.signes.includes("-")), "+ et − jamais mélangés");
  const nombres = l.flatMap((q) => q.termes);
  for (const k of [1, 2, 3]) environ(nombres.filter((n) => chiffres(n) === k).length / nombres.length, 1 / 3, 0.02, "nombres à " + k + " chiffre(s)");
  verifier(l.some((q) => q.reponse < 0) && l.some((q) => q.reponse > 0), "résultats négatifs et positifs attendus");
});

test("Multiplications : " + TIRAGES + " tirages", () => {
  const l = tirer(["multiplication"], 12);
  const facteurs = l.flatMap((q) => q.termes);
  environ(facteurs.filter((n) => n < 10).length / facteurs.length, 0.5, 0.02, "facteurs à 1 chiffre");
  verifier(l.some((q) => q.termes[0] >= 10 && q.termes[1] >= 10), "aucun 2 chiffres × 2 chiffres");
});

test("Divisions : " + TIRAGES + " tirages", () => {
  const l = tirer(["division"], 13);
  verifier(l.some((q) => q.reste === 0) && l.some((q) => q.reste > 0), "restes nuls et non nuls attendus");
  environ(proportion(l, (q) => q.diviseur < 10), 0.5, 0.02, "diviseurs à 1 chiffre");
});

test("Carrés et cubes : " + TIRAGES + " tirages", () => {
  const l = tirer(["puissance"], 14);
  environ(proportion(l, (q) => q.variante === "carre"), 0.5, 0.03, "carrés");
  for (let n = 1; n <= 25; n++) verifier(l.some((q) => q.variante === "carre" && q.termes[0] === n), "carré de " + n + " jamais tiré");
  for (let n = 1; n <= 12; n++) verifier(l.some((q) => q.variante === "cube" && q.termes[0] === n), "cube de " + n + " jamais tiré");
});

test("Les 4 familles ont la même probabilité", () => {
  const l = tirer(FAMILLES, 15);
  for (const f of FAMILLES) environ(proportion(l, (q) => q.operation === f), 0.25, 0.025, f);
});

test("La génération se termine même avec un hasard dégénéré, extrêmes compris", () => {
  for (const valeur of [0, 0.5, 0.999999]) {
    for (const f of FAMILLES) {
      let prec = null;
      for (let i = 0; i < 3; i++) {
        const q = genererQuestion(config([f]), prec, () => valeur);
        const e = erreurPapa(q);
        if (e) throw new Error(f + " (hasard = " + valeur + ") : " + e);
        prec = q;
      }
    }
  }
  egal(genererQuestion(config(["multiplication"]), null, () => 0.999999).reponse, 9801, "99 × 99");
  egal(genererQuestion(config(["puissance"]), null, () => 0.999999).reponse, 1728, "12³");
});

lancer("Parcours Papa");
