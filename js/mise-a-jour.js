/* Calcul mental : installation hors ligne et mise à jour (option B).

   1. Au lancement, et à chaque retour de l'app au premier plan, on demande au navigateur
      de vérifier s'il existe une nouvelle version (sw.js modifié).
   2. La nouvelle version se télécharge en arrière-plan, sans gêner l'enfant.
   3. Dès qu'elle est prête ET que l'enfant est sur l'écran d'accueil, on l'active
      et la page se recharge (ses choix sont conservés). Jamais pendant une partie,
      ni sur l'écran de fin ou des scores. */

const ECRAN_SUR = "accueil";

function surEcranAccueil() {
  const app = window.calculMental;
  return !!app && app.ecran() === ECRAN_SUR && !app.enPartie();
}

async function demarrer() {
  if (!("serviceWorker" in navigator)) return;

  // Une page déjà contrôlée par une version précédente : seules ces pages se rechargent.
  const avaitUneVersion = !!navigator.serviceWorker.controller;
  let inscription;
  try {
    inscription = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
  } catch (e) {
    return; // pas de service worker (navigation privée, fichier ouvert en local…) : l'app marche quand même en ligne
  }

  let rechargementDemande = false;

  function recharger() {
    if (rechargementDemande) return;
    if (!surEcranAccueil()) return; // on réessaiera au prochain changement d'écran
    rechargementDemande = true;
    window.location.reload();
  }

  function essayerDActiver() {
    const enAttente = inscription.waiting;
    if (enAttente && navigator.serviceWorker.controller && surEcranAccueil()) {
      enAttente.postMessage("activer-nouvelle-version");
    }
  }

  // La nouvelle version a pris la main : recharger dès que l'enfant est sur l'accueil.
  let nouvelleVersionActive = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!avaitUneVersion) return; // toute première installation : rien à recharger
    nouvelleVersionActive = true;
    recharger();
  });

  // Une nouvelle version est trouvée : suivre son installation.
  inscription.addEventListener("updatefound", () => {
    const nouveau = inscription.installing;
    if (!nouveau) return;
    nouveau.addEventListener("statechange", () => {
      if (nouveau.state === "installed") essayerDActiver();
    });
  });

  // À chaque changement d'écran : activer ou recharger si c'était en attente.
  document.addEventListener("calcul-mental:ecran", () => {
    if (nouvelleVersionActive) recharger();
    else essayerDActiver();
  });

  function verifier() {
    inscription.update().catch(() => { /* hors ligne : on réessaiera plus tard */ });
  }

  // Sur iPhone et iPad, toucher l'icône réveille souvent l'app au lieu de la relancer :
  // on vérifie donc aussi à chaque retour au premier plan.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") verifier();
  });

  essayerDActiver(); // une version déjà téléchargée lors d'un lancement précédent
  verifier();
}

demarrer();
