# Relais : ce qui change de la V3 à la V4

La V4, « Le Témoin », est une refonte. Le plan, le récit et les 41 œuvres ne changent pas. Tout le reste est repris : l'identité, la matière des murs, la mise en scène des œuvres, l'extérieur et l'interface. L'objectif est simple : qu'on se croie dans un vrai musée, et pas dans une démonstration technique.

Le dossier de la V3 (`Project NDI V3/`) n'a pas été modifié.

## En un coup d'œil

| | V3 | V4 |
|---|---|---|
| Identité | Papier et encre, accent rouge | Palette minérale (albâtre, calcaire, grès, charbon), laiton pour le fil, ocre rouge pour le présent |
| Typographie | Newsreader, Archivo | Bodoni Moda (monument), Newsreader (récit), Atkinson Hyperlegible Next (interface), Archivo (signalétique) |
| Murs et sols | Couleurs unies | Matières procédurales avec relief : enduit taloché, terrazzo à joints de laiton, parquet, pierre appareillée |
| Architecture | Murs simples | Plinthes à joint creux, gorges lumineuses, corniches, baies vitrées dans le hall |
| Œuvres | Socles et panneaux | Socles à joint d'ombre, vitrines, cimaises à cadre mouluré, cartels gravés, mises à distance au sol, projecteur par œuvre |
| Lumière | Ambiance de salle | Huit projecteurs réels (deux avec ombres) qui suivent le visiteur, réglés salle par salle |
| Extérieur | Façade et parvis | Façade de pierre de 1,5 m d'épaisseur, niche monumentale, emmarchement, rampes, bassins-miroirs, jardins, allée d'arbres, canal, ciel de l'heure bleue |
| Interface | Cartes flottantes | Bandeau de signalétique, cartel éditorial, plan d'architecte, rideau de chargement |

## 1. Une identité de musée

- **Le concept, « Le Témoin ».** Le Voyageur passe un témoin, comme dans une course de relais. Tout ce qui est transmis est en laiton : le fil au sol, la jauge des savoirs, les plaques. L'ocre rouge marque le présent : l'action principale, le seuil 2026 | 2027, la position du visiteur sur le plan.
- **Palette.** Toutes les couleurs sont définies dans `css/base.css` :

  | Rôle | Couleur |
  |---|---|
  | Albâtre (papier) | `#F6F3EE` |
  | Calcaire | `#E9E4DA` |
  | Grès | `#CFC6B6` |
  | Travertin | `#B9AC97` |
  | Charbon (encre) | `#1E1D1B` |
  | Graphite | `#55524C` |
  | Laiton | `#B08D57` |
  | Laiton bruni | `#7A5F33` |
  | Ocre rouge | `#A33B20` |

  Chaque salle a un pigment : Vivant `#3F6B50`, Cosmos `#26375F`, Planète `#8E4B22`, Savoirs `#6B4A30`, Dignité `#94504A`, Ensemble `#8A6118`, Agora `#3D3552`.
- **Quatre voix typographiques**, toutes hébergées avec le site sous licence OFL (voir `assets/polices/LICENCES.md`) :

  | Police | Rôle |
  |---|---|
  | Bodoni Moda | Le monument : enseigne, nom du musée, dates, chiffres, titres de salle |
  | Newsreader | Le récit : cartels, voix du Voyageur |
  | Atkinson Hyperlegible Next | L'interface, très lisible à petite taille |
  | Archivo | La signalétique : capitales espacées |

- **Les déliés du Bodoni ne disparaissent plus.** Dans les textures 3D, ses traits les plus fins s'effaçaient à distance : « Le Vivant » se lisait « Le \ivant ». Un léger contour de la même encre les épaissit juste assez.

## 2. L'architecture

- **Des matières avec du relief.** Chaque texture est calculée par le navigateur avec sa carte de relief : enduit taloché, terrazzo à joints de laiton tous les 1,60 m, parquet à lames et rainures, dalles, béton, pavés de granit, pierre appareillée à refends. Les sols ont chacun leur rugosité. Aucune image n'est téléchargée.
- **Les raccords d'un vrai bâtiment.**
  - Plinthes posées sur un joint creux sombre, qui détache le mur du sol.
  - Gorges lumineuses en haut des murs, avec un lavis de lumière sur le mur et au plafond, teinté pour chaque salle.
  - Murs du vestibule doublés sur leurs deux faces.
- **Le hall reçoit quatre hautes baies vitrées** à meneaux de bronze. Depuis le parvis, elles brillent d'une lumière chaude.
- **La grande porte se referme derrière le visiteur** une fois qu'il s'est avancé dans le hall, et se rouvre quand il revient vers elle. Porte close, l'extérieur n'est plus dessiné depuis l'intérieur.

## 3. La mise en scène des œuvres

- **Socles** arrondis, posés sur un joint d'ombre.
- **Pièces maîtresses** sous une vitrine cylindrique en verre, cerclée de laiton.
- **Cimaises** :
  - cadre mouluré en noyer, en laiton pour les pièces maîtresses, en bronze dans les salles sombres ;
  - filet de laiton intérieur ;
  - planche posée à hauteur d'œil.
- **Cartels gravés** dans le socle, en Bodoni : numéro et année.
- **Mise à distance** par un carré de laiton au sol autour de chaque socle, et un anneau sous chaque vitrine.
- **Un projecteur par œuvre.** Chaque projecteur est accroché au rail et orienté vers son œuvre. Huit vraies sources de lumière suivent le visiteur et éclairent les œuvres les plus proches. Les deux plus proches projettent des ombres douces. Elles changent d'œuvre en fondu, sans à-coup. Leur nombre ne varie jamais, donc les shaders ne sont jamais recompilés en pleine visite.
- **Ambiances revues salle par salle.** La lumière d'ambiance est baissée pour que les flaques de lumière des projecteurs se voient. Le plâtre des sculptures est moins blanc, pour garder le modelé.

