# Relais : ce qui change de la V4 à la V5

La V5 garde le plan, le récit, les 41 œuvres et l'identité « Le Témoin » de la V4. Elle travaille sur trois points :

- la fluidité et la netteté du rendu ;
- une lumière qui accompagne le visiteur d'un lieu à l'autre ;
- une scénographie plus riche : hall, nef, portails, nature, animations.

Le dossier de la V4 (`Project NDI V4/`) n'a pas été modifié. La V5 se lance sur le port 8003.

## En un coup d'œil

| | V4 | V5 |
|---|---|---|
| Rendu au repos | Une image sur deux | Toutes les images, qualité adaptée par niveaux |
| Regard et rotation | Directs | Amortis : souris, doigt et clavier avec inertie |
| Changement de lieu | Ambiance changée d'un coup | Fondu de lumière, de couleur et d'exposition selon la position |
| Plan | Plan statique | Mini-carte en temps réel, nom du lieu, grand plan qui suit le visiteur |
| Chargement | Rideau | Jauge de progression, construction par étapes, textures préchargées |
| Hall | Banque et panneaux | Hall monumental : installation « Le Relais », banque sculptée, rose des salles, totem, banc |
| Nef | Murs et frise | Plafond à caissons animé, appliques réelles, baguettes cinétiques, anneau suspendu, guides au sol |
| Portes | Encadrements identiques | Un portail par thème de salle |
| Extérieur | Arbres en boules, ciel fixe | Arbres ramifiés de trois essences dans le vent, ciel peint aux nuages mobiles |
| Animations | Vivant, Cosmos, Planète, Agora | En plus : poussière dans les faisceaux, Savoirs, Dignité, Ensemble, nef, hall |

## 1. Fluidité et netteté

- **Toutes les images sont rendues.** La V4 n'en rendait qu'une sur deux au repos, ce qui faisait saccader les animations à 30 images par seconde.
- **Qualité adaptative en quatre niveaux.** Le rendu mesure sa cadence sur des fenêtres de 2 s :
  - sous 48 images par seconde, il baisse d'un niveau (définition, puis fréquence des ombres) ;
  - après trois fenêtres confortables, il remonte.
  - La définition ne descend jamais sous 85 % de l'écran.
- **Netteté.**
  - Définition jusqu'à 2× sur les écrans denses, et 1× en mode économe.
  - Filtrage anisotrope jusqu'à 16× : les sols vus en biais ne scintillent plus.
  - Antialiasing matériel conservé.
- **Moins d'appels de dessin.**
  - Chaque lieu fusionne son architecture fixe par matériau.
  - Les textures dessinées de chaque lieu sont rangées dans un atlas.
  - Ce qui bouge ou se clique reste à part.
- **Ombres à la demande.** Elles sont recalculées à tour de rôle, ou seulement quand un projecteur change d'œuvre.
- **Tri par portes à trois portes de profondeur.** Les enfilades lointaines ne laissent plus de vide.
- **Regard amorti.**
  - La souris et le doigt sont rendus en environ 60 ms, sans à-coup.
  - La rotation au clavier accélère et freine en douceur.
  - En mode calme, tout est immédiat.
- **Chargement progressif.**
  - Le parvis et le hall sont construits d'abord.
  - La jauge du rideau avance à chaque étape.
  - Les shaders sont compilés d'avance, et les textures envoyées à la carte graphique avant l'ouverture : plus de saccade à la première entrée dans une salle.
- **Compteur d'images.** La touche **F** affiche les images par seconde et la pire image récente, pour vérifier la fluidité sur sa propre machine.

## 2. Lumière et couleur

- **Transitions spatiales.**
  - L'ambiance (ciel, sol, lumière, brouillard, exposition) est un mélange pondéré des lieux voisins sur une bande de 2,6 m autour de chaque porte.
  - Elle est lissée dans le temps.
  - L'exposition s'adapte plus lentement, comme l'œil qui passe du parvis au hall.
- **Reflets.** Le changement d'environnement de reflets (ciel ou salle) se fait à intensité nulle : aucun saut visible.
- **Sources réelles dans la nef et le hall.** Le jeu fixe de huit projecteurs prend aussi les appliques des piliers de la nef et la mise en lumière du hall : installation, banque, mur du message, plan, totem. Leur nombre ne change jamais, donc aucun shader n'est recompilé en cours de visite.

## 3. Scénographie

- **Plus de jour entre les murs.**
  - Tableaux des portes (joues et sous-face).
  - Chants des joues du vestibule de l'Agora.
  - Puits de lumière de l'oculus.
  - Un test automatique balaie 142 points de vue et cherche les vides.
- **Œuvres replacées.**
  - Les œuvres et les pupitres sont placés hors du débattement des portes (2,5 m) et contre les murs, sur une grille d'emplacements par salle.
  - Les rayonnages, arcades et frises cèdent la place aux cimaises.
  - Un test vérifie qu'aucune porte n'est gênée.
