# Relais : ce qui change de la V2 à la V3

La V3 garde la structure, le récit et l'allure de la V2 : le même parvis, le même hall, la même nef, les six salles en enfilade et la rotonde de l'Agora, avec les 41 mêmes œuvres. Elle améliore la finition. Le bâtiment est plus compact, la typographie plus soignée, l'entrée plus marquante et les réglages d'accessibilité plus complets. Le rendu est aussi plus léger.

Le dossier de la V2 (`Project NDI V2/`) n'a pas été modifié.

## En un coup d'œil

| | V2 | V3 |
|---|---|---|
| Emprise du bâtiment | environ 46 × 97 m | environ 38 × 80 m, même plan |
| Entrée | On passe une ouverture dans la façade | Une grande porte à deux vantaux s'ouvre, la lumière du hall se répand sur le parvis, puis on avance |
| Typographie | Polices système | Newsreader (cartels, titres), Archivo (signalétique), avec une voix propre à chaque salle |
| Enseigne | Lettres en blocs | « RELAIS » en lettres de laiton découpées, ombre portée sur la pierre |
| Projecteurs | Suspendus dans le vide | Accrochés à des rails (salles) ou à une couronne (Agora) |
| Vides | Murs du vestibule trop courts ; salles construites à la volée, vues vides à travers les portes | Murs prolongés et doublés ; tout est construit et compilé au chargement |
| Rendu | Tout ce qui est à deux portes de distance | Seulement ce que les portes laissent voir : de 2 à 9 fois moins d'appels de dessin |
| Accessibilité | Taille du texte, contraste, animations réduites | En plus : police très lisible, texte aéré, cartels lus à voix haute, point de vue assis |

## 1. L'architecture : plus compacte, même plan

- **Mêmes lieux, même ordre, mêmes portes.** Seules les dimensions changent. Elles sont toutes définies dans `js/plan-musee.js`, qui reste la source unique de la 3D, des collisions, du plan et de la minicarte.
- **Des trajets plus courts.** La nef passe de 48 à 38 m de long. Les ailes passent de 16 à 14 m de profondeur, et chaque salle perd 2 à 3 m de long. La frise des années, les piliers, les bannières et le fil de laiton sont recalculés à partir de ces mesures.
- **Plus de vides.** Les murs du vestibule rejoignent maintenant la paroi intérieure de la rotonde, et ils ont une face côté Agora. Un détecteur automatique fait le tour de chaque lieu et de chaque porte (8 directions, 2 inclinaisons), le fond de la scène peint en magenta : il ne reste aucun trou dans le bâtiment.
- **Des salles qui ne sont plus vides à travers une porte.** Tous les lieux sont construits au chargement, et leurs shaders sont compilés à l'avance. Chaque salle s'allume en douceur la première fois qu'on y entre.

## 2. L'entrée : une porte qui s'ouvre

- **Deux vantaux de bronze patiné.** Ils ont des panneaux en relief sur les deux faces, des barres de tirage et des plinthes de laiton.
- **Un rituel synchronisé.** Au clic sur « Entrer », la porte s'ouvre en 2,6 secondes et une flaque de lumière chaude s'étend sur le parvis. Le visiteur avance dès que le passage est assez large. Sur un appareil lent, il n'avance donc jamais vers une porte encore close.
- **Ouvrir soi-même.** Depuis le parvis, on peut aussi cliquer la porte, ou s'en approcher au clavier : elle s'ouvre d'elle-même.
- **Avec animations réduites**, elle s'ouvre presque d'un coup.

## 3. La direction artistique

- **Une typographie de musée, hébergée avec le site.**
  - **Newsreader** est un serif éditorial à axe optique. Il sert aux titres, aux cartels et à la voix du Voyageur.
  - **Archivo**, variable en graisse et en largeur, sert à la signalétique et à l'interface.
  - Les fichiers sont des sous-ensembles latins, environ 210 Ko au total, sous licence OFL (voir `assets/polices/LICENCES.md`).
