/* Tests des règles de sélection, de partie et de meilleurs scores. */
import { test, verifier, egal, lancer } from "./outils-test.js";
import { ETAT_VIDE, choisirParcours, basculerOperation, basculerTout, toutActif, choisirNiveau, peutCommencer, nettoyer } from "../js/selection.js";
import { nouveauScore, secondesRestantes, estTerminee, enAlerte, ajouterChiffre, effacerChiffre, peutValider, DUREE_PARTIE_MS } from "../js/partie.js";
import { ajouterScore, formaterDate, rangEnToutesLettres, nettoyerTableaux, toutesLesCles } from "../js/scores.js";

const liste = (t) => t.join(",");

/* ---------- Sélection ---------- */

test("Parcours : un seul à la fois, changer ou désélectionner efface l'étape 2", () => {
  let e = choisirParcours(ETAT_VIDE, "bidou");
  egal(e.parcours, "bidou", "parcours");
  e = basculerOperation(e, "addition");
  e = choisirNiveau(e, 2);
  const change = choisirParcours(e, "loupinette");
  egal(change.parcours, "loupinette", "changement de parcours");
  egal(change.operations.length, 0, "opérations effacées");
  egal(change.niveau, null, "niveau effacé");
  const retire = choisirParcours(e, "bidou");
  egal(retire.parcours, null, "parcours désélectionné");
  egal(retire.operations.length + (retire.niveau === null ? 0 : 1), 0, "étape 2 effacée");
});

test("Opérations : choix multiple, sélection et désélection", () => {
  let e = choisirParcours(ETAT_VIDE, "bidou");
  e = basculerOperation(e, "multiplication");
  e = basculerOperation(e, "addition");
  egal(liste(e.operations), "addition,multiplication", "ordre du parcours");
  e = basculerOperation(e, "addition");
  egal(liste(e.operations), "multiplication", "désélection");
  egal(liste(basculerOperation(e, "division").operations), "multiplication", "opération d'un autre parcours ignorée");
});

test("« Tout en même temps » : tout sélectionner, tout désélectionner, synchronisation", () => {
  let e = choisirParcours(ETAT_VIDE, "loupinette");
  e = basculerTout(e);
  egal(liste(e.operations), "add-sous,multiplication,division,double-moitie", "tout sélectionné");
  verifier(toutActif(e), "Tout devrait être actif");
  e = basculerOperation(e, "division");
  verifier(!toutActif(e), "Tout devrait se désactiver quand on retire une opération");
  e = basculerOperation(e, "division");
  verifier(toutActif(e), "Tout devrait s'activer quand toutes sont choisies une à une");
  e = basculerTout(e);
  egal(e.operations.length, 0, "tout désélectionné");
  // Partiellement sélectionné → toucher « Tout » sélectionne tout.
  e = basculerTout(basculerOperation(e, "multiplication"));
  verifier(toutActif(e), "Tout depuis une sélection partielle");
});

test("Niveau : un seul à la fois, désélection par un second toucher", () => {
  let e = choisirParcours(ETAT_VIDE, "bidou");
  e = choisirNiveau(e, 1);
  e = choisirNiveau(e, 3);
  egal(e.niveau, 3, "un seul niveau");
  egal(choisirNiveau(e, 3).niveau, null, "désélection");
  egal(choisirNiveau(ETAT_VIDE, 1).niveau, null, "pas de niveau sans parcours");
});

test("« Commencer » seulement avec parcours, au moins une opération et un niveau", () => {
  let e = choisirParcours(ETAT_VIDE, "bidou");
  verifier(!peutCommencer(ETAT_VIDE) && !peutCommencer(e), "trop tôt");
  e = choisirNiveau(e, 1);
  verifier(!peutCommencer(e), "il manque l'opération");
  e = basculerOperation(e, "addition");
  verifier(peutCommencer(e), "devrait pouvoir commencer");
  verifier(!peutCommencer(choisirNiveau(e, 1)), "il manque le niveau");
});

test("Un choix enregistré abîmé est nettoyé", () => {
  egal(nettoyer(null).parcours, null, "null");
  egal(nettoyer({ parcours: "zorro" }).parcours, null, "parcours inconnu");
  const e = nettoyer({ parcours: "bidou", operations: ["division", "addition"], niveau: 7 });
  egal(liste(e.operations), "addition", "opérations filtrées");
  egal(e.niveau, null, "niveau invalide");
});

/* ---------- Partie ---------- */

test("Score : +3 juste, −1 faux, jamais sous 0", () => {
  egal(nouveauScore(0, true), 3, "juste");
  egal(nouveauScore(3, false), 2, "faux");
  egal(nouveauScore(0, false), 0, "plancher à 0");
});

