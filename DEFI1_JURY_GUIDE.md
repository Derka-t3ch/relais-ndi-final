# Défi 1 · Guide du jury : la Table de Casse de « Relais »

> **Relais · Musée des réussites humaines 2006 → 2046** (Nuit de l'Info 2026).
> Un Voyageur revenu de 2046 transmet 41 réussites humaines avant de les oublier. La **Table de Casse** greffe sur cette visite une mécanique de casino détournée : **démasquer les bluffs du Voyageur** pour garder les savoirs vrais.
> **Aucun argent réel** : les jetons ne s'achètent pas, ne s'échangent pas et ne valent rien hors du musée.

| | |
|---|---|
| Équipe | Abdelkader Boutchiche, Joseph Simon, Sofian Loucif, Donovan Debohi, Eugene Anoumouvi (Licence informatique EDN) |
| Lien de démonstration | En local : `python serveur/relais_mcp.py` puis <http://localhost:8000> ; mise en ligne : voir § 5 |
| Contact | defiCGI.nuitdelinfo@gmail.com |

---

## Démonstration express (3 minutes)

1. Ouvrir le site, cliquer **« Entrer librement »** (ou cocher « Visite en texte seul » pour la version sans 3D).
2. Aller directement au premier cartel : **`#/salle/vivant/crispr`**.
3. Cliquer **« Recevoir ce savoir »** : +2 jetons (pièce maîtresse). Le solde est dans le bandeau.
4. Sous le cartel, **Table de Casse · The Rusty Bluff** : cliquer **« Abattre les cartes »**, retourner les trois cartes, choisir une mise, puis **« C'est le bluff »** sur la carte qui ment.
5. Descendre au **pupitre** de la salle (*The Bellagio Vault*) : lire ses chances, retourner le **Plan B**, qui raye une mauvaise réponse, puis répondre.
6. Appuyer sur **`T`** : choisir un rôle, activer **Danny's High Roller**, ouvrir le **Heist Log**.
7. Taper une adresse inexistante, par exemple **`#/coffre`** : page **404 — Vault Not Found**.
8. Appuyer sur **`U`** (ou **`#/salon`**) : descente en ascenseur vers **Le Salon Souterrain** (§ 1.5). Lire l'hologramme des règles, le fermer d'un clic sur la croix, parier sur **Rouge**, miser, tenter une **relance audacieuse**, puis glisser la souris pour **tourner la tête à 360°**.

---

## 1. Où se trouve la fonctionnalité et comment l'utiliser

La Table de Casse apparaît à trois endroits. Les mêmes blocs servent à la visite 3D (panneau latéral) et à la visite en texte seul.

### 1.1 Le bouton des jetons (bandeau du haut)

- Il affiche le solde de jetons. Les gains et les pertes s'affichent un instant en bulle (+2, −1).
- Un clic sur le bouton, ou la touche **`T`**, ouvre la feuille « Table de Casse » (§ 1.4).
- À côté, le bouton **« Muet / Sons »** allume ou coupe les effets sonores. Ils sont **coupés par défaut**.

### 1.2 Le bluff du Voyageur (sous chaque cartel d'œuvre)

1. Ouvrir une œuvre : en 3D, cliquer l'œuvre ou appuyer sur `Entrée` face à elle ; en texte, la lire dans la page de la salle.
2. Cliquer **« Recevoir ce savoir »** : +1 jeton, ou +2 pour une pièce maîtresse.
3. Le bloc vert **« Table de Casse · The Rusty Bluff »** s'ouvre. Cliquer **« Abattre les cartes »** : le Voyageur pose trois cartes (♠ ♥ ♦). **Deux disent vrai, une ment.**
4. Retourner les cartes une à une, ou cliquer « Tout retourner ».
5. Choisir son jeu :
   - **Jouer la sécurité** : sans mise, +1 si l'on trouve le bluff ;
   - **Tenter le coup** : miser 1 à 3 jetons, à la cote équitable de 2 contre 1.

   Le résumé affiche toujours le gain et la perte possibles **avant** de jouer.
6. Cliquer **« C'est le bluff »** sur la carte suspecte. Toutes les cartes se révèlent, et le bluff porte un tampon avec **la vérité qui le corrige**.
7. Si le bluff est trouvé, le savoir est **« authentifié »**. Sinon, « Nouvelle donne » propose une autre main.

### 1.3 Le coup du pupitre (question de chaque salle)

Chaque salle a une question à trois réponses. En 3D, le pupitre est près de la sortie de la salle ; en texte, il se trouve en bas de la page de la salle.

1. **Vos chances** : une jauge montre la probabilité au hasard (exacte) et l'estimation du croupier, qui monte avec les savoirs reçus et authentifiés. Le détail « Comment le croupier vous lit » liste chaque facteur.
2. **Les cartes de plan**, payées en jetons :
   - **Plan A** *(Casing the joint)*, 1 jeton : indique dans quel cartel dort la réponse ;
   - **Plan B** *(The Inside Man)*, 2 jetons : raye une mauvaise réponse, ce qui fait passer de 1 chance sur 3 à 1 sur 2 ;
   - **Wildcard** *(The Pinch)*, 1 jeton : le Voyageur affirme quelque chose. On dit s'il ment ou non (+3 si l'on lit juste).
