# L'assistant de visite intégré

Un bouton-projecteur **Assistant**, en bas à droite de chaque écran (accueil compris), fait apparaître un **assistant holographique**. Le visiteur clique sur lui : une petite barre de dialogue s'ouvre en bas de l'écran. Il y écrit en langage courant ; l'assistant comprend l'intention et **déclenche lui-même la fonctionnalité du site**, puis répond dans une bulle près de sa tête. Si la demande est ambiguë, il pose une question avec des choix cliquables au lieu d'agir au hasard.

Rien n'est simulé : chaque action appelle les fonctions existantes du site (les mêmes que le serveur MCP et qu'un clic du visiteur). Les déplacements se voient dans la 3D, et un bandeau « Assistant · vous emmène : Le Cosmos » s'affiche à chaque action.

## Deux façons de comprendre

| | Compréhension intégrée | IA Claude (facultatif) |
|---|---|---|
| Où | Dans le navigateur ([js/assistant/comprehension.js](../js/assistant/comprehension.js)) | Sur le serveur du musée ([serveur/assistant.py](../serveur/assistant.py)) |
| Quand | Toujours, y compris sur Live Server ou un hébergement statique | Si le paquet `anthropic` est installé et une clé configurée |
| Ce qui part ailleurs | Rien | Les messages vont au serveur du musée, qui interroge Claude. **La clé ne quitte jamais le serveur.** |
| Outils | Les commandes du site | Les 19 outils du serveur MCP (tous sauf `rejoindre_visite`), avec leur validation |

Le bas de la bulle indique le mode actif. Si l'IA ne répond pas (panne, quota, clé refusée), la compréhension intégrée prend le relais pour la même demande, sans la perdre.

### Activer l'IA Claude

```bash
pip install anthropic                  # Python 3.10 ou plus récent
export ANTHROPIC_API_KEY=sk-ant-…      # ou : ant auth login
python3 serveur/relais_mcp.py          # la ligne « Assistant » du démarrage confirme le mode
```

| Variable | Rôle | Défaut |
|---|---|---|
| `ANTHROPIC_API_KEY` | Clé d'API, lue par le serveur seulement | (aucune : mode intégré) |
| `ASSISTANT_MODELE` | Modèle Claude | `claude-opus-5-5` |
| `ASSISTANT_EFFORT` | `low`, `medium` ou `high` | `low`, pour des réponses rapides |
| `ASSISTANT_IA=0` | Forcer la compréhension intégrée | |

Le `Dockerfile` installe `anthropic` (ou pas : `--build-arg ASSISTANT_IA=0`) ; la clé se donne au lancement (`docker run -e ANTHROPIC_API_KEY=…`). Si Claude décline une demande par prudence, l'API la relance sur un modèle de repli (paramètre `fallbacks`).

## Ce que l'assistant sait faire

| Le visiteur écrit… | Fonctionnalité existante appelée |
|---|---|
| « Emmène-moi dans la salle du Cosmos », « va à la Nef », « salle 3 » | `se_rendre` : le pilote automatique marche jusqu'à la salle |
| « Montre-moi CRISPR », « je veux voir le télescope » | `examiner_oeuvre` : marche jusqu'à l'œuvre et ouvre son cartel |
| « Où se trouve le télescope James-Webb ? » | Réponse (salle, n° de cartel), puis « oui » pour y aller |
| « Parle-moi de cette œuvre », « plus d'infos sur cette exposition » | Le cartel ou la salle où se trouve le visiteur (textes de `data/`) |
| « Va en 2030 » | `voyager_dans_le_temps` : sur la frise de la Nef |
| « Les œuvres de cette époque », « les œuvres des années 2030 » | `creer_parcours` : un parcours chronologique |
| « Les œuvres les plus populaires » | Parcours des 7 pièces maîtresses (le musée ne mesure pas la popularité : l'assistant le dit) |
| « Le parcours le plus court », « j'ai 20 minutes » | Parcours de 3 étapes (une par pôle), ou adapté à la durée |
| « Un parcours sur le climat » | Parcours thématique tiré de la recherche |
| « Active le guide », « étape suivante », « étape 5 », « masque le guide » | `piloter_guide` |
| « Aide-moi pour le quiz », « la réponse du quiz du Cosmos ? » | L'indice (l'œuvre à relire), jamais la réponse |
| « Je reçois ce savoir » | `recevoir_savoir` : le bouton du cartel |
| « Où en suis-je ? », « ouvre mon carnet », « ma lettre pour 2046 », « le plan » | Progression lue dans le carnet, `ouvrir_interface` |
| « Où suis-je ? » | `regarder_autour` : lieu, œuvres proches et directions, sorties |
| « Lis-moi ce cartel », « arrête la lecture » | Le bouton « Écouter » du cartel |
| « Agrandis le texte », « contraste élevé », « réduis les animations » | `regler_accessibilite` |
| « Passe en texte seul » | Le mode texte de l'accueil (après un clic de confirmation) |
| « Recommencer la visite » | `recommencer_visite` : la demande d'accord n'accepte qu'un vrai clic |
| « Emmène-moi salle 1 puis montre-moi CRISPR » | Les deux actions, l'une après l'autre |
| « Parle-moi du musée », « qui est le Voyageur ? » | L'histoire du musée (`data/musee.json`) |