test("Chrono calculé à partir des horodatages", () => {
  const t0 = 1000000;
  egal(secondesRestantes(t0, t0), 60, "départ");
  egal(secondesRestantes(t0, t0 + 1), 60, "juste après le départ");
  egal(secondesRestantes(t0, t0 + 50001), 10, "10 s");
  egal(secondesRestantes(t0, t0 + 59999), 1, "dernière seconde");
  egal(secondesRestantes(t0, t0 + DUREE_PARTIE_MS), 0, "fin");
  egal(secondesRestantes(t0, t0 + 3600000), 0, "longtemps en arrière-plan");
  verifier(!estTerminee(t0, t0 + 59999) && estTerminee(t0, t0 + 60000), "fin de partie");
  verifier(enAlerte(10) && !enAlerte(11), "alerte rouge à 10 s");
});

test("Pavé numérique : 3 chiffres max, Effacer retire le dernier", () => {
  let s = "";
  verifier(!peutValider(s), "Valider grisé si vide");
  for (const c of [1, 2, 3, 4]) s = ajouterChiffre(s, c);
  egal(s, "123", "3 chiffres max");
  s = effacerChiffre(s);
  egal(s, "12", "effacer le dernier chiffre");
  egal(ajouterChiffre("0", 5), "5", "pas de zéro en tête");
  egal(ajouterChiffre("", 0), "0", "zéro seul accepté");
  egal(effacerChiffre(""), "", "effacer sur vide");
  verifier(peutValider("0"), "0 est une réponse valide");
});

/* ---------- Meilleurs scores ---------- */

test("Top 10 : tri, égalité au plus ancien, limite à 10, score 0 ignoré", () => {
  let t = [];
  let r;
  r = ajouterScore(t, 12, "2026-01-01T10:00:00.000Z"); t = r.tableau; egal(r.rang, 1, "premier score");
  r = ajouterScore(t, 20, "2026-01-02T10:00:00.000Z"); t = r.tableau; egal(r.rang, 1, "meilleur score");
  r = ajouterScore(t, 12, "2026-01-03T10:00:00.000Z"); t = r.tableau; egal(r.rang, 3, "égalité : derrière le plus ancien");
  egal(t[1].date, "2026-01-01T10:00:00.000Z", "le plus ancien reste devant");
  egal(ajouterScore(t, 0, "2026-01-04T10:00:00.000Z").rang, null, "score 0 non enregistré");
  for (let i = 0; i < 10; i++) t = ajouterScore(t, 30 + i, "2026-02-01T10:00:00.000Z").tableau;
  egal(t.length, 10, "10 lignes au maximum");
  egal(t[0].score, 39, "tri décroissant");
  egal(ajouterScore(t, 30, "2026-03-01T10:00:00.000Z").rang, null, "égalité avec le 10e : pas de place");
  egal(ajouterScore(t, 31, "2026-03-01T10:00:00.000Z").rang, 10, "31 entre au 10e rang, derrière le 31 plus ancien");
  egal(ajouterScore(t, 35, "2026-03-01T10:00:00.000Z").rang, 6, "35 entre au 6e rang");
});

test("Dates JJ/MM/AAAA et rangs en lettres", () => {
  egal(formaterDate(new Date(2026, 2, 5, 12).toISOString()), "05/03/2026", "format");
  egal(rangEnToutesLettres(1), "1re", "1re");
  egal(rangEnToutesLettres(3), "3e", "3e");
});

test("7 tableaux (6 pour les enfants + Papa), données abîmées nettoyées", () => {
  egal(toutesLesCles().length, 7, "7 tableaux");
  verifier(toutesLesCles().includes("papa-3"), "tableau Papa (papa-3)");
  const t = nettoyerTableaux({ "bidou-1": [{ score: 5, date: "2026-01-01T00:00:00.000Z" }, { score: "x" }, null], autre: [] });
  egal(t["bidou-1"].length, 1, "ligne valide gardée");
  egal(t["loupinette-3"].length, 0, "tableau manquant créé");
  egal(Object.keys(nettoyerTableaux("n'importe quoi")).length, 7, "données illisibles");
});

test("Mise à jour : les scores enregistrés au format actuel (6 tableaux) sont conservés", () => {
  // Données telles qu'elles sont stockées aujourd'hui sur les appareils des enfants.
  const anciennes = {
    "bidou-1": [{ score: 42, date: "2026-12-20T10:00:00.000Z" }, { score: 30, date: "2026-12-19T10:00:00.000Z" }],
    "bidou-2": [{ score: 18, date: "2026-12-18T10:00:00.000Z" }],
    "bidou-3": [],
    "loupinette-1": [{ score: 51, date: "2026-12-21T08:30:00.000Z" }],
    "loupinette-2": [],
    "loupinette-3": [{ score: 9, date: "2026-12-17T16:45:00.000Z" }, { score: 9, date: "2026-12-18T16:45:00.000Z" }]
  };
  const relues = nettoyerTableaux(JSON.parse(JSON.stringify(anciennes)));
  for (const cle of Object.keys(anciennes)) {
    egal(JSON.stringify(relues[cle]), JSON.stringify(anciennes[cle]), "tableau " + cle + " conservé à l'identique");
  }
  verifier(Array.isArray(relues["papa-3"]) && relues["papa-3"].length === 0, "tableau Papa créé vide");
  egal(Object.keys(relues).length, 7, "7 tableaux après relecture");
});

lancer("Règles de sélection, de partie et de scores");
