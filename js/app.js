/* Calcul mental : interface (écrans, partie, meilleurs scores). */
import { PARCOURS, genererQuestion, estJuste } from "./questions.js";
import * as Sel from "./selection.js";
import {
  DUREE_RETOUR_MS, nouveauScore, secondesRestantes, estTerminee, enAlerte,
  ajouterChiffre, effacerChiffre, peutValider
} from "./partie.js";
import { cleTableau, nettoyerTableaux, tableauxVides, ajouterScore, formaterDate, rangEnToutesLettres } from "./scores.js";

const CLE_CHOIX = "calcul-mental.choix.v1";
const CLE_SCORES = "calcul-mental.scores.v1";

const $ = (id) => document.getElementById(id);

/* ---------- Stockage (localStorage, sans compte ni serveur) ---------- */

function lire(cle) {
  try {
    const v = localStorage.getItem(cle);
    return v ? JSON.parse(v) : null;
  } catch (e) {
    return null;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, JSON.stringify(valeur));
  } catch (e) {
    /* stockage plein ou indisponible : l'app continue sans enregistrer */
  }
}

const lireScores = () => nettoyerTableaux(lire(CLE_SCORES));

/* ---------- État ---------- */

let selection = Sel.nettoyer(lire(CLE_CHOIX));
let ecranCourant = "accueil";
let ecranAvantScores = "accueil";
let ongletScores = "bidou";
let partie = null;
let derniereConfig = null;
let operationsConstruitesPour = undefined;

/* ---------- Outils d'affichage ---------- */

function el(balise, attributs, texte) {
  const n = document.createElement(balise);
  if (attributs) for (const [k, v] of Object.entries(attributs)) n.setAttribute(k, v);
  if (texte !== undefined) n.textContent = texte;
  return n;
}

function appliquerTheme(parcours) {
  document.body.classList.toggle("theme-bidou", parcours === "bidou");
  document.body.classList.toggle("theme-loupinette", parcours === "loupinette");
}

function afficherEcran(nom) {
  for (const n of ["accueil", "jeu", "fin", "scores"]) $("ecran-" + n).hidden = n !== nom;
  ecranCourant = nom;
  window.scrollTo(0, 0);
  document.dispatchEvent(new CustomEvent("calcul-mental:ecran", { detail: nom }));
}

/* ---------- Accueil ---------- */

function construireEtape2() {
  const p = selection.parcours;
  const ops = $("choix-operations");
  const niv = $("choix-niveaux");
  ops.textContent = "";
  niv.textContent = "";
  operationsConstruitesPour = p;
  if (!p) return;
  for (const o of PARCOURS[p].operations) {
    ops.appendChild(el("button", { type: "button", class: "btn choix", "data-operation": o.id, "aria-pressed": "false" }, o.nom));
  }
  ops.appendChild(el("button", { type: "button", class: "btn choix operation-tout", "data-operation": "tout", "aria-pressed": "false" }, "Tout en même temps"));
  for (const n of [1, 2, 3]) {
    niv.appendChild(el("button", { type: "button", class: "btn choix", "data-niveau": String(n), "aria-pressed": "false" }, PARCOURS[p].niveaux[n]));
  }
}

function majAccueil() {
  appliquerTheme(selection.parcours);
  for (const b of $("choix-parcours").querySelectorAll("[data-parcours]")) {
    b.setAttribute("aria-pressed", String(b.dataset.parcours === selection.parcours));
  }
  if (operationsConstruitesPour !== selection.parcours) construireEtape2();
  $("etape-2").hidden = !selection.parcours;
  const tout = Sel.toutActif(selection);
  for (const b of $("choix-operations").querySelectorAll("[data-operation]")) {
    const id = b.dataset.operation;
    b.setAttribute("aria-pressed", String(id === "tout" ? tout : selection.operations.includes(id)));
  }
  for (const b of $("choix-niveaux").querySelectorAll("[data-niveau]")) {
    b.setAttribute("aria-pressed", String(Number(b.dataset.niveau) === selection.niveau));
  }
  const pret = Sel.peutCommencer(selection);
  $("btn-commencer").disabled = !pret;
  $("aide-commencer").textContent = !selection.parcours ? "Choisis d'abord ton parcours."
    : selection.operations.length === 0 ? "Choisis au moins une opération."
    : selection.niveau === null ? "Choisis ton niveau."
    : "";
  ecrire(CLE_CHOIX, selection);
}

