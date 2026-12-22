# Calcul mental

Application web pour faire travailler le calcul mental aux enfants, en parties de 60 secondes :

- **Bidou** (CE1-CE2) : addition, soustraction, multiplication, double et moitié ;
- **Loupinette** (CM1-CM2) : addition et soustraction, multiplication, division, double et moitié.

Trois niveaux par parcours : facile (4 propositions), difficile (8 propositions), très difficile (pavé numérique).

Un troisième parcours, **Papa**, est réservé à un adulte : un seul niveau, **« Niveau Ganon »**, en parties de **2 minutes**, sans étape de choix. Les calculs mélangent avec la même probabilité 4 familles : chaînes de 3 ou 4 nombres de 1 à 999 avec + et − (calculées de gauche à droite), multiplications (facteurs de 2 à 99), divisions (on donne seulement le quotient) et carrés (1 à 25) ou cubes (1 à 12). Chaque nombre est tiré d'abord par son nombre de chiffres. Réponse au pavé, jusqu'à 4 chiffres, avec une touche « − » pour les résultats négatifs. Barème +3 / −1 **sans plancher** : le score peut être négatif, et un score nul ou négatif entre dans le tableau Papa s'il fait partie des 10 meilleurs. Meilleurs scores enregistrés sur l'appareil. Aucun compte, aucun serveur, aucune publicité : l'app fonctionne sans Internet une fois installée.

Adresse : **https://leolescargot.github.io/calcul-mental/**

---

## Installer l'app sur iPhone ou iPad

1. Avec une connexion Internet, ouvrez l'adresse ci-dessus dans **Safari** (pas dans Chrome ni dans une autre app).
2. Attendez que l'écran d'accueil de l'app soit affiché, puis patientez encore **quelques secondes** : l'app enregistre ses fichiers pour fonctionner hors ligne.
3. Touchez le bouton **Partager** (le carré avec une flèche vers le haut ; sur iPad, en haut de l'écran).
4. Faites défiler et touchez **« Sur l'écran d'accueil »**.
5. Vérifiez le nom (« Calcul mental »), puis touchez **Ajouter**.
6. **Ouvrez l'app une première fois depuis sa nouvelle icône, avec Internet.** C'est indispensable : l'app installée a sa propre mémoire (voir plus bas) et doit, elle aussi, enregistrer ses fichiers une première fois.

Ensuite, l'app s'ouvre et fonctionne **sans Internet**, même en mode avion.

### Important : toujours ouvrir l'app depuis son icône

Sur iPhone et iPad, une app ajoutée à l'écran d'accueil a **son propre stockage, séparé de Safari**. Les meilleurs scores enregistrés dans l'app installée ne sont donc **pas visibles dans Safari**, et inversement.

👉 Pour que les scores restent au même endroit, **ouvrez toujours l'app depuis son icône** sur l'écran d'accueil, jamais depuis Safari.

Si l'app est supprimée de l'écran d'accueil, ses meilleurs scores sont effacés avec elle.

---

## Mettre l'app à jour

### Sur l'iPhone ou l'iPad : rien à faire

Quand une nouvelle version est publiée :

1. ouvrez l'app depuis son icône **avec une connexion Internet** : la nouvelle version se télécharge discrètement en arrière-plan ;
2. elle s'installe dès que l'enfant est sur l'écran d'accueil de l'app (la page se recharge en une seconde, les choix et les scores sont conservés) ; **jamais pendant une partie**, ni sur l'écran de fin ;
3. au plus tard, elle est en place au lancement suivant.

Si la mise à jour semble ne pas arriver : fermez complètement l'app (balayez-la vers le haut dans le sélecteur d'apps), puis rouvrez-la deux fois avec Internet.

### Pour publier une nouvelle version (sur le Mac)

1. Modifiez les fichiers de l'app.
2. Dans `sw.js`, **augmentez de 1** le numéro `const VERSION = …;` : sans cela, les appareils garderaient l'ancienne version.
3. Lancez les tests (voir ci-dessous) : ils doivent tous réussir.
4. Déposez les fichiers modifiés sur GitHub : sur la page du dépôt, **Add file → Upload files**, glissez les fichiers (en gardant leurs dossiers), puis **Commit changes**. GitHub Pages met le site à jour en une à deux minutes.

---

## Lancer les tests

Les tests utilisent le moteur JavaScript déjà présent sur macOS : **aucune installation n'est nécessaire**. Dans le Terminal, depuis le dossier du projet :

```bash
./tests/lancer-tests.sh
```

Ils vérifient notamment, sur **10 000 tirages pour chacune des 24 combinaisons des enfants** (parcours, niveau, opération) et **pour chacune des 4 familles de Papa** (bornes recopiées du cahier des charges), que chaque calcul respecte les bornes prévues, que la réponse attendue est juste et que les propositions sont correctes (toutes différentes, entières, positives ou nulles, bonne réponse présente une seule fois et placée au hasard). Ils vérifient aussi les règles de sélection, de partie et de scores (60 s et plancher à 0 pour les enfants, 120 s sans plancher pour Papa), la conservation des scores déjà enregistrés lors de la mise à jour, et que tous les fichiers de l'app sont bien mis en cache pour le hors ligne.

Vérification réelle du hors ligne et des mises à jour, avec Firefox sans fenêtre (si Firefox est installé) :

```bash
python3 tools/verif-hors-ligne.py
```

Pour revoir 10 exemples de questions par combinaison :

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tools/exemples.js > EXEMPLES.md
```

---

## Contenu du projet

| Fichier | Rôle |
|---|---|
| `index.html` | La page unique de l'app (accueil, partie, fin, meilleurs scores) |
| `styles.css` | Les styles (polices système, aucune animation) |
| `js/questions.js` | Génération des calculs et des propositions de réponses |
| `js/selection.js` | Règles de l'écran d'accueil |
| `js/partie.js` | Règles d'une partie, propres à chaque parcours (durée, points, pavé numérique) |
| `js/scores.js` | Meilleurs scores |
| `js/app.js` | Interface : écrans, partie, enregistrement dans l'appareil |
| `js/mise-a-jour.js` | Installation hors ligne et mise à jour |
| `sw.js` | Service worker : copie des fichiers pour le hors ligne |
| `manifest.webmanifest` | Nom, icônes et mode plein écran de l'app installée |
| `icons/` | Icônes PNG (180, 192, 512 et 512 « maskable »), créées par `tools/icones.py` |
| `.nojekyll` | Demande à GitHub Pages de servir les fichiers tels quels |
| `tests/` | Tests automatiques |
| `tools/` | Outils : exemples, icônes, vérification hors ligne |
| `EXEMPLES.md` | 10 exemples de questions par combinaison, et par famille pour Papa |
| `VERIFICATIONS.md` | Vérifications à faire sur un vrai iPhone et un vrai iPad |

Les noms Mario, Donkey Kong, Bowser, Rusty, Nuage gris, Étoile de Feu et Ganon ne servent que de libellés de niveaux, en texte seul ; l'app ne contient aucune image ni aucun personnage officiel. Usage privé et familial.
