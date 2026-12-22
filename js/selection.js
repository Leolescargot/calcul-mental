/* Calcul mental : règles de sélection de l'écran d'accueil (module pur).
   Un état de sélection : { parcours: id | null, operations: [ids], niveau: 1 | 2 | 3 | null }.
   Papa n'a pas d'étape 2 : le choisir sélectionne d'office ses 4 familles et son niveau unique.
   Chaque fonction renvoie un nouvel état sans modifier l'ancien. */
import { PARCOURS, niveauxDe } from "./questions.js";

export const ETAT_VIDE = Object.freeze({ parcours: null, operations: [], niveau: null });

function idsOperations(parcours) {
  return PARCOURS[parcours].operations.map((o) => o.id);
}

/* Toucher un parcours le sélectionne ; le toucher à nouveau le désélectionne.
   Dans les deux cas, les choix de l'étape 2 sont effacés. */
export function choisirParcours(etat, parcours) {
  if (!PARCOURS[parcours]) return etat;
  if (etat.parcours === parcours) return { parcours: null, operations: [], niveau: null };
  if (PARCOURS[parcours].adulte) return { parcours, operations: idsOperations(parcours), niveau: niveauxDe(parcours)[0] };
  return { parcours, operations: [], niveau: null };
}

/* Sélectionne ou désélectionne une opération (gardées dans l'ordre du parcours). */
export function basculerOperation(etat, id) {
  if (!etat.parcours || PARCOURS[etat.parcours].adulte) return etat;
  const toutes = idsOperations(etat.parcours);
  if (!toutes.includes(id)) return etat;
  const choisies = new Set(etat.operations);
  if (choisies.has(id)) choisies.delete(id); else choisies.add(id);
  return { ...etat, operations: toutes.filter((x) => choisies.has(x)) };
}

/* « Tout en même temps » est actif exactement quand toutes les opérations sont choisies. */
export function toutActif(etat) {
  return !!etat.parcours && etat.operations.length === idsOperations(etat.parcours).length;
}

/* Toucher « Tout en même temps » sélectionne tout, ou désélectionne tout s'il était actif. */
export function basculerTout(etat) {
  if (!etat.parcours || PARCOURS[etat.parcours].adulte) return etat;
  return { ...etat, operations: toutActif(etat) ? [] : idsOperations(etat.parcours) };
}

export function choisirNiveau(etat, niveau) {
  if (!etat.parcours || PARCOURS[etat.parcours].adulte || !niveauxDe(etat.parcours).includes(niveau)) return etat;
  return { ...etat, niveau: etat.niveau === niveau ? null : niveau };
}

export function peutCommencer(etat) {
  return !!etat.parcours && etat.operations.length > 0 && etat.niveau !== null;
}

/* Remet d'aplomb un état relu dans le stockage (données anciennes ou abîmées). */
export function nettoyer(etat) {
  if (!etat || typeof etat !== "object" || !PARCOURS[etat.parcours]) return { ...ETAT_VIDE, operations: [] };
  if (PARCOURS[etat.parcours].adulte) return choisirParcours(ETAT_VIDE, etat.parcours);
  const toutes = idsOperations(etat.parcours);
  const ops = Array.isArray(etat.operations) ? etat.operations : [];
  return {
    parcours: etat.parcours,
    operations: toutes.filter((x) => ops.includes(x)),
    niveau: niveauxDe(etat.parcours).includes(etat.niveau) ? etat.niveau : null
  };
}
