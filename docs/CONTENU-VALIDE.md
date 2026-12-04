# Relais : le contenu validé

Les 41 œuvres du musée, salle par salle, avec leurs sources et l'emplacement prévu pour chaque image.
Ce document est produit à partir de `data/musee.json` et `data/oeuvres.json`, qui font foi :
pour corriger un texte, modifiez le JSON puis relancez `python3 outils/generer-contenu.py`.

## Méthode de vérification

- Chaque œuvre cite au moins une source institutionnelle ou primaire : agence spatiale ou sanitaire, revue, texte officiel, organisation internationale.
- Dates, chiffres et noms ont été recoupés avec ces sources. Le chiffre mis en avant sur chaque cartel figure dans la source citée.
- Pour les années à venir, la source atteste le point d'appui du récit : programme engagé, calendrier officiel, traité adopté, essai en cours. Les calendriers bougent : relisez ces liens juste avant chaque présentation.
- Les inventions de la collection Lépine de la V1, qu'on n'a pas pu vérifier, ne figurent plus dans le musée.

## Les images : un emplacement par œuvre

Chaque œuvre a un bloc `visuel`. Tant que `disponible` vaut `false`, le musée affiche une planche dessinée (le `motif`), sur les stèles 3D comme dans le cartel.
Pour mettre une vraie image, suivez [assets/visuels/LISEZMOI.md](../assets/visuels/LISEZMOI.md). Le champ `recherche` indique où trouver une image libre de droits, `credit` reçoit la mention obligatoire.

## Sommaire

