/* Tests du générateur de questions : 10 000 tirages par combinaison (parcours, niveau, opération). */
import { test, verifier, egal, rngGraine, lancer } from "./outils-test.js";
import {
  PARCOURS, NIVEAUX, MOINS, FOIS, DIVISE, CONSIGNE_QUOTIENT, REPONSE_MAX,
  combinaisons, resultatMax, candidatsPlausibles, genererQuestion, estJuste
} from "../js/questions.js";

const TIRAGES = 10000;

/* Bornes recopiées du cahier des charges, indépendamment du code testé. */
const SPEC = {
  bidou: {
    facile: {
      addition: { min: 1, max: 19 },
      soustraction: { min: 1, max: 19 },
      multiplication: { tableMin: 2, tableMax: 4, multMin: 0, multMax: 10 },
      "double-moitie": { moitieMin: 2, moitieMax: 18, doubleMin: 1, doubleMax: 9 }
    },
    difficile: {
      addition: { min: 1, max: 49 },
      soustraction: { premierMin: 10, premierMax: 99 },
      multiplication: { tableMin: 2, tableMax: 6, multMin: 0, multMax: 10 },
      "double-moitie": { moitieMin: 2, moitieMax: 48, doubleMin: 1, doubleMax: 19 }
    }
  },
  loupinette: {
    facile: {
      "add-sous": { min: 1, max: 59 },
      multiplication: { tableMin: 2, tableMax: 10, multMin: 0, multMax: 10 },
      division: { diviseurMin: 2, diviseurMax: 10, quotientMin: 0, quotientMax: 10, avecReste: false },
      "double-moitie": { moitieMin: 2, moitieMax: 60, doubleMin: 1, doubleMax: 30 }
    },
    difficile: {
      "add-sous": { min: 1, max: 199 },
      multiplication: { tableMin: 2, tableMax: 15, multMin: 0, multMax: 10 },
      division: { diviseurMin: 2, diviseurMax: 15, quotientMin: 1, quotientMax: 9, avecReste: true },
      "double-moitie": { moitieMin: 20, moitieMax: 200, doubleMin: 10, doubleMax: 99 }
    }
  }
};

/* Plus grand résultat possible, calculé à la main. */
const MAX_ATTENDU = {
  bidou: { 1: { addition: 38, soustraction: 18, multiplication: 40, "double-moitie": 18 },
           2: { addition: 98, soustraction: 98, multiplication: 60, "double-moitie": 38 } },
  loupinette: { 1: { "add-sous": 118, multiplication: 100, division: 10, "double-moitie": 60 },
                2: { "add-sous": 398, multiplication: 150, division: 9, "double-moitie": 198 } }
};
MAX_ATTENDU.bidou[3] = MAX_ATTENDU.bidou[2];
MAX_ATTENDU.loupinette[3] = MAX_ATTENDU.loupinette[2];
// Papa (testé en détail dans papa.test.js) : 4 × 999, 99 × 99, 999 ÷ 2, 12³.
MAX_ATTENDU.papa = { 3: { chaine: 3996, multiplication: 9801, division: 499, puissance: 1728 } };

/* Les tests de ce fichier portent sur les parcours des enfants (Bidou et Loupinette). */
const ENFANTS = ["bidou", "loupinette"];
const combinaisonsEnfants = () => combinaisons().filter((c) => ENFANTS.includes(c.parcours));

function dans(x, min, max) {
  return Number.isInteger(x) && x >= min && x <= max;
}

function nomCombi(c) {
  return c.parcours + " / niveau " + c.niveau + " / " + c.operation;
}