3. **Votre jeu** : sécurité ou mise. Seule la première réponse compte pour les jetons, mais on peut toujours sceller la salle ensuite.

### 1.4 La feuille « Table de Casse » (touche `T`)

| Bloc | Contenu |
|---|---|
| Accueil | Devise, solde, pile de jetons, rappel « aucun argent réel » |
| Votre prochain coup | Jusqu'à trois actions utiles, adaptées à l'endroit où se trouve le visiteur. Un clic y conduit. |
| Comment on joue | Les règles en quatre temps : Gagner, Démasquer, Tenter le coup, Préparer |
| L'équipe | Choix du rôle (§ 4.3) et interrupteur **Danny's High Roller** |
| Le butin | **Les Onze** : onze places d'équipe, une recrue par savoir authentifié |
| Les coffres | État de chaque salle : à ouvrir, coup réussi, manqué, scellée |
| Derniers mouvements | Journal des jetons, plus haut solde atteint, bilan des bluffs |
| **Heist Log** | Les 11 références Ocean's Eleven, débloquées ou encore scellées, avec un indice pour chacune |
| Le croupier | Voyant « IA en direct » ou « Jeu préparé », et ce qui est envoyé au serveur |

### 1.5 Le Salon Souterrain · *The Underground Vault* (touche `U`, route `#/salon`)

Sous la Table de Casse, un casino clandestin Art Déco en 3D (Three.js) : on y joue **les mêmes jetons** et **les mêmes savoirs** contre un croupier automate et trois adversaires pilotés par une IA de personnalité. On y entre par la touche **`U`**, par le bouton **« Descendre au salon »** de la feuille `T`, ou par le lien du hall en visite texte.

**La descente et la place assise.** Un ascenseur descend le puits (2,5 s), puis le visiteur s'assoit à la table. Il ne se déplace pas : il **tourne la tête à 360° sur place** :

- glisser à la souris ou au doigt, avec inertie ;
- flèches **`←` `→`** du clavier ;
- boutons **Table / Gauche / Droite / Arrière** et une boussole qui nomme ce que l'on regarde.

Autour de la table : cloisons Art Déco dorées sur laque vert-nuit, appliques et lustres à barres verticales, palmiers et fougères en pot, banquettes de velours, un bar en laque avec ses tabourets, des tables voisines dans la pénombre avec leurs convives, les portes dorées de l'ascenseur et **la Veilleuse**, une statue d'or originale qui lève une torche. Quand le visiteur regarde ailleurs, les automates suivent son regard et le lui font remarquer. Quatre angles de caméra complètent la rotation (`V` `C` `R` `A`).