function changerSelection(nouvelle) {
  selection = nouvelle;
  majAccueil();
}

/* ---------- Partie ---------- */

function texteCalcul(q) {
  return q.variante === "double" || q.variante === "moitie" ? q.texte : q.texte + " = ?";
}

function demarrerPartie(config) {
  derniereConfig = { parcours: config.parcours, niveau: config.niveau, operations: config.operations.slice() };
  partie = {
    config: derniereConfig,
    debut: Date.now(),
    score: 0,
    bonnes: 0,
    erreurs: [],
    question: null,
    saisie: "",
    bloquee: false,
    finie: false,
    minuteur: null,
    retour: null
  };
  appliquerTheme(config.parcours);
  majScore();
  cacherRetour();
  afficherEcran("jeu");
  questionSuivante();
  majChrono();
  partie.minuteur = setInterval(majChrono, 200);
}

function questionSuivante() {
  const q = genererQuestion(partie.config, partie.question);
  partie.question = q;
  partie.saisie = "";
  partie.bloquee = false;

  const texte = texteCalcul(q);
  const question = $("question");
  question.textContent = texte;
  question.classList.toggle("longue", texte.length > 10);
  $("consigne").hidden = !q.consigne;
  $("consigne").textContent = q.consigne || "";

  const zone = $("propositions");
  if (q.propositions) {
    zone.textContent = "";
    zone.classList.toggle("huit", q.propositions.length === 8);
    for (const v of q.propositions) {
      zone.appendChild(el("button", { type: "button", class: "btn proposition", "data-valeur": String(v), "aria-label": "Réponse " + v }, String(v)));
    }
    zone.hidden = false;
    $("pave").hidden = true;
    $("saisie").hidden = true;
  } else {
    zone.hidden = true;
    $("pave").hidden = false;
    $("saisie").hidden = false;
    majSaisie();
  }
}

function majSaisie() {
  const s = partie.saisie;
  const saisie = $("saisie");
  saisie.textContent = s === "" ? "?" : s;
  saisie.classList.toggle("vide", s === "");
  saisie.setAttribute("aria-label", s === "" ? "Ta réponse : vide" : "Ta réponse : " + s);
  $("touche-valider").disabled = !peutValider(s);
}

function majScore() {
  $("score-jeu").innerHTML = "";
  $("score-jeu").append("Score ", el("strong", null, String(partie ? partie.score : 0)));
}

function majChrono() {
  if (!partie || partie.finie) return;
  const s = secondesRestantes(partie.debut, Date.now());
  const chrono = $("chrono");
  if (chrono.textContent !== String(s)) {
    chrono.textContent = String(s);
    chrono.setAttribute("aria-label", "Temps restant : " + s + (s > 1 ? " secondes" : " seconde"));
  }
  chrono.classList.toggle("alerte", enAlerte(s));
  if (s <= 0) terminerPartie();
}

function afficherRetour(juste) {
  // Éléments SVG : la propriété .hidden n'existe pas partout, on passe par l'attribut.
  $("retour-juste").toggleAttribute("hidden", !juste);
  $("retour-faux").toggleAttribute("hidden", juste);
  $("retour").hidden = false;
}

function cacherRetour() {
  $("retour").hidden = true;
}

function repondre(valeur) {
  if (!partie || partie.finie || partie.bloquee) return;
  if (estTerminee(partie.debut, Date.now())) {
    terminerPartie();
    return;
  }
  const q = partie.question;
  const juste = estJuste(q, valeur);
  partie.score = nouveauScore(partie.score, juste);
  if (juste) partie.bonnes++;
  else partie.erreurs.push({ calcul: q.texte, donnee: Number(valeur), attendue: q.reponse });
  partie.bloquee = true; // réponses bloquées pendant la coche ou la croix
  majScore();
  afficherRetour(juste);
  partie.retour = setTimeout(() => {
    if (!partie || partie.finie) return;
    cacherRetour();
    questionSuivante();
  }, DUREE_RETOUR_MS);
}

