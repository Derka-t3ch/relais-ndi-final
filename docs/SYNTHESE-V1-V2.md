# Relais : ce qui change de la V1 à la V2

La V1, « 2046, avant d'oublier », était un musée de nuit en cinq salles. On y sauvait un souvenir par salle, à l'aide d'une caméra en orbite.
La V2, **Relais**, est un vrai bâtiment que l'on parcourt à pied. Ses sept salles réunissent quarante et une réussites humaines, de 2006 à 2046. Un Voyageur venu de 2046 les transmet avant de les oublier, et le visiteur finit par passer le témoin à son tour.

Le dossier de la V1 (`Project NDI/`) n'a pas été modifié.

## En un coup d'œil

| | V1 | V2 |
|---|---|---|
| Récit | Souvenirs du futur à sauver, ton nostalgique | Transmission : recevoir un savoir, le garder, le transmettre |
| Contenu | 20 œuvres, statut « réel / imaginé », collection Lépine | 41 œuvres sourcées, 48 sources, aucune étiquette réel / imaginaire |
| Horizons | Époques mêlées | Horizon I (2006–2026, les fondations) et Horizon II (2027–2046, les prolongements), de part et d'autre d'un seuil au sol |
| Catégories | 5 salles thématiques | 3 pôles : Sciences (3 salles), Humain (3 salles), Philosophie (l'Agora, obligatoire) |
| Espace | Salles posées dans le vide | Parvis, façade, hall, nef centrale, 6 salles en enfilade, rotonde : portes, seuils, signalétique |
| Caméra | Orbite autour d'un point | Visiteur à hauteur d'yeux, collisions, pilote automatique, fondus pour les longs trajets |
| Interface | Fenêtres superposées | Un seul panneau à la fois, des feuilles qui s'excluent, un guide qu'on active ou masque à tout moment |
| Jeu | Un souvenir par salle, une capsule | Savoirs reçus, rangs, 7 pièces maîtresses, 6 sceaux, échos, 10 jalons, transmission finale |

## 1. Le concept : de la nostalgie à la transmission

- **Ce qui disparaît.** La logique de souvenir (« sauver », « capsule », « avant d'oublier »), le ton nostalgique et l'étiquette « réel / imaginé » sur chaque œuvre. Le musée parle d'une seule voix, sans séparer ce qui est advenu de ce qui advient.
- **La tension qui structure tout.** Le Voyageur perd sa mémoire, alors que le visiteur l'acquiert. Cette tension se lit à trois niveaux :
  - **Scénographie** : chaque œuvre est en plâtre tant qu'on ne l'a pas reçue, puis passe à sa vraie matière (bronze, cuivre, verre, céramique…). Le musée se colore au fil de la visite.
  - **Récit** : le Voyageur introduit chaque salle. Chaque cartel se termine par « le savoir transmis », une phrase à retenir.
  - **Interface** : l'anneau de progression du bandeau, le carnet, puis le socle vide de l'Agora, qui attend la transmission du visiteur.
- **Une fin qui retourne le rôle.** À l'Agora, le visiteur choisit trois savoirs et écrit 180 caractères pour 2046. Le musée en fait une lettre datée, à copier, imprimer ou télécharger.

## 2. Le contenu : dense, vérifié, structuré

- **41 œuvres**, six par salle, trois avant le seuil 2026 | 2027 et trois après. L'Agora en compte cinq.
- **Chaque cartel** comporte une accroche datée, un chiffre clé, « pourquoi c'est une réussite », le savoir transmis, une section « pour aller plus loin », ses sources et les échos vers d'autres œuvres.
- **48 sources** institutionnelles ou primaires : agences (NASA, ESA, ESO, OMM, OMS), revues, textes officiels (EUR-Lex, traités de l'ONU). Le détail est dans [CONTENU-VALIDE.md](CONTENU-VALIDE.md).
- **Ce qui a été retiré** : les inventions de la collection Lépine, faute de pouvoir les vérifier.
- **Un emplacement d'image structuré par œuvre** (fichier, légende, piste de recherche, crédit, motif de secours). En attendant les images, une planche dessinée par le code s'affiche sur les stèles et dans les cartels. Voir [assets/visuels/LISEZMOI.md](../assets/visuels/LISEZMOI.md).
- **Les textes vivent dans `data/*.json`** : ils se corrigent sans toucher au code.

## 3. L'architecture : un musée, pas une galerie d'objets

**Le parcours conseillé** : Parvis → Hall → Le Vivant → Le Cosmos → La Planète → Nef du Temps → Les Savoirs → La Dignité → Ensemble → Nef → L'Agora.
Un **fil de laiton** incrusté au sol relie toutes les salles dans cet ordre. On peut le suivre ou le quitter à tout moment. Les salles communiquent aussi directement avec la nef.

| Lieu | Ambiance et décor |
|---|---|
| Parvis | Façade de pierre au crépuscule, lettres RELAIS en laiton, marquise, lampadaires, totem d'accueil |
| Hall | Dallage clair, caissons, oculus, texte du Voyageur au mur, plan mural, banque d'accueil, bancs, signalétique des pôles |
| Nef du Temps | Piliers et verrière. Au sol, une frise de 2006 à 2046 où chaque œuvre est une perle, allumée quand elle est reçue, et une arche au seuil 2026 \| 2027 |
| Le Vivant | Lumière verte, velum, nervures, double hélice en rotation lente |
| Le Cosmos | Salle sombre, mur d'étoiles, planétaire mécanique |
| La Planète | Lames de bois, mur de strates géologiques, courbes de niveau suspendues |
| Les Savoirs | Rayonnages chargés de livres, parquet, suspensions de laiton |
| La Dignité | Arcades, constellation de 180 petites lumières suspendues |
| Ensemble | Réseau de câbles et de nœuds au plafond : la coopération rendue visible |
| L'Agora | Rotonde sombre, coupole à oculus, faisceau de lumière, la question « Qu'est-ce qu'un progrès ? » en bandeau, socle du témoin au centre |

**La même grammaire dans chaque salle** :

- la question de la salle peinte sur le mur du fond ;
- au sol, un seuil de laiton marqué « 2026 | 2027 » ;
- des stèles avec l'image de l'œuvre, son année et son titre ;
- des socles éclairés par un cône de lumière ;
- la pièce maîtresse posée sur un socle rond cerclé de laiton ;
- un pupitre près de la sortie pour sceller la salle.

**Les repères** : panneaux au-dessus des portes (nom de la salle voisine et sens du parcours), plan mural dans le hall, minicarte, plan complet (touche `P`), bandeau du nom de salle à l'entrée.

## 4. La 3D : plus belle, plus stable

- **Identité visuelle « chaux et laiton »** : enduits, terrazzo, parquet, pierre, détails en laiton brossé, typographie de musée. Pas de néons ni de dégradés génériques. Chaque salle a sa palette et son matériau.
- **Lumière scénographique** : environnement doux, une lumière ambiante qui change d'une salle à l'autre, halos au sol, ombres de contact, occlusion aux pieds des murs et cônes de lumière sur les œuvres. Ce sont des effets peu coûteux, sans ombres dynamiques.
- **41 sculptures procédurales**, toutes différentes, une par œuvre (hélice coupée, miroir segmenté, goutte, balance…), en matériaux physiques.
- **Images intégrées dans l'espace** : chaque stèle porte l'image de son œuvre, et une image déposée dans `assets/visuels/` y remplace la planche dessinée. Le plan mural, le totem du parvis, les bannières et les titres de salle sont peints par le code.
- **Caméra et déplacements** :
  - visiteur à hauteur d'yeux ;
  - collisions contre les murs, les socles, les stèles et les piliers ;
  - pilote automatique (recherche de chemin A* puis lissage) qui contourne les obstacles et s'arrête face à l'œuvre ;
  - trajets de plus de 26 m en fondu, en finissant les 6 derniers mètres à pied pour garder ses repères ;
  - mode calme : pas de balancement, fondus directs.
- **Fluidité** :
  - Three.js n'est chargé qu'en mode 3D ;
  - les salles se construisent à la demande et seules les salles proches restent affichées ;
  - la géométrie est fusionnée par matériau ;
  - la résolution s'adapte, et le rendu ralentit au repos puis s'arrête quand l'onglet est caché ou qu'une feuille est ouverte.

## 5. L'interface : musée, pas tableau de bord

- **Un seul panneau à la fois**, sur la droite (en bas sur téléphone, sur le côté à l'horizontale). La vue 3D se décale pour garder l'œuvre visible.
- **Des feuilles qui s'excluent** : ouvrir le plan, le carnet ou le menu ferme le panneau et met la 3D en pause.
- **Le guide du Voyageur** : 13 étapes, en bandeau sombre en bas de l'écran. On l'active ou le masque à tout moment (bouton ou touche `G`) et il reprend où on l'avait laissé. Il conduit à pied d'étape en étape.
- **Un suivi discret** : anneau de progression et rang dans le bandeau, perles de la nef, jalons annoncés par un court bandeau, carnet complet sur demande.
- **Mode texte seul** : la visite complète sans 3D, choisie par le visiteur ou activée d'office si WebGL 2 manque.

## 6. Le jeu : la transmission comme progression

| Mécanique | Règle |
|---|---|
| Recevoir un savoir | Ouvrir un cartel puis « Recevoir ce savoir » : l'œuvre passe du plâtre à la matière et sa perle s'allume dans la nef |
| Rangs | Au seuil → Première lueur (1) → Copiste (8) → Archiviste (16) → Mémoire vive (26) → Relais (41) |
| Pièces maîtresses | 7, une par salle, signalées par un socle rond, un cercle de laiton et un badge |
| Sceaux | Une question par salle au pupitre (3 choix, avec indice). Bonne réponse = salle scellée. L'Agora pose une question ouverte, non notée |
| Échos | Liens d'une œuvre à l'autre, souvent d'un horizon à l'autre. Les suivre compte pour un jalon |
| Jalons | Premier relais, Les deux rives, Fil des Sciences, Fil de l'Humain, Les sept clés, Résonances, Les fondations, Les prolongements, La question ouverte, Passer le témoin |
| Transmission finale | 3 savoirs et 180 caractères, gravés sur le socle de l'Agora, puis une lettre à copier, imprimer ou télécharger |

La progression est enregistrée dans le navigateur (`localStorage`). On peut tout recommencer depuis le menu.

## 7. Accessibilité

- Tout le parcours se fait au clavier :
  - `ZQSD`, `WASD` et les flèches pour marcher ;
  - `Entrée` pour l'œuvre visée ;
  - `N` et `B` pour l'œuvre suivante et la précédente ;
  - `G`, `P` et `C` pour le guide, le plan et le carnet ;
  - `Échap` pour fermer.
- Le focus reste visible et revient à un endroit logique. Les annonces passent par une zone `aria-live`.
- Réglages : taille du texte (deux crans), contraste élevé, mouvement réduit (suit la préférence du système), texte seul, qualité 3D, sensibilité.
- Chaque cartel peut être lu à voix haute (synthèse vocale du navigateur).
- Sur téléphone, le panneau devient une feuille du bas, et un panneau latéral à l'horizontale.

## 8. Le code

- Site statique, sans compilation, en modules ES. Three.js 0.170 vient du CDN jsDelivr et n'est chargé qu'en mode 3D. Le projet pèse environ 0,5 Mo hors Three.js.
- Le code est découpé par responsabilité :
  - `js/3d/` : scène, architecture, ambiances, œuvres, formes, matériaux, textures, déplacement, navigation ;
  - `js/ui/` : accueil, cartel, guide, plan, carnet, menu, mode texte ;
  - `js/etat.js` : la progression ;
  - `js/plan-musee.js` : le plan du bâtiment, source unique pour la 3D, la minicarte et le plan.

## 9. Tests réalisés

Tests automatisés dans Chrome sans écran (rendu logiciel) :

- **Chemins** : les 59 points d'arrivée (œuvres, pupitres, socle, lieux) sont dégagés et joignables. Les 90 trajets possibles entre deux lieux ont tous un chemin.
- **Marche automatique** : 56 trajets simulés pas à pas arrivent à moins de 1 cm du but, sans jamais toucher un obstacle.
- **Marche libre** : 160 marches au hasard contre les murs (57 600 pas), sans aucune pénétration ni sortie du bâtiment.
- **Contrôles**, avec de vrais événements clavier et souris :
  - clavier, flèches, glisser, clic au sol ;
  - raccourcis `N`, `G`, `P`, `Échap` ;
  - reprise du rendu après fermeture d'une feuille.
- **Parcours de jeu complet** : recevoir, suivre un écho, sceller une salle (mauvaise puis bonne réponse), choisir trois savoirs au maximum, graver, lire la lettre, recharger la page et retrouver sa progression.
- **Guide** : les 13 étapes, chacune arrive dans la bonne salle avec le bon cartel.
- **Affichage** : bureau, téléphone en portrait et à l'horizontale, mode texte. Aucune erreur dans la console.

**À faire avant le dépôt** :

- remplir l'équipe et les défis dans `data/defis.json` ;
- ajouter les images ;
- ouvrir une fois chaque lien de source ;
- tester sur un vrai téléphone et avec un lecteur d'écran (NVDA ou VoiceOver).
