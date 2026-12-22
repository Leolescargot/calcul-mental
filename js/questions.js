/* Calcul mental : génération des questions et des propositions de réponses.
   Module pur : aucun accès à la page ni au stockage, testable hors navigateur.
   Toutes les fonctions qui tirent au hasard acceptent un générateur `rng`
   (fonction qui renvoie un nombre dans [0, 1[), Math.random par défaut. */

export const MOINS = "\u2212"; // −
export const FOIS = "\u00d7";  // ×
export const DIVISE = "\u00f7"; // ÷

/* Niveaux : 1 = facile (4 propositions), 2 = difficile (8 propositions),
   3 = très difficile (pavé numérique, pas de propositions). */
export const NIVEAUX = [1, 2, 3];

export const PARCOURS = {
  bidou: {
    nom: "Bidou",
    operations: [
      { id: "addition", nom: "Addition" },
      { id: "soustraction", nom: "Soustraction" },
      { id: "multiplication", nom: "Multiplication" },
      { id: "double-moitie", nom: "Double et moitié" }
    ],
    niveaux: { 1: "Niveau Mario +", 2: "Niveau Donkey Kong ++", 3: "Niveau Bowser +++" },
    // Anti-répétition : pour Bidou, 3 × 7 et 7 × 3 sont deux questions différentes.
    multiplicationOrdonnee: true
  },
  loupinette: {
    nom: "Loupinette",
    operations: [
      { id: "add-sous", nom: "Addition et soustraction" },
      { id: "multiplication", nom: "Multiplication" },
      { id: "division", nom: "Division" },
      { id: "double-moitie", nom: "Double et moitié" }
    ],
    niveaux: { 1: "Niveau Rusty +", 2: "Niveau Nuage gris ++", 3: "Niveau Étoile de Feu +++" },
    // Pour Loupinette, 3 × 7 et 7 × 3 comptent comme la même question.
    multiplicationOrdonnee: false
  },
  papa: {
    nom: "Papa",
    // Pour un adulte : un seul niveau, très difficile (pavé numérique). Pas d'étape 2 :
    // les 4 familles de calculs sont toujours toutes tirées, avec la même probabilité.
    adulte: true,
    operations: [
      { id: "chaine", nom: "Additions et soustractions en chaîne" },
      { id: "multiplication", nom: "Multiplications" },
      { id: "division", nom: "Divisions" },
      { id: "puissance", nom: "Carrés et cubes" }
    ],
    niveaux: { 3: "Niveau Ganon" },
    // 87 × 96 et 96 × 87 comptent comme la même question.
    multiplicationOrdonnee: false
  }
};

/* Bornes de chaque terme. Les niveaux 2 et 3 partagent les mêmes bornes. */
export const BORNES = {
  bidou: {
    facile: {
      addition: { min: 1, max: 19 },
      soustraction: { min: 1, max: 19 },
      multiplication: { tableMin: 2, tableMax: 4, multMin: 0, multMax: 10 },
      "double-moitie": { moitieMin: 2, moitieMax: 18, doubleMin: 1, doubleMax: 9 }
    },
    difficile: {
      addition: { min: 1, max: 49 },
      // Premier nombre à deux chiffres, second de 1 à ce premier nombre.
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
      // Double d'un nombre à deux chiffres, moitié d'un nombre pair de 20 à 200.
      "double-moitie": { moitieMin: 20, moitieMax: 200, doubleMin: 10, doubleMax: 99 }
    }
  },
  /* Papa : chaque nombre est tiré en deux temps, d'abord son nombre de chiffres
     (même chance pour chaque longueur possible), puis sa valeur (voir tirerParChiffres). */
  papa: {
    difficile: {
      // 3 ou 4 nombres de 1 à 999, signes + ou − au hasard, calcul de gauche à droite.
      chaine: { termesMin: 3, termesMax: 4, min: 1, max: 999 },
      multiplication: { facteurMin: 2, facteurMax: 99 },
      // Dividende de ce diviseur à 999 : le quotient vaut au moins 1 ; le reste peut être nul.
      division: { diviseurMin: 2, diviseurMax: 99, dividendeMax: 999 },
      puissance: { carreMin: 1, carreMax: 25, cubeMin: 1, cubeMax: 12 }
    }
  }
};

/* Probabilité de garder une soustraction a − a quand le tirage la donne
   (sinon on retire) : elle reste possible, mais rare. */
export const GARDER_SOUSTRACTION_NULLE = 0.1;