function terminerPartie() {
  if (!partie || partie.finie) return;
  partie.finie = true;
  clearInterval(partie.minuteur);
  clearTimeout(partie.retour);
  cacherRetour();
  $("chrono").textContent = "0";

  // Meilleurs scores
  const tous = lireScores();
  const cle = cleTableau(partie.config.parcours, partie.config.niveau);
  const r = ajouterScore(tous[cle], partie.score, new Date().toISOString());
  if (r.rang) {
    tous[cle] = r.tableau;
    ecrire(CLE_SCORES, tous);
  }
  afficherFin(r.rang);
}

/* ---------- Fin de partie ---------- */

function afficherFin(rang) {
  const p = partie;
  $("fin-score").textContent = String(p.score);
  $("fin-bonnes").textContent = String(p.bonnes);
  $("fin-bonnes-libelle").textContent = p.bonnes > 1 ? "bonnes réponses" : "bonne réponse";
  $("fin-erreurs").textContent = String(p.erreurs.length);
  $("fin-erreurs-libelle").textContent = p.erreurs.length > 1 ? "erreurs" : "erreur";

  const record = $("record");
  record.hidden = !rang;
  record.textContent = rang ? "Nouveau record ! Tu es à la " + rangEnToutesLettres(rang) + " place." : "";

  const liste = $("liste-erreurs");
  liste.textContent = "";
  if (p.erreurs.length === 0) {
    liste.appendChild(el("p", null, p.bonnes > 0 ? "Aucune erreur, bravo !" : "Aucune réponse cette fois-ci."));
  } else {
    liste.appendChild(el("h2", null, p.erreurs.length > 1 ? "Tes erreurs" : "Ton erreur"));
    const table = el("table");
    const tete = el("tr");
    for (const t of ["Calcul", "Ta réponse", "Bonne réponse"]) tete.appendChild(el("th", { scope: "col" }, t));
    table.appendChild(el("thead")).appendChild(tete);
    const corps = table.appendChild(el("tbody"));
    for (const e of p.erreurs) {
      const tr = el("tr");
      tr.appendChild(el("td", null, e.calcul));
      tr.appendChild(el("td", { class: "donnee" }, String(e.donnee)));
      tr.appendChild(el("td", { class: "attendue" }, String(e.attendue)));
      corps.appendChild(tr);
    }
    liste.appendChild(table);
  }
  afficherEcran("fin");
}

/* ---------- Meilleurs scores ---------- */

function ouvrirScores(parcours) {
  ecranAvantScores = ecranCourant;
  ongletScores = parcours || "bidou";
  majScores();
  afficherEcran("scores");
}

function majScores() {
  appliquerTheme(ongletScores);
  for (const b of $("onglets-scores").querySelectorAll("[data-parcours]")) {
    b.setAttribute("aria-pressed", String(b.dataset.parcours === ongletScores));
  }
  const tous = lireScores();
  const zone = $("tableaux-scores");
  zone.textContent = "";
  for (const n of [1, 2, 3]) {
    const bloc = el("div", { class: "tableau" });
    bloc.appendChild(el("h2", null, PARCOURS[ongletScores].niveaux[n]));
    const lignes = tous[cleTableau(ongletScores, n)];
    if (lignes.length === 0) {
      bloc.appendChild(el("p", { class: "vide" }, "Pas encore de score."));
    } else {
      const table = el("table");
      const tete = el("tr");
      for (const t of ["Rang", "Score", "Date"]) tete.appendChild(el("th", { scope: "col" }, t));
      table.appendChild(el("thead")).appendChild(tete);
      const corps = table.appendChild(el("tbody"));
      lignes.forEach((l, i) => {
        const tr = el("tr");
        tr.appendChild(el("td", null, String(i + 1)));
        tr.appendChild(el("td", null, String(l.score)));
        tr.appendChild(el("td", null, formaterDate(l.date)));
        corps.appendChild(tr);
      });
      bloc.appendChild(table);
    }
    zone.appendChild(bloc);
  }
}

function fermerScores() {
  if (ecranAvantScores === "fin" && partie) {
    appliquerTheme(partie.config.parcours);
    afficherEcran("fin");
  } else {
    allerAuMenu();
  }
}