**L'hologramme des règles.** Quatre points courts (Objectif, Comment miser, Bluff et risque, Gains de jetons) s'affichent en 3D au-dessus de la table. On le masque d'un clic sur sa croix, avec **`H`** ou **`Échap`**, ou avec le bouton **« Masquer l'hologramme »** ; le bouton **« Règles (Holo) »** le fait revenir. Une case **« Masquer les règles dès la première mise »** le range automatiquement. Le choix est mémorisé.

**Un tour de table.**

1. **Mise** : 0 à 3 jetons (0 = sécurité, +1 si l'on trouve), et en option un **pari sur la roue du Sablier** : rouge ou noir, pair ou impair, une des trois zones (1–12, 13–24, 25–36) ou un numéro plein. Les jetons se posent sur le tapis, dont les cases portent les chiffres, PAIR / IMPAIR, ROUGE / NOIR et les zones. Le total engagé ne dépasse jamais le solde.
2. **Donne** : le croupier AURUM-7 pose trois cartes sur un savoir du musée (d'abord ceux que le visiteur a reçus). Deux disent vrai, une ment.
3. **Adversaires** : chacun annonce une carte et une mise, avec une réplique :
   - *La Calculatrice* est prudente et ne mise gros que si elle a vu le bluff ;
   - *Le Flambeur* relance toujours et bluffe parfois ses annonces ;
   - *Le Miroir* copie la mise du visiteur et suit le dernier gagnant.
4. **Coups tactiques** (une fois par main) :
   - **Relance audacieuse** (`B`) : la mise double. Chaque automate suit ou se couche ; chaque adversaire couché qui misait vaut **+1 de prime** si l'on trouve le bluff ;
   - **Plan B** (`P`, *The Inside Man*, 2 jetons) : l'homme de l'intérieur écarte une carte vraie. Il en reste deux, la cote passe à 1 contre 1.
5. **Révélation** : la carte fausse se retourne avec la vérité qui la corrige. Les bluffs d'annonce du Flambeur sont démasqués. Si un pari est posé, la roue tourne et s'arrête sous l'index doré.
6. **Résultat** : le calcul est détaillé ligne par ligne (cartes, prime, roue, Plan B, jeton de courtoisie) et le coup rejoint l'**historique des derniers coups**. **« Main suivante »** (`N`) ou **« Rejouer la même mise »** (`J`) enchaînent aussitôt ; l'option **« Enchaînement rapide »** raccourcit les pauses.

**Le lien avec le Défi 1.** Tout passe par l'état partagé du musée (`js/etat.js`) :

- les jetons gagnés au salon sont ceux du bandeau ; ils comptent pour le jalon *High Roller* (33 jetons) ;
- démasquer un bluff débloque *The Rusty Bluff* ; perdre une mise, *The house always wins* ; payer un Plan B, *The Inside Man* ;
- le compteur **Heist Log n/11** est affiché dans la console du salon, et les rôles de l'équipe (§ 4.3) changent les prix et les gains affichés par l'hologramme.

**Sans clé API.** Les portraits des personnages sont des SVG générés dans le navigateur (Art Déco, convives flous en arrière-plan). Les cartes viennent du croupier IA s'il est configuré, sinon du jeu préparé. Sans WebGL, ou en visite texte, le salon se joue en entier dans une **vue texte** : mêmes règles, mêmes répliques, mêmes jetons, règles en panneau holographique CSS.

**Accessibilité.** Tout se joue au clavier, avec un focus visible qui ne se perd pas quand une carte se retourne. Les annonces passent par une zone `aria-live`. Les titres anglais portent `lang="en"` pour les lecteurs d'écran. Les animations sont coupées en mode « animations réduites ». Les sons ne portent jamais une information qui ne soit aussi écrite à l'écran.

---

## 2. La mécanique casino, son détournement, sa valeur

### 2.1 Ce qui est emprunté au casino

| Mécanique casino | Dans Relais |
|---|---|
| **Bluff** (poker) | Le Voyageur glisse une fausse affirmation plausible entre deux vraies |
| **Mise et cote** (table de jeu) | Mise de 1 à 3 jetons, cote **équitable** (n − 1 contre 1) affichée avant de jouer |
| **Le croupier** | Il distribue, lit les chances du joueur et lui donne un conseil |
| **« La maison »** | Ici, c'est **l'Oubli**. Devise : « L'Oubli gagne toujours. Sauf si on a un plan. » |
| **Préparer le casse** | Les cartes de plan achètent de l'information (repérage, complice, coup de poker) |
| **Le tapis, le all-in** | Mode High Roller : mise jusqu'à 11 jetons, jeton « All-in » |

### 2.2 Le détournement

Au casino, la mécanique sert à faire perdre le joueur. Ici, chaque élément est retourné vers l'apprentissage :

- **Le bluff devient un exercice d'esprit critique.** Démasquer une fausse information exige d'avoir lu le cartel sourcé. Chaque bluff révélé est suivi de **la vérité qui le corrige**. Le joueur repart avec le fait exact, même quand il perd.
- **La cote devient une leçon de probabilités.** La cote est équitable : au hasard, l'espérance de gain est **nulle**, et l'interface l'affiche. Le seul moyen de « battre la maison », c'est de **savoir**. Le joueur voit ses chances monter quand il lit les cartels : la connaissance change la cote, pas la chance.
- **Les cartes de plan valorisent la recherche.** Le Plan A ne donne pas la réponse : il dit **où la chercher**. Il renvoie vers un cartel et ses sources.
- **La difficulté s'adapte.** Les bluffs deviennent plus subtils quand le joueur réussit et plus visibles quand il peine (trois niveaux).

### 2.3 La valeur pour l'utilisateur sur le sujet national

*[À adapter à l'intitulé exact du sujet national 2026.]* Le musée transmet 41 réussites humaines, chacune sourcée par 48 sources institutionnelles ou primaires (NASA, ESA, OMS, revues, textes officiels). La Table de Casse ajoute trois choses :

1. **Une lecture active.** On ne fait plus défiler les cartels : on les lit pour pouvoir démasquer un bluff ou préparer un coup.
2. **Un réflexe de vérification.** Une affirmation plausible n'est pas forcément vraie. On la confronte à la source. C'est la compétence la plus utile face à la désinformation.
3. **Une mémorisation par l'erreur.** Le fait corrigé après un bluff manqué se retient mieux qu'un fait lu une fois.

### 2.4 Zéro argent réel, zéro mécanique addictive

- Les jetons **ne s'achètent pas, ne s'échangent pas et ne valent rien** hors du musée. C'est écrit à l'accueil, dans la feuille de la table et dans les infobulles.
- Pas de paiement, pas de publicité, pas de compte. La progression reste **dans le navigateur** (`localStorage`) et rien n'est envoyé.
- **Jeton de courtoisie** : à zéro, la maison offre un jeton. Personne n'est exclu de la table, et le musée reste entièrement visitable sans jamais jouer.
- Pas de minuterie, pas de récompense aléatoire cachée. Toutes les probabilités sont affichées.
- Les tirages sont **reproductibles** (générateur à graine) : pas de « machine à sous ».
- La **roue du Sablier** du Salon Souterrain est elle aussi à **cote juste** : le 0 ne fait pas gagner la maison, il rend la mise. Sur les 37 cases, l'espérance de chaque pari est exactement nulle (vérifié par un test).

---

## 3. Comment l'IA intervient

### 3.1 L'IA générative : le croupier en direct (facultatif)

| | |
|---|---|
| Modèle | **Claude Opus 5.5** (`claude-opus-5-5`), Anthropic |
| API | Messages API, via le SDK officiel `@anthropic-ai/sdk` |
| Où | Fonction serveur Netlify `netlify/functions/croupier.mjs`, route `POST /api/croupier` |
| Clé | Variable d'environnement `ANTHROPIC_API_KEY`, **uniquement côté serveur**. Elle n'est jamais dans le navigateur ni dans le dépôt. |
| Ce qu'elle écrit | Les **bluffs** (fausse affirmation, vérité qui la corrige, indice) et les **cartes de plan** (Plan A et Plan B) |
| Ce qu'elle n'écrit jamais | Les **cartes vraies** : elles viennent toujours des cartels sourcés du musée |

**Garde-fous :**

- **Entrée fermée.** Le navigateur n'envoie que des identifiants (œuvre ou salle), un niveau de difficulté et la liste des savoirs reçus dans la salle. **Aucun texte libre et aucune donnée personnelle** n'atteignent le modèle, donc pas d'injection de consigne possible.
- **Contexte maîtrisé.** Le serveur construit la consigne à partir des fichiers `data/*.json` du site : la fiche de l'œuvre, les affirmations vraies à ne pas contredire, les bluffs déjà utilisés.
- **Sortie contrainte.** Les sorties structurées (`output_config.format`, schéma JSON) imposent la forme de la réponse.
- **Double validation.** Le serveur vérifie les longueurs, refuse un Plan B qui écarterait la bonne réponse et un Plan A qui la recopierait. Le navigateur revérifie tout, et refuse notamment un bluff identique à une carte vraie (`js/casse/croupier.js`).
- **Repli serveur** (`fallbacks: "default"`) en cas de refus du modèle principal. Un refus final renvoie 502 et la table bascule sur la banque.

### 3.2 Le mode de repli : la table ne se bloque jamais

| Situation | Comportement |
|---|---|
| Pas de fonction serveur ou pas de clé (404, 405, 501, 503) | Passage immédiat au **jeu préparé** |
| Réseau lent | Délai maximal de **7 s** par appel |
| Erreurs répétées | **Coupe-circuit** après 2 échecs : jeu préparé pour le reste de la visite |
| Réponse invalide | Écartée, et la carte est tirée du jeu préparé |

Le **jeu préparé** (`js/casse/repli.js`) puise d'abord dans une **banque de bluffs relue par l'équipe** (`data/bluffs.json`), qui couvre les 41 œuvres et que les tests vérifient. À défaut, un **générateur procédural** fausse la date de l'œuvre. Un appel au plus par donne, gardé en mémoire.

**Transparence.** Chaque main indique son origine : « Carte écrite par l'IA en direct (modèle) » ou « Jeu préparé : cartes relues par l'équipe ». La feuille de la table affiche un voyant de l'état du croupier.

### 3.3 Les algorithmes non génératifs (`js/casse/moteur.js`, fonctions pures et testées)

- **Lecture du croupier.** Estimation de la chance de réussir une question. Elle part du hasard exact (1/n) et monte avec la « maîtrise », une somme pondérée affichée au joueur :
  - cartel-clé reçu : 0,5 ;
  - part des savoirs reçus : 0,2 ;
  - part des savoirs authentifiés : 0,2 ;
  - Plan A retourné : 0,1.

  Elle est plafonnée à 95 %, car une estimation n'est jamais une certitude.
- **Cote équitable et espérance.** `cote(n) = n − 1` ; `espérance = p × gain − (1 − p) × mise`, nulle au hasard.
- **Difficulté adaptative.** Le niveau du bluff (1 à 3) suit le taux de réussite du joueur.
- **Tirages reproductibles.** Graine xmur3 et générateur mulberry32 : la même clé donne la même donne.

---

## 4. Références et easter eggs Casino / Ocean's Eleven

Tous les clins d'œil sont **discrets** : en sous-titre du français, jamais à la place d'une consigne. Ce sont des **hommages** : aucun extrait, aucune image et aucune musique du film ne sont utilisés.

### 4.1 Le Heist Log : 11 références à débloquer

| # | Référence | Se débloque en… | Clin d'œil |
|---|---|---|---|
| 01 | *Are you in or are you out?* | Acceptant la première donne du Voyageur | La question posée à chaque recrue |
| 02 | *The Rusty Bluff* | Démasquant un premier bluff | Rusty apprend le poker à des vedettes qui ne savent pas bluffer |
| 03 | *The house always wins* | Perdant une première mise | « … sauf si vous misez gros au bon moment » : la devise de la table en est l'écho |
| 04 | *The Inside Man* | Retournant un Plan B | Le complice parmi les croupiers |
| 05 | *The Pinch* | Lisant juste un Wildcard | L'appareil qui coupe le courant de la ville |
| 06 | *The Bellagio Vault* | Réussissant un coup avec mise au pupitre | Le coffre réputé inviolable |
| 07 | *The Crew* | Choisissant un rôle dans l'équipe | Chacun son talent |
| 08 | *Danny's High Roller* | Activant le mode High Roller | Miser gros au bon moment |
| 09 | *404 — Vault Not Found* | Poussant une porte qui n'existe pas | Le coffre filmé n'était qu'un décor |
| 10 | *Ocean's Eleven* | Authentifiant onze savoirs | L'équipe est au complet |
| 11 | *Clair de Lune* | Gravant sa transmission finale | La scène des fontaines, sur Debussy |

Chaque déblocage s'annonce par un court bandeau « Heist Log » et, si les sons sont allumés, par un « ding » feutré.

### 4.2 Les noms et les titres

- Bloc du bluff : **Table de Casse · *The Rusty Bluff***.
- Bloc du pupitre : **Table de Casse · *The Bellagio Vault***.
- Cartes de plan : **Plan A · Le repérage** (*Casing the joint*), **Plan B · L'homme de l'intérieur** (*The Inside Man*), **Wildcard · Le Voyageur parle** (*The Pinch*).
- Avant la première donne : ***Are you in or are you out?***
- Accueil : « Une Table de Casse vous attend… ***Are you in?*** »

### 4.3 L'équipe et le mode High Roller

- **Rôles**, chacun changeant une seule règle et jamais les cotes :
  - **Le Cerveau** (*the mastermind*) : Plan A offert ;
  - **Le Stratège** (*the right-hand man*) : Plan B à 1 jeton ;
  - **Le Jeune Prodige** (*the kid*) : la sécurité rapporte 2 jetons.
- **Danny's High Roller · mode All-In** : mise maximale portée à 11 jetons, et un jeton **All-in** qui pousse tout le tapis. La cote reste équitable.
- **Les Onze** : onze places à recruter, une par savoir authentifié. Les rôles sont Le Cerveau, Le Bras droit, Le Jeune Prodige, L'Artificier, L'Homme de l'intérieur, Le Financier, Le Mécano, Le Pilote, L'Acrobate, Le Spécialiste et Le Vieux Renard.

### 4.4 Le chiffre 11

- **11 jetons** au départ.
- **11 savoirs authentifiés** pour réunir les Onze.
- **11 références** dans le Heist Log.
- **11 jetons** de mise maximale en High Roller.

### 4.5 Les jalons de casse (carnet de transmission)

- **Les Onze** : authentifier onze savoirs.
- **Le coffre du Bellagio** : réussir un coup avec mise au pupitre.
- **High Roller** : atteindre un solde de 33 jetons.

### 4.6 La page 404

- **Dans l'application** : toute adresse `#/…` inconnue ouvre « **404 — *Vault Not Found* / Table fermée** », en panneau (3D) ou en page (texte), avec un retour au hall et au plan.
- **Chez l'hébergeur** : `404.html` est une page autonome sur tapis de feutre, avec trois cartes et le même titre. Elle renvoie au musée, y compris sur un site de projet GitHub Pages.

### 4.7 L'univers casino

- Un **tapis de feutre** vert avec des filets d'or, des **cartes ivoire** aux enseignes ♠ ♥ ♦ et des **jetons** dessinés en SVG (or, rouge, noir).
- **Animations de jeu** : distribution des cartes, retournement en 3D, tampon « Bluff », éclat doré quand « la maison perd ».
- **Le croupier**, **la maison** (l'Oubli), **la cote**, **le tapis**, **le jeton de courtoisie** (« ici, personne ne quitte la table »).
- **Répliques du Voyageur**, par exemple : « Démasqué. Le coffre vient de perdre une pièce. »
- **Sons synthétiques** (Web Audio API, aucun fichier) : clic de jeton, souffle de carte, carillon de gain, notes graves de perte, ding du Heist Log. Ils sont **coupés par défaut**.

---

## 5. Lancer le projet

### 5.1 En local (sans IA : jeu préparé)

Le site est statique : il n'y a **rien à compiler**. Il faut seulement un petit serveur, car les modules JS et les fichiers JSON ne se chargent pas depuis `file://`.

```bash
cd "Project NDI V2"
python -m http.server 8000      # ou python3, ou : npx serve
```

Ouvrir ensuite <http://localhost:8000>.

- La 3D charge Three.js 0.170 depuis jsDelivr, ce qui demande une connexion. Sans WebGL 2 ou sans réseau, le musée bascule seul en visite texte.
- Avec ce serveur, la requête vers `/api/croupier` reçoit une erreur 501 : la table passe aussitôt au jeu préparé. La ligne rouge correspondante dans la console est attendue.

**Adresses directes utiles :**

- `#/salle/vivant/crispr` : un cartel ;
- `#/salle/cosmos` : une salle et son pupitre ;
- `#/coffre` : la page 404.

### 5.2 Avec l'IA en direct (Netlify)

1. Déposer le dossier sur Netlify. `netlify.toml` est fourni : publication de la racine, fonctions dans `netlify/functions`.
2. Dans *Site configuration > Environment variables*, définir `ANTHROPIC_API_KEY`.
3. Redéployer. Le voyant du croupier passe à « IA en direct (claude-opus-5-5) » dès la première donne.

En local avec l'IA : `npx netlify-cli dev`, après avoir défini `ANTHROPIC_API_KEY` dans son terminal.

### 5.3 Tests

```bash
npm install
npm test
```

`npm test` lance 40 tests Node (`node --test`) :

- règles et cotes ;
- Salon Souterrain : personnalités des adversaires, déroulé d'une main, roue à cote juste, relance, Plan B, historique, portraits sans réseau ;
- rôles et High Roller ;
- jeu préparé sur les 41 œuvres ;
- déblocage du Heist Log ;
- fonction serveur (entrées refusées, sorties vérifiées, repli), sans aucun appel réseau réel.

### 5.4 Lien de démonstration

En local : `python serveur/relais_mcp.py` (dossier « Project NDI Final »), puis <http://localhost:8000>. Avec Docker : `docker build -t relais .` puis `docker run -p 8000:8000 relais`.

---

## Vérifications avant envoi (4 décembre 2026)

| Contrôle | Résultat |
|---|---|
| Build | Aucun build nécessaire (site statique). La syntaxe de tous les fichiers JS a été vérifiée avec `node --check` : OK. Les 5 fichiers `data/*.json` sont valides. |
| Lint | ESLint 9 (`recommended`, globales navigateur et Node) sur `js/`, `netlify/` et `tests/` : **0 erreur, 0 avertissement** |
| Tests | `npm test` : **40/40** |
| Salon Souterrain | Parcours dans Chromium sans écran, en 3D (WebGL2) et en texte : descente, règles masquées et réaffichées, pari sur la roue, relance, Plan B, révélation, roue, historique, rotation à 360° (flèches, boutons, glisser), sortie par `Échap`. Aucune erreur JavaScript. |
| Navigateur | Parcours complet en visite texte (Chromium sans écran) : recevoir, bluff, mise, pupitre, Plan B, feuille `T`, rôle, High Roller, sons, 404. Aucune erreur JavaScript. |
| Clés API | Recherche de motifs de clés (`sk-ant`, `AKIA…`, `ghp_…`, `AIza…`, `apiKey = "…"`) : **aucune clé dans le code**. La clé n'est lue que par `process.env.ANTHROPIC_API_KEY`, côté serveur. Pas de fichier `.env`. `node_modules/` est ignoré par `.gitignore`. |
