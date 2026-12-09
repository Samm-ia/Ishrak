# Ishrak — إشراق

Une petite app pour lire le Coran chaque jour, en arabe et en français. Sans pub, sans compte, et elle marche hors ligne.

- Affichage au choix : arabe seul, français seul, ou les deux
- Tajwid en couleurs (désactivable)
- L'app rouvre exactement au verset où on s'est arrêtée
- Surlignage en 4 couleurs et notes personnelles sur chaque verset
- Un carnet qui rassemble tous les surlignages et toutes les notes
- Sauvegarde et restauration dans un fichier (Réglages → Mes données)
- S'installe sur l'écran d'accueil et fonctionne sans connexion

Les données personnelles restent dans le téléphone (localStorage). Rien n'est envoyé nulle part.

## Sources

- Texte arabe : [Tanzil](https://tanzil.net), *Quran Text*, écriture uthmani, v1.1. CC BY 3.0, reproduit sans modification (voir `data/LICENCE-TANZIL.txt`).
- Traduction : Muhammad Hamidullah, telle que diffusée par Tanzil.
- Tajwid : annotations [quran-tajweed](https://github.com/cpfair/quran-tajweed) de Collin Fair, CC BY 4.0, recalées sur le texte Tanzil par `tools/build-tajweed.py`. Le texte arabe lui-même n'est pas modifié.
- Polices (SIL OFL) : Amiri Quran, Scheherazade New, Fraunces, DM Mono, Caveat. Elles sont hébergées dans le dossier `fonts/`.

## Développement

Pas de compilation. Pour essayer en local :

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Pour régénérer les données ou les polices : `python3 tools/build-data.py /tmp/ishrak`, puis `python3 tools/build-tajweed.py /tmp/ishrak`, et `python3 tools/fetch-fonts.py fonts`.

**Avant chaque mise en ligne**, augmente `VERSION` dans `sw.js`. Sinon, les téléphones garderont l'ancienne version en mémoire.
