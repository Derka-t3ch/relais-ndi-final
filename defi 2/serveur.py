"""
RELAIS — serveur local des défis IA (défis 2 et 3)

Sert le site (le dossier « Project NDI Final ») et ajoute deux routes :
- POST /api/copilote (défi 2) : interroge Claude avec le prompt de
  PROMPT-COPILOTE.md et le contexte de visite envoyé par la page.
- POST /api/cameleon (défi 3) : réécrit une fiche produit de
  « defi 3/produits » avec le prompt de « defi 3/PROMPT-CAMELEON.md ».

La clé d'API reste sur le serveur : elle n'est jamais envoyée au navigateur.
Sans clé ou sans le paquet « anthropic », les routes répondent 503 et les pages
basculent toutes seules sur leur moteur hors ligne, sans IA.

Lancer, depuis le dossier « Project NDI Final » :
    pip install anthropic
    set ANTHROPIC_API_KEY=...        (PowerShell : $env:ANTHROPIC_API_KEY="...")
    python "defi 2/serveur.py"
puis ouvrir http://localhost:8000
"""

import json
import os
import sys
import threading
import time
from collections import defaultdict, deque
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DOSSIER_DEFI = Path(__file__).resolve().parent
RACINE_SITE = DOSSIER_DEFI.parent
FICHIER_PROMPT = DOSSIER_DEFI / "PROMPT-COPILOTE.md"
DOSSIER_CAMELEON = RACINE_SITE / "defi 3"
FICHIER_PROMPT_CAMELEON = DOSSIER_CAMELEON / "PROMPT-CAMELEON.md"
DOSSIER_PRODUITS = DOSSIER_CAMELEON / "produits"
NIVEAUX = ("debutant", "intermediaire", "expert")
MODES = ("standard", "lecture_epuree", "synthese_audio")
PORT = int(os.environ.get("PORT", "8000"))
# En local : 127.0.0.1 (personne d'autre ne s'y connecte). En ligne (Render, VPS…) : HOST=0.0.0.0
HOTE = os.environ.get("HOST", "127.0.0.1")

MODELE = "claude-opus-5-5"   # défi 3 (Caméléon) : fiches réécrites, tâche plus exigeante
# Défi 2 : un modèle léger suffit pour un guide de musée court et cadré (sobriété, rapidité, coût)
MODELE_COPILOTE = os.environ.get("IA_MODELE", "claude-haiku-5-5")
MAX_ECHANGES = 6          # derniers messages gardés dans la conversation
MAX_CARACTERES = 600      # longueur maximale d'une question du visiteur
# Sobriété et protection de la clé : au-delà, la page répond en mode hors ligne, sans appel IA
LIMITE_MINUTE = int(os.environ.get("IA_LIMITE_MINUTE", "8"))    # appels IA par visiteur et par minute
LIMITE_JOUR = int(os.environ.get("IA_LIMITE_JOUR", "500"))      # appels IA par jour pour tout le site


class Limiteur:
    """Compte les appels IA : par visiteur sur une minute glissante, et pour tout le site sur la journée."""

    def __init__(self):
        self.verrou = threading.Lock()
        self.visiteurs = defaultdict(deque)
        self.jour, self.total = None, 0

    def refus(self, visiteur: str):
        """None si l'appel est permis (et alors compté), sinon « minute » ou « jour »."""
        maintenant, jour = time.time(), time.strftime("%Y-%m-%d")
        with self.verrou:
            if jour != self.jour:
                self.jour, self.total = jour, 0
                self.visiteurs.clear()
            if self.total >= LIMITE_JOUR:
                return "jour"
            file = self.visiteurs[visiteur]
            while file and maintenant - file[0] > 60:
                file.popleft()
            if len(file) >= LIMITE_MINUTE:
                return "minute"
            file.append(maintenant)
            self.total += 1
            return None


LIMITEUR = Limiteur()

try:
    import anthropic
except ImportError:       # le site fonctionne quand même, en mode hors ligne
    anthropic = None


def lire_prompt_systeme(fichier: Path = FICHIER_PROMPT) -> str:
    """Le prompt est la partie du fichier située après la ligne « --- »,
    jusqu'à une éventuelle section « # CONTEXTE TRANSMIS » (remplie ici)."""
    texte = fichier.read_text(encoding="utf-8")
    if "\n---\n" in texte:
        texte = texte.split("\n---\n", 1)[1]
    texte = texte.split("# CONTEXTE TRANSMIS", 1)[0]
    return texte.strip()


