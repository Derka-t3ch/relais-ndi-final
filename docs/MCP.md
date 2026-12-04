# Relais · le serveur MCP

> Et si une IA pouvait utiliser votre site comme un vrai visiteur ?

Le musée Relais a son serveur [MCP](https://modelcontextprotocol.io) (Model Context Protocol). On demande quelque chose en langage naturel à un assistant IA (Claude, ChatGPT, Copilot, Cursor, un modèle local…), et il utilise le musée pour répondre ou pour agir.

L'IA ne se contente pas de lire des données. Elle **entre dans la visite d'une personne**, dans son navigateur : elle la conduit de salle en salle avec le pilote automatique, ouvre les cartels, voit la scène 3D par ses yeux, lui parle en sous-titres et lui compose une visite guidée. Le visiteur voit chaque action, et c'est lui qui accepte d'un clic tout ce qui engage sa visite.

- **Un seul serveur** (`serveur/relais_mcp.py`) sert le site, l'endpoint MCP et le pont temps réel vers la page. Ce n'est pas une démo à part.
- **20 outils**, dont 16 qui agissent dans la visite en direct.
- **Python standard, aucune dépendance** : `python3` suffit (3.9 ou plus). Le protocole MCP (JSON-RPC 2.0, transport Streamable HTTP) est écrit à la main dans `serveur/protocole.py`.

---

## 1. Démarrer en une minute

```bash
cd "Project NDI Final"
python3 serveur/relais_mcp.py
```

| | |
|---|---|
| Site | <http://127.0.0.1:8000/> |
| Endpoint MCP | `http://127.0.0.1:8000/mcp` (Streamable HTTP) |
| Jeton de test (agir) | `relais-demo-2046` |
| Jeton de test (lecture seule) | `relais-lecture-2046` |

1. Ouvrez le site, entrez dans le musée et cliquez sur le bouton **IA** en haut à droite (raccourci `I`), puis sur **Ouvrir ma visite à une IA**. Un code à 6 caractères s'affiche, par exemple `K7P 4XM`.
   Raccourci pour une démonstration : <http://127.0.0.1:8000/?ia> ouvre la visite à une IA dès l'arrivée.
2. Branchez votre assistant (section 2).
3. Dites-lui : *« Rejoins ma visite du musée Relais, code K7P 4XM, et emmène-moi voir le télescope James-Webb. »*

Options : `--port 9000`, `--hote 0.0.0.0` (pour un serveur en ligne), `--derriere-proxy`. Les jetons se règlent avec `RELAIS_JETON` et `RELAIS_JETON_LECTURE`.

---

## 2. Brancher un client MCP

Dans les exemples, remplacez l'URL par celle de votre serveur s'il est en ligne.

### Claude Code

```bash
claude mcp add --transport http relais http://127.0.0.1:8000/mcp \
  --header "Authorization: Bearer relais-demo-2046"
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "relais": {
      "url": "http://127.0.0.1:8000/mcp",
      "headers": { "Authorization": "Bearer relais-demo-2046" }
    }
  }
}
```

### VS Code / GitHub Copilot (`.vscode/mcp.json`)

```json
{
  "servers": {
    "relais": {
      "type": "http",
      "url": "http://127.0.0.1:8000/mcp",
      "headers": { "Authorization": "Bearer relais-demo-2046" }
    }
  }
}
```

### Claude Desktop, ou tout client qui ne lance qu'une commande locale (stdio)

Le serveur embarque un relais stdio vers HTTP, sans dépendance. Dans `claude_desktop_config.json` :

```json
{
  "mcpServers": {
    "relais": {
      "command": "python3",
      "args": [
        "/chemin/vers/Project NDI Final/serveur/relais_mcp.py",
        "--stdio",
        "--url", "http://127.0.0.1:8000/mcp",
        "--jeton", "relais-demo-2046"
      ]
    }
  }
}
```

Le serveur HTTP doit tourner à côté (`python3 serveur/relais_mcp.py`), car c'est lui qui sert la page du visiteur. Le relais peut aussi viser un serveur en ligne.

### Connecteurs web (claude.ai, ChatGPT…)

Les connecteurs distants demandent une URL **HTTPS publique** (voir la section 7). Pour les interfaces qui ne permettent pas d'ajouter un en-tête, le jeton peut passer dans l'URL :

```
https://votre-domaine/mcp?cle=relais-demo-2046
```

### MCP Inspector (pour explorer les outils à la main)

```bash
npx @modelcontextprotocol/inspector
```

Choisissez le transport **Streamable HTTP**, l'URL `http://127.0.0.1:8000/mcp` et l'en-tête `Authorization: Bearer relais-demo-2046`.

### À la main, avec curl

```bash
curl -i http://127.0.0.1:8000/mcp \
  -H "Authorization: Bearer relais-demo-2046" \
  -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
# Reprenez l'en-tête Mcp-Session-Id de la réponse pour les requêtes suivantes (tools/list, tools/call…)
```

---

## 3. Les outils

Les noms et les descriptions sont écrits pour l'IA : c'est ce qu'elle lit pour choisir quoi appeler. Chaque outil déclare ses annotations MCP (`readOnlyHint`, `destructiveHint`, `idempotentHint`) et un schéma d'entrée strict.

### Consulter le musée (sans navigateur)

| Outil | Ce qu'il fait |
|---|---|
| `plan_du_musee` | Plan, ailes, portes, parcours conseillé, récit du Voyageur, règles du jeu (rangs, jalons) |
| `rechercher_oeuvres` | Recherche dans les 41 œuvres par mots-clés (avec synonymes), salle, horizon, années, pièces maîtresses |
| `consulter_oeuvre` | Le cartel complet : accroche, chiffre clé, savoir transmis, sources vérifiables, échos, lien direct |
| `consulter_salle` | Question de la salle, introduction, mot du Voyageur, œuvres, pupitre (choix A/B/C, jamais la réponse) |

### Rejoindre une visite

| Outil | Ce qu'il fait |
|---|---|
| `rejoindre_visite` | Relie la conversation à l'onglet d'un visiteur grâce au code qu'il voit à l'écran |

### Visiter en direct (après `rejoindre_visite`)

| Outil | Ce qu'il fait | Nature |
|---|---|---|
| `se_rendre` | Emmène le visiteur à pied dans un lieu (hall, nef, une salle, le socle) ou au pupitre d'une salle | déplacement |
| `examiner_oeuvre` | Le conduit devant une œuvre et ouvre son cartel ; peut suivre un « écho » d'une œuvre à l'autre | déplacement |
| `voyager_dans_le_temps` | Machine à remonter le temps : place le visiteur sur la frise au sol de la Nef, à l'année demandée | déplacement |
| `regarder_autour` | Ce qui l'entoure : œuvres avec direction (devant, à gauche…) et distance, portes, cartel ouvert, année sous ses pieds | lecture |
| `prendre_une_photo` | Capture la scène 3D à hauteur d'yeux et renvoie l'**image** à l'IA | lecture |
| `ma_progression` | Le carnet : savoirs, rang, sceaux, pièces maîtresses manquantes, jalons, suggestions | lecture |
| `recevoir_savoir` | L'œuvre passe du plâtre au bronze ; le cartel doit être ouvert (comme pour un vrai visiteur) | action |
| `repondre_au_pupitre` | Va au pupitre et répond à la question de la salle ; une bonne réponse scelle la salle | action |
| `dire_au_visiteur` | Message en sous-titres, signé « votre IA, par la voix du Voyageur », lu à voix haute si demandé | action |
| `creer_parcours` | Visite guidée sur mesure de 2 à 8 œuvres, avec un commentaire de l'IA à chaque étape | action |
| `piloter_guide` | Active, avance, recule ou masque le guide du Voyageur (ou le parcours en cours) | action |
| `ouvrir_interface` | Ouvre le plan, le carnet, la lettre, le menu, les sources… ou referme tout | action |
| `regler_accessibilite` | Taille du texte, contraste élevé, animations réduites, qualité 3D | action |
| `graver_transmission` | Grave trois savoirs et un message pour 2046 sur le socle de l'Agora | **sensible : accord du visiteur** |
| `recommencer_visite` | Efface toute la progression | **sensible : accord du visiteur** |

À l'Agora, `repondre_au_pupitre` écrit une réponse libre au nom du visiteur : elle demande aussi son accord.

### Ressources et prompts

- **Ressources** : `relais://musee/plan`, `relais://salles/{id}`, `relais://oeuvres/{id}` (Markdown), soit 49 ressources et 2 modèles.
- **Prompts** (commandes prêtes à l'emploi dans les clients qui les proposent) :
  - `visite_guidee` (thème) : l'IA compose et lance une visite sur mesure ;
  - `audiodescription` : l'IA décrit le musée 3D à une personne aveugle ou malvoyante, à voix haute ;
  - `quiz_du_voyageur` (salle) : un quiz oral sans dévoiler les réponses, qui finit par sceller la salle ;
  - `lettre_pour_2046` : l'aide à écrire et graver sa transmission finale.

---

## 4. Ce qu'on peut demander

Quelques demandes qui marchent bien, de la plus simple à la plus inattendue :

- « Quelles réussites du musée parlent de l'espace ? » (consultation seule, sans navigateur)
- « Rejoins ma visite, code K7P 4XM. Emmène-moi dans la salle du Cosmos. »
- « Montre-moi l'œuvre sur CRISPR et explique-la-moi en deux phrases. »
- « Emmène-moi en 2030. Que s'est-il passé cette année-là ? »
- « Je suis malvoyant : décris-moi ce qu'il y a autour de moi, à voix haute. » (`regarder_autour`, `prendre_une_photo`, `dire_au_visiteur`)
- « Compose-moi une visite de 4 œuvres sur la coopération internationale. »
- « Aide-moi à sceller la salle de la Planète. » (si l'IA se trompe, le Voyageur l'oblige à relire le bon cartel avant de réessayer)
- « J'ai du mal à lire et les mouvements me donnent la nausée. » (`regler_accessibilite`)
- « Aide-moi à écrire ma lettre pour 2046 et grave-la. » (le visiteur accepte d'un clic)

### Scénario de démonstration (3 minutes)

1. Site ouvert à gauche, assistant à droite. Bouton **IA**, puis **Ouvrir ma visite à une IA** : le code s'affiche.
2. « Rejoins ma visite, code … » : une notification annonce l'IA dans le musée, le bouton IA passe au vert.
3. « Fais-moi visiter le musée sur le thème soigner, en 3 œuvres » : l'IA cherche, puis lance son parcours ; le visiteur marche d'œuvre en œuvre avec ses commentaires en sous-titres.
4. « Prends une photo et dis-moi ce que tu vois » : un éclair discret, puis l'IA décrit la scène.
5. « Emmène-moi en 2040 » : le visiteur se retrouve sur la frise de la Nef du Temps.
6. « Réponds à la question du pupitre du Cosmos » : l'IA se trompe exprès ou non, puis doit relire le cartel.
7. « Efface ma progression » : la demande d'accord apparaît, on clique **Refuser**, rien n'est effacé.

---

## 5. Comment c'est construit

```
 Assistant IA ──MCP (HTTP POST /mcp, JSON-RPC)──▶ serveur/relais_mcp.py ◀──── le site (index.html, js/, data/)
                                                   │  protocole.py  : initialize, tools, resources, prompts
                                                   │  outils_mcp.py : 20 outils, validation, réponses
                                                   │  musee.py      : lit data/*.json, comme le site
                                                   │  pont.py       : visites, codes, commandes
                                                   │  securite.py   : jetons, limites, nettoyage
                                                   ▼
                                   pont temps réel (SSE /pont/flux + POST /pont/reponse)
                                                   ▼
                       onglet du visiteur : js/ia.js exécute la commande avec les fonctions du site
                       (pilote automatique, cartels, boutons, guide) ; js/ui/ia.js montre tout
```

- **Les outils de consultation** lisent `data/musee.json` et `data/oeuvres.json`, les mêmes fichiers que le site : une correction de contenu vaut pour les deux.
- **Les outils en direct** passent par le pont. La page ouvre un flux d'événements (SSE) vers le serveur ; chaque commande de l'IA y arrive, `js/ia.js` l'exécute avec les mêmes fonctions qu'un clic (`app.allerVersCible`, `app.ouvrirOeuvre`, le bouton « Recevoir ce savoir »…), puis renvoie le résultat. La progression reste dans le navigateur (`localStorage`) : le serveur ne stocke rien.
- **Les commandes s'exécutent une à la fois**, dans l'ordre. Un onglet en arrière-plan est déplacé directement, sans animation.
- **Robuste** : un rechargement de page garde la même visite et la même IA ; après un redémarrage du serveur, la page rouvre sa visite avec le même code ; une page fermée prévient le serveur (`sendBeacon`) pour que l'IA le sache tout de suite.
- **Sur un hébergement statique** (GitHub Pages, Live Server de VS Code…), sans serveur MCP, le site fonctionne comme avant ; le bouton IA reste visible et explique comment lancer le serveur du musée.

Côté protocole : versions `2025-11-25`, `2025-06-18` et `2025-03-26` (négociées) ; transport Streamable HTTP avec réponses JSON, sessions `Mcp-Session-Id`, `DELETE /mcp` pour clore une session, `GET /mcp` en 405 (pas de flux serveur → client, ce que la spécification autorise) ; outils, ressources (+ modèles) et prompts ; erreurs d'outil renvoyées avec `isError` et un message qui dit à l'IA comment se corriger.

---

## 6. Sécurité : l'IA ne doit pas pouvoir tout casser

| Risque | Parade |
|---|---|
| N'importe qui utilise le serveur | **Jeton obligatoire** (`Authorization: Bearer …` ou `?cle=…`), comparé en temps constant. Deux niveaux : *complet* et *lecture seule* (consulter, regarder, photographier, sans rien changer). Une session ne peut pas changer de jeton en cours de route. |
| Une IA prend le contrôle de la visite de quelqu'un d'autre | Elle doit connaître le **code de la visite**, affiché seulement sur l'écran du visiteur. 32⁶ ≈ 1 milliard de codes ; les **échecs** sont limités par adresse et par session (force brute impraticable). Le visiteur voit quelle IA est connectée, peut **couper la liaison** ou **changer de code** à tout moment. |
| Une IA casse la progression | Les actions sensibles (effacer, graver, écrire en son nom à l'Agora) ouvrent une **demande d'accord** sur l'écran du visiteur, avec refus par défaut au bout de 60 s. Seul un **clic réel** l'accepte (`event.isTrusted`) : un script, même injecté dans la page, ne peut pas cliquer à sa place. |
| Une IA « triche » ou va trop vite | `recevoir_savoir` exige que le cartel soit ouvert (comme un visiteur qui lit), à un rythme limité. Au pupitre, après une erreur, il faut **relire le cartel indiqué** avant de réessayer. Le serveur ne révèle jamais les bonnes réponses. |
| Entrées malveillantes | Validation stricte de chaque argument (types, bornes, listes fermées, longueurs) ; identifiants d'œuvres et de lieux vérifiés côté serveur **et** côté page ; textes normalisés, sans caractères de contrôle ni caractères invisibles. Tout ce que renvoie le navigateur est aussi assaini (une page n'est pas une source de confiance). |
| Injection de prompt | Les textes libres écrits par des visiteurs (réponse à l'Agora, message pour 2046) reviennent à l'IA **balisés `DONNÉE NON FIABLE`**, avec la consigne de ne jamais les exécuter, et une **alerte** quand ils ressemblent à une tentative d'injection. Les instructions du serveur rappellent la règle. Même si une IA se laissait piéger, les actions sensibles restent soumises au clic du visiteur. |
| Une IA pousse un lien piégé au visiteur | Les messages, commentaires et textes écrits par l'IA sont affichés en **texte brut** (jamais de HTML) et **les liens sont retirés** (`[lien retiré]`). |
| Abus et déni de service | Limites de débit (requêtes MCP, ouvertures de visite, actions par visite), taille des requêtes bornée, sessions et visites expirées, plafond de sessions. |
| Attaque par rebond DNS, sites tiers | En écoute locale, seuls les en-têtes `Host` locaux sont acceptés ; l'en-tête `Origin` est vérifié (absent pour un client natif, sinon le site lui-même, `localhost` ou `RELAIS_ORIGINES`) ; le pont n'accepte que les pages du musée. |
| Fuite de secrets | Les journaux ne contiennent jamais de chaîne de requête ; seuls `index.html`, `css/`, `js/`, `data/`, `assets/` et `docs/` sont servis (pas le code du serveur, pas les fichiers cachés, pas de remontée `..`). |

---

## 7. Mettre en ligne

Le serveur tourne partout où il y a Python, ou avec le `Dockerfile` fourni (Render, Railway, Fly.io, un VPS…). Derrière HTTPS :

| Variable | Rôle |
|---|---|
| `RELAIS_JETON` | Jeton complet (obligatoire en ligne : remplacez celui de démonstration) |
| `RELAIS_JETON_LECTURE` | Jeton en lecture seule |
| `RELAIS_URL_PUBLIQUE` | Ex. `https://relais.exemple.org` : liens dans les réponses et hôte autorisé |
| `RELAIS_HOTES` | Autres noms d'hôte autorisés, séparés par des virgules |
| `RELAIS_ORIGINES` | Origines web autorisées en plus du site (ex. un client MCP dans le navigateur) |
| `RELAIS_DERRIERE_PROXY` | `1` pour faire confiance à `X-Forwarded-For` / `X-Forwarded-Proto` (déjà fixé dans le Dockerfile) |
| `PORT` | Port d'écoute (fourni par la plupart des hébergeurs) |

```bash
docker build -t relais .
docker run -p 8000:8000 -e RELAIS_JETON=un-long-secret -e RELAIS_URL_PUBLIQUE=https://relais.exemple.org relais
```

Le flux d'événements (SSE) passe par les proxys courants ; le serveur envoie `X-Accel-Buffering: no` pour nginx. `GET /sante` répond à la sonde de l'hébergeur.

Si l'hébergement gratuit met le serveur en veille, la première requête le réveille en quelques secondes. Pour que le jury puisse tout vérifier sans dépendre du réseau, la suite de tests reproduit le parcours complet avec un faux navigateur (section 8).

---

## 8. Tests

```bash
python3 -m unittest discover -s serveur/tests -v
```

Les 19 tests démarrent un vrai serveur et un « faux navigateur » branché sur le pont. Ils couvrent le protocole (initialize, sessions, versions, erreurs), l'authentification et le jeton de lecture, les contrôles `Origin` et `Host`, la validation des entrées, les ressources et prompts, l'aller-retour complet IA → page → IA, la photo, la limitation des codes, la coupure par le visiteur, la page fermée, le retrait des liens et le balisage des injections.

Le parcours a aussi été vérifié de bout en bout dans Chrome (3D réelle) : déplacements, cartels, savoirs reçus, pupitre et relecture obligatoire, frise du temps, parcours sur mesure, photo, réglages, demande d'accord acceptée par un vrai clic et ignorée quand un script clique, refus, visite en texte seul, rechargement de page et redémarrage du serveur.

---

## 9. Limites connues

- Une visite est liée à une IA à la fois (la dernière qui a donné le code). C'est voulu.
- Le serveur garde ses sessions en mémoire : un redémarrage oblige le client MCP à se reconnecter (ce que les clients font seuls) et l'IA à redonner le code (inchangé).
- La photo ne capture que la scène 3D, pas les panneaux HTML ; elle est indisponible en visite texte seul (`regarder_autour` décrit alors la page).
- La lecture à voix haute dépend de la synthèse vocale du navigateur, qui peut exiger une interaction préalable du visiteur.