## Organisation du code

- **Interface** : [js/ui/assistant.js](../js/ui/assistant.js) et [css/assistant.css](../css/assistant.css). Projecteur, bulle, barre de dialogue, choix cliquables, indicateur « réfléchit / agit », historique gardé pour l'onglet (`sessionStorage`).
- **Hologramme** : [js/ui/hologramme.js](../js/ui/hologramme.js). Le dessin seul, dans un `<canvas>` 2D, sans dépendance.
- **Orchestration** : [js/assistant/moteur.js](../js/assistant/moteur.js). Choisit le mode, exécute les étapes, passe en mode intégré si l'IA échoue.
- **Compréhension** : [js/assistant/comprehension.js](../js/assistant/comprehension.js). Une phrase devient un plan : des étapes, une réponse, ou une question de précision.
- **Exécution** : [js/assistant/actions.js](../js/assistant/actions.js). Appelle `executerCommande` de [js/ia.js](../js/ia.js), la fonction qu'utilise aussi le pont MCP.
- **Serveur** : [serveur/assistant.py](../serveur/assistant.py). La boucle avec Claude, routes `/assistant/etat`, `/assistant/message`, `/assistant/suite`.

## L'hologramme

Un buste de lumière, translucide, dessiné dans un `<canvas>` 2D : corps en verre de lumière, trames de projection, maillage de la tête, visière, emblème du Relais sur la poitrine, contour lumineux, particules, faisceau du projecteur et socle.

| État | Ce qu'on voit |
|---|---|
| `absent` | Seul le projecteur, en bas à droite |
| `apparition` | Un point de lumière dans la lentille, des traits qui convergent, des particules qui montent ; la silhouette se construit du bas vers le haut, la visière s'allume en dernier (1,65 s) |
| `disponible` | Il flotte doucement, scintille, un balayage le parcourt ; « Cliquez pour me parler » |
| `interaction` | Barre de dialogue ouverte ; des ondes autour de la tête : il écoute |
| `reflexion` | Des points en orbite autour de la tête, la visière balaie, les flux de données accélèrent |
| `reponse` | Une onde de voix à la place de la bouche, l'emblème pulse |
| `disparition` | Il grésille, la tête se dissout la première, les particules s'envolent, le faisceau s'éteint (1,15 s) |

**Ergonomie**
- Le projecteur fait apparaître ou disparaître l'hologramme. Un clic sur l'hologramme ouvre ou ferme la barre de dialogue.
- La bulle s'accroche à la tête : à sa gauche sur ordinateur et tablette, au-dessus sur téléphone. Elle grandit avec la réponse puis défile. Les flèches ‹ › parcourent les échanges précédents.
- Rien d'important n'est masqué :
  - l'assistant passe à gauche du cartel ;
  - les sous-titres du Voyageur se recentrent et montent au-dessus de la barre ;
  - sur téléphone, cartel ouvert, l'hologramme se fait petit en haut de l'écran et la barre se pose au-dessus du cartel.
- Sur téléphone, la barre se referme après une action pour laisser voir le résultat ; la réponse reste dans la bulle.
- `Échap` ferme la barre, puis la bulle, puis éteint l'hologramme. La conversation et l'état allumé ou éteint survivent à un rechargement.
- **Animations réduites** (réglage du musée ou du système) : l'hologramme s'allume et s'éteint en moins d'une demi-seconde, sans voyage de particules, et reste immobile au repos.
- **Contraste élevé** : bulle et barre en noir pur, liseré blanc.
- **Performances** : 25 images/s au repos, 60 pendant les transitions, rien quand il est éteint. Une partie des particules et le décor sont pré-rendus une seule fois.

## Sécurité

- **La clé d'API** reste sur le serveur. Le navigateur ne voit que les réponses.
- **Même origine** : les routes `/assistant/` refusent les autres sites, comme le pont MCP.
- **Limites** : débit limité par adresse IP, messages de 1 000 caractères au plus, 12 appels à l'IA par demande, conversations oubliées après 45 minutes.
- **Validation** : chaque appel d'outil de l'IA passe par la validation des outils MCP (types, valeurs permises, noms résolus).
- **Actions sensibles** : graver la transmission et effacer la progression demandent l'accord d'un vrai clic du visiteur.
- **Textes des visiteurs** : ils restent balisés « donnée non fiable » pour l'IA.
- **Affichage** : les réponses sont affichées comme du texte, sans HTML injecté. Seuls les tirets et le **gras** sont mis en forme.

## Tests

- `python3 -m unittest discover -s serveur/tests` : 29 tests, dont 10 pour l'assistant. Claude y est remplacé par un faux client qui rejoue un scénario.
- Parcours de bout en bout vérifiés dans Chrome :
  - 81 vérifications en mode intégré. Elles couvrent :
    - toutes les demandes : navigation, parcours, ambiguïtés, accessibilité ;
    - les sept états de l'hologramme et la bulle ;
    - la barre, le rechargement ;
    - l'ordinateur, la tablette et le téléphone, cartel ouvert ou non ;
  - 12 en mode IA, avec un faux Claude branché sur le vrai serveur. Elles vérifient que les commandes s'exécutent dans la page, que la photo part bien en image vers l'IA, et que le mode intégré prend le relais en cas de panne ;
  - 9 pour le réglage « animations réduites ».