# Schéma de sortie du défi 3 : la réponse de Claude est contrainte à cette forme.
_TEXTE = {"type": "string"}
SCHEMA_CAMELEON = {
    "type": "object",
    "properties": {
        "titre_adapte": _TEXTE,
        "accroche_terrain": _TEXTE,
        "points_cles": {"type": "array", "items": _TEXTE},
        "tri_avis_clients": {
            "type": "object",
            "properties": {"synthese_pertinente": _TEXTE, "point_vigilance": _TEXTE},
            "required": ["synthese_pertinente", "point_vigilance"],
            "additionalProperties": False,
        },
        "ecosysteme_decathlon": {
            "type": "object",
            "properties": {"conseil_entretien_ou_seconde_vie": _TEXTE, "accessoire_recommande": _TEXTE},
            "required": ["conseil_entretien_ou_seconde_vie", "accessoire_recommande"],
            "additionalProperties": False,
        },
    },
    "required": ["titre_adapte", "accroche_terrain", "points_cles", "tri_avis_clients", "ecosysteme_decathlon"],
    "additionalProperties": False,
}


def lire_produit(identifiant: str):
    """Seuls les fichiers de « defi 3/produits » sont lisibles (pas de chemin libre)."""
    produits = {f.stem: f for f in DOSSIER_PRODUITS.glob("*.json")}
    fichier = produits.get(identifiant)
    return json.loads(fichier.read_text(encoding="utf-8")) if fichier else None


def catalogue_musee() -> str:
    """Tout le contenu du musée (data/*.json), pour que Claude réponde à toute question
    sur une salle, un pôle, une date ou une œuvre. Relu à chaque demande : il suit les
    corrections faites dans les JSON."""
    musee = json.loads((RACINE_SITE / "data" / "musee.json").read_text(encoding="utf-8"))
    oeuvres = json.loads((RACINE_SITE / "data" / "oeuvres.json").read_text(encoding="utf-8"))["oeuvres"]
    poles = {p["id"]: p["nom"] for p in musee["poles"]}
    lignes = [
        "# CATALOGUE DU MUSÉE (seule source de vérité)",
        f"{musee['identite']['titre']}. {musee['identite']['devise']}",
        "Horizons : " + " ; ".join(f"{h['nom']} {h['periode']} ({h['sous']})" for h in musee["horizons"]),
        "Pôles : " + " ; ".join(f"{p['nom']} : {p['desc']}" for p in musee["poles"]),
        "Lieux : " + " ; ".join(f"{l['nom']} : {l['desc']}" for l in musee["lieux"].values()),
        "Rangs : " + ", ".join(f"{r['nom']} ({r['n']} savoirs)" for r in musee["rangs"]),
        "Jalons : " + " ; ".join(f"{j['nom']} : {j['desc']}" for j in musee["jalons"]),
    ]
    for s in musee["salles"]:
        lignes.append(f"\n## Salle {s['numero']} · {s['nom']} (pôle {poles[s['pole']]}, {s['sous']})")
        lignes.append(f"Question : {s['question']} Présentation : {s['intro']}")
        for o in sorted((o for o in oeuvres if o["salle"] == s["id"]), key=lambda o: o["annee"]):
            horizon = "Horizon I" if o["annee"] <= 2026 else "Horizon II, prolongement imaginé"
            sources = " ; ".join(x["label"] for x in o["sources"])
            lignes.append(
                f"- {o['annee']} · {o['titre']} ({horizon}{', pièce maîtresse' if o.get('cle') else ''}). "
                f"{o['chapo']} Chiffre clé : {o['chiffre']['valeur']} {o['chiffre']['legende']}. "
                f"Pourquoi : {o['pourquoi']} Savoir transmis : {o['transmission']} Sources : {sources}."
            )
    return "\n".join(lignes)