/* Vérifie les bornes et l'exactitude d'une question ; renvoie un message d'erreur ou null. */
function erreurCalcul(q) {
  const b = SPEC[q.parcours][q.niveau === 1 ? "facile" : "difficile"][q.operation];
  const [a, c] = q.termes;
  switch (q.variante) {
    case "addition":
      if (!dans(a, b.min, b.max) || !dans(c, b.min, b.max)) return "terme hors bornes";
      if (q.reponse !== a + c) return "somme fausse";
      if (q.texte !== a + " + " + c) return "écriture incorrecte";
      return null;
    case "soustraction":
      if (a < c) return "le plus grand nombre n'est pas en premier";
      if (b.premierMax !== undefined) {
        if (!dans(a, b.premierMin, b.premierMax)) return "premier nombre hors bornes";
        if (!dans(c, 1, a)) return "second nombre hors bornes";
      } else if (!dans(a, b.min, b.max) || !dans(c, b.min, b.max)) return "terme hors bornes";
      if (q.reponse !== a - c || q.reponse < 0) return "différence fausse ou négative";
      if (q.texte !== a + " " + MOINS + " " + c) return "écriture incorrecte";
      return null;
    case "multiplication":
      if (!dans(q.table, b.tableMin, b.tableMax)) return "table hors bornes";
      if (!dans(q.multiplicateur, b.multMin, b.multMax)) return "multiplicateur hors bornes";
      if (!((a === q.table && c === q.multiplicateur) || (a === q.multiplicateur && c === q.table))) return "facteurs affichés incohérents";
      if (q.reponse !== a * c) return "produit faux";
      if (q.texte !== a + " " + FOIS + " " + c) return "écriture incorrecte";
      return null;
    case "double":
      if (!dans(a, b.doubleMin, b.doubleMax)) return "nombre hors bornes";
      if (q.reponse !== 2 * a) return "double faux";
      if (q.texte !== "Le double de " + a + " ?") return "écriture incorrecte";
      return null;
    case "moitie":
      if (!dans(a, b.moitieMin, b.moitieMax) || a % 2 !== 0) return "nombre hors bornes ou impair";
      if (q.reponse !== a / 2) return "moitié fausse";
      if (q.texte !== "La moitié de " + a + " ?") return "écriture incorrecte";
      return null;
    case "division":
      if (!dans(q.diviseur, b.diviseurMin, b.diviseurMax)) return "diviseur hors bornes";
      if (!dans(q.quotient, b.quotientMin, b.quotientMax)) return "quotient hors bornes";
      if (b.avecReste) {
        if (!dans(q.reste, 1, q.diviseur - 1)) return "reste nul ou trop grand";
        if (q.consigne !== CONSIGNE_QUOTIENT) return "consigne « quotient » absente";
      } else {
        if (q.reste !== 0) return "reste non nul";
        if (q.consigne !== null) return "consigne inattendue";
      }
      if (a !== q.diviseur * q.quotient + q.reste || c !== q.diviseur) return "dividende incohérent";
      if (q.reponse !== q.quotient || q.reponse !== Math.floor(a / c)) return "réponse différente du quotient";
      if (q.texte !== a + " " + DIVISE + " " + c) return "écriture incorrecte";
      return null;
  }
  return "variante inconnue : " + q.variante;
}

/* Vérifie les propositions ; renvoie un message d'erreur ou null. */
function erreurPropositions(q) {
  if (q.niveau === 3) return q.propositions === null ? null : "propositions inattendues au niveau 3";
  const p = q.propositions;
  const attendu = q.niveau === 1 ? 4 : 8;
  if (!Array.isArray(p) || p.length !== attendu) return "nombre de propositions ≠ " + attendu;
  if (new Set(p).size !== p.length) return "propositions en double : " + p.join(", ");
  for (const x of p) if (!Number.isInteger(x) || x < 0) return "proposition non entière ou négative : " + x;
  if (p.filter((x) => x === q.reponse).length !== 1) return "la bonne réponse n'apparaît pas exactement une fois";
  if (q.niveau === 1) {
    const max = resultatMax(q.parcours, q.niveau, q.operation);
    for (const x of p) if (x > max) return "fausse réponse " + x + " > résultat max " + max;
  } else {
    const plausibles = new Set(candidatsPlausibles(q));
    for (const x of p) {
      if (x === q.reponse || plausibles.has(x)) continue;
      if (Math.abs(x - q.reponse) > 50) return "fausse réponse " + x + " trop éloignée de " + q.reponse;
    }
  }
  return null;
}

test("Combinaisons et plus grands résultats conformes au cahier des charges", () => {
  egal(combinaisonsEnfants().length, 24, "nombre de combinaisons des enfants");
  egal(combinaisons().length, 28, "nombre de combinaisons avec les 4 familles de Papa");
  for (const c of combinaisons()) egal(resultatMax(c.parcours, c.niveau, c.operation), MAX_ATTENDU[c.parcours][c.niveau][c.operation], nomCombi(c));
});

for (const c of combinaisonsEnfants()) {
  test(nomCombi(c) + " : " + TIRAGES + " tirages", () => {
    const rng = rngGraine(1000 + c.niveau * 100 + c.operation.length + c.parcours.length);
    const config = { parcours: c.parcours, niveau: c.niveau, operations: [c.operation] };
    const max = resultatMax(c.parcours, c.niveau, c.operation);
    const positions = new Array(c.niveau === 1 ? 4 : 8).fill(0);
    const variantes = {};
    let ordreInverse = 0, multiplications = 0;
    let precedente = null;
    for (let i = 0; i < TIRAGES; i++) {
      const q = genererQuestion(config, precedente, rng);
      const e1 = erreurCalcul(q);
      if (e1) throw new Error(e1 + " → " + q.texte);
      verifier(dans(q.reponse, 0, Math.min(max, REPONSE_MAX)), "réponse hors de [0, " + max + "] → " + q.texte);
      verifier(String(q.reponse).length <= 3, "réponse de plus de 3 chiffres → " + q.texte);
      const e2 = erreurPropositions(q);
      if (e2) throw new Error(e2 + " → " + q.texte + " [" + q.propositions + "]");
      verifier(estJuste(q, q.reponse) && !estJuste(q, q.reponse + 1), "estJuste incohérent");
      if (precedente) verifier(q.cle !== precedente.cle, "même question deux fois de suite : " + q.texte);
      if (q.propositions) positions[q.propositions.indexOf(q.reponse)]++;
      variantes[q.variante] = (variantes[q.variante] || 0) + 1;
      // (Les carrés comme 4 × 4 ne permettent pas de voir l'ordre : on les ignore.)
      if (q.variante === "multiplication" && q.table !== q.multiplicateur) {
        multiplications++;
        if (q.termes[0] !== q.table) ordreInverse++;
      }
      precedente = q;
    }
    // La bonne réponse est placée au hasard : chaque place reçoit sa part (± 20 %).
    if (c.niveau !== 3) {
      const part = TIRAGES / positions.length;
      for (let k = 0; k < positions.length; k++) {
        verifier(Math.abs(positions[k] - part) < 0.2 * part, "place " + (k + 1) + " : " + positions[k] + " fois au lieu d'environ " + part);
      }
    }
    // Deux variantes à une chance sur deux (entre 47 % et 53 %).
    const noms = Object.keys(variantes);
    if (c.operation === "add-sous" || c.operation === "double-moitie") {
      egal(noms.length, 2, "nombre de variantes");
      for (const v of noms) verifier(Math.abs(variantes[v] / TIRAGES - 0.5) < 0.03, v + " : " + variantes[v] + " sur " + TIRAGES);
    }
    // Multiplications affichées dans les deux ordres (environ une fois sur deux).
    if (multiplications > 0) {
      verifier(Math.abs(ordreInverse / multiplications - 0.5) < 0.03, "ordre inversé " + ordreInverse + " fois sur " + multiplications);
    }
  });
}

