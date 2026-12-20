/* Calcul mental : meilleurs scores (module pur ; la lecture et l'écriture
   dans localStorage sont faites par app.js).
   6 tableaux de 10 : un par parcours et par niveau. Une ligne : { score, date } (date ISO). */
import { PARCOURS, NIVEAUX } from "./questions.js";

export const TAILLE_TABLEAU = 10;

export function cleTableau(parcours, niveau) {
  return parcours + "-" + niveau;
}

export function toutesLesCles() {
  const cles = [];
  for (const p of Object.keys(PARCOURS)) for (const n of NIVEAUX) cles.push(cleTableau(p, n));
  return cles;
}

export function tableauxVides() {
  const t = {};
  for (const c of toutesLesCles()) t[c] = [];
  return t;
}

/* Remet d'aplomb des données relues dans le stockage. */
export function nettoyerTableaux(donnees) {
  const t = tableauxVides();
  if (!donnees || typeof donnees !== "object") return t;
  for (const c of toutesLesCles()) {
    const lignes = Array.isArray(donnees[c]) ? donnees[c] : [];
    t[c] = lignes
      .filter((l) => l && Number.isInteger(l.score) && l.score > 0 && typeof l.date === "string" && !isNaN(Date.parse(l.date)))
      .slice(0, TAILLE_TABLEAU);
  }
  return t;
}

/* Insère un score dans un tableau trié. En cas d'égalité, le score le plus ancien reste devant.
   Un score de 0 n'est pas enregistré. Renvoie { tableau, rang } avec rang de 1 à 10, ou null. */
export function ajouterScore(tableau, score, dateIso) {
  if (!(Number.isInteger(score) && score > 0)) return { tableau: tableau.slice(), rang: null };
  let i = 0;
  while (i < tableau.length && tableau[i].score >= score) i++;
  if (i >= TAILLE_TABLEAU) return { tableau: tableau.slice(), rang: null };
  const nouveau = tableau.slice(0, i).concat([{ score, date: dateIso }], tableau.slice(i)).slice(0, TAILLE_TABLEAU);
  return { tableau: nouveau, rang: i + 1 };
}

/* Date au format JJ/MM/AAAA (heure locale). */
export function formaterDate(dateIso) {
  const d = new Date(dateIso);
  const deux = (n) => (n < 10 ? "0" : "") + n;
  return deux(d.getDate()) + "/" + deux(d.getMonth() + 1) + "/" + d.getFullYear();
}

/* « 1re », « 2e », « 3e »… */
export function rangEnToutesLettres(rang) {
  return rang === 1 ? "1re" : rang + "e";
}
