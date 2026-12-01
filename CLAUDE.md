# Paperclips

Bot de conseil et de clics automatiques pour Universal Paperclips, avec un simulateur hors navigateur qui sert d'étalon.

- Contexte (savoir, décisions, état, pièges) : `dev/contexte.md`. Registre de ce qui reste : `dev/AVANCEMENT.md`.
- Skills : `passation` (reprise, clôture), `document-versionne`, `interface-outil` pour le panneau du bot.
- Reprise : lire le contexte puis le registre ; `jeu/recuperer.sh` (code 2 = le jeu a changé en ligne : tout revérifier) ; `cd sim && npm ci && npm run parite`.
- Règles du projet : le jeu n'est pas commité (droits de Frank Lantz) ; toute mesure du bot se fait à graine fixe dans le simulateur, en ticks jusqu'à la fin, avec et sans triche séparément ; le bot clique les boutons du jeu et n'écrit pas ses variables, sauf par les fonctions de triche du jeu, chaque usage affiché.
