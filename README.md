# Relais · Musée des réussites humaines 2006 → 2046

Nuit de l'Info 2026, **version finale** : la V5 « Le Témoin » (immersion cinématique) avec tous les défis de la V2 (copilote IA, fiche Caméléon, serveur MCP et assistant holographique) et le dernier défi, le Salon Souterrain.

Équipe (Licence informatique EDN) : Abdelkader Boutchiche, Joseph Simon, Sofian Loucif, Donovan Debohi, Eugene Anoumouvi.

> Je viens de 2046. Ce que je sais s'efface un peu plus chaque jour. J'ai bâti ce musée pour vous le transmettre avant de le perdre.

Un musée en 3D que l'on parcourt à pied, de 2006 à 2046. Il réunit 41 réussites humaines en trois pôles (Sciences, Humain, Philosophie) et sept salles.
Chaque savoir reçu passe du plâtre au bronze. À la fin, c'est le visiteur qui passe le témoin.

- Les défis intégrés (copilote IA, Caméléon, MCP, assistant) : section [Défis](#défis) ci-dessous, [docs/MCP.md](docs/MCP.md) et [docs/ASSISTANT.md](docs/ASSISTANT.md)
- Ce qui change depuis la V4 (fluidité, lumière, scénographie, hall, nature, animations) : [docs/SYNTHESE-V4-V5.md](docs/SYNTHESE-V4-V5.md)
- Ce qui change depuis la V3 (identité, architecture, mise en scène des œuvres, extérieur, interface) : [docs/SYNTHESE-V3-V4.md](docs/SYNTHESE-V3-V4.md)
- Ce qui avait changé depuis la V2 : [docs/SYNTHESE-V2-V3.md](docs/SYNTHESE-V2-V3.md)
- Ce qui avait changé depuis la V1 : [docs/SYNTHESE-V1-V2.md](docs/SYNTHESE-V1-V2.md)
- Le contenu, ses sources et les emplacements d'images : [docs/CONTENU-VALIDE.md](docs/CONTENU-VALIDE.md)

## Lancer

Le site est statique et n'a rien à compiler. Il faut seulement un petit serveur local, car le navigateur refuse de charger les modules JS et les fichiers `data/*.json` depuis `file://`.

```bash
cd "Project NDI Final"
python3 serveur/relais_mcp.py
```

Ouvrez ensuite <http://localhost:8000>. Ce serveur unique (Python standard) sert le site, le serveur MCP (`/mcp`), l'assistant (`/assistant/*`) et les routes IA des défis 2 et 3 (`/api/copilote`, `/api/cameleon`).

- **Avec Claude** (facultatif) : `pip install -r serveur/requirements.txt` puis `ANTHROPIC_API_KEY=...` (PowerShell : `$env:ANTHROPIC_API_KEY="..."`). Sans clé, tout fonctionne en mode hors ligne (réponses tirées des cartels).
- **Site statique seul** : `python3 -m http.server 8003` marche aussi ; le copilote et l'assistant répondent alors hors ligne et le bouton « MCP » reste masqué.
- **Serveur du défi 2 seul** : `python "defi 2/serveur.py"` (site + `/api/copilote` + `/api/cameleon`, sans MCP).
- **Docker** : `docker build -t relais .` puis `docker run -p 8000:8000 -e ANTHROPIC_API_KEY=... relais`.

- **La 3D** charge Three.js 0.170 depuis le CDN jsDelivr, ce qui demande une connexion Internet. Elle demande aussi WebGL 2, présent dans tout navigateur récent.
- **Sans WebGL 2, ou si le CDN est injoignable**, le musée bascule tout seul en visite texte. On peut aussi choisir « Visite en texte seul » dès l'accueil.
- **Mise en ligne** : déposez le dossier tel quel sur un hébergement statique (GitHub Pages, Netlify, serveur de l'école).

## Visiter

| Action | Souris ou doigt | Clavier |
|---|---|---|
| Regarder | Glisser | `←` `→` |
| Marcher | Cliquer le sol | `Z` `Q` `S` `D`, `W` `A` `S` `D` ou `↑` `↓`, `Maj` pour aller plus vite |
| Examiner une œuvre | Cliquer l'œuvre | `Entrée` face à l'œuvre |
| Œuvre suivante / précédente | Flèches du cartel | `N` / `B` |
| Guide du Voyageur | Bouton « Guide » | `G` |
| Plan | Bouton « Plan » ou la minicarte | `P` |
| IA du musée (défi 2) | Bouton « IA » | `I` |
| Table de Casse | Bouton des jetons | `T` |
| Salon Souterrain | Lien de l'accueil ou de la visite en texte | `U` (au salon : `+` `−` mise, `1` `2` `3` carte, `V` `C` `R` `A` angles, `Échap` pour remonter) |
| Visiter avec une IA (MCP) | Bouton « MCP » (si le serveur MCP est actif) | `M` |
| Assistant holographique | Bouton « Assistant » en bas à droite | |
| Carnet de transmission | Anneau de progression | `C` |
| Fermer | × | `Échap` |

La molette fait un pas en avant ou en arrière. Dans le plan, un clic sur une salle ou une œuvre vous y conduit. Depuis le parvis, cliquer la grande porte l'ouvre.

**Réglages d'accessibilité** (Menu, onglet « Réglages », ou lien sur l'accueil) :

- **Lire** : taille du texte, police très lisible (Atkinson Hyperlegible Next, sans italiques), texte aéré (WCAG 1.4.12), contraste élevé, cartels lus à voix haute.
- **Se déplacer** : animations réduites (fondus, porte ouverte d'un coup), point de vue assis (regard à 1,24 m), vitesse du regard, visite en texte seul.
- **Appareil** : qualité 3D (auto, haute, économe).

Les réglages sont gardés dans le navigateur (`localStorage`), comme la progression.

**Adresses directes** (pratiques pour une démonstration) :

- `#/` : accueil
- `#/hall`, `#/nef` : le hall, la nef
- `#/salle/cosmos` : une salle
- `#/salle/cosmos/jwst` : une œuvre

## Défis

| Défi | Où le voir | Fichiers |
|---|---|---|
| **Défi 2 · Copilote IA du musée** : conseille une salle, explique une œuvre, oriente ; répond à partir des seuls cartels, avec un mode hors ligne | Accueil (« Poser une question à l'IA »), bouton « IA », touche `I`, lien jury `?ia=question` (ex. <http://localhost:8000/?ia=Quelle%20salle%20choisir%20%3F>), page <http://localhost:8000/defi%202/> | `js/ui/copilote.js`, `js/ui/ia-reponses.js` (moteur hors ligne), `defi 2/` (serveur, prompt, page de test) |
| **Défi 3 · Decathlon, fiche produit Caméléon** : fiche vélo ou chaussettes réécrite selon le niveau et le mode de lecture | Accueil, Menu > À propos, <http://localhost:8000/defi%203/> | `defi 3/` |
| **Défi MCP · Une IA qui visite le musée** : 20 outils MCP, code de visite, accord du visiteur, photo de la scène, parcours et messages dans la boîte du guide | Bouton « MCP », touche `M`, [docs/MCP.md](docs/MCP.md) | `serveur/`, `js/ia.js`, `js/ui/ia.js`, `js/ui/guide.js` |
| **Défi 1 · La Table de Casse** (partenaire CGI) : bluff du Voyageur sous chaque cartel, coup du pupitre, jetons sans valeur, rôles, High Roller, Heist Log, 404 « Vault Not Found » | Bouton des jetons, touche `T`, [DEFI1_JURY_GUIDE.md](DEFI1_JURY_GUIDE.md) | `js/casse/`, `js/ui/table.js`, `js/ui/heist.js`, `css/casse.css`, `data/casse.json`, `data/bluffs.json`, `netlify/functions/croupier.mjs`, `404.html` |
| **Salon Souterrain · The Underground Vault** : casino clandestin Art Déco sous le musée ; trois cartes tirées d'un cartel, une ment ; trois automates (la Calculatrice, le Flambeur, le Miroir) et le croupier AURUM-7 ; hologrammes 3D, vue texte de repli | Touche `U`, adresse `#/salon`, lien de l'accueil | `js/salon/` (dont la Roue du Sablier), `js/sons.js`, `css/salon.css`, tests : `npm test` |
| **Assistant holographique** : comprend une demande en français et déclenche la fonctionnalité, avec ou sans clé d'API | Bouton « Assistant » en bas à droite, [docs/ASSISTANT.md](docs/ASSISTANT.md) | `js/assistant/`, `js/ui/assistant.js`, `js/ui/hologramme.js`, `css/assistant.css`, `serveur/assistant.py` |

Tests du serveur : `cd serveur && python -m unittest discover -s tests`.

## Structure

```
index.html            Structure accessible : bandeau, panneau, guide, feuilles (plan, carnet, menu), accueil
css/
  polices.css         Polices hébergées (Bodoni Moda, Newsreader, Atkinson Hyperlegible Next, Archivo)
  base.css            Couleurs, typographie, voix par salle, boutons, réglages d'accessibilité
  interface.css       Interface en 3D : bandeau, panneau-cartel, guide, plan, carnet, téléphone
  texte.css           Visite en texte seul
data/
  musee.json          Identité, horizons, pôles, salles (question, quiz), rangs, jalons, étapes du guide
  oeuvres.json        Les 41 œuvres : textes, chiffres, sources, emplacement d'image, sculpture, échos
  defis.json          Équipe et défis Nuit de l'Info (affichés dans Menu > À propos)
js/
  main.js             Point d'entrée : adresses, modes 3D / texte, liaisons entre interface et 3D
  donnees.js          Chargement des données et accès (par salle, par horizon…)
  etat.js             Progression : savoirs reçus, sceaux, échos, jalons, transmission finale (localStorage)
  plan-musee.js       Plan du bâtiment : salles, portes, emplacements, parcours (source unique pour 3D et plans)
  visuels.js          Planches dessinées, familles de polices, voix typographique de chaque salle
  outils.js           Petites fonctions communes (DOM, voix, annonces)
  ui/                 accueil, cartel, guide, hud (bandeau), plan, carnet, menu, texte
  3d/
    musee.js          Scène, rendu, tri par portes, grande porte, entrées, sélection, boucle (mode 3D seulement)
    architecture.js   Murs, sols, plafonds, portes, rotonde, façade, grande porte, enseigne
    ambiances.js      Lumière par salle, décors, signalétique, rails des projecteurs, poussière
    oeuvres3d.js      Socles, stèles, plaques, pupitres, socle du témoin
    formes.js         Les 41 sculptures procédurales
    materiaux.js      Matériaux (enduits, sols, laiton, passage du plâtre au bronze)
    textures.js       Textures générées (enduit, terrazzo, parquet, textes, stèles)
    deplacement.js    Collisions et marcheur (clavier, pilote automatique)
    navigation.js     Graphe de navigation et recherche de chemin (A*)
    outils3d.js       Aides géométriques
assets/polices/       Polices WOFF2 (licence OFL, voir LICENCES.md)
assets/visuels/       Images des œuvres (voir LISEZMOI.md)
docs/                 Synthèses V1 → V2, V2 → V3, V3 → V4 et V4 → V5, contenu validé
outils/
  generer-contenu.py  Régénère docs/CONTENU-VALIDE.md depuis les JSON
```

## Modifier sans toucher au code

- **Textes des œuvres** : `data/oeuvres.json`. Après une modification, relancez `python3 outils/generer-contenu.py` pour mettre à jour `docs/CONTENU-VALIDE.md`.
- **Salles, questions des pupitres, guide, rangs, jalons** : `data/musee.json`.
- **Images** : déposez `assets/visuels/<id>.webp`, puis passez `visuel.disponible` à `true`. Le détail est dans [assets/visuels/LISEZMOI.md](assets/visuels/LISEZMOI.md).
- **Équipe et défis** : `data/defis.json`. Ils s'affichent dans Menu, onglet « À propos ».

Pour ajouter ou déplacer une œuvre, il faut aussi respecter la disposition : six œuvres par salle (trois par horizon) et cinq dans l'Agora. Les emplacements sont calculés dans `js/plan-musee.js`.

## Avant le dépôt

- [x] Équipe et défis remplis dans `data/defis.json`.
- [ ] Images ajoutées, avec leurs crédits.
- [ ] Chaque lien de source ouvert une fois (les calendriers des programmes évoluent).
- [ ] Test au clavier seul, puis avec NVDA ou VoiceOver en mode texte.
- [ ] Test sur un vrai téléphone, en portrait et à l'horizontale, et en navigation privée.

## Crédits techniques

[Three.js](https://threejs.org) (licence MIT), chargé depuis jsDelivr. Polices Bodoni Moda, Newsreader, Atkinson Hyperlegible Next et Archivo (licence OFL), hébergées avec le site. Tout le reste est généré par le code : sculptures, textures, planches et plans.