export const CONSIGNE_QUOTIENT = "Donne seulement le quotient.";
export const REPONSE_MAX = 999; // 3 chiffres au maximum (pavé numérique des enfants)
export const CARRE = "\u00b2";  // ²
export const CUBE = "\u00b3";   // ³

/* ---------- Outils ---------- */

export function entier(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function melanger(liste, rng) {
  const t = liste.slice();
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const x = t[i]; t[i] = t[j]; t[j] = x;
  }
  return t;
}

function palier(niveau) {
  return niveau === 1 ? "facile" : "difficile";
}

export function bornes(parcours, niveau, operation) {
  const b = BORNES[parcours] && BORNES[parcours][palier(niveau)];
  if (!b || !b[operation]) throw new Error("Combinaison inconnue : " + parcours + " / " + niveau + " / " + operation);
  return b[operation];
}

/* Niveaux proposés par un parcours (1, 2, 3 pour les enfants ; 3 seul pour Papa). */
export function niveauxDe(parcours) {
  return PARCOURS[parcours] ? Object.keys(PARCOURS[parcours].niveaux).map(Number) : [];
}

/* Tire un entier de [min, max] en choisissant d'abord son nombre de chiffres,
   avec la même chance pour chaque longueur possible, puis sa valeur. */
export function tirerParChiffres(rng, min, max) {
  const longueurs = [];
  for (let k = String(min).length; k <= String(max).length; k++) longueurs.push(k);
  const k = longueurs[entier(rng, 0, longueurs.length - 1)];
  return entier(rng, Math.max(min, Math.pow(10, k - 1)), Math.min(max, Math.pow(10, k) - 1));
}

/* Plus grand résultat possible pour une opération à un niveau
   (sert de borne aux fausses réponses du niveau facile). */
export function resultatMax(parcours, niveau, operation) {
  const b = bornes(parcours, niveau, operation);
  if (PARCOURS[parcours].adulte) {
    switch (operation) {
      case "chaine": return b.termesMax * b.max;
      case "multiplication": return b.facteurMax * b.facteurMax;
      case "division": return Math.floor(b.dividendeMax / b.diviseurMin);
      case "puissance": return Math.max(b.carreMax * b.carreMax, b.cubeMax * b.cubeMax * b.cubeMax);
    }
  }
  switch (operation) {
    case "addition":
    case "add-sous":
      return 2 * b.max; // l'addition domine la soustraction
    case "soustraction":
      return b.premierMax !== undefined ? b.premierMax - 1 : b.max - b.min;
    case "multiplication":
      return b.tableMax * b.multMax;
    case "double-moitie":
      return Math.max(b.moitieMax / 2, 2 * b.doubleMax);
    case "division":
      return b.quotientMax;
  }
  throw new Error("Opération inconnue : " + operation);
}

/* Liste de toutes les combinaisons (parcours, niveau, opération). */
export function combinaisons() {
  const out = [];
  for (const p of Object.keys(PARCOURS)) {
    for (const n of niveauxDe(p)) {
      for (const op of PARCOURS[p].operations) out.push({ parcours: p, niveau: n, operation: op.id });
    }
  }
  return out;
}

/* ---------- Tirage d'un calcul (sans les propositions) ---------- */

function calculAddition(a, b) {
  return { variante: "addition", termes: [a, b], texte: a + " + " + b, reponse: a + b };
}

function calculSoustraction(a, b) {
  const grand = Math.max(a, b), petit = Math.min(a, b);
  return { variante: "soustraction", termes: [grand, petit], texte: grand + " " + MOINS + " " + petit, reponse: grand - petit };
}

/* Tire deux termes de soustraction ; une différence nulle est rejetée dans 90 % des cas.
   Nombre d'essais borné : la génération ne peut pas boucler sans fin. */
function tirerSoustraction(b, rng) {
  let x = 0, y = 0;
  for (let essai = 0; essai < 20; essai++) {
    if (b.premierMax !== undefined) {
      x = entier(rng, b.premierMin, b.premierMax);
      y = entier(rng, 1, x);
    } else {
      x = entier(rng, b.min, b.max);
      y = entier(rng, b.min, b.max);
    }
    if (x !== y || rng() < GARDER_SOUSTRACTION_NULLE) break;
  }
  return calculSoustraction(x, y);
}