- **Une voix par salle**, sur les murs comme dans l'interface (`TYPO_SALLES` dans `js/visuels.js`, `[data-salle]` dans `css/base.css`) :

  | Salle | Voix |
  |---|---|
  | Le Vivant | Serif italique léger, organique |
  | Le Cosmos | Capitales très larges et fines, comme une inscription d'observatoire |
  | La Planète | Capitales étroites et grasses, comme une signalétique de chantier |
  | Les Savoirs | Serif de bibliothèque, entre deux filets de laiton |
  | La Dignité | Capitales espacées, gravées |
  | Ensemble | Linéale très grasse et serrée, collective |
  | L'Agora | Grand serif italique, une question posée |

- **Une interface plus nette.**
  - Angles presque droits, filets de laiton, ombres courtes.
  - Le bandeau de salle devient un cartouche discret en haut à gauche. Il ne double plus le titre peint sur le mur.
  - L'accueil se retire en fondu au lieu de disparaître d'un coup.
- **Des détails corrigés.**
  - Projecteurs accrochés à des rails.
  - Bannières de la nef placées entre les piliers.
  - Enseigne au relief crédible.
  - Lampadaires et totem du parvis replacés sur la nouvelle façade.
- **Des animations discrètes.**
  - Poussière en suspension dans les rais de lumière du hall et de l'Agora.
  - Allumage progressif de chaque salle.
  - Ouverture de la porte.
  - Toutes sont coupées avec « Animations réduites ».

## 4. La performance

- **Tri par portes (portal culling).** À chaque image, une salle voisine n'est dessinée que si sa porte entre dans le champ de vision. À l'intérieur de cette salle, seuls les objets visibles par l'encadrement de la porte sont envoyés à la carte graphique, et ainsi de suite jusqu'à deux portes. Le calcul est prudent : un objet douteux est toujours dessiné.

  | Point de vue | V3 avant le tri | V3 avec le tri |
  |---|---|---|
  | Parvis, porte fermée | 345 appels de dessin | 37 |
  | Hall, regard vers la nef | 669 | 159 |
  | Seuil du Cosmos | 302 | 174 |

- Le reste de la V2 est conservé : rendu à la demande, résolution adaptative, une image sur deux au repos.

## 5. L'accessibilité

Le menu « Réglages » est maintenant rangé en trois groupes : Lire, Se déplacer, Appareil.

- **Police très lisible** : Atkinson Hyperlegible, dessinée par le Braille Institute pour les personnes malvoyantes. Ce réglage supprime toutes les italiques.
- **Texte aéré** : interligne, espacement des lettres et des mots augmentés, selon le critère WCAG 1.4.12. Il aide notamment les personnes dyslexiques.
- **Lire les cartels à voix haute** : la synthèse vocale de l'appareil démarre à l'ouverture de chaque cartel.
- **Point de vue assis** : le regard passe de 1,62 m à 1,24 m, à la hauteur d'une personne en fauteuil roulant ou d'un enfant.
- **Le mode texte** reprend la voix typographique de chaque salle dans ses titres.
- Tous ces réglages se combinent avec la taille du texte, le contraste élevé et les animations réduites, déjà présents en V2.

## Fichiers touchés

- **Nouveaux** : `css/polices.css`, `assets/polices/`, `docs/SYNTHESE-V2-V3.md`.
- **Modifiés en profondeur** : `js/plan-musee.js` (dimensions), `js/3d/architecture.js` (porte, enseigne, vestibule), `js/3d/musee.js` (porte, allumage, tri par portes, préchargement), `js/3d/ambiances.js` (rails, poussière, décor recalé), `js/3d/textures.js` et `js/visuels.js` (typographie par salle).
- **Retouchés** : `index.html`, `css/base.css`, `css/interface.css`, `css/texte.css`, `js/main.js`, `js/etat.js`, `js/ui/*.js`.