- [Salle 1 · Le Vivant](#salle-1) (Sciences, 6 œuvres) : *Comment avons-nous appris à soigner le vivant ?*
- [Salle 2 · Le Cosmos](#salle-2) (Sciences, 6 œuvres) : *Jusqu'où avons-nous appris à voir ?*
- [Salle 3 · La Planète](#salle-3) (Sciences, 6 œuvres) : *Comment avons-nous appris à réparer ?*
- [Salle 4 · Les Savoirs](#salle-4) (Humain, 6 œuvres) : *Qui a le droit d'apprendre ?*
- [Salle 5 · La Dignité](#salle-5) (Humain, 6 œuvres) : *Qui comptons-nous parmi les nôtres ?*
- [Salle 6 · Ensemble](#salle-6) (Humain, 6 œuvres) : *Avec qui agir ?*
- [Salle 7 · L'Agora](#salle-7) (Philosophie, 5 œuvres) : *Qu'est-ce qu'un progrès ?*

<a id="salle-1"></a>

## Salle 1 · Le Vivant

Pôle Sciences · Santé et biologie

> Comment avons-nous appris à soigner le vivant ?

Couper l'ADN, lire la forme des protéines, apprendre au corps à se défendre : en vingt ans, la biologie devient une technique de soin, puis un bien partagé.

| Année | Œuvre | Horizon | Pièce maîtresse | Image |
|---|---|---|---|---|
| 2012 | CRISPR-Cas9, les ciseaux de l'ADN | Horizon I | oui | à fournir |
| 2020 | Les vaccins à ARN messager | Horizon I |  | à fournir |
| 2021 | AlphaFold, la forme des protéines | Horizon I |  | à fournir |
| 2030 | Le sida n'est plus une menace de santé publique | Horizon II |  | à fournir |
| 2030 | Le vaccin contre son propre cancer | Horizon II |  | à fournir |
| 2040 | Des organes pour tous ceux qui attendent | Horizon II |  | à fournir |

**Question du pupitre** (sceau de la salle)

Combien d'années séparent la publication de CRISPR-Cas9 du premier traitement autorisé ?

- A. 4 ans
- B. 11 ans **(bonne réponse)**
- C. 25 ans

Indice : le cartel « CRISPR-Cas9, les ciseaux de l'ADN ».

### 2012 · CRISPR-Cas9, les ciseaux de l'ADN

`crispr` · Horizon I (2006–2026) · pièce maîtresse

En juin 2012, Emmanuelle Charpentier et Jennifer Doudna publient dans la revue Science une méthode pour couper l'ADN à un endroit choisi, guidée par une courte molécule d'ARN. Simple et peu coûteux, l'outil gagne les laboratoires du monde entier en quelques années.

- **Chiffre** : 11 ans · séparent la publication du premier traitement autorisé, Casgevy, en 2023
- **Pourquoi c'est une réussite** : En novembre 2023 au Royaume-Uni, puis en décembre aux États-Unis, Casgevy devient le premier médicament fondé sur CRISPR : il traite la drépanocytose et la bêta-thalassémie, deux maladies héréditaires du sang. Les deux chercheuses reçoivent le prix Nobel de chimie 2020.
- **Le savoir transmis** : Une recherche fondamentale, ici sur la défense des bactéries contre les virus, peut transformer toute la médecine.
- **Pour aller plus loin** : CRISPR est d'abord un système immunitaire de bactéries. Les chercheuses ont compris qu'on pouvait le reprogrammer : il suffit de changer la séquence de l'ARN guide pour viser un autre gène. La technique sert aussi à la recherche fondamentale, au diagnostic et à l'agriculture.
- **Sources** : [Prix Nobel de chimie 2020, nobelprize.org](https://www.nobelprize.org/prizes/chemistry/2020/press-release/) ; [FDA, approbation de Casgevy (8 décembre 2023)](https://www.fda.gov/news-events/press-announcements/fda-approves-first-gene-therapies-treat-patients-sickle-cell-disease)
- **Échos** : Guérir la drépanocytose là où elle frappe (2038), Des organes pour tous ceux qui attendent (2040)
- **Sculpture** : helice, bronze. Une double hélice d'ADN en bronze, interrompue en son milieu comme si on venait de la couper.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/crispr.webp",
  "disponible": false,
  "legende": "Le complexe Cas9 et son ARN guide fixés sur la double hélice d'ADN.",
  "recherche": "Modèle moléculaire de Cas9 (structure PDB 4OO8) ; Wikimedia Commons, vérifier la licence",
  "credit": "À renseigner",
  "motif": "helice"
}
```

### 2020 · Les vaccins à ARN messager

`arnm` · Horizon I (2006–2026)

Le 2 décembre 2020, le Royaume-Uni autorise le premier vaccin à ARN messager contre la Covid-19, moins d'un an après la publication du génome du virus. Cette rapidité repose sur des décennies de recherche, notamment celles de Katalin Karikó et Drew Weissman.

- **Chiffre** : < 1 an · entre la séquence du virus (janvier 2020) et le premier vaccin autorisé
- **Pourquoi c'est une réussite** : L'ARN messager fait fabriquer brièvement à nos cellules une protéine du virus, que le système immunitaire apprend à reconnaître. Des milliards de doses ont été administrées. Karikó et Weissman reçoivent le prix Nobel de médecine 2023.
- **Le savoir transmis** : Partager immédiatement les données scientifiques fait gagner un temps qui se compte en vies.
- **Pour aller plus loin** : Dès janvier 2020, la séquence du coronavirus est publiée en ligne : des équipes du monde entier conçoivent des vaccins en quelques jours. Karikó et Weissman avaient montré dès 2005 comment modifier l'ARN pour qu'il ne déclenche pas d'inflammation.
- **Sources** : [Prix Nobel de physiologie ou médecine 2023, nobelprize.org](https://www.nobelprize.org/prizes/medicine/2023/press-release/)
- **Échos** : Le vaccin contre son propre cancer (2030), Le premier Accord mondial sur les pandémies (2025)
- **Sculpture** : arn, ceramique. Une sphère faite de petites perles, au centre de laquelle s'enroule un fin ruban.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/arnm.webp",
  "disponible": false,
  "legende": "Une nanoparticule lipidique transportant un brin d'ARN messager.",
  "recherche": "Schéma de nanoparticule lipidique ARNm ; NIH / NIAID (souvent domaine public), vérifier la licence",
  "credit": "À renseigner",
  "motif": "molecule"
}
```

### 2021 · AlphaFold, la forme des protéines

`alphafold` · Horizon I (2006–2026)

Fin 2020, le programme AlphaFold 2 prédit la forme en trois dimensions des protéines avec une précision proche de l'expérience. En 2021, ses prédictions deviennent librement consultables dans une base ouverte, créée avec l'Institut européen de bio-informatique (EMBL-EBI).

- **Chiffre** : 200 millions · de structures de protéines en accès libre dès 2022
- **Pourquoi c'est une réussite** : Déterminer la forme d'une seule protéine pouvait demander des années de laboratoire. Des chercheurs du monde entier s'appuient désormais sur ces prédictions pour comprendre des maladies ou concevoir des enzymes. Prix Nobel de chimie 2024 : Demis Hassabis et John Jumper, avec David Baker.
- **Le savoir transmis** : Une intelligence artificielle devient un bien commun quand ses résultats sont ouverts à tous et vérifiés par la science.
- **Pour aller plus loin** : La forme d'une protéine détermine sa fonction : enzyme, anticorps, transporteur. Prédire cette forme à partir de la seule chaîne d'acides aminés était un défi ouvert depuis cinquante ans. David Baker partage le prix pour avoir conçu des protéines entièrement nouvelles.
- **Sources** : [Prix Nobel de chimie 2024, nobelprize.org](https://www.nobelprize.org/prizes/chemistry/2024/press-release/)
- **Échos** : Une éthique mondiale de l'intelligence artificielle (2021), La recherche publique en accès libre (2030)
- **Sculpture** : proteine, verre. Un long tube de verre replié sur lui-même, avec des segments en spirale.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/alphafold.webp",
  "disponible": false,
  "legende": "Une protéine repliée, colorée selon la confiance de la prédiction.",
  "recherche": "AlphaFold Protein Structure Database (alphafold.ebi.ac.uk), données sous licence CC BY 4.0",
  "credit": "À renseigner",
  "motif": "molecule"
}
```

### 2030 · Le sida n'est plus une menace de santé publique

`sida` · Horizon II (2027–2046)

En 2030, l'objectif fixé par les Nations unies est atteint : le VIH ne provoque plus d'épidémie hors de contrôle. Une injection préventive deux fois par an, le lénacapavir, rend la protection aussi discrète qu'efficace, y compris là où se rendre souvent dans un centre de santé est difficile.

- **Chiffre** : 2 · injections par an suffisent pour se protéger du VIH
- **Pourquoi c'est une réussite** : Dans les essais cliniques publiés en 2024, plus de 99,9 % des personnes protégées par le lénacapavir sont restées séronégatives. Approuvé aux États-Unis en juin 2025, il est aussi produit sous licence par des fabricants de génériques pour les pays les plus touchés.
- **Le savoir transmis** : Un médicament ne vaut que s'il atteint ceux qui en ont besoin : le prix et la distribution font partie de l'invention.
- **Pour aller plus loin** : Mettre fin au sida comme menace de santé publique en 2030 est la cible 3.3 des Objectifs de développement durable, adoptés en 2015. La revue Science a désigné le lénacapavir « percée de l'année » 2024.
- **Sources** : [Nations unies, Objectif de développement durable 3](https://sdgs.un.org/goals/goal3)
- **Échos** : Les vaccins à ARN messager (2020)
- **Sculpture** : ruban, laque. Un ruban rouge laqué, replié en boucle sur lui-même.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/sida.webp",
  "disponible": false,
  "legende": "Le ruban rouge, symbole mondial de la lutte contre le sida depuis 1991.",
  "recherche": "Ruban rouge ; illustration libre ou photo d'une campagne ONUSIDA, vérifier la licence",
  "credit": "À renseigner",
  "motif": "ruban"
}
```

### 2030 · Le vaccin contre son propre cancer

`vaccins-cancer` · Horizon II (2027–2046)

En 2030, dix mille patients ont reçu au Royaume-Uni un vaccin à ARN conçu à partir de leur propre tumeur. Le système immunitaire apprend à reconnaître les mutations propres à chaque cancer et à les attaquer après la chirurgie, pour éviter les rechutes.

- **Chiffre** : 10 000 · patients traités en 2030 par le service de santé britannique
- **Pourquoi c'est une réussite** : Le traitement s'adapte à la personne, et non l'inverse. C'est la technologie des vaccins contre la Covid-19, réorientée contre le cancer.
- **Le savoir transmis** : Une découverte faite pour une urgence peut ouvrir une voie bien plus large.
- **Pour aller plus loin** : L'objectif a été fixé en 2023 par un partenariat entre le NHS et l'entreprise BioNTech. En mai 2024, un premier patient anglais reçoit un vaccin personnalisé contre le cancer colorectal grâce au programme « Cancer Vaccine Launch Pad ».
- **Sources** : [NHS England, Cancer Vaccine Launch Pad](https://www.england.nhs.uk/cancer/nhs-cancer-vaccine-launch-pad/) ; [Gouvernement britannique, accord avec BioNTech (2023)](https://www.gov.uk/government/news/major-agreement-to-deliver-new-cancer-vaccine-trials)
- **Échos** : Les vaccins à ARN messager (2020)
- **Sculpture** : immunite, cuivre. Une sphère de cuivre hérissée de petites antennes en forme de Y, qui s'y accrochent.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/vaccins-cancer.webp",
  "disponible": false,
  "legende": "Des lymphocytes T entourant une cellule cancéreuse (microscopie électronique).",
  "recherche": "Photo de lymphocytes T attaquant une cellule cancéreuse ; NIH / NCI, vérifier la licence",
  "credit": "À renseigner",
  "motif": "cellules"
}
```

### 2040 · Des organes pour tous ceux qui attendent

`xenogreffe` · Horizon II (2027–2046)

En 2040, recevoir un rein de porc génétiquement adapté est devenu une greffe courante. Les listes d'attente, où des milliers de personnes mouraient chaque année faute de donneur, se vident enfin.

- **Chiffre** : 16 mars 2024 · première greffe d'un rein de porc modifié chez un patient vivant, à Boston
- **Pourquoi c'est une réussite** : Les organes sont modifiés avec CRISPR pour retirer les gènes de porc problématiques et ajouter des gènes humains de tolérance : le corps du receveur ne les rejette plus.
- **Le savoir transmis** : Le don d'organes reste irremplaçable : la science élargit les solutions, elle ne remplace pas la solidarité.
- **Pour aller plus loin** : La première greffe est réalisée au Massachusetts General Hospital sur Richard Slayman, 62 ans, avec un rein produit par l'entreprise eGenesis, dans le cadre d'un usage compassionnel autorisé par la FDA.
- **Sources** : [Massachusetts General Hospital, communiqué de mars 2024](https://www.massgeneral.org/news/press-release/worlds-first-genetically-edited-pig-kidney-transplant-into-living-recipient)
- **Échos** : CRISPR-Cas9, les ciseaux de l'ADN (2012)
- **Sculpture** : rein, ceramique. Un rein de céramique lisse, posé sur un petit socle.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/xenogreffe.webp",
  "disponible": false,
  "legende": "L'équipe chirurgicale du Massachusetts General Hospital, mars 2024.",
  "recherche": "Photo officielle MGH (usage presse), vérifier les droits",
  "credit": "À renseigner",
  "motif": "cellules"
}
```

<a id="salle-2"></a>

## Salle 2 · Le Cosmos

Pôle Sciences · Espace et physique

> Jusqu'où avons-nous appris à voir ?

Entendre les ondes de l'espace-temps, voir les premières galaxies, retourner autour de la Lune : l'Univers devient un laboratoire que l'on explore à plusieurs nations.

| Année | Œuvre | Horizon | Pièce maîtresse | Image |
|---|---|---|---|---|
| 2015 | Entendre, puis voir les trous noirs | Horizon I |  | à fournir |
| 2022 | Le télescope spatial James-Webb | Horizon I | oui | à fournir |
| 2026 | Artemis II, le retour autour de la Lune | Horizon I |  | à fournir |
| 2029 | L'Extremely Large Telescope ouvre les yeux | Horizon II |  | à fournir |
| 2034 | Dragonfly vole sur Titan | Horizon II |  | à fournir |
| 2035 | LISA, une antenne de 2,5 millions de kilomètres | Horizon II |  | à fournir |

**Question du pupitre** (sceau de la salle)

Qu'ont capté les détecteurs LIGO le 14 septembre 2015 ?

- A. La fusion de deux trous noirs **(bonne réponse)**
- B. Le signal d'une planète habitable
- C. La première lumière du Big Bang

Indice : le cartel « Entendre, puis voir les trous noirs ».

### 2015 · Entendre, puis voir les trous noirs

`ondes` · Horizon I (2006–2026)

Le 14 septembre 2015, les deux détecteurs LIGO, aux États-Unis, captent pour la première fois une onde gravitationnelle : un frémissement de l'espace-temps produit par la fusion de deux trous noirs. Annoncée en février 2016, la découverte confirme une prédiction d'Einstein vieille d'un siècle.

- **Chiffre** : 1,3 milliard · d'années de voyage pour l'onde avant d'atteindre la Terre
- **Pourquoi c'est une réussite** : Une nouvelle manière d'observer l'Univers est née. Le 10 avril 2019, le réseau Event Horizon Telescope dévoile la première image d'un trou noir, au cœur de la galaxie M87. Prix Nobel de physique 2017 : Rainer Weiss, Barry Barish et Kip Thorne.
- **Le savoir transmis** : Une théorie peut attendre cent ans sa preuve : la science avance aussi par la patience.
- **Pour aller plus loin** : Le passage de l'onde a modifié la longueur des bras de 4 km des détecteurs d'une infime fraction de la taille d'un proton. Pour photographier le trou noir de M87, des radiotélescopes répartis sur plusieurs continents ont été synchronisés : un télescope virtuel grand comme la Terre.
- **Sources** : [LIGO Caltech, annonce du 11 février 2016](https://www.ligo.caltech.edu/news/ligo20160211) ; [Prix Nobel de physique 2017, nobelprize.org](https://www.nobelprize.org/prizes/physics/2017/press-release/)
- **Échos** : LISA, une antenne de 2,5 millions de kilomètres (2035)
- **Sculpture** : ondes, acier. Deux petites sphères d'acier en orbite l'une autour de l'autre, au-dessus d'une nappe de cercles ondulants.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/ondes.webp",
  "disponible": false,
  "legende": "L'ombre du trou noir de M87, Event Horizon Telescope, 2019.",
  "recherche": "Image EHT de M87* ; Event Horizon Telescope, licence CC BY 4.0",
  "credit": "EHT Collaboration (à confirmer)",
  "motif": "ondes"
}
```

### 2022 · Le télescope spatial James-Webb

`jwst` · Horizon I (2006–2026) · pièce maîtresse

Lancé par une fusée Ariane 5 depuis Kourou le 25 décembre 2021, le télescope James-Webb (NASA, ESA, Agence spatiale canadienne) déploie dans l'espace un miroir de 6,5 mètres. Ses premières images, publiées le 12 juillet 2022, montrent l'Univers tel qu'il était il y a plus de 13 milliards d'années.

- **Chiffre** : 6,5 m · de miroir, en 18 segments de béryllium recouverts d'or
- **Pourquoi c'est une réussite** : Il observe en infrarouge les premières galaxies, la naissance des étoiles et l'atmosphère de planètes autour d'autres soleils. Des milliers d'ingénieurs et de scientifiques de quatorze pays y ont travaillé pendant plus de vingt ans.
- **Le savoir transmis** : Les grandes découvertes demandent des projets plus longs qu'une carrière : il faut savoir passer le relais.
- **Pour aller plus loin** : Le télescope tourne autour du point de Lagrange L2, à 1,5 million de kilomètres de la Terre. Son pare-soleil à cinq couches, grand comme un court de tennis, le garde à environ −230 °C. Grâce à la précision du lancement par Ariane 5, il dispose de carburant pour bien plus que les dix ans prévus.
- **Sources** : [NASA, mission Webb](https://science.nasa.gov/mission/webb/)
- **Échos** : L'Extremely Large Telescope ouvre les yeux (2029)
- **Sculpture** : miroir, or. Un miroir en nid d'abeilles fait de dix-huit hexagones dorés, posé sur un pare-soleil en feuillets.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/jwst.webp",
  "disponible": false,
  "legende": "« Premier champ profond » de Webb : l'amas de galaxies SMACS 0723, juillet 2022.",
  "recherche": "Webb's First Deep Field ; NASA, ESA, CSA, STScI (images NASA généralement domaine public), vérifier",
  "credit": "NASA, ESA, CSA, STScI",
  "motif": "hexagones"
}
```

### 2026 · Artemis II, le retour autour de la Lune

`artemis2` · Horizon I (2006–2026)

Du 1er au 10 avril 2026, Reid Wiseman, Victor Glover, Christina Koch et le Canadien Jeremy Hansen font le tour de la Lune à bord du vaisseau Orion. C'est le premier vol habité vers la Lune depuis Apollo 17, en 1972.

- **Chiffre** : 406 771 km · de la Terre le 6 avril 2026 : jamais des êtres humains n'étaient allés aussi loin
- **Pourquoi c'est une réussite** : L'équipage bat le record de distance d'Apollo 13 (1970). Il compte la première femme, la première personne noire et le premier non-Américain à voyager vers la Lune. Le module de service d'Orion est fourni par l'Agence spatiale européenne.
- **Le savoir transmis** : Explorer reste un projet commun : à plusieurs nations, on va plus loin.
- **Pour aller plus loin** : Orion suit une trajectoire de « retour libre » : la gravité de la Lune suffit à renvoyer le vaisseau vers la Terre. La capsule amerrit dans le Pacifique, au large de San Diego, après près de dix jours de mission.
- **Sources** : [NASA, mission Artemis II](https://www.nasa.gov/mission/artemis-ii/) ; [NASA, record de distance (6 avril 2026)](https://www.nasa.gov/news-release/nasas-artemis-ii-crew-eclipses-record-for-farthest-human-spaceflight)
- **Échos** : La Lune, bien commun de l'humanité (2036), Trente ans de vie partagée en orbite (2030)
- **Sculpture** : huit, acier. Deux sphères, la Terre et la Lune, reliées par une trajectoire d'acier en forme de huit.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/artemis2.webp",
  "disponible": false,
  "legende": "La Terre vue depuis Orion pendant le survol de la Lune, avril 2026.",
  "recherche": "Photothèque NASA Artemis II (images NASA généralement domaine public)",
  "credit": "NASA",
  "motif": "orbite"
}
```

### 2029 · L'Extremely Large Telescope ouvre les yeux

`elt` · Horizon II (2027–2046)

En mars 2029, l'Extremely Large Telescope de l'Observatoire européen austral capte sa première lumière, au sommet du Cerro Armazones, dans le désert d'Atacama, au Chili. Avec un miroir principal de 39 mètres, c'est le plus grand télescope optique jamais construit.

- **Chiffre** : 39 m · de miroir principal, assemblé à partir de 798 segments hexagonaux
- **Pourquoi c'est une réussite** : Il recueille environ treize fois plus de lumière que les plus grands télescopes optiques de 2020 et peut photographier directement des planètes autour d'autres étoiles. Ses premières observations scientifiques commencent fin 2030.
- **Le savoir transmis** : Voir plus loin demande de mettre en commun les moyens de nombreux pays.
- **Pour aller plus loin** : La construction commence en 2017. L'Observatoire européen austral réunit seize États européens, avec le Chili comme pays hôte. Le télescope doit aussi analyser l'atmosphère de planètes rocheuses pour y chercher des signes de vie.
- **Sources** : [ESO, calendrier de l'ELT](https://elt.eso.org/about/timeline/)
- **Échos** : Le télescope spatial James-Webb (2022)
- **Sculpture** : coupole, ceramique. Une coupole blanche d'observatoire, ouverte par une fente, sur un tambour cylindrique.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/elt.webp",
  "disponible": false,
  "legende": "Le dôme de l'ELT au sommet du Cerro Armazones (Chili).",
  "recherche": "Photothèque ESO (licence CC BY 4.0)",
  "credit": "ESO",
  "motif": "hexagones"
}
```

### 2034 · Dragonfly vole sur Titan

`dragonfly` · Horizon II (2027–2046)

En 2034, après six ans de voyage, le drone Dragonfly de la NASA se pose sur Titan, la plus grande lune de Saturne. Il vole de site en site pour étudier une chimie organique proche de celle de la Terre primitive.

- **Chiffre** : 8 · rotors pour voler dans l'atmosphère épaisse de Titan
- **Pourquoi c'est une réussite** : Après l'hélicoptère Ingenuity sur Mars, un second engin volant explore un autre monde, sur plus d'une centaine de kilomètres. Sur Titan, l'air est environ quatre fois plus dense que sur Terre et la gravité sept fois plus faible.
- **Le savoir transmis** : Chercher les origines de la vie ailleurs, c'est aussi apprendre ce qui la rend précieuse ici.
- **Pour aller plus loin** : Dragonfly est lancé en juillet 2028 par une fusée Falcon Heavy. Il emporte un générateur nucléaire à radio-isotopes, car la lumière du Soleil est trop faible si loin de lui.
- **Sources** : [NASA, mission Dragonfly](https://science.nasa.gov/mission/dragonfly/)
- **Échos** : Le télescope spatial James-Webb (2022)
- **Sculpture** : octocoptere, acier. Un drone à huit rotors, posé sur deux patins.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/dragonfly.webp",
  "disponible": false,
  "legende": "Vue d'artiste de Dragonfly au-dessus des dunes de Titan.",
  "recherche": "NASA / Johns Hopkins APL, vue d'artiste de Dragonfly, vérifier la licence",
  "credit": "NASA / JHU-APL",
  "motif": "orbite"
}
```

### 2035 · LISA, une antenne de 2,5 millions de kilomètres

`lisa` · Horizon II (2027–2046)

En 2035, trois satellites de l'Agence spatiale européenne s'envolent sur une fusée Ariane 6. En orbite autour du Soleil, ils forment un triangle de 2,5 millions de kilomètres de côté, reliés par des lasers, pour capter les ondes gravitationnelles des trous noirs géants.

- **Chiffre** : 2,5 millions · de kilomètres entre chaque satellite, plus de six fois la distance Terre-Lune
- **Pourquoi c'est une réussite** : Depuis l'espace, loin des vibrations terrestres, LISA capte des ondes que les détecteurs au sol ne peuvent pas entendre, comme la fusion de trous noirs de millions de masses solaires.
- **Le savoir transmis** : Une découverte devient un instrument : chaque génération construit l'outil qui prolonge la précédente.
- **Pour aller plus loin** : La mission est adoptée par l'ESA le 25 janvier 2024, en partenariat avec la NASA, qui fournit notamment les lasers et les télescopes. Son principe a été testé avec succès par le satellite LISA Pathfinder entre 2015 et 2017.
- **Sources** : [ESA, LISA reçoit le feu vert (25 janvier 2024)](https://www.esa.int/Science_Exploration/Space_Science/Capturing_the_ripples_of_spacetime_LISA_gets_go-ahead)
- **Échos** : Entendre, puis voir les trous noirs (2015)
- **Sculpture** : triangle, or. Trois petits satellites dorés aux sommets d'un triangle, reliés par de fins rayons.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/lisa.webp",
  "disponible": false,
  "legende": "Vue d'artiste des trois satellites LISA reliés par des faisceaux laser.",
  "recherche": "ESA, vue d'artiste LISA (licence CC BY-SA 3.0 IGO), vérifier",
  "credit": "ESA",
  "motif": "triangle"
}
```

<a id="salle-3"></a>

## Salle 3 · La Planète

Pôle Sciences · Climat, énergie, biodiversité

> Comment avons-nous appris à réparer ?

Un accord climatique universel, une énergie solaire devenue la moins chère, un océan protégé : la planète montre qu'un dommage global peut se réparer quand on agit ensemble.

| Année | Œuvre | Horizon | Pièce maîtresse | Image |
|---|---|---|---|---|
| 2015 | L'Accord de Paris | Horizon I |  | à fournir |
| 2020 | Le solaire, électricité la moins chère de l'histoire | Horizon I |  | à fournir |
| 2023 | Le traité sur la haute mer | Horizon I |  | à fournir |
| 2030 | 30 % de la planète protégés | Horizon II |  | à fournir |
| 2039 | ITER allume l'énergie des étoiles | Horizon II |  | à fournir |
| 2040 | La couche d'ozone réparée | Horizon II | oui | à fournir |

**Question du pupitre** (sceau de la salle)

Quel traité a permis à la couche d'ozone de se reconstituer ?

- A. L'Accord de Paris
- B. Le traité sur la haute mer
- C. Le Protocole de Montréal **(bonne réponse)**

Indice : le cartel « La couche d'ozone réparée ».

### 2015 · L'Accord de Paris

`paris` · Horizon I (2006–2026)

Le 12 décembre 2015, à la COP21, 196 Parties adoptent un accord pour contenir le réchauffement « nettement en dessous de 2 °C » et poursuivre les efforts pour le limiter à 1,5 °C. Il entre en vigueur moins d'un an plus tard, le 4 novembre 2016.

- **Chiffre** : 196 · Parties l'adoptent : pays riches et pays en développement ensemble
- **Pourquoi c'est une réussite** : Pour la première fois, presque tous les pays s'engagent sur le climat. Chacun fixe ses propres objectifs et doit les rehausser tous les cinq ans : l'accord est conçu pour progresser.
- **Le savoir transmis** : Un accord imparfait mais universel vaut mieux qu'un accord parfait que personne ne signe.
- **Pour aller plus loin** : Avant 2015, les politiques en place menaient vers un réchauffement proche de 4 °C à la fin du siècle. Les engagements pris depuis ont infléchi cette trajectoire, sans encore atteindre l'objectif.
- **Sources** : [CCNUCC, l'Accord de Paris](https://unfccc.int/process-and-meetings/the-paris-agreement)
- **Échos** : 30 % de la planète protégés (2030), Le solaire, électricité la moins chère de l'histoire (2020)
- **Sculpture** : globe, bronze. Un globe de bronze ceinturé d'un anneau, comme une promesse qui fait le tour du monde.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/paris.webp",
  "disponible": false,
  "legende": "La séance plénière de la COP21 au moment de l'adoption, 12 décembre 2015.",
  "recherche": "Photothèque CCNUCC (Flickr UNclimatechange), vérifier la licence",
  "credit": "À renseigner",
  "motif": "globe"
}
```

### 2020 · Le solaire, électricité la moins chère de l'histoire

`solaire` · Horizon I (2006–2026)

Entre 2010 et 2020, le coût de l'électricité produite par les grandes centrales solaires baisse de 85 %. En 2020, l'Agence internationale de l'énergie constate que le solaire offre, dans de nombreux pays, l'électricité la moins chère jamais produite.

- **Chiffre** : −85 % · de coût par kilowattheure solaire entre 2010 et 2020 (IRENA)
- **Pourquoi c'est une réussite** : Une technologie longtemps réservée aux satellites devient la source d'électricité qui se développe le plus vite au monde. Une production à grande échelle et des milliers de petites améliorations ont fait la différence.
- **Le savoir transmis** : Le progrès n'est pas toujours une invention spectaculaire : c'est souvent une courbe de prix qui baisse, année après année.
- **Pour aller plus loin** : Selon l'Agence internationale pour les énergies renouvelables (IRENA), le coût moyen passe de 0,381 à 0,057 dollar par kilowattheure. Les premières cellules photovoltaïques alimentaient déjà un satellite, Vanguard 1, en 1958.
- **Sources** : [IRENA, Renewable Power Generation Costs in 2020](https://www.irena.org/publications/2021/Jun/Renewable-Power-Costs-in-2020)
- **Échos** : ITER allume l'énergie des étoiles (2039), L'Accord de Paris (2015)
- **Sculpture** : panneau, acier. Un petit champ de panneaux solaires inclinés vers un disque de soleil.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/solaire.webp",
  "disponible": false,
  "legende": "Coût moyen de l'électricité solaire, 2010–2020.",
  "recherche": "Graphique tiré du rapport IRENA 2020, ou photo de centrale solaire (Wikimedia Commons), vérifier la licence",
  "credit": "D'après IRENA",
  "motif": "courbe"
}
```

### 2023 · Le traité sur la haute mer

`haute-mer` · Horizon I (2006–2026)

Le 19 juin 2023, les Nations unies adoptent un traité pour protéger la vie marine dans les eaux internationales, qui n'appartiennent à aucun pays. Ratifié par plus de soixante États, il entre en vigueur le 17 janvier 2026.

- **Chiffre** : 2/3 · de l'océan mondial se trouvent hors de toute juridiction nationale
- **Pourquoi c'est une réussite** : Il devient possible de créer des aires marines protégées en pleine mer et d'exiger des études d'impact avant les activités qui menacent les écosystèmes.
- **Le savoir transmis** : On peut protéger ensemble ce qui n'appartient à personne.
- **Pour aller plus loin** : La haute mer couvre près de la moitié de la surface de la planète. Le traité organise aussi le partage des bénéfices tirés des ressources génétiques marines, par exemple pour la recherche de médicaments.
- **Sources** : [Nations unies, accord BBNJ](https://www.un.org/bbnj/) ; [Commission européenne, entrée en vigueur (16 janvier 2026)](https://oceans-and-fisheries.ec.europa.eu/news/high-seas-treaty-enters-force-milestone-ocean-conservation-2026-01-16_en)
- **Échos** : 30 % de la planète protégés (2030), La nature devient sujet de droit (2008)
- **Sculpture** : vague, verre. Trois vagues de verre bleuté superposées.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/haute-mer.webp",
  "disponible": false,
  "legende": "Pleine mer, loin de toute côte.",
  "recherche": "Photo de haute mer (NOAA, souvent domaine public), vérifier la licence",
  "credit": "À renseigner",
  "motif": "globe"
}
```

### 2030 · 30 % de la planète protégés

`trente-trente` · Horizon II (2027–2046)

En 2030, 30 % des terres et 30 % des mers du globe sont des espaces protégés, gérés avec les peuples autochtones et les communautés locales. L'objectif avait été fixé en décembre 2022 par le Cadre mondial de la biodiversité de Kunming-Montréal.

- **Chiffre** : 30 × 30 · 30 % des terres et des mers protégées en 2030
- **Pourquoi c'est une réussite** : Forêts, mangroves et récifs abritent la plus grande part du vivant, stockent du carbone et protègent les côtes. Le traité sur la haute mer rend l'objectif possible jusqu'en pleine mer.
- **Le savoir transmis** : Protéger la nature, c'est aussi reconnaître le savoir de ceux qui l'habitent depuis toujours.
- **Pour aller plus loin** : Adopté le 19 décembre 2022 à la COP15, à Montréal, le cadre fixe 23 cibles pour 2030, parmi lesquelles restaurer 30 % des écosystèmes dégradés et réduire de moitié l'introduction d'espèces envahissantes.
- **Sources** : [Convention sur la diversité biologique, cadre de Kunming-Montréal](https://www.cbd.int/gbf)
- **Échos** : Le traité sur la haute mer (2023), La nature devient sujet de droit (2008)
- **Sculpture** : archipel, ceramique. Un disque de céramique en forme d'archipel, couvert de petits arbres sur près d'un tiers de sa surface.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/trente-trente.webp",
  "disponible": false,
  "legende": "Une mangrove protégée, à marée haute.",
  "recherche": "Photo de mangrove ou de réserve naturelle (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "globe"
}
```

### 2039 · ITER allume l'énergie des étoiles

`iter` · Horizon II (2027–2046)

En 2039, à Saint-Paul-lez-Durance, en Provence, le réacteur expérimental ITER fait fusionner du deutérium et du tritium. Trente-cinq pays ont uni leurs moyens pour reproduire sur Terre la réaction qui fait briller le Soleil.

- **Chiffre** : 500 MW · de puissance de fusion visés pour 50 MW injectés dans le plasma
- **Pourquoi c'est une réussite** : La fusion produit une énergie considérable sans émettre de CO₂ ni laisser de déchets radioactifs à vie longue. ITER doit démontrer qu'elle peut fournir dix fois plus d'énergie qu'on n'en injecte dans le plasma.
- **Le savoir transmis** : Certains projets se mesurent en générations : on y travaille pour des résultats que d'autres verront.
- **Pour aller plus loin** : Le 5 décembre 2022, en Californie, le laboratoire NIF obtient pour la première fois plus d'énergie de fusion (3,15 mégajoules) que l'énergie laser envoyée sur la cible (2,05 mégajoules). Le calendrier d'ITER, révisé en 2024, fixe le début de l'exploitation scientifique en 2034 et le combustible deutérium-tritium en 2039.
- **Sources** : [ITER, nouveau calendrier de référence (juillet 2024)](https://iter.org/sites/default/files/media/2024-07/baseline_press_conference_summary_july-2024_b.pdf)
- **Échos** : Le solaire, électricité la moins chère de l'histoire (2020)
- **Sculpture** : tokamak, cuivre. Un anneau creux de cuivre entouré de bobines en forme de D.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/iter.webp",
  "disponible": false,
  "legende": "Le hall d'assemblage du tokamak ITER, à Saint-Paul-lez-Durance.",
  "recherche": "Photothèque ITER Organization (autorisation requise)",
  "credit": "ITER Organization",
  "motif": "tore"
}
```

### 2040 · La couche d'ozone réparée

`ozone` · Horizon II (2027–2046) · pièce maîtresse

Vers 2040, la couche d'ozone retrouve, sur la majeure partie du globe, son épaisseur de 1980, avant l'apparition du « trou ». Elle se reconstitue vers 2045 au-dessus de l'Arctique et vers 2066 au-dessus de l'Antarctique.

- **Chiffre** : ≈ 99 % · des substances interdites qui détruisent l'ozone ont été éliminées
- **Pourquoi c'est une réussite** : C'est la preuve qu'un dommage planétaire peut être réparé. Le Protocole de Montréal (1987) devient en 2009 le premier traité de l'histoire de l'ONU ratifié par tous les pays. En 2016, l'amendement de Kigali l'étend aux HFC, de puissants gaz à effet de serre.
- **Le savoir transmis** : Quand la science alerte et que les pays agissent ensemble, la planète peut guérir.
- **Pour aller plus loin** : Ce calendrier, annoncé dès janvier 2023 par l'évaluation scientifique de l'Organisation météorologique mondiale et du PNUE, est tenu. L'amendement de Kigali permet à lui seul d'éviter jusqu'à 0,5 °C de réchauffement à la fin du siècle.
- **Sources** : [OMM, la reconstitution de la couche d'ozone est en bonne voie (2023)](https://wmo.int/news/media-centre/ozone-layer-recovery-track-helping-avoid-global-warming-05degc)
- **Échos** : L'Accord de Paris (2015)
- **Sculpture** : ozone, verre. Une petite Terre protégée par une coque de verre transparente, presque refermée.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/ozone.webp",
  "disponible": false,
  "legende": "Le trou d'ozone au-dessus de l'Antarctique, mesuré par satellite.",
  "recherche": "NASA Ozone Watch (images NASA généralement domaine public)",
  "credit": "NASA",
  "motif": "globe"
}
```

<a id="salle-4"></a>

## Salle 4 · Les Savoirs

Pôle Humain · Éducation, culture, patrimoine

> Qui a le droit d'apprendre ?

Des livres enfin lisibles par les personnes aveugles, une jeune fille qui défend l'école, une cathédrale reconstruite par la transmission des gestes : le savoir ne vaut que partagé.

| Année | Œuvre | Horizon | Pièce maîtresse | Image |
|---|---|---|---|---|
| 2013 | Le traité de Marrakech | Horizon I | oui | à fournir |
| 2014 | Malala Yousafzai, prix Nobel de la paix | Horizon I |  | à fournir |
| 2024 | Notre-Dame de Paris rouvre ses portes | Horizon I |  | à fournir |
| 2030 | La recherche publique en accès libre | Horizon II |  | à fournir |
| 2032 | Les langues autochtones retrouvent leurs écoles | Horizon II |  | à fournir |
| 2045 | Les communs de l'éducation | Horizon II |  | à fournir |

**Question du pupitre** (sceau de la salle)

Que facilite le traité de Marrakech (2013) ?

- A. La gratuité des universités
- B. L'accès aux livres pour les personnes aveugles ou malvoyantes **(bonne réponse)**
- C. La protection des monuments historiques

Indice : le cartel « Le traité de Marrakech ».

### 2013 · Le traité de Marrakech

`marrakech` · Horizon I (2006–2026) · pièce maîtresse

Le 27 juin 2013, les États membres de l'Organisation mondiale de la propriété intellectuelle adoptent un traité qui facilite l'accès aux livres pour les personnes aveugles, malvoyantes ou ayant d'autres difficultés de lecture. Il entre en vigueur le 30 septembre 2016.

- **Chiffre** : < 10 % · des ouvrages publiés existaient en braille, en gros caractères ou en audio
- **Pourquoi c'est une réussite** : Il autorise la création et l'échange entre pays de livres en braille, en gros caractères ou en audio, sans demander l'autorisation des ayants droit. La bibliothèque adaptée d'un pays peut servir les lecteurs d'un autre.
- **Le savoir transmis** : Rendre accessible, c'est d'abord changer les règles, pas seulement les objets.
- **Pour aller plus loin** : On parlait de « famine du livre ». Le traité porte le nom de la ville marocaine où il a été négocié. C'est aussi pour cela que ce musée se visite entièrement au clavier, à la voix ou en texte seul.
- **Sources** : [OMPI, traité de Marrakech](https://www.wipo.int/marrakesh_treaty/fr/)
- **Échos** : La Convention relative aux droits des personnes handicapées (2006), Un numérique accessible à tous (2030)
- **Sculpture** : livre, bronze. Un livre ouvert en bronze dont les pages portent des points en relief, comme du braille.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/marrakech.webp",
  "disponible": false,
  "legende": "Lecture d'un livre en braille.",
  "recherche": "Photo de lecture en braille (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "braille"
}
```

### 2014 · Malala Yousafzai, prix Nobel de la paix

`malala` · Horizon I (2006–2026)

Le 10 octobre 2014, le prix Nobel de la paix est attribué à Malala Yousafzai et à l'Indien Kailash Satyarthi, pour leur combat contre l'oppression des enfants et pour le droit de tous à l'éducation. À 17 ans, elle est la plus jeune lauréate de l'histoire du prix.

- **Chiffre** : 17 ans · la plus jeune lauréate d'un prix Nobel
- **Pourquoi c'est une réussite** : Grièvement blessée en 2012 au Pakistan pour avoir défendu l'école des filles, elle fait de sa voix un mouvement mondial pour l'éducation.
- **Le savoir transmis** : « Un enfant, un enseignant, un livre et un stylo peuvent changer le monde. » (Malala Yousafzai, Nations unies, 12 juillet 2013)
- **Pour aller plus loin** : Son discours aux Nations unies, le jour de ses 16 ans, est prononcé lors de la journée baptisée « Malala Day ». Son association, le Malala Fund, finance l'éducation des filles dans plusieurs pays.
- **Sources** : [Prix Nobel de la paix 2014, nobelprize.org](https://www.nobelprize.org/prizes/peace/2014/summary/)
- **Échos** : Les communs de l'éducation (2045), Les langues autochtones retrouvent leurs écoles (2032)
- **Sculpture** : crayon, laque. Un grand crayon jaune taillé, posé en oblique.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/malala.webp",
  "disponible": false,
  "legende": "Malala Yousafzai lors de son discours aux Nations unies, 2013.",
  "recherche": "Photo ONU (UN Photo), vérifier les droits",
  "credit": "À renseigner",
  "motif": "citation"
}
```

### 2024 · Notre-Dame de Paris rouvre ses portes

`notre-dame` · Horizon I (2006–2026)

Le 7 décembre 2024, la cathédrale Notre-Dame de Paris rouvre, plus de cinq ans après l'incendie du 15 avril 2019. Charpentiers, tailleurs de pierre, couvreurs, verriers, facteurs d'orgue et restaurateurs ont reconstruit la charpente et la flèche à l'identique.

- **Chiffre** : 5 ans · de chantier pour reconstruire la charpente, la flèche et les voûtes
- **Pourquoi c'est une réussite** : Le chantier remet en lumière des savoir-faire anciens, comme la taille des poutres à la hache, et les transmet à une nouvelle génération d'artisans.
- **Le savoir transmis** : Un patrimoine se sauve en formant ceux qui sauront l'entretenir.
- **Pour aller plus loin** : Environ 2 000 chênes ont été sélectionnés dans les forêts françaises pour la charpente et la flèche. Des relevés numériques réalisés avant l'incendie ont aidé à reconstruire fidèlement.
- **Sources** : [Rebâtir Notre-Dame de Paris (établissement public)](https://www.rebatirnotredamedeparis.fr/)
- **Sculpture** : cathedrale, pierre. La silhouette de pierre d'une cathédrale à deux tours, avec une rosace et une flèche.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/notre-dame.webp",
  "disponible": false,
  "legende": "La flèche reconstruite de Notre-Dame de Paris, 2024.",
  "recherche": "Photo de Notre-Dame restaurée (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "arche"
}
```

### 2030 · La recherche publique en accès libre

`acces-ouvert` · Horizon II (2027–2046)

En 2030, les résultats de la recherche financée par de l'argent public sont lisibles gratuitement, partout dans le monde, dès leur publication. Les données et les codes qui les accompagnent sont partagés eux aussi.

- **Chiffre** : 0 € · pour lire un article de recherche financé par des fonds publics
- **Pourquoi c'est une réussite** : Un médecin, une enseignante ou un élève peut remonter aux sources d'une découverte sans abonnement coûteux. Vérifier une information devient à la portée de tous.
- **Le savoir transmis** : Le savoir financé par tous doit revenir à tous.
- **Pour aller plus loin** : Le mouvement s'accélère avec le Plan S en Europe, lancé en 2018. En novembre 2021, les 193 États membres de l'UNESCO adoptent une Recommandation sur la science ouverte ; en 2022, les États-Unis exigent l'accès immédiat aux publications issues de la recherche fédérale.
- **Sources** : [UNESCO, Recommandation sur une science ouverte (2021)](https://www.unesco.org/en/open-science)
- **Échos** : AlphaFold, la forme des protéines (2021), Les communs de l'éducation (2045)
- **Sculpture** : cadenas, laiton. Un cadenas de laiton dont l'anse est ouverte.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/acces-ouvert.webp",
  "disponible": false,
  "legende": "Le cadenas ouvert, symbole de l'accès libre.",
  "recherche": "Logo Open Access (Wikimedia Commons, CC0)",
  "credit": "Domaine public (à confirmer)",
  "motif": "reseau"
}
```

### 2032 · Les langues autochtones retrouvent leurs écoles

`langues` · Horizon II (2027–2046)

En 2032, au terme de la Décennie internationale des langues autochtones proclamée par l'ONU, des centaines de langues menacées sont enseignées à l'école, traduites en ligne et utilisables sur tous les appareils.

- **Chiffre** : ≈ 7 000 · langues parlées dans le monde, dont environ 40 % menacées
- **Pourquoi c'est une réussite** : Chaque langue porte une manière de voir le monde et des savoirs sur les plantes, le climat ou les territoires. Les outils numériques, longtemps réservés à quelques langues, s'ouvrent à toutes.
- **Le savoir transmis** : Quand une langue disparaît, c'est une bibliothèque entière qui se ferme.
- **Pour aller plus loin** : La Décennie 2022–2032 est proclamée par l'Assemblée générale des Nations unies et coordonnée par l'UNESCO. Des communautés enregistrent leurs anciens, rédigent des dictionnaires et créent leurs propres claviers.
- **Sources** : [UNESCO, plan d'action mondial de la Décennie des langues autochtones](https://unesdoc.unesco.org/ark:/48223/pf0000379853)
- **Échos** : Malala Yousafzai, prix Nobel de la paix (2014)
- **Sculpture** : bulles, ceramique. Une grappe de bulles de parole en céramique, de tailles différentes.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/langues.webp",
  "disponible": false,
  "legende": "Une page d'abécédaire bilingue.",
  "recherche": "Atlas mondial des langues de l'UNESCO ; photo d'école bilingue, vérifier la licence",
  "credit": "À renseigner",
  "motif": "bulles"
}
```

### 2045 · Les communs de l'éducation

`communs` · Horizon II (2027–2046)

En 2045, cours, manuels et outils pédagogiques du monde entier forment un bien commun : chacun peut les utiliser, les traduire et les améliorer. Enseignants et élèves les enrichissent ensemble, comme une encyclopédie vivante.

- **Chiffre** : 1 · amélioration, et ce sont tous les élèves du monde qui en profitent
- **Pourquoi c'est une réussite** : Un bon cours écrit à Dakar sert à Lyon, et inversement. La qualité de l'éducation cesse de dépendre des moyens d'une seule école.
- **Le savoir transmis** : Partager un savoir ne le divise pas : il grandit.
- **Pour aller plus loin** : Ces communs prolongent l'esprit de Wikipédia, née en 2001, et la Recommandation de l'UNESCO sur les ressources éducatives libres, adoptée en novembre 2019.
- **Sources** : [UNESCO, Recommandation sur les ressources éducatives libres (2019)](https://www.unesco.org/en/legal-affairs/recommendation-open-educational-resources-oer)
- **Échos** : La recherche publique en accès libre (2030), Malala Yousafzai, prix Nobel de la paix (2014)
- **Sculpture** : arbre, bronze. Un arbre stylisé dont le feuillage est fait de facettes.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/communs.webp",
  "disponible": false,
  "legende": "Une salle de classe en train de co-écrire un manuel.",
  "recherche": "Photo libre de classe (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "reseau"
}
```

<a id="salle-5"></a>

## Salle 5 · La Dignité

Pôle Humain · Droits et inclusion

> Qui comptons-nous parmi les nôtres ?

Droits des personnes handicapées, droit à l'eau, enfants qui survivent, existence légale pour chacun : chaque droit nommé devient un point d'appui.

| Année | Œuvre | Horizon | Pièce maîtresse | Image |
|---|---|---|---|---|
| 2006 | La Convention relative aux droits des personnes handicapées | Horizon I | oui | à fournir |
| 2010 | L'eau potable, un droit humain | Horizon I |  | à fournir |
| 2022 | Moins de 5 millions de décès d'enfants | Horizon I |  | à fournir |
| 2030 | Un numérique accessible à tous | Horizon II |  | à fournir |
| 2036 | Une existence légale pour chaque enfant | Horizon II |  | à fournir |
| 2038 | Guérir la drépanocytose là où elle frappe | Horizon II |  | à fournir |

**Question du pupitre** (sceau de la salle)

Que reconnaît l'ONU comme un droit humain le 28 juillet 2010 ?

- A. L'eau potable et l'assainissement **(bonne réponse)**
- B. L'accès à Internet
- C. Le logement gratuit

Indice : le cartel « L'eau potable, un droit humain ».

### 2006 · La Convention relative aux droits des personnes handicapées

`crpd` · Horizon I (2006–2026) · pièce maîtresse

Le 13 décembre 2006, l'Assemblée générale des Nations unies adopte par consensus la Convention relative aux droits des personnes handicapées. Négociée avec les associations de personnes handicapées elles-mêmes, elle entre en vigueur le 3 mai 2008.

- **Chiffre** : 1,3 milliard · de personnes vivent avec un handicap important, soit une sur six (OMS, 2022)
- **Pourquoi c'est une réussite** : Le handicap n'y est plus vu comme un problème médical individuel, mais comme le résultat d'obstacles que la société peut lever : escaliers, documents illisibles, préjugés.
- **Le savoir transmis** : « Rien sur nous sans nous » : on ne décide pas pour les gens sans eux.
- **Pour aller plus loin** : C'est le premier grand traité des droits humains du XXIᵉ siècle. Il couvre l'accessibilité, l'éducation inclusive, le travail et la participation à la vie politique et culturelle.
- **Sources** : [Nations unies, Convention relative aux droits des personnes handicapées](https://social.desa.un.org/issues/disability/crpd/convention-on-the-rights-of-persons-with-disabilities-crpd)
- **Échos** : Le traité de Marrakech (2013), Un numérique accessible à tous (2030)
- **Sculpture** : roue, acier. Une grande roue d'acier à rayons, dont la jante s'ouvre vers le haut.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/crpd.webp",
  "disponible": false,
  "legende": "L'Assemblée générale des Nations unies, décembre 2006.",
  "recherche": "UN Photo, adoption de la Convention, vérifier les droits",
  "credit": "À renseigner",
  "motif": "roue"
}
```

### 2010 · L'eau potable, un droit humain

`eau` · Horizon I (2006–2026)

Le 28 juillet 2010, l'Assemblée générale des Nations unies reconnaît le droit à une eau potable salubre et propre et à l'assainissement comme un droit de l'homme, « essentiel à la pleine jouissance de la vie et de l'exercice de tous les droits de l'homme ».

- **Chiffre** : 122 · États votent pour, aucun contre (41 abstentions)
- **Pourquoi c'est une réussite** : Un besoin vital devient un droit que l'on peut revendiquer. Les États sont appelés à rendre l'eau accessible, sûre et abordable, en priorité pour les plus pauvres.
- **Le savoir transmis** : Nommer un droit, c'est donner à chacun un point d'appui pour l'obtenir.
- **Pour aller plus loin** : La résolution s'inquiète alors que quelque 884 millions de personnes n'aient pas accès à une eau potable sûre et que plus de 2,6 milliards manquent d'assainissement de base. L'accès universel à l'eau potable devient en 2015 la cible 6.1 des Objectifs de développement durable.
- **Sources** : [Nations unies, résolution A/RES/64/292](https://digitallibrary.un.org/record/687002)
- **Échos** : La nature devient sujet de droit (2008)
- **Sculpture** : goutte, verre. Une goutte d'eau en verre, suspendue au-dessus du socle.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/eau.webp",
  "disponible": false,
  "legende": "Une borne-fontaine dans un village.",
  "recherche": "Photo UNICEF ou Wikimedia Commons, vérifier la licence",
  "credit": "À renseigner",
  "motif": "goutte"
}
```

### 2022 · Moins de 5 millions de décès d'enfants

`mortalite` · Horizon I (2006–2026)

En 2022, pour la première fois, le nombre d'enfants morts avant leur cinquième anniversaire passe sous les 5 millions dans le monde : 4,9 millions. Un chiffre encore immense, mais le plus bas jamais enregistré.

- **Chiffre** : −51 % · de mortalité des moins de 5 ans depuis 2000 (de 76 à 37 pour 1 000 naissances)
- **Pourquoi c'est une réussite** : Vaccins, moustiquaires, réhydratation orale, sages-femmes formées, accès à l'eau : des solutions simples, déployées à grande échelle, ont sauvé des millions de vies.
- **Le savoir transmis** : Les plus grandes réussites sont parfois silencieuses : ce sont des drames qui n'arrivent pas.
- **Pour aller plus loin** : Ces chiffres sont publiés en mars 2024 par le groupe inter-agences des Nations unies (UNICEF, OMS, Banque mondiale). En octobre 2021, l'OMS recommande le premier vaccin contre le paludisme, maladie qui tue surtout de jeunes enfants en Afrique.
- **Sources** : [OMS, communiqué du 13 mars 2024](https://www.who.int/news/item/13-03-2024-global-child-deaths-reach-historic-low-in-2022---un-report)
- **Échos** : Les vaccins à ARN messager (2020), L'eau potable, un droit humain (2010)
- **Sculpture** : pousse, bronze. Une graine de bronze d'où sort une jeune pousse à deux feuilles.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/mortalite.webp",
  "disponible": false,
  "legende": "Mortalité des enfants de moins de 5 ans, 2000–2022.",
  "recherche": "Graphique UN IGME (childmortality.org), données ouvertes",
  "credit": "D'après UN IGME",
  "motif": "courbe"
}
```

### 2030 · Un numérique accessible à tous

`accessibilite` · Horizon II (2027–2046)

Le 28 juin 2030 s'achève la période de transition de l'Acte européen sur l'accessibilité : sites, applications, livres numériques, banques en ligne et billetteries doivent être utilisables par toutes et tous, au lecteur d'écran, au clavier ou à la voix.

- **Chiffre** : 2030 · fin de la période de transition de l'Acte européen sur l'accessibilité
- **Pourquoi c'est une réussite** : Ce qui était une option devient la norme. Une interface pensée pour les personnes handicapées est plus claire pour tout le monde : personnes âgées, voyageurs, utilisateurs pressés.
- **Le savoir transmis** : L'accessibilité n'est pas une option : c'est une qualité.
- **Pour aller plus loin** : Adoptée en 2019, la directive européenne s'applique depuis le 28 juin 2025 aux nouveaux produits et services. Elle prolonge la Convention de l'ONU de 2006 et le traité de Marrakech de 2013.
- **Sources** : [Directive (UE) 2019/882, EUR-Lex](https://eur-lex.europa.eu/eli/dir/2019/882/oj)
- **Échos** : Le traité de Marrakech (2013), La Convention relative aux droits des personnes handicapées (2006)
- **Sculpture** : braille, pierre. Un boîtier de pierre dont le dessus est couvert de petits points en relief.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/accessibilite.webp",
  "disponible": false,
  "legende": "Navigation au lecteur d'écran sur un téléphone.",
  "recherche": "Photo libre d'un usage de lecteur d'écran, vérifier la licence",
  "credit": "À renseigner",
  "motif": "braille"
}
```

### 2036 · Une existence légale pour chaque enfant

`identite` · Horizon II (2027–2046)

En 2036, chaque naissance est enregistrée dès les premiers jours, partout dans le monde, grâce à des registres d'état civil gratuits et reliés aux maternités. Plus aucun enfant n'est « invisible » aux yeux de la loi.

- **Chiffre** : 16.9 · cible des Objectifs de développement durable : une identité juridique pour tous
- **Pourquoi c'est une réussite** : Sans acte de naissance, un enfant peut se voir refuser l'école, les soins, la protection contre le travail ou le mariage précoce. Être enregistré, c'est exister pour ses droits.
- **Le savoir transmis** : Être compté, c'est commencer à compter.
- **Pour aller plus loin** : L'enregistrement dès la naissance est un droit inscrit à l'article 7 de la Convention internationale des droits de l'enfant (1989). L'objectif d'une identité juridique pour tous, notamment grâce à l'enregistrement des naissances, est adopté par les Nations unies en 2015.
- **Sources** : [UNICEF, enregistrement des naissances (données)](https://data.unicef.org/topic/child-protection/birth-registration/)
- **Échos** : La Convention relative aux droits des personnes handicapées (2006)
- **Sculpture** : empreinte, laiton. Une empreinte digitale de laiton, faite de lignes concentriques en relief.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/identite.webp",
  "disponible": false,
  "legende": "Un acte de naissance remis à une famille.",
  "recherche": "Photo UNICEF, vérifier les droits",
  "credit": "À renseigner",
  "motif": "empreinte"
}
```

### 2038 · Guérir la drépanocytose là où elle frappe

`therapies` · Horizon II (2027–2046)

En 2038, une thérapie génique en une seule injection soigne la drépanocytose en Afrique subsaharienne, où vivent la majorité des malades. Plus besoin de prélever et de modifier les cellules en laboratoire : l'outil de correction est délivré directement dans l'organisme.

- **Chiffre** : ≈ 75 % · des enfants drépanocytaires naissent en Afrique subsaharienne
- **Pourquoi c'est une réussite** : En 2023, Casgevy guérit déjà la maladie, mais au prix de longues hospitalisations et de plus de deux millions de dollars par patient. Rendre la guérison abordable en fait une réussite pour tous.
- **Le savoir transmis** : Une innovation n'est achevée que lorsqu'elle atteint les plus pauvres.
- **Pour aller plus loin** : Dès 2019, les Instituts nationaux de la santé américains et la Fondation Gates s'engagent à financer des thérapies géniques de la drépanocytose et du VIH adaptées aux pays à faibles ressources.
- **Sources** : [NHLBI, collaboration NIH–Fondation Gates (2019)](https://www.nhlbi.nih.gov/news/2019/nih-launches-new-collaboration-develop-gene-based-cures-sickle-cell-disease-and-hiv)
- **Échos** : CRISPR-Cas9, les ciseaux de l'ADN (2012)
- **Sculpture** : cellule, cuivre. Deux globules rouges en cuivre, l'un rond, l'autre en forme de faucille, redevenant rond.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/therapies.webp",
  "disponible": false,
  "legende": "Globules rouges normaux et en forme de faucille.",
  "recherche": "Micrographie de drépanocytes (NIH / CDC, souvent domaine public), vérifier",
  "credit": "À renseigner",
  "motif": "cellules"
}
```

<a id="salle-6"></a>

## Salle 6 · Ensemble

Pôle Humain · Coopération et solidarité

> Avec qui agir ?

Une mine, une grotte, une pandémie, une station spatiale : aucune de ces réussites n'est l'œuvre d'un seul pays ni d'une seule personne.

| Année | Œuvre | Horizon | Pièce maîtresse | Image |
|---|---|---|---|---|
| 2010 | Les 33 de la mine San José | Horizon I |  | à fournir |
| 2018 | La grotte de Tham Luang | Horizon I |  | à fournir |
| 2025 | Le premier Accord mondial sur les pandémies | Horizon I |  | à fournir |
| 2027 | Une alerte pour chaque habitant de la Terre | Horizon II |  | à fournir |
| 2030 | Trente ans de vie partagée en orbite | Horizon II |  | à fournir |
| 2046 | Les réseaux d'entraide climatique | Horizon II | oui | à fournir |

**Question du pupitre** (sceau de la salle)

Combien de jours les 33 mineurs chiliens restent-ils sous terre ?

- A. 17 jours
- B. 120 jours
- C. 69 jours **(bonne réponse)**

Indice : le cartel « Les 33 de la mine San José ».

### 2010 · Les 33 de la mine San José

`mineurs` · Horizon I (2006–2026)

Le 5 août 2010, un éboulement enferme 33 mineurs à près de 700 mètres sous terre, dans la mine San José, au Chili. Le 13 octobre, après 69 jours, ils remontent tous, un par un, dans la capsule Fénix.

- **Chiffre** : 69 jours · sous terre, puis 33 remontées en moins de 24 heures
- **Pourquoi c'est une réussite** : Foreurs, ingénieurs, médecins, marine chilienne et équipes de plusieurs pays, dont la NASA qui conseille sur la vie en isolement, coopèrent pour réussir ce que l'on croyait impossible.
- **Le savoir transmis** : Face à une crise, la coopération va plus vite que la compétition.
- **Pour aller plus loin** : Pendant dix-sept jours, personne ne sait s'ils sont vivants. Le 22 août, un message remonte accroché à une sonde : « Estamos bien en el refugio los 33 » (« Nous allons bien dans le refuge, les 33 »).
- **Sources** : [Encyclopædia Britannica, accident minier de Copiapó](https://www.britannica.com/event/2010-Copiapo-mining-accident)
- **Échos** : La grotte de Tham Luang (2018)
- **Sculpture** : capsule, acier. Une capsule étroite et verticale suspendue à un câble, prête à remonter.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/mineurs.webp",
  "disponible": false,
  "legende": "La capsule Fénix, exposée après le sauvetage.",
  "recherche": "Photo de la capsule Fénix 2 (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "capsule"
}
```

### 2018 · La grotte de Tham Luang

`tham-luang` · Horizon I (2006–2026)

Le 23 juin 2018, douze jeunes footballeurs et leur entraîneur sont piégés par la montée des eaux dans la grotte de Tham Luang, en Thaïlande. Retrouvés vivants par deux plongeurs britanniques le 2 juillet, ils sont tous évacués entre le 8 et le 10 juillet.

- **Chiffre** : 13 · vies sauvées après dix-huit jours d'opérations
- **Pourquoi c'est une réussite** : Militaires thaïlandais, plongeurs spéléologues venus de nombreux pays, médecins, ingénieurs et bénévoles unissent leurs compétences. Saman Kunan, ancien plongeur de la marine thaïlandaise, y perd la vie.
- **Le savoir transmis** : Le savoir rare de quelques spécialistes peut sauver des vies, s'il est partagé à temps.
- **Pour aller plus loin** : Les enfants, qui ne savent pas plonger, sont évacués sous sédation, encadrés par des plongeurs à travers des passages noyés, à plusieurs kilomètres de l'entrée. L'opération est suivie en direct par le monde entier.
- **Sources** : [National Geographic, l'histoire des plongeurs de Tham Luang](https://www.nationalgeographic.com/adventure/article/thai-rescue-cave-divers)
- **Échos** : Les 33 de la mine San José (2010)
- **Sculpture** : grotte, pierre. Une arche de pierre basse, traversée par une corde qui s'enfonce dans l'ombre.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/tham-luang.webp",
  "disponible": false,
  "legende": "L'entrée de la grotte de Tham Luang, Thaïlande.",
  "recherche": "Photo de l'entrée de la grotte (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "capsule"
}
```

### 2025 · Le premier Accord mondial sur les pandémies

`pandemies` · Horizon I (2006–2026)

Le 20 mai 2025, l'Assemblée mondiale de la santé adopte par consensus le premier Accord de l'OMS sur les pandémies, après trois ans de négociations nées des leçons de la Covid-19.

- **Chiffre** : 124 · États votent pour en commission la veille, aucun contre
- **Pourquoi c'est une réussite** : Les pays s'engagent à mieux prévenir, à détecter plus tôt et à partager plus équitablement vaccins, traitements et tests lors des prochaines pandémies.
- **Le savoir transmis** : Les leçons d'une crise ne servent que si on les écrit avant de les oublier.
- **Pour aller plus loin** : Pendant la Covid-19, le dispositif COVAX livre près de deux milliards de doses de vaccins à 146 pays et territoires, souvent trop tard pour les plus pauvres. L'Accord prévoit un système de partage des agents pathogènes et des bénéfices qui en découlent.
- **Sources** : [OMS, communiqué du 20 mai 2025](https://www.who.int/news/item/20-05-2025-world-health-assembly-adopts-historic-pandemic-agreement-to-make-the-world-more-equitable-and-safer-from-future-pandemics)
- **Échos** : Les vaccins à ARN messager (2020)
- **Sculpture** : reseau, bronze. Une boule de nœuds de bronze reliés entre eux par de fines tiges.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/pandemies.webp",
  "disponible": false,
  "legende": "L'Assemblée mondiale de la santé à Genève, mai 2025.",
  "recherche": "Photothèque OMS, vérifier les droits",
  "credit": "OMS",
  "motif": "reseau"
}
```

### 2027 · Une alerte pour chaque habitant de la Terre

`alertes` · Horizon II (2027–2046)

Fin 2027, chaque habitant de la planète est couvert par un système d'alerte précoce : avant une tempête, une crue, une canicule ou un tsunami, un message arrive à temps, dans sa langue, avec les gestes à faire.

- **Chiffre** : −30 % · de dégâts quand une tempête est annoncée 24 heures à l'avance
- **Pourquoi c'est une réussite** : Les catastrophes ne disparaissent pas, mais elles tuent beaucoup moins. Les pays les plus pauvres, longtemps sans réseau d'observation, sont enfin équipés.
- **Le savoir transmis** : Une alerte n'a de valeur que si elle atteint ceux qui sont le plus exposés.
- **Pour aller plus loin** : L'initiative « Alertes précoces pour tous » est lancée en mars 2022 par le Secrétaire général des Nations unies, António Guterres, et pilotée par l'Organisation météorologique mondiale.
- **Sources** : [OMM, initiative Early Warnings for All](https://wmo.int/site/knowledge-hub/programmes-and-initiatives/early-warnings-all-ew4all)
- **Échos** : Les réseaux d'entraide climatique (2046)
- **Sculpture** : signal, laiton. Un mât de laiton surmonté d'arcs concentriques, comme des ondes qui s'éloignent.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/alertes.webp",
  "disponible": false,
  "legende": "Une sirène d'alerte côtière.",
  "recherche": "Photothèque OMM ou Wikimedia Commons, vérifier la licence",
  "credit": "À renseigner",
  "motif": "ondes"
}
```

### 2030 · Trente ans de vie partagée en orbite

`iss` · Horizon II (2027–2046)

Le 2 novembre 2030, la Station spatiale internationale fête trente ans d'occupation humaine continue. Construite et habitée par les États-Unis, la Russie, l'Europe, le Japon et le Canada, elle achève sa mission et passe le relais à de nouvelles stations.

- **Chiffre** : 30 ans · de présence humaine ininterrompue dans l'espace
- **Pourquoi c'est une réussite** : Pendant trois décennies, des équipages de nations parfois rivales sur Terre vivent et travaillent ensemble, à 400 km au-dessus de nos têtes. Des milliers d'expériences y sont menées.
- **Le savoir transmis** : Une coopération durable se construit dans la routine partagée, jour après jour.
- **Pour aller plus loin** : Le premier équipage permanent arrive le 2 novembre 2000. La NASA confie à SpaceX la construction d'un véhicule chargé de faire rentrer la station dans l'atmosphère en toute sécurité, au-dessus d'une zone océanique isolée.
- **Sources** : [NASA, plan de transition de la Station spatiale internationale](https://www.nasa.gov/faqs-the-international-space-station-transition-plan/)
- **Échos** : Artemis II, le retour autour de la Lune (2026), La Lune, bien commun de l'humanité (2036)
- **Sculpture** : station, acier. Une station spatiale miniature : une poutre, des modules et de grands panneaux solaires.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/iss.webp",
  "disponible": false,
  "legende": "La Station spatiale internationale photographiée depuis un vaisseau qui s'en éloigne.",
  "recherche": "Photothèque NASA (images NASA généralement domaine public)",
  "credit": "NASA",
  "motif": "orbite"
}
```

### 2046 · Les réseaux d'entraide climatique

`entraide` · Horizon II (2027–2046) · pièce maîtresse

En 2046, chaque quartier du monde relie les alertes météo à un réseau d'entraide entre voisins. Lors d'une canicule, d'une inondation ou d'une tempête, chacun sait qui appeler, qui aider et où se mettre à l'abri.

- **Chiffre** : 2003 · la canicule qui fait près de 15 000 morts en France : la leçon à l'origine des registres de personnes vulnérables
- **Pourquoi c'est une réussite** : Personne n'affronte seul une catastrophe. Les alertes nationales de 2027 trouvent, à l'échelle de la rue, des mains pour y répondre.
- **Le savoir transmis** : Prendre des nouvelles d'un voisin est déjà un geste de sécurité civile.
- **Pour aller plus loin** : Depuis la loi du 30 juin 2004, chaque mairie française tient un registre des personnes âgées ou isolées, qu'elle contacte pendant les fortes chaleurs. Ce geste simple, généralisé et relié aux alertes, devient une coutume mondiale.
- **Sources** : [CNIL, les registres communaux d'alerte et de protection des populations](https://www.cnil.fr/fr/les-registres-communaux-dalerte-et-de-protection-des-populations-en-cas-de-crise-exceptionnelle)
- **Échos** : Une alerte pour chaque habitant de la Terre (2027), Une loi pour ceux qui ne sont pas encore nés (2015)
- **Sculpture** : anneaux, or. Trois anneaux dorés entrelacés qui tournent ensemble.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/entraide.webp",
  "disponible": false,
  "legende": "Des voisins s'organisent dans une cour d'immeuble.",
  "recherche": "Photo libre d'entraide de quartier, vérifier la licence",
  "credit": "À renseigner",
  "motif": "reseau"
}
```

<a id="salle-7"></a>

## Salle 7 · L'Agora

Pôle Philosophie · Ce qui mérite d'être transmis

> Qu'est-ce qu'un progrès ?

Des droits pour un fleuve, une voix pour les générations à naître, des limites pour les machines et pour la lecture des pensées : ici, on ne transmet pas des faits, mais des questions.

| Année | Œuvre | Horizon | Pièce maîtresse | Image |
|---|---|---|---|---|
| 2008 | La nature devient sujet de droit | Horizon I |  | à fournir |
| 2015 | Une loi pour ceux qui ne sont pas encore nés | Horizon I | oui | à fournir |
| 2021 | Une éthique mondiale de l'intelligence artificielle | Horizon I |  | à fournir |
| 2032 | La pensée, dernier sanctuaire | Horizon II |  | à fournir |
| 2036 | La Lune, bien commun de l'humanité | Horizon II |  | à fournir |

**Question du pupitre** (sceau de la salle)

Si vous ne deviez transmettre qu'une idée de cette salle, laquelle choisiriez-vous ? (réponse libre, non notée)

### 2008 · La nature devient sujet de droit

`droits-nature` · Horizon I (2006–2026)

Le 28 septembre 2008, les Équatoriens adoptent par référendum une Constitution qui reconnaît des droits à la nature, la « Pacha Mama » : le droit d'exister, de se maintenir et de se régénérer. C'est une première mondiale.

- **Chiffre** : 2017 · le fleuve Whanganui, en Nouvelle-Zélande, devient une personne juridique
- **Pourquoi c'est une réussite** : Un fleuve, une forêt ou une lagune peuvent désormais être défendus en justice pour eux-mêmes, et non plus seulement comme propriété ou ressource des humains.
- **Le savoir transmis** : Le cercle de ceux que nous jugeons dignes de respect peut s'élargir : il l'a toujours fait.
- **Pour aller plus loin** : En 2017, une loi néo-zélandaise reconnaît le fleuve Whanganui comme une entité vivante et indivisible, au terme d'un long combat du peuple maori. En 2022, l'Espagne accorde à son tour une personnalité juridique à la lagune de la Mar Menor.
- **Question posée** : Un fleuve peut-il avoir des droits ?
- **Sources** : [Constitution de l'Équateur, articles 71 à 74 (Constitute Project)](https://www.constituteproject.org/constitution/Ecuador_2021) ; [Nouvelle-Zélande, Te Awa Tupua (Whanganui River Claims Settlement) Act 2017](https://www.legislation.govt.nz/act/public/2017/0007/latest/whole.html)
- **Échos** : Le traité sur la haute mer (2023), 30 % de la planète protégés (2030)
- **Sculpture** : riviere, verre. Un ruban de verre bleu qui serpente comme une rivière sur un disque de pierre.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/droits-nature.webp",
  "disponible": false,
  "legende": "Le fleuve Whanganui, sur l'île du Nord de la Nouvelle-Zélande.",
  "recherche": "Photo du fleuve Whanganui (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "riviere"
}
```

### 2015 · Une loi pour ceux qui ne sont pas encore nés

`generations` · Horizon I (2006–2026) · pièce maîtresse

En 2015, le pays de Galles adopte une loi sur le bien-être des générations futures. Chaque administration doit se demander comment ses décisions affecteront les personnes qui vivront dans des décennies, et un commissaire indépendant parle en leur nom.

- **Chiffre** : 7 · objectifs de bien-être que toute décision publique galloise doit servir
- **Pourquoi c'est une réussite** : Les générations futures ne votent pas et ne manifestent pas. Leur donner une voix officielle change la façon de construire routes, écoles et politiques de santé.
- **Le savoir transmis** : Nous sommes les ancêtres de quelqu'un : décider, c'est aussi transmettre.
- **Pour aller plus loin** : En septembre 2024, au Sommet de l'avenir, les Nations unies adoptent une Déclaration sur les générations futures, nourrie notamment par l'expérience galloise.
- **Question posée** : Que devons-nous à ceux qui ne sont pas encore nés ?
- **Sources** : [Well-being of Future Generations (Wales) Act 2015, legislation.gov.uk](https://www.legislation.gov.uk/anaw/2015/2/contents) ; [Nations unies, Sommet de l'avenir (2024)](https://www.un.org/en/summit-of-the-future)
- **Échos** : Les réseaux d'entraide climatique (2046), La pensée, dernier sanctuaire (2032)
- **Sculpture** : sablier, laiton. Un sablier de laiton et de verre dont le sable s'écoule vers le bas.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/generations.webp",
  "disponible": false,
  "legende": "Le Senedd, parlement gallois, à Cardiff.",
  "recherche": "Photo du Senedd (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "citation"
}
```

### 2021 · Une éthique mondiale de l'intelligence artificielle

`unesco-ia` · Horizon I (2006–2026)

Le 23 novembre 2021, les 193 États membres de l'UNESCO adoptent la première norme mondiale sur l'éthique de l'intelligence artificielle. Dignité humaine, transparence, équité et protection de l'environnement en sont les principes.

- **Chiffre** : 193 · États adoptent ensemble la Recommandation
- **Pourquoi c'est une réussite** : Avant que l'IA ne transforme le quotidien, les pays s'accordent sur ce qu'elle ne doit pas servir à faire, par exemple la notation sociale ou la surveillance de masse.
- **Le savoir transmis** : Une technique ne dit pas ce qu'il faut en faire : c'est à nous d'en décider, ensemble.
- **Pour aller plus loin** : Cette recommandation inspire en partie le règlement européen sur l'intelligence artificielle, entré en vigueur le 1ᵉʳ août 2024, premier cadre juridique complet en la matière.
- **Question posée** : Une machine peut-elle être juste ?
- **Sources** : [UNESCO, Recommandation sur l'éthique de l'intelligence artificielle](https://www.unesco.org/en/artificial-intelligence/recommendation-ethics)
- **Échos** : AlphaFold, la forme des protéines (2021), La pensée, dernier sanctuaire (2032)
- **Sculpture** : balance, bronze. Une balance de bronze aux deux plateaux à l'équilibre.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/unesco-ia.webp",
  "disponible": false,
  "legende": "La Conférence générale de l'UNESCO, Paris, novembre 2021.",
  "recherche": "Photothèque UNESCO, vérifier les droits",
  "credit": "UNESCO",
  "motif": "citation"
}
```

### 2032 · La pensée, dernier sanctuaire

`neurodroits` · Horizon II (2027–2046)

En 2032, la liberté de pensée est protégée face aux technologies capables de lire l'activité du cerveau. Les données neuronales ne peuvent être ni collectées, ni vendues, ni utilisées sans un consentement libre et éclairé, où que l'on vive.

- **Chiffre** : 2021 · le Chili est le premier pays à protéger l'intégrité psychique face aux neurotechnologies dans sa Constitution
- **Pourquoi c'est une réussite** : Les interfaces cerveau-machine rendent la parole à des personnes paralysées. Elles pourraient aussi exposer nos pensées les plus intimes. Le droit trace la limite.
- **Le savoir transmis** : Il y a en nous un espace qui n'appartient qu'à nous : c'est la condition de toute liberté.
- **Pour aller plus loin** : En novembre 2025, l'UNESCO adopte la première norme mondiale sur l'éthique des neurotechnologies. En 2023, la Cour suprême du Chili ordonne la suppression des données cérébrales d'un utilisateur collectées par un casque commercial.
- **Question posée** : Nos pensées doivent-elles rester illisibles ?
- **Sources** : [ONU Info, l'UNESCO adopte une norme sur l'éthique des neurotechnologies (novembre 2025)](https://news.un.org/en/story/2025/11/1166277)
- **Échos** : Une éthique mondiale de l'intelligence artificielle (2021)
- **Sculpture** : tete, pierre. Une tête de marbre de profil, avec une petite lumière à l'intérieur.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/neurodroits.webp",
  "disponible": false,
  "legende": "Électroencéphalogramme : l'activité électrique du cerveau.",
  "recherche": "Tracé EEG libre de droits (Wikimedia Commons), vérifier la licence",
  "credit": "À renseigner",
  "motif": "citation"
}
```

### 2036 · La Lune, bien commun de l'humanité

`lune` · Horizon II (2027–2046)

En 2036, les nations présentes sur la Lune signent un accord qui en fait un espace partagé : les sites historiques, comme le lieu d'alunissage d'Apollo 11, sont protégés, les données scientifiques sont publiques et aucune nation ne peut s'approprier un territoire.

- **Chiffre** : 1967 · le Traité de l'espace interdit déjà toute appropriation nationale de la Lune
- **Pourquoi c'est une réussite** : Au moment où l'on retourne s'y installer, la Lune aurait pu devenir un nouveau terrain de conquête. Elle devient un lieu où l'on apprend à partager avant d'exploiter.
- **Le savoir transmis** : Ce qui n'appartient à personne peut appartenir à tous, à condition de le décider avant de le prendre.
- **Pour aller plus loin** : Le Traité de l'espace de 1967 pose le principe de non-appropriation. Les accords Artemis, signés à partir de 2020 par des dizaines de pays, prévoient la préservation du patrimoine spatial et le partage des données scientifiques.
- **Question posée** : Peut-on posséder un astre ?
- **Sources** : [UNOOSA, Traité sur l'espace extra-atmosphérique (1967)](https://www.unoosa.org/oosa/en/ourwork/spacelaw/treaties/introouterspacetreaty.html)
- **Échos** : Artemis II, le retour autour de la Lune (2026), Trente ans de vie partagée en orbite (2030), Le traité sur la haute mer (2023)
- **Sculpture** : lune, pierre. Une Lune de pierre grise, avec un petit dôme posé à sa surface.

Emplacement d'image :

```json
{
  "fichier": "assets/visuels/lune.webp",
  "disponible": false,
  "legende": "La Lune photographiée par l'équipage d'Artemis II, avril 2026.",
  "recherche": "Photothèque NASA (images NASA généralement domaine public)",
  "credit": "NASA",
  "motif": "orbite"
}
```

