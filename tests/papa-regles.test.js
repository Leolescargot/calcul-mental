/* Tests des règles de Papa (sélection, partie, saisie, scores), et vérification
   que les règles des enfants restent celles d'avant. Valeurs recopiées du cahier des charges. */
import { test, verifier, egal, lancer } from "./outils-test.js";
import { ETAT_VIDE, choisirParcours, basculerOperation, basculerTout, choisirNiveau, peutCommencer, nettoyer } from "../js/selection.js";
import { reglesDe, nouveauScore, secondesRestantes, estTerminee, enAlerte, ajouterChiffre, effacerChiffre,
         basculerSigne, peutValider, valeurSaisie } from "../js/partie.js";
import { ajouterScore, nettoyerTableaux, accepteScoresNegatifs } from "../js/scores.js";

const saisir = (touches, regles) => {
  let s = "";
  for (const t of touches) {
    if (t === "-") s = basculerSigne(s);
    else if (t === "<") s = effacerChiffre(s);
    else s = ajouterChiffre(s, t, regles.chiffresMax);
  }
  return s;
};

test("Réglages : enfants 60 s, plancher 0, 3 chiffres, sans « − » ; Papa 120 s, sans plancher, 4 chiffres, avec « − »", () => {
  for (const p of ["bidou", "loupinette"]) {
    const r = reglesDe(p);
    egal(r.dureeMs, 60000, p + " durée"); egal(r.plancher, 0, p + " plancher");
    egal(r.chiffresMax, 3, p + " chiffres"); egal(r.signeMoins, false, p + " touche −");
    egal(accepteScoresNegatifs(p), false, p + " scores négatifs");
  }
  const r = reglesDe("papa");
  egal(r.dureeMs, 120000, "Papa durée"); egal(r.plancher, null, "Papa plancher");
  egal(r.chiffresMax, 4, "Papa chiffres"); egal(r.signeMoins, true, "Papa touche −");
  egal(accepteScoresNegatifs("papa"), true, "Papa scores négatifs");
});

test("Sélection Papa : pas d'étape 2, « Commencer » actif aussitôt, un seul parcours à la fois", () => {
  const e = choisirParcours(ETAT_VIDE, "papa");
  egal(e.parcours, "papa", "parcours");
  egal(e.operations.join(","), "chaine,multiplication,division,puissance", "4 familles d'office");
  egal(e.niveau, 3, "niveau unique");
  verifier(peutCommencer(e), "Commencer doit être actif");
  // L'étape 2 n'existe pas pour Papa : rien ne peut la modifier.
  egal(JSON.stringify(basculerOperation(e, "division")), JSON.stringify(e), "opération");
  egal(JSON.stringify(basculerTout(e)), JSON.stringify(e), "Tout");
  egal(JSON.stringify(choisirNiveau(e, 1)), JSON.stringify(e), "niveau");
  egal(choisirParcours(e, "papa").parcours, null, "re-toucher Papa le désélectionne");
  const b = choisirParcours(e, "bidou");
  egal(b.parcours, "bidou", "passage à Bidou"); egal(b.operations.length, 0, "étape 2 vide"); egal(b.niveau, null, "niveau vide");
  egal(choisirParcours(b, "papa").niveau, 3, "retour à Papa");
  const relu = nettoyer({ parcours: "papa", operations: [], niveau: null });
  verifier(peutCommencer(relu), "Papa relu dans le stockage : prêt à commencer");
  egal(nettoyer({ parcours: "bidou", operations: ["addition"], niveau: 3 }).niveau, 3, "Bidou relu inchangé");
});

test("Barème : enfants avec plancher à 0, Papa sans plancher", () => {
  egal(nouveauScore(0, false), 0, "enfants, valeur par défaut");
  egal(nouveauScore(0, false, reglesDe("bidou")), 0, "Bidou");
  egal(nouveauScore(5, true, reglesDe("loupinette")), 8, "Loupinette +3");
  egal(nouveauScore(0, false, reglesDe("papa")), -1, "Papa −1 sous 0");
  egal(nouveauScore(-4, true, reglesDe("papa")), -1, "Papa +3 depuis −4");
  egal(nouveauScore(10, false, reglesDe("papa")), 9, "Papa −1");
});