test("« Tout en même temps » : chaque opération a la même probabilité", () => {
  const rng = rngGraine(42);
  for (const p of ENFANTS) {
    const ops = PARCOURS[p].operations.map((o) => o.id);
    for (const n of NIVEAUX) {
      const compte = {};
      let prec = null;
      for (let i = 0; i < TIRAGES; i++) {
        const q = genererQuestion({ parcours: p, niveau: n, operations: ops }, prec, rng);
        compte[q.operation] = (compte[q.operation] || 0) + 1;
        prec = q;
      }
      const part = TIRAGES / ops.length;
      for (const op of ops) {
        verifier(Math.abs((compte[op] || 0) - part) < 0.1 * part, p + " niveau " + n + " : " + op + " tirée " + compte[op] + " fois au lieu d'environ " + Math.round(part));
      }
    }
  }
});

test("Soustraction a − a : possible mais rare (moins de 2 %)", () => {
  const rng = rngGraine(7);
  for (const c of combinaisons().filter((x) => x.operation === "soustraction" || x.operation === "add-sous")) {
    let nulles = 0, total = 0, prec = null;
    for (let i = 0; i < TIRAGES; i++) {
      const q = genererQuestion({ parcours: c.parcours, niveau: c.niveau, operations: [c.operation] }, prec, rng);
      if (q.variante === "soustraction") { total++; if (q.reponse === 0) nulles++; }
      prec = q;
    }
    verifier(nulles / total < 0.02, nomCombi(c) + " : " + nulles + " soustractions nulles sur " + total);
  }
});

test("Multiplication : 3 × 7 puis 7 × 3 possible pour Bidou, jamais pour Loupinette", () => {
  for (const p of ["bidou", "loupinette"]) {
    const rng = rngGraine(99);
    let inversions = 0, prec = null;
    for (let i = 0; i < 3 * TIRAGES; i++) {
      const q = genererQuestion({ parcours: p, niveau: 1, operations: ["multiplication"] }, prec, rng);
      if (prec && q.termes[0] === prec.termes[1] && q.termes[1] === prec.termes[0] && q.termes[0] !== q.termes[1]) inversions++;
      prec = q;
    }
    if (p === "bidou") verifier(inversions > 0, "Bidou : aucune inversion observée");
    else egal(inversions, 0, "Loupinette : question inversée posée juste après");
  }
});

test("La génération se termine même avec un hasard dégénéré", () => {
  for (const valeur of [0, 0.5, 0.999999]) {
    const rng = () => valeur;
    for (const c of combinaisonsEnfants()) {
      let prec = null;
      for (let i = 0; i < 3; i++) {
        const q = genererQuestion({ parcours: c.parcours, niveau: c.niveau, operations: [c.operation] }, prec, rng);
        const e = erreurCalcul(q) || erreurPropositions(q);
        if (e) throw new Error(nomCombi(c) + " (hasard = " + valeur + ") : " + e);
        prec = q;
      }
    }
  }
});

test("Les configurations invalides sont refusées", () => {
  const essais = [
    { parcours: "inconnu", niveau: 1, operations: ["addition"] },
    { parcours: "bidou", niveau: 4, operations: ["addition"] },
    { parcours: "bidou", niveau: 1, operations: [] },
    { parcours: "bidou", niveau: 1, operations: ["division"] }
  ];
  for (const cfg of essais) {
    let refuse = false;
    try { genererQuestion(cfg); } catch (e) { refuse = true; }
    verifier(refuse, "configuration acceptée à tort : " + JSON.stringify(cfg));
  }
});

lancer("Générateur de questions");
