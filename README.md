# Shuffleboard AR

Un shuffleboard de bistrot en taille réelle, posé chez toi en réalité augmentée (Meta Quest), ou à jouer sur téléphone et ordinateur.

- Seul contre Marcel, Gégé, Mado ou Nino, sur quatre niveaux
- À deux en ligne avec un code de six chiffres et la voix
- Une série de huit palets pour battre ton record
- Trois longueurs de table : 2,7 m, 3,7 m et 6,7 m

## Fichiers

- `index.html` : le jeu complet, en une seule page (c'est elle qui est en ligne)
- `version.json` : numéro de version, pour proposer la mise à jour aux joueurs
- `source/` : le code d'origine, rangé par parties
- `construire.py` : fabrique `index.html` et `version.json` à partir de `source/` (`python3 construire.py`)

Polices Abril Fatface et Jost sous licence SIL OFL (textes dans `source/polices/`). Moteur 3D Babylon.js et liaison PeerJS chargés depuis jsDelivr.

Sons du dossier `sons/` (choc et ambiance de bistrot) créés avec ElevenLabs (elevenlabs.io), offre gratuite, usage non commercial.

## Interface commune

Les menus suivent la même feuille de style dans tous les jeux Ludaro (source/interface.css). L'original est dans le dépôt `ludaro`, `commun/interface.css`. Ici, on ne règle que les couleurs, avec les variables `--ui-*`.

## Espagnol

Les sources restent en français. `langue.json` donne l'espagnol de chaque texte et `langue.py` fabrique la page bilingue (mode d'emploi en tête du fichier). `construire.py` s'en charge.