## 4. L'extérieur

- **La façade.**
  - Pierre appareillée de 1,5 m d'épaisseur, pilastres, soubassement, frise et corniche.
  - Au centre, une niche de 7,4 × 8,6 m abrite la grande porte.
  - L'enseigne « RELAIS » est en laiton, en Bodoni, avec des inscriptions gravées dans la pierre.
  - Kakemonos ocre sur les ailes.
- **Le parvis.**
  - Bornes lumineuses.
  - Deux bassins-miroirs qui reflètent réellement la façade et les arbres.
  - Emmarchement de cinq marches à nez de laiton, rampes à 5 % de chaque côté.
  - Jardins et graviers le long des ailes.
  - Une esplanade basse prolongée par un canal et une allée d'une centaine d'arbres, dessinés en deux appels de dessin seulement (instanciation).
- **La lumière du soir.** Ciel de l'heure bleue, nuages éclairés par-dessous. Silhouette des bois et d'une ville aux fenêtres allumées à l'horizon. Façade éclairée en lumière rasante, niche et enseigne mises en lumière.
- **Les reflets** viennent d'un environnement de ciel dehors et d'un environnement de salle dedans. Le bon environnement est choisi à chaque changement de lieu.

## 5. L'interface

- **Un bandeau de signalétique** remplace les cartes flottantes :
  - une seule ligne de papier sous un filet de charbon ;
  - « RELAIS » en capitales Bodoni, puis le lieu en signalétique ;
  - à droite, le compteur « 12 / 41 transmis » et les outils, nommés en toutes lettres.
  - La progression court sous le bandeau, comme un fil de laiton.
- **L'accueil devient une page de titre** :
  - grand « Relais » en Bodoni, dates en italique ;
  - la parole du Voyageur sous un filet de laiton ;
  - deux entrées numérotées I. et II. comme des salles.
- **Le cartel devient éditorial** :
  - grande date en Bodoni, au pigment de la salle ;
  - planche dans un passe-partout ;
  - chiffre clé en Bodoni ;
  - la transmission du Voyageur sur une plaque de charbon, guillemet de laiton ;
  - échos vers d'autres œuvres en simple liste filetée.
- **Le plan devient un plan d'architecte**, en charbon sur papier, sur une trame de 2 m. La salle où l'on se trouve reçoit un lavis d'ocre. Les savoirs transmis sont en laiton bruni. Les numéros de salle sont en Bodoni.
- **Le rideau de chargement.** Pendant que le musée se construit, son plan se trace en laiton sur l'ardoise : d'abord les sols, puis les murs, puis le fil du parcours. Le message d'accueil est lisible pendant ce temps.
- **Des micro-interactions de 150 à 250 ms** : soulignés ocre sous les outils du bandeau, croix qui pivote, flèches qui avancent, listes qui s'indentent au survol. Toutes sont coupées avec « Animations réduites ».
- **Angles droits partout**, filets plutôt qu'ombres, aucune pastille arrondie.

## 6. L'accessibilité

- La police « Très lisible » passe à **Atkinson Hyperlegible Next**. Elle remplace alors les quatre voix, Bodoni compris.
- Les contrastes de la nouvelle palette sont vérifiés :
  - graphite sur albâtre : 7:1 ;
  - ocre sur albâtre : 6,1:1 ;
  - laiton bruni en texte : 5,8:1.
- Le contraste élevé fonce encore l'ocre.
- Mode texte, clavier, lecteur d'écran, voix, vue assise et animations réduites fonctionnent comme en V3.

## 7. La performance

| Point de vue | Appels de dessin |
|---|---|
| Parvis | 79 (environ 308 000 triangles) |
| Cosmos | environ 160 |
| Agora | 139 |

- Une centaine d'arbres en deux appels de dessin (instanciation).
- Architecture fusionnée par matériau, une fois par zone.
- Huit projecteurs fixes.
- Ombres limitées aux deux projecteurs les plus proches et recalculées seulement quand ils sont allumés.
- Tri par portes conservé ; porte d'entrée close, le parvis est écarté du rendu intérieur.
- Mode « économe » : trois projecteurs, sans ombres.

Aucune erreur dans la console sur les parcours testés : accueil, entrée, hall, nef, salles, Agora, parvis, mobile, mode texte et réglages d'accessibilité.

## Fichiers touchés

- **Nouveaux** : `docs/SYNTHESE-V3-V4.md`, `assets/polices/bodoni*.woff2`, `assets/polices/atkinson-next*.woff2`.
- **Modifiés en profondeur** :
  - `js/3d/architecture.js` : façade, extérieur, plinthes, gorges, baies ;
  - `js/3d/textures.js` : matières en relief, ciel, horizon ;
  - `js/3d/materiaux.js` ;
  - `js/3d/oeuvres3d.js` : socles, vitrines, cimaises, cartels ;
  - `js/3d/musee.js` : projecteurs, environnements, porte ;
  - `js/3d/ambiances.js` ;
  - `css/base.css`, `css/interface.css`.
- **Retouchés** : `index.html`, `css/polices.css`, `css/texte.css`, `js/main.js` (rideau), `js/plan-musee.js` (plan d'architecte), `js/ui/hud.js`, `js/ui/plan.js`, `js/ui/menu.js`, `js/visuels.js`, `data/musee.json` (pigments).
