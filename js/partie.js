/* Calcul mental : règles d'une partie (module pur). */

export const DUREE_PARTIE_MS = 60000;
export const DUREE_RETOUR_MS = 500;   // coche ou croix affichée 0,5 seconde
export const ALERTE_SECONDES = 10;    // le chrono passe en rouge
export const POINTS_JUSTE = 3;
export const POINTS_FAUX = -1;
export const CHIFFRES_MAX = 3;

/* Le score ne descend jamais sous 0. */
export function nouveauScore(score, juste) {
  return Math.max(0, score + (juste ? POINTS_JUSTE : POINTS_FAUX));
}

/* Temps restant calculé à partir de l'heure réelle (horodatages en millisecondes),
   et non en comptant des ticks : il reste exact si l'app passe en arrière-plan. */
export function msRestantes(debut, maintenant) {
  return Math.max(0, DUREE_PARTIE_MS - (maintenant - debut));
}

/* Secondes affichées : 60 au départ, 0 à la fin (arrondi au supérieur). */
export function secondesRestantes(debut, maintenant) {
  return Math.ceil(msRestantes(debut, maintenant) / 1000);
}

export function estTerminee(debut, maintenant) {
  return msRestantes(debut, maintenant) === 0;
}

export function enAlerte(secondes) {
  return secondes <= ALERTE_SECONDES;
}

/* Saisie au pavé numérique : 3 chiffres au maximum, pas de zéro inutile en tête. */
export function ajouterChiffre(saisie, chiffre) {
  const c = String(chiffre);
  if (!/^[0-9]$/.test(c)) return saisie;
  if (saisie === "0") return c;
  if (saisie.length >= CHIFFRES_MAX) return saisie;
  return saisie + c;
}

/* « Effacer » supprime le dernier chiffre. */
export function effacerChiffre(saisie) {
  return saisie.slice(0, -1);
}

export function peutValider(saisie) {
  return saisie.length > 0;
}