test("Chrono Papa : 120 s, rouge pendant les 10 dernières secondes", () => {
  const d = reglesDe("papa").dureeMs;
  egal(secondesRestantes(0, 0, d), 120, "départ");
  egal(secondesRestantes(0, 60000, d), 60, "mi-partie (une partie d'enfant serait finie)");
  verifier(!estTerminee(0, 60000, d), "pas finie à 60 s");
  verifier(!enAlerte(secondesRestantes(0, 109000, d)), "11 s : pas encore rouge");
  verifier(enAlerte(secondesRestantes(0, 110000, d)), "10 s : rouge");
  verifier(estTerminee(0, 120000, d), "finie à 120 s");
  egal(secondesRestantes(0, 0), 60, "enfants : toujours 60 s");
});

test("Pavé Papa : 4 chiffres, touche « − » à tout moment, « −0 » vaut 0", () => {
  const P = reglesDe("papa"), E = reglesDe("bidou");
  egal(saisir(["9", "8", "0", "1", "7"], P), "9801", "4 chiffres au maximum");
  egal(saisir(["9", "8", "0", "1", "7"], E), "980", "enfants : toujours 3 chiffres");
  egal(saisir(["-", "2", "9", "9", "6"], P), "-2996", "signe avant les chiffres");
  egal(saisir(["2", "9", "9", "6", "-"], P), "-2996", "signe après les chiffres");
  egal(saisir(["1", "2", "-", "3"], P), "-123", "signe au milieu de la saisie");
  egal(saisir(["-", "5", "-"], P), "5", "deuxième appui : signe retiré");
  egal(saisir(["-", "1", "2", "3", "4", "5"], P), "-1234", "le signe ne compte pas comme un chiffre");
  egal(saisir(["-", "0", "7"], P), "-7", "pas de zéro inutile après le signe");
  verifier(!peutValider(""), "rien saisi : Valider grisé");
  verifier(!peutValider("-"), "« − » seul : Valider grisé");
  verifier(peutValider("-0"), "« −0 » accepté");
  egal(valeurSaisie("-0"), 0, "« −0 » vaut 0");
  verifier(Object.is(valeurSaisie("-0"), 0), "« −0 » vaut exactement 0");
  egal(valeurSaisie("-608"), -608, "valeur négative");
  egal(valeurSaisie("42"), 42, "valeur positive");
  egal(saisir(["-", "5", "<"], P), "-", "Effacer retire le chiffre");
  egal(saisir(["-", "5", "<", "<"], P), "", "puis le signe");
});

test("Scores Papa : nuls et négatifs enregistrés s'ils entrent dans le top 10, égalité → le plus ancien devant", () => {
  let t = [];
  for (const [s, d] of [[12, "01"], [-3, "02"], [0, "03"], [-3, "04"], [5, "05"]]) {
    t = ajouterScore(t, s, "2026-12-" + d + "T10:00:00.000Z", true).tableau;
  }
  egal(t.map((l) => l.score).join(","), "12,5,0,-3,-3", "ordre");
  egal(t[3].date.slice(8, 10), "02", "le −3 le plus ancien reste devant");
  egal(ajouterScore(t, -3, "2026-12-06T10:00:00.000Z", true).rang, 6, "nouvelle égalité derrière les anciennes");
  let plein = [];
  for (let i = 0; i < 10; i++) plein = ajouterScore(plein, -i, "2026-12-0" + 1 + "T10:00:00.000Z", true).tableau;
  egal(ajouterScore(plein, -10, "2026-12-09T10:00:00.000Z", true).rang, null, "hors du top 10 : pas enregistré");
  egal(ajouterScore(plein, -9, "2026-12-09T10:00:00.000Z", true).rang, null, "égalité au 10e rang : le plus ancien garde sa place");
  egal(ajouterScore([], 0, "2026-12-09T10:00:00.000Z").rang, null, "enfants : 0 toujours refusé");
  egal(ajouterScore([], -2, "2026-12-09T10:00:00.000Z").rang, null, "enfants : négatif toujours refusé");
});

test("Relecture : les scores négatifs restent pour Papa, jamais pour les enfants", () => {
  const relu = nettoyerTableaux({
    "papa-3": [{ score: 7, date: "2026-12-20T10:00:00.000Z" }, { score: 0, date: "2026-12-20T10:00:00.000Z" }, { score: -5, date: "2026-12-20T10:00:00.000Z" }],
    "bidou-1": [{ score: 7, date: "2026-12-20T10:00:00.000Z" }, { score: -5, date: "2026-12-20T10:00:00.000Z" }]
  });
  egal(relu["papa-3"].map((l) => l.score).join(","), "7,0,-5", "Papa");
  egal(relu["bidou-1"].map((l) => l.score).join(","), "7", "Bidou");
});

lancer("Règles de Papa");
