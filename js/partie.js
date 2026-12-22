/* Calcul mental : règles d'une partie (module pur). */

export const DUREE_PARTIE_MS = 60000;
export const DUREE_RETOUR_MS = 500;   // coche ou croix affichée 0,5 seconde
export const ALERTE_SECONDES = 10;    // le chrono passe en rouge
export const POINTS_JUSTE = 3;
export const POINTS_FAUX = -1;
export const CHIFFRES_MAX = 3;

/* Règles propres à chaque parcours : durée, plancher du score (null = pas de plancher),
   nombre maximal de chiffres de la réponse, touche « − » du pavé,
   et enregistrement des scores nuls ou négatifs dans le tableau. */
export const REGLES_ENFANTS = Object.freeze({ dureeMs: DUREE_PARTIE_MS, plancher: 0, chiffresMax: CHIFFRES_MAX, signeMoins: false, scoresNegatifs: false });
export const REGLES_PAPA = Object.freeze({ dureeMs: 120000, plancher: null, chiffresMax: 4, signeMoins: true, scoresNegatifs: true });
const REGLES = { bidou: REGLES_ENFANTS, loupinette: REGLES_ENFANTS, papa: REGLES_PAPA };

export function reglesDe(parcours) {
  return REGLES[parcours] || REGLES_ENFANTS;
}

/* +3 si juste, −1 si faux. Pour les enfants, le score ne descend jamais sous 0. */
export function nouveauScore(score, juste, regles = REGLES_ENFANTS) {
  const s = score + (juste ? POINTS_JUSTE : POINTS_FAUX);
  return regles.plancher === null ? s : Math.max(regles.plancher, s);
}

/* Temps restant calculé à partir de l'heure réelle (horodatages en millisecondes),
   et non en comptant des ticks : il reste exact si l'app passe en arrière-plan. */
export function msRestantes(debut, maintenant, dureeMs = DUREE_PARTIE_MS) {
  return Math.max(0, dureeMs - (maintenant - debut));
}

/* Secondes affichées : 60 (120 pour Papa) au départ, 0 à la fin (arrondi au supérieur). */
export function secondesRestantes(debut, maintenant, dureeMs = DUREE_PARTIE_MS) {
  return Math.ceil(msRestantes(debut, maintenant, dureeMs) / 1000);
}

export function estTerminee(debut, maintenant, dureeMs = DUREE_PARTIE_MS) {
  return msRestantes(debut, maintenant, dureeMs) === 0;
}

export function enAlerte(secondes) {
  return secondes <= ALERTE_SECONDES;
}

/* Saisie au pavé numérique : chaîne comme "", "-", "42" ou "-305".
   chiffresMax chiffres au maximum (le signe ne compte pas), pas de zéro inutile en tête. */
export function ajouterChiffre(saisie, chiffre, chiffresMax = CHIFFRES_MAX) {
  const c = String(chiffre);
  if (!/^[0-9]$/.test(c)) return saisie;
  const signe = saisie.startsWith("-") ? "-" : "";
  const corps = saisie.slice(signe.length);
  if (corps === "0") return signe + c;
  if (corps.length >= chiffresMax) return saisie;
  return signe + corps + c;
}

/* « Effacer » supprime le dernier caractère (un chiffre, ou le « − » resté seul). */
export function effacerChiffre(saisie) {
  return saisie.slice(0, -1);
}

/* Touche « − » (Papa seulement) : ajoute ou retire le signe, à tout moment. */
export function basculerSigne(saisie) {
  return saisie.startsWith("-") ? saisie.slice(1) : "-" + saisie;
}

/* « Valider » demande au moins un chiffre (un « − » seul ne suffit pas). */
export function peutValider(saisie) {
  return /[0-9]/.test(saisie);
}

/* Valeur numérique de la saisie ; « −0 » vaut 0. */
export function valeurSaisie(saisie) {
  return Number(saisie) || 0;
}