def texte_contexte(ctx: dict) -> str:
    """Met en forme le contexte de visite envoyé par la page."""
    lignes = ["# CONTEXTE TRANSMIS"]
    if ctx.get("lieu"):
        lignes.append(f"- Lieu : {ctx['lieu']}")
    o = ctx.get("oeuvre")
    if isinstance(o, dict) and o.get("titre"):
        sources = "; ".join(s for s in o.get("sources", []) if isinstance(s, str))
        lignes.append(
            f"- Œuvre ouverte : {o.get('titre')} ({o.get('annee')}, {o.get('horizon')}). "
            f"{o.get('chapo', '')} Chiffre clé : {o.get('chiffre', '')}. "
            f"Pourquoi c'est une réussite : {o.get('pourquoi', '')} "
            f"Savoir transmis : {o.get('transmission', '')} "
            f"Pour aller plus loin : {o.get('approfondir', '')} Sources : {sources}."
        )
    s = ctx.get("salle")
    if isinstance(s, dict) and s.get("nom"):
        oeuvres = ", ".join(s.get("oeuvres", []))
        lignes.append(f"- Salle : {s['nom']} ({s.get('sous', '')}). Question : {s.get('question', '')} Œuvres : {oeuvres}.")
    p = ctx.get("progression")
    if isinstance(p, dict):
        lignes.append(
            f"- Progression : {p.get('n', 0)}/{p.get('total', 41)} savoirs reçus, rang « {p.get('rang', '')} », "
            f"salles scellées : {p.get('sceaux', 0)}."
        )
    return "\n".join(lignes)


def nettoyer_historique(historique) -> list:
    """Garde des messages alternés user/assistant, courts, finissant par l'utilisateur."""
    messages = []
    for m in historique[-MAX_ECHANGES:] if isinstance(historique, list) else []:
        role, texte = m.get("role"), m.get("texte")
        if role not in ("user", "assistant") or not isinstance(texte, str) or not texte.strip():
            continue
        texte = texte.strip()[:MAX_CARACTERES if role == "user" else 2000]
        if messages and messages[-1]["role"] == role:
            messages[-1]["content"] += "\n" + texte
        else:
            messages.append({"role": role, "content": texte})
    while messages and messages[0]["role"] != "user":
        messages.pop(0)
    return messages if messages and messages[-1]["role"] == "user" else []