/* Calculs de Papa. */
function tirerCalculPapa(operation, b, rng) {
  switch (operation) {
    case "chaine": {
      const nb = entier(rng, b.termesMin, b.termesMax);
      const termes = [tirerParChiffres(rng, b.min, b.max)];
      const signes = [];
      let texte = String(termes[0]), resultat = termes[0];
      for (let i = 1; i < nb; i++) {
        const n = tirerParChiffres(rng, b.min, b.max);
        const plus = rng() < 0.5;
        termes.push(n);
        signes.push(plus ? "+" : "-");
        texte += (plus ? " + " : " " + MOINS + " ") + n;
        resultat += plus ? n : -n; // de gauche à droite
      }
      return { variante: "chaine", termes, signes, texte, reponse: resultat };
    }
    case "multiplication": {
      const a = tirerParChiffres(rng, b.facteurMin, b.facteurMax);
      const c = tirerParChiffres(rng, b.facteurMin, b.facteurMax);
      return { variante: "multiplication", termes: [a, c], texte: a + " " + FOIS + " " + c,
               reponse: a * c, table: a, multiplicateur: c };
    }
    case "division": {
      const diviseur = tirerParChiffres(rng, b.diviseurMin, b.diviseurMax);
      const dividende = tirerParChiffres(rng, diviseur, b.dividendeMax);
      const quotient = Math.floor(dividende / diviseur);
      return { variante: "division", termes: [dividende, diviseur], texte: dividende + " " + DIVISE + " " + diviseur,
               reponse: quotient, diviseur, quotient, reste: dividende - diviseur * quotient, consigne: CONSIGNE_QUOTIENT };
    }
    case "puissance":
      if (rng() < 0.5) {
        const n = entier(rng, b.carreMin, b.carreMax);
        return { variante: "carre", termes: [n], texte: n + CARRE, reponse: n * n };
      } else {
        const n = entier(rng, b.cubeMin, b.cubeMax);
        return { variante: "cube", termes: [n], texte: n + CUBE, reponse: n * n * n };
      }
  }
  throw new Error("Opération inconnue : " + operation);
}

function tirerCalcul(parcours, niveau, operation, rng) {
  const b = bornes(parcours, niveau, operation);
  let c;
  if (PARCOURS[parcours].adulte) c = tirerCalculPapa(operation, b, rng);
  else switch (operation) {
    case "addition":
      c = calculAddition(entier(rng, b.min, b.max), entier(rng, b.min, b.max));
      break;
    case "soustraction":
      c = tirerSoustraction(b, rng);
      break;
    case "add-sous":
      c = rng() < 0.5
        ? calculAddition(entier(rng, b.min, b.max), entier(rng, b.min, b.max))
        : tirerSoustraction(b, rng);
      break;
    case "multiplication": {
      const table = entier(rng, b.tableMin, b.tableMax);
      const mult = entier(rng, b.multMin, b.multMax);
      const termes = rng() < 0.5 ? [table, mult] : [mult, table];
      c = { variante: "multiplication", termes, texte: termes[0] + " " + FOIS + " " + termes[1],
            reponse: table * mult, table, multiplicateur: mult };
      break;
    }
    case "double-moitie":
      if (rng() < 0.5) {
        const n = entier(rng, b.doubleMin, b.doubleMax);
        c = { variante: "double", termes: [n], texte: "Le double de " + n + " ?", reponse: 2 * n };
      } else {
        const n = 2 * entier(rng, b.moitieMin / 2, b.moitieMax / 2);
        c = { variante: "moitie", termes: [n], texte: "La moitié de " + n + " ?", reponse: n / 2 };
      }
      break;
    case "division": {
      const diviseur = entier(rng, b.diviseurMin, b.diviseurMax);
      const quotient = entier(rng, b.quotientMin, b.quotientMax);
      const reste = b.avecReste ? entier(rng, 1, diviseur - 1) : 0;
      const dividende = diviseur * quotient + reste;
      c = { variante: "division", termes: [dividende, diviseur], texte: dividende + " " + DIVISE + " " + diviseur,
            reponse: quotient, diviseur, quotient, reste };
      if (b.avecReste) c.consigne = CONSIGNE_QUOTIENT;
      break;
    }
    default:
      throw new Error("Opération inconnue : " + operation);
  }
  c.parcours = parcours;
  c.niveau = niveau;
  c.operation = operation;
  if (c.consigne === undefined) c.consigne = null;
  c.cle = cleDe(c);
  return c;
}

/* Clé servant à éviter de poser deux fois de suite la même question. */
function cleDe(c) {
  let t = c.termes;
  if (c.variante === "multiplication" && !PARCOURS[c.parcours].multiplicationOrdonnee) {
    t = t.slice().sort((x, y) => x - y);
  }
  if (c.variante === "chaine") return "chaine:" + t.map((n, i) => (i ? c.signes[i - 1] : "") + n).join(":");
  return c.variante + ":" + t.join(":");
}