- **La nef.**
  - Plafond à caissons. Côté verrière, les caissons sont froids ; sur les côtés, chauds. Ils s'éveillent par une vague lente et à l'approche du visiteur.
  - Appliques de laiton sur les piliers.
  - Plinthe lumineuse.
  - Baguettes cinétiques parcourues par une impulsion toutes les 9 s.
  - Frise qui s'éclaire près du visiteur.
  - Grand anneau de laiton suspendu, qui oscille à peine.
  - Guides au sol vers chaque salle.
- **Les portails thématiques.** Chaque porte annonce la salle où elle mène :

  | Salle | Portail |
  |---|---|
  | Vivant | Serre |
  | Cosmos | Orbite et étoiles |
  | Planète | Strates |
  | Savoirs | Bibliothèque |
  | Dignité | Arcade de pierre rose |
  | Ensemble | Cordes tressées |
  | Agora | Oculus |

- **Signalétique.** Les panneaux de porte ne recouvrent plus les portails ni les titres de salle.

## 4. Le hall

- **« Le Relais ».** C'est l'installation centrale : 41 bâtons de laiton suspendus sous l'oculus, un par réussite. Chaque savoir transmis allume son bâton, et la couronne tourne lentement.
- **La banque d'accueil.** Secteur d'arc en travertin à 48 cannelures, bandeau et plateau de laiton, joint d'ombre, plaque ACCUEIL.
- **La rose des salles.** Elle est incrustée au sol, sous l'installation.
- **Orientation.** Totem d'orientation en pierre et laiton, plan du musée, panneaux de pôle.
- **Le reste du mobilier.**
  - Banc en croissant (noyer et cuir).
  - Lambris de noyer à main courante de laiton.
  - Cône de lumière de l'oculus.
  - Mur du message du Voyageur.

## 5. Nature, ciel et animations

- **Arbres.** Trois essences générées par le navigateur :
  - tilleuls ronds devant les jardins ;
  - charmes fastigiés derrière et le long des ailes ;
  - allée de platanes sur l'esplanade.

  Chaque arbre a :
  - un tronc et des branches en tubes effilés, ramifiés en phyllotaxie ;
  - une écorce en relief (fissurée, ou en plaques pour le platane) ;
  - un houppier de rameaux détourés, éclairé comme un volume.

  Le vent est calculé par la carte graphique :
  - les branches ploient avec la hauteur ;
  - les feuilles frémissent ;
  - les rafales traversent l'allée dans le sens du vent.

  Six appels de dessin pour tout le domaine (instanciation).
- **Ciel peint.** Le ciel de l'heure bleue (étoiles, couchant, croissant de lune) reçoit des nuages en touches de pinceau, éclairés par-dessous du côté du couchant, qui dérivent lentement.
- **Animations des salles.**
  - **Poussière dorée** dans les faisceaux des projecteurs. Elle suit les projecteurs d'œuvre en œuvre. Tous les grains sont dessinés en un seul appel, et c'est la carte graphique qui les déplace.
  - **Savoirs** : des lettres de laiton de plusieurs écritures montent lentement des rayonnages et s'effacent sous le plafond.
  - **Dignité** : chaque lumière de la constellation respire à son rythme. Une vague plus vive traverse la salle de proche en proche, comme une flamme qu'on se passe.
  - **Ensemble** : des impulsions de lumière courent le long des câbles, d'un nœud à l'autre.
  - Vivant, Cosmos, Planète et Agora gardent leurs animations.
- **Mode calme.** Toutes les animations sont coupées, poussière comprise.

## 6. Performance mesurée

Mesures prises avec le rendu logiciel (SwiftShader). C'est le pire point de vue de chaque lieu, en appels de dessin :

PERF

Le rendu logiciel ne dit rien de la cadence réelle d'une carte graphique. Les 60 images par seconde se vérifient sur la machine, avec la touche F.

## Fichiers touchés

- **Nouveaux** :
  - `js/3d/atlas.js` : atlas de textures par lieu ;
  - `js/3d/portails.js` : portails thématiques ;
  - `js/3d/nature.js` : arbres, vent, ciel peint ;
  - `js/3d/poussiere.js` : poussière des faisceaux ;
  - `docs/SYNTHESE-V4-V5.md`.
- **Modifiés en profondeur** :
  - `js/3d/musee.js` : boucle, qualité adaptative, ambiances spatiales, projecteurs, chargement ;
  - `js/3d/ambiances.js` : nef, hall, animations des salles ;
  - `js/plan-musee.js` : disposition des œuvres, dégagement des portes ;
  - `js/3d/architecture.js` : tableaux des portes, oculus, extérieur.
- **Retouchés** :
  - `js/3d/outils3d.js` (fusion statique) ;
  - `js/3d/deplacement.js` (regard amorti) ;
  - `js/3d/textures.js` (écorce, feuillage, lune, anisotropie) ;
  - `js/3d/oeuvres3d.js` ;
  - `js/ui/plan.js` (mini-carte en direct) ;
  - `js/main.js` (jauge) ;
  - `css/interface.css` ;
  - `index.html` ;
  - `README.md`.
