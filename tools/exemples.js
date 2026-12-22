/* Affiche 10 exemples de questions par combinaison (parcours, niveau, opération), en Markdown.
   Utilisation, depuis le dossier du projet :
     /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tools/exemples.js > EXEMPLES.md */
import { PARCOURS, combinaisons, genererQuestion } from "../js/questions.js";

const afficher = typeof print === "function" ? print : (s) => console.log(s);
const NB = 10;

afficher("# Exemples de questions");
afficher("");
afficher("10 exemples tirés au hasard pour chaque parcours, niveau et opération. La bonne réponse est **en gras**.");
afficher("Les niveaux 2 et 3 ont les mêmes bornes ; au niveau 3, la réponse se tape sur le pavé numérique. Papa n'a que ce niveau (Niveau Ganon).");

let parcoursCourant = null;
for (const c of combinaisons()) {
  const p = PARCOURS[c.parcours];
  if (c.parcours !== parcoursCourant) {
    parcoursCourant = c.parcours;
    afficher("\n# Parcours " + p.nom);
  }
  const nomOp = p.operations.find((o) => o.id === c.operation).nom;
  afficher("\n## " + p.niveaux[c.niveau] + " · " + nomOp + "\n");
  afficher(c.niveau === 3 ? "| # | Calcul | Réponse attendue |\n|---|---|---|" : "| # | Calcul | Propositions |\n|---|---|---|");
  let prec = null;
  for (let i = 1; i <= NB; i++) {
    const q = genererQuestion({ parcours: c.parcours, niveau: c.niveau, operations: [c.operation] }, prec);
    const calcul = q.texte + (q.consigne ? " *(" + q.consigne + ")*" : "");
    const droite = q.propositions
      ? q.propositions.map((x) => (x === q.reponse ? "**" + x + "**" : String(x))).join(" · ")
      : "**" + String(q.reponse).replace("-", "\u2212") + "**";
    afficher("| " + i + " | " + calcul + " | " + droite + " |");
    prec = q;
  }
}