/* ---------- Propositions de réponses ---------- */

/* Chiffres inversés, seulement pour un nombre à deux chiffres (26 → 62) :
   pour 209, 902 ne serait pas une erreur plausible. */
function inverserChiffres(n) {
  if (n < 10 || n > 99) return null;
  return Number(String(n).split("").reverse().join(""));
}

/* Fausses réponses plausibles (niveau difficile), avant filtrage. */
export function candidatsPlausibles(q) {
  const r = q.reponse;
  if (q.variante === "division") return [r - 1, r + 1, r - 2, r + 2];
  const c = [r - 1, r + 1, r - 2, r + 2, r - 10, r + 10, inverserChiffres(r)];
  if (q.variante === "multiplication") {
    // Table voisine : bonne réponse ± l'un des facteurs.
    for (const f of [q.table, q.multiplicateur]) if (f > 0) c.push(r - f, r + f);
  } else if (q.variante === "double") {
    c.push(q.termes[0]); // le nombre lui-même
  } else if (q.variante === "moitie") {
    c.push(q.termes[0], 2 * q.termes[0]); // le nombre lui-même, ou son double
  }
  return c;
}

function valide(x, reponse, deja) {
  return x !== null && Number.isInteger(x) && x >= 0 && x <= REPONSE_MAX && x !== reponse && !deja.has(x);
}

/* Complète avec des nombres tirés près de la bonne réponse, en élargissant l'écart.
   Toujours fini : au pire, balayage déterministe de 0 à REPONSE_MAX. */
function completerPres(reponse, deja, manquants, rng) {
  const out = [];
  let ecart = 3;
  for (let essai = 1; out.length < manquants && essai <= 400; essai++) {
    const x = reponse + entier(rng, -ecart, ecart);
    if (valide(x, reponse, deja)) { deja.add(x); out.push(x); }
    if (essai % 20 === 0) ecart *= 2;
  }
  for (let x = 0; out.length < manquants && x <= REPONSE_MAX; x++) {
    if (valide(x, reponse, deja)) { deja.add(x); out.push(x); }
  }
  return out;
}

function faussesFaciles(q, n, rng) {
  const max = resultatMax(q.parcours, q.niveau, q.operation);
  const reserve = [];
  for (let x = 0; x <= max; x++) if (x !== q.reponse) reserve.push(x);
  const choix = melanger(reserve, rng).slice(0, n);
  if (choix.length < n) {
    choix.push(...completerPres(q.reponse, new Set(choix), n - choix.length, rng));
  }
  return choix;
}

function faussesDifficiles(q, n, rng) {
  const deja = new Set();
  const plausibles = [];
  for (const x of candidatsPlausibles(q)) {
    if (valide(x, q.reponse, deja)) { deja.add(x); plausibles.push(x); }
  }
  const choix = melanger(plausibles, rng).slice(0, n);
  const garde = new Set(choix);
  if (choix.length < n) choix.push(...completerPres(q.reponse, garde, n - choix.length, rng));
  return choix;
}

/* Renvoie la liste mélangée des propositions, ou null au niveau très difficile. */
export function genererPropositions(q, rng = Math.random) {
  if (q.niveau === 3) return null;
  const fausses = q.niveau === 1 ? faussesFaciles(q, 3, rng) : faussesDifficiles(q, 7, rng);
  return melanger([q.reponse].concat(fausses), rng);
}

/* ---------- Point d'entrée ---------- */

/* config : { parcours, niveau, operations: [ids] }.
   precedente : la question précédente (ou null), pour ne pas poser deux fois de suite la même.
   Chaque opération sélectionnée a la même probabilité d'être tirée. */
export function genererQuestion(config, precedente = null, rng = Math.random) {
  const { parcours, niveau, operations } = config;
  if (!PARCOURS[parcours]) throw new Error("Parcours inconnu : " + parcours);
  if (!niveauxDe(parcours).includes(niveau)) throw new Error("Niveau inconnu pour ce parcours : " + niveau);
  if (!operations || operations.length === 0) throw new Error("Aucune opération choisie");
  const clePrecedente = precedente ? precedente.cle : null;
  let q;
  for (let essai = 0; essai < 100; essai++) {
    const op = operations[entier(rng, 0, operations.length - 1)];
    q = tirerCalcul(parcours, niveau, op, rng);
    if (q.cle !== clePrecedente) break;
  }
  q.propositions = genererPropositions(q, rng);
  return q;
}

export function estJuste(q, valeur) {
  return Number(valeur) === q.reponse;
}