class Gestionnaire(SimpleHTTPRequestHandler):
    client = None

    def repondre_json(self, code: int, corps: dict):
        donnees = json.dumps(corps, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(donnees)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(donnees)

    def do_GET(self):
        if self.path.split("?")[0] in ("/api/copilote", "/api/cameleon"):
            self.repondre_json(200, {"ia": self.client is not None})
            return
        super().do_GET()

    def do_POST(self):
        route = self.path.split("?")[0]
        if route not in ("/api/copilote", "/api/cameleon"):
            self.repondre_json(404, {"erreur": "Route inconnue."})
            return
        if self.client is None:
            self.repondre_json(503, {"erreur": "IA non configurée sur ce serveur."})
            return
        try:
            longueur = int(self.headers.get("Content-Length", "0"))
            if longueur > 20000:
                raise ValueError("requête trop longue")
            corps = json.loads(self.rfile.read(longueur) or b"{}")
        except (ValueError, json.JSONDecodeError):
            self.repondre_json(400, {"erreur": "Requête illisible."})
            return
        # Derrière un hébergeur, l'adresse du visiteur arrive dans X-Forwarded-For. On prend la dernière,
        # ajoutée par le proxy de l'hébergeur : les premières viennent du navigateur et se falsifient.
        visiteur = (self.headers.get("X-Forwarded-For") or "").split(",")[-1].strip() or self.client_address[0]
        limite = LIMITEUR.refus(visiteur)
        if limite == "minute":
            self.repondre_json(429, {"erreur": "Trop de questions d'un coup : réessayez dans une minute."})
            return
        if limite == "jour":
            self.repondre_json(503, {"erreur": "Quota d'appels IA du jour atteint : réponses hors ligne jusqu'à demain."})
            return
        if route == "/api/cameleon":
            self.cameleon(corps)
            return

        messages = nettoyer_historique(corps.get("historique"))
        if not messages:
            self.repondre_json(400, {"erreur": "Aucune question."})
            return

        # Prompt + catalogue : identiques d'une question à l'autre, donc mis en cache (moins cher, plus rapide).
        # Le contexte de visite, qui change à chaque question, vient après.
        systeme = [
            {"type": "text", "text": lire_prompt_systeme() + "\n\n" + catalogue_musee(), "cache_control": {"type": "ephemeral"}},
            {"type": "text", "text": texte_contexte(corps.get("contexte") or {})},
        ]
        try:
            # Haiku 5.5 n'a pas de bascule automatique côté serveur : un refus revient en stop_reason "refusal"
            reponse = self.client.messages.create(
                model=MODELE_COPILOTE,
                max_tokens=4000,
                system=systeme,
                messages=messages,
                output_config={"effort": "low"},
            )
        except anthropic.RateLimitError:
            self.repondre_json(503, {"erreur": "Trop de demandes, réessayez dans un instant."})
            return
        except anthropic.APIStatusError as e:
            print(f"[copilote] erreur API {e.status_code} : {e.message}", file=sys.stderr)
            self.repondre_json(503, {"erreur": "L'IA est indisponible."})
            return
        except anthropic.APIConnectionError:
            self.repondre_json(503, {"erreur": "L'IA est injoignable."})
            return
        except Exception as e:  # identifiants absents, SDK trop ancien… : la page passe en hors ligne
            print(f"[ia] erreur : {e!r}", file=sys.stderr)
            self.repondre_json(503, {"erreur": "L'IA est indisponible."})
            return

        if reponse.stop_reason == "refusal":
            texte = "Je ne peux pas répondre à cette question : je réponds uniquement sur le musée Relais, ses œuvres, ses salles et votre visite."
        else:
            texte = "".join(b.text for b in reponse.content if b.type == "text").strip()
        self.repondre_json(200, {"reponse": texte or "Je n'ai pas de réponse à proposer."})

    def cameleon(self, corps: dict):
        """Défi 3 : adapte une fiche produit au niveau et au mode d'accessibilité."""
        produit = lire_produit(str(corps.get("produit", "")))
        niveau, mode = corps.get("niveau"), corps.get("mode")
        if produit is None or niveau not in NIVEAUX or mode not in MODES:
            self.repondre_json(400, {"erreur": "Produit, niveau ou mode inconnu."})
            return
        produit.pop("_exemple", None)
        entrees = (
            "product_json :\n" + json.dumps(produit, ensure_ascii=False, indent=1)
            + f"\n\nuser_level : {niveau}\naccessibility_mode : {mode}"
        )
        try:
            reponse = self.client.beta.messages.create(
                model=MODELE,
                max_tokens=8000,
                system=lire_prompt_systeme(FICHIER_PROMPT_CAMELEON),
                messages=[{"role": "user", "content": entrees}],
                output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA_CAMELEON}},
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
        except anthropic.RateLimitError:
            self.repondre_json(503, {"erreur": "Trop de demandes, réessayez dans un instant."})
            return
        except anthropic.APIStatusError as e:
            print(f"[cameleon] erreur API {e.status_code} : {e.message}", file=sys.stderr)
            self.repondre_json(503, {"erreur": "Le moteur IA est indisponible."})
            return
        except anthropic.APIConnectionError:
            self.repondre_json(503, {"erreur": "Le moteur IA est injoignable."})
            return
        except Exception as e:
            print(f"[cameleon] erreur : {e!r}", file=sys.stderr)
            self.repondre_json(503, {"erreur": "Le moteur IA est indisponible."})
            return
        if reponse.stop_reason != "end_turn":
            self.repondre_json(503, {"erreur": f"Réponse incomplète ({reponse.stop_reason})."})
            return
        try:
            fiche = json.loads(next(b.text for b in reponse.content if b.type == "text"))
        except (StopIteration, json.JSONDecodeError):
            self.repondre_json(503, {"erreur": "Réponse IA illisible."})
            return
        self.repondre_json(200, {"fiche": fiche})

    def end_headers(self):
        # Les fichiers du site sont revalidés à chaque visite : après une mise à jour, personne ne garde une vieille version
        if not self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        if args and "/api/" in str(args[0]):
            super().log_message(fmt, *args)


def creer_client():
    if anthropic is None:
        print("[copilote] paquet « anthropic » absent : copilote hors ligne seulement (pip install anthropic).")
        return None
    try:
        return anthropic.Anthropic()
    except anthropic.AnthropicError as e:
        print(f"[copilote] pas d'identifiants Claude ({e}) : copilote hors ligne seulement.")
        return None


def main():
    Gestionnaire.client = creer_client()
    serveur = ThreadingHTTPServer((HOTE, PORT), partial(Gestionnaire, directory=str(RACINE_SITE)))
    mode = "IA (Claude)" if Gestionnaire.client else "hors ligne"
    print(f"Relais : http://localhost:{PORT}  ·  défi 3 : http://localhost:{PORT}/defi%203/  ·  IA : {mode}")
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
