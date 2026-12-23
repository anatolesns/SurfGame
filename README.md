# Houle

[![La vague de Houle au coucher du soleil](public/apercu.jpg)](https://anatolesns.github.io/SurfGame/)

**[Jouer dans le navigateur](https://anatolesns.github.io/SurfGame/)**, sans rien installer.

Un jeu de surf en 3D dans le navigateur : une vague creuse sans fin, une île tropicale et quatre
lumières, de l'aube à la nuit. Le décor, les surfeurs, la musique et les bruits de l'océan sont tous
fabriqués par le code, sans image ni son importé.

![Les quatre lumières du jeu : aube, zénith, couchant et nuit](docs/lumieres.jpg)

## Lancer sur sa machine

Il faut Node 22.12 ou plus récent.

```bash
npm install
npm run dev
```

Le jeu s'ouvre sur <http://localhost:5199>.

| Commande               | Effet                                                       |
| ---------------------- | ----------------------------------------------------------- |
| `npm run build`        | Construit le site dans `dist/`                              |
| `npm run build:single` | Construit un seul fichier HTML autonome dans `dist-single/` |
| `npm run check`        | Vérifie la mise en forme, le code, les types et les tests   |

À chaque envoi sur la branche `main`, GitHub lance ces vérifications, construit le site et met la page
du jeu à jour (`.github/workflows/pages.yml`).

## Jouer

| Action                         | Clavier    | Manette             | Écran tactile                  |
| ------------------------------ | ---------- | ------------------- | ------------------------------ |
| Descendre et remonter la vague | ← → ou Q D | Stick gauche        | Pouce gauche, gauche et droite |
| Accélérer, freiner             | ↑ ↓ ou Z S | Gâchettes ou stick  | Pouce gauche, haut et bas      |
| Se lever, décoller, attraper   | Espace     | Bouton du bas (A/✕) | Pouce droit                    |
| Pause                          | Échap ou P | -                   | Bouton en haut à droite        |
| Son, plein écran               | M, F       | -                   | Boutons en haut des menus      |

- **Surfer** : une vague notée sur 10, jusqu'à la chute.
- **Balade** : la même vague, mais une chute vous y replace.
- **En l'air** : gauche et droite font tourner, Espace attrape la planche. Il faut retomber droit.
- **Dans le tube** : ralentir pour y entrer, accélérer pour en sortir avant que la mousse arrive.

## Le code

| Dossier       | Rôle                                                                          |
| ------------- | ----------------------------------------------------------------------------- |
| `src/wave`    | Forme de la vague, son rythme et le rendu de l'eau                            |
| `src/ride`    | Physique du surf : glisse, sauts, chutes, pilote automatique                  |
| `src/score`   | Figures, séries et note                                                       |
| `src/game`    | Déroulé d'une partie, commandes, caméras, conseils, records                   |
| `src/surfer`  | Corps, vêtements, planches et mouvements des deux surfeurs                    |
| `src/scenery` | L'île : relief, végétation, plage, maisons                                    |
| `src/life`    | Oiseaux, dauphins, bateaux et leurs passagers                                 |
| `src/world`   | Ciel, nuages et lumières                                                      |
| `src/fx`      | Embruns, sillage et finition de l'image                                       |
| `src/audio`   | Musique et sons, calculés au lancement                                        |
| `src/ui`      | Écrans et affichage en jeu                                                    |
| `dev`         | Pages d'essai d'un élément à la fois, par exemple `/dev/surfer.html`          |
| `tools`       | `shot.mjs` photographie une page dans un vrai Chrome, `sheet.py` les assemble |

L'image s'adapte seule : si la machine peine, la définition baisse juste assez pour rester fluide,
puis remonte dès que possible.

## Crédits

- Rendu 3D : [Three.js](https://threejs.org).
- Polices : [Shrikhand](https://fonts.google.com/specimen/Shrikhand) et
  [Figtree](https://fonts.google.com/specimen/Figtree).
- Forme de la vague : [New, 1983](https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/abs/class-of-elliptical-freesurface-flows/A9F414B83321C675C69F9A86F72124DF) et
  [arXiv 2103.05851](https://arxiv.org/abs/2103.05851).
- Rendu de l'eau, pour l'inspiration : [web-ocean](https://github.com/noniv/web-ocean) et
  [GodotOceanWaves](https://github.com/sebbasim/GodotOceanWaves).

## Licence

Le code est sous licence [MIT](LICENSE).
