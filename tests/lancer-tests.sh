#!/bin/sh
# Lance tous les tests avec le moteur JavaScript intégré à macOS (aucune installation).
# Utilisation, depuis le dossier du projet : ./tests/lancer-tests.sh
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
cd "$(dirname "$0")/.." || exit 1
statut=0
for f in tests/*.test.js; do
  "$JSC" -m "$f" || statut=1
done
if [ $statut -eq 0 ]; then echo "\nTous les tests sont réussis."; else echo "\nCertains tests ont échoué."; fi
exit $statut