function ouvrirConfirmation() {
  $("confirmation").hidden = false;
  $("btn-annuler-effacer").focus();
}

function fermerConfirmation() {
  $("confirmation").hidden = true;
  $("btn-effacer-scores").focus();
}

/* ---------- Navigation ---------- */

function allerAuMenu() {
  majAccueil();
  afficherEcran("accueil");
}

/* ---------- Événements ---------- */

$("choix-parcours").addEventListener("click", (e) => {
  const b = e.target.closest("[data-parcours]");
  if (b) changerSelection(Sel.choisirParcours(selection, b.dataset.parcours));
});

$("choix-operations").addEventListener("click", (e) => {
  const b = e.target.closest("[data-operation]");
  if (!b) return;
  const id = b.dataset.operation;
  changerSelection(id === "tout" ? Sel.basculerTout(selection) : Sel.basculerOperation(selection, id));
});

$("choix-niveaux").addEventListener("click", (e) => {
  const b = e.target.closest("[data-niveau]");
  if (b) changerSelection(Sel.choisirNiveau(selection, Number(b.dataset.niveau)));
});

$("btn-commencer").addEventListener("click", () => {
  if (Sel.peutCommencer(selection)) demarrerPartie(selection);
});

$("propositions").addEventListener("click", (e) => {
  const b = e.target.closest("[data-valeur]");
  if (b) repondre(Number(b.dataset.valeur));
});

$("pave").addEventListener("click", (e) => {
  if (!partie || partie.finie || partie.bloquee) return;
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.chiffre !== undefined) {
    partie.saisie = ajouterChiffre(partie.saisie, b.dataset.chiffre);
    majSaisie();
  } else if (b.id === "touche-effacer") {
    partie.saisie = effacerChiffre(partie.saisie);
    majSaisie();
  } else if (b.id === "touche-valider" && peutValider(partie.saisie)) {
    repondre(Number(partie.saisie));
  }
});

/* Clavier (pratique pour essayer sur un ordinateur). */
document.addEventListener("keydown", (e) => {
  if (!$("confirmation").hidden && e.key === "Escape") { fermerConfirmation(); return; }
  if (ecranCourant !== "jeu" || !partie || partie.finie || partie.bloquee || $("pave").hidden) return;
  if (/^[0-9]$/.test(e.key)) {
    partie.saisie = ajouterChiffre(partie.saisie, e.key);
    majSaisie();
  } else if (e.key === "Backspace") {
    partie.saisie = effacerChiffre(partie.saisie);
    majSaisie();
  } else if (e.key === "Enter" && peutValider(partie.saisie)) {
    e.preventDefault();
    repondre(Number(partie.saisie));
  }
});

$("btn-rejouer").addEventListener("click", () => { if (derniereConfig) demarrerPartie(derniereConfig); });
$("btn-menu").addEventListener("click", allerAuMenu);
$("btn-scores-accueil").addEventListener("click", () => ouvrirScores(selection.parcours));
$("btn-scores-fin").addEventListener("click", () => ouvrirScores(partie && partie.config.parcours));
$("btn-retour-scores").addEventListener("click", fermerScores);

$("onglets-scores").addEventListener("click", (e) => {
  const b = e.target.closest("[data-parcours]");
  if (b) { ongletScores = b.dataset.parcours; majScores(); }
});

$("btn-effacer-scores").addEventListener("click", ouvrirConfirmation);
$("btn-annuler-effacer").addEventListener("click", fermerConfirmation);
$("btn-confirmer-effacer").addEventListener("click", () => {
  ecrire(CLE_SCORES, tableauxVides());
  fermerConfirmation();
  majScores();
});
$("confirmation").addEventListener("click", (e) => { if (e.target === $("confirmation")) fermerConfirmation(); });

/* Le chrono se recale dès que l'app revient au premier plan. */
document.addEventListener("visibilitychange", majChrono);
window.addEventListener("pageshow", majChrono);
window.addEventListener("focus", majChrono);

/* Utilisé plus tard par la mise à jour : on ne recharge jamais pendant une partie. */
window.calculMental = {
  ecran: () => ecranCourant,
  enPartie: () => ecranCourant === "jeu" && !!partie && !partie.finie
};

allerAuMenu();
