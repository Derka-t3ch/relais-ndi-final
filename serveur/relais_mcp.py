#!/usr/bin/env python3
"""
RELAIS — serveur du musée et serveur MCP, en un seul processus, sans aucune dépendance.

    python3 serveur/relais_mcp.py                 # site + MCP sur http://127.0.0.1:8000
    python3 serveur/relais_mcp.py --hote 0.0.0.0  # en ligne (derrière HTTPS)
    python3 serveur/relais_mcp.py --stdio         # relais stdio → HTTP pour les clients MCP locaux

Routes :
    /            le site (index.html, css/, js/, data/, assets/, docs/)
    /mcp         le serveur MCP (transport « Streamable HTTP », réponses JSON)
    /pont/...    le pont temps réel entre l'IA et l'onglet du visiteur (SSE)
    /assistant/  l'assistant intégré au site (Claude côté serveur si une clé est configurée)
    /sante       pour l'hébergeur
"""
from __future__ import annotations

import argparse
import json
import os
import queue
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, Optional
from urllib.parse import parse_qs, unquote, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))

from assistant import Assistant  # noqa: E402
from musee import RACINE, Musee  # noqa: E402
from pont import FIN, Pont, afficher_code  # noqa: E402
from protocole import VERSIONS, ServeurMCP  # noqa: E402
from securite import ControleOrigine, Jetons, LimiteDebit  # noqa: E402


def _charger_defi2():
    """Charge « defi 2/serveur.py » (copilote IA + Caméléon) pour servir ses routes /api/* dans ce même processus."""
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("relais_defi2", RACINE / "defi 2" / "serveur.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module
    except Exception as e:  # le musée et le MCP marchent sans : le copilote répond alors hors ligne
        print(f"  [défis 2 et 3] routes /api/* indisponibles : {e}")
        return None


DEFI2 = _charger_defi2()

TYPES = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
    ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".ico": "image/x-icon",
    ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2",
}
DOSSIERS_PUBLICS = ("css/", "js/", "data/", "assets/", "docs/", "defi 2/", "defi 3/")
ROUTES_DEFIS = ("/api/copilote", "/api/cameleon")   # défi 2 (copilote IA) et défi 3 (Caméléon)
MAX_CORPS_MCP = 1_000_000
MAX_CORPS_PONT = 6_000_000


class Serveur(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, adresse, racine: Path, jetons: Jetons, derriere_proxy: bool = False):
        super().__init__(adresse, Gestionnaire)
        self.racine = Path(racine).resolve()
        self.musee = Musee(self.racine)
        self.pont = Pont()
        self.mcp = ServeurMCP(self.musee, self.pont)
        self.assistant = Assistant(self.musee)
        self.jetons = jetons
        self.controle = ControleOrigine(ecoute_locale=adresse[0] in ("127.0.0.1", "localhost", "::1"))
        self.derriere_proxy = derriere_proxy or os.environ.get("RELAIS_DERRIERE_PROXY") == "1"
        self.url_publique = os.environ.get("RELAIS_URL_PUBLIQUE", "").rstrip("/")
        self.limite_mcp = LimiteDebit(capacite=120, par_minute=240)
        self.limite_pont = LimiteDebit(capacite=20, par_minute=30)


class Gestionnaire(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "Relais/2"
    sys_version = ""
    server: Serveur

    # ---------- Outils ----------
    def parse_request(self) -> bool:
        self.corps_lu = False
        return super().parse_request()

    def version_string(self) -> str:
        return self.server_version

    def ip(self) -> str:
        if self.server.derriere_proxy:
            xff = self.headers.get("X-Forwarded-For")
            if xff:
                return xff.split(",")[0].strip()
        return self.client_address[0]

    def base_url(self) -> str:
        if self.server.url_publique:
            return self.server.url_publique
        proto = "https" if self.server.derriere_proxy and self.headers.get("X-Forwarded-Proto") == "https" else "http"
        return f"{proto}://{self.headers.get('Host', 'localhost')}"

    def entetes_cors(self) -> Dict[str, str]:
        origin = self.headers.get("Origin")
        if not origin or not self.server.controle.origine_autorisee(origin, self.headers.get("Host")):
            return {}
        return {
            "Access-Control-Allow-Origin": origin,
            "Vary": "Origin",
            "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
            "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID",
            "Access-Control-Expose-Headers": "Mcp-Session-Id, WWW-Authenticate",
            "Access-Control-Max-Age": "600",
        }

    def envoyer(self, code: int, corps: bytes = b"", type_: str = "application/json; charset=utf-8",
                entetes: Optional[Dict[str, str]] = None, tete: bool = False):
        self.send_response(code)
        if not self.corps_lu and self.corps_attendu():
            # Réponse donnée sans lire le corps (refus) : on ferme, sinon il serait lu comme une requête suivante
            self.close_connection = True
            self.send_header("Connection", "close")
        self.send_header("Content-Type", type_)
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        for k, v in {**self.entetes_cors(), **(entetes or {})}.items():
            self.send_header(k, v)
        self.end_headers()
        if corps and not tete and self.command != "HEAD":
            self.wfile.write(corps)

    def json(self, code: int, obj: Any, entetes: Optional[Dict[str, str]] = None):
        self.envoyer(code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), entetes=entetes)

    def erreur_rpc(self, code_http: int, code: int, message: str, entetes: Optional[Dict[str, str]] = None):
        self.json(code_http, {"jsonrpc": "2.0", "id": None, "error": {"code": code, "message": message}}, entetes)

    def corps_attendu(self) -> bool:
        if (self.headers.get("Transfer-Encoding") or "").lower() == "chunked":
            return True
        try:
            return int(self.headers.get("Content-Length") or 0) > 0
        except ValueError:
            return True

    def lire_json(self, maximum: int) -> Any:
        if (self.headers.get("Transfer-Encoding") or "").lower() == "chunked":
            morceaux, total = [], 0
            while True:
                ligne = self.rfile.readline(100)
                try:
                    taille = int(ligne.split(b";")[0].strip() or b"x", 16)
                except ValueError:
                    raise ValueError("Encodage par morceaux invalide")
                if taille == 0:
                    self.rfile.readline(100)
                    break
                total += taille
                if total > maximum:
                    raise OverflowError("Corps trop volumineux")
                morceaux.append(self.rfile.read(taille))
                self.rfile.readline(100)
            self.corps_lu = True
            donnees = b"".join(morceaux)
        else:
            try:
                n = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                raise ValueError("Content-Length invalide")
            if n <= 0:
                raise ValueError("Corps vide")
            if n > maximum:
                raise OverflowError("Corps trop volumineux")
            donnees = self.rfile.read(n)
            self.corps_lu = True
        return json.loads(donnees.decode("utf-8"))

    def hote_ok(self) -> bool:
        if self.server.controle.hote_autorise(self.headers.get("Host")):
            return True
        self.json(421, {"erreur": "Hôte non autorisé (protection contre le rebond DNS). Voir RELAIS_HOTES."})
        return False

    def origine_ok(self) -> bool:
        if self.server.controle.origine_autorisee(self.headers.get("Origin"), self.headers.get("Host")):
            return True
        self.json(403, {"jsonrpc": "2.0", "id": None, "error": {"code": -32000, "message": "Origine non autorisée"}})
        return False

    def log_request(self, code="-", size="-"):
        # jamais de chaîne de requête dans les journaux : elle peut contenir l'identifiant secret d'une visite
        if urlsplit(self.path).path.startswith(("/css/", "/js/", "/data/", "/assets/")) and str(code) in ("200", "304"):
            return
        sys.stderr.write(f"[{self.log_date_time_string()}] {self.command} {urlsplit(self.path).path} {code}\n")

    # ---------- Routage ----------
    def do_OPTIONS(self):
        if not self.hote_ok():
            return
        self.envoyer(204 if self.entetes_cors() else 403)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        chemin = urlsplit(self.path).path
        if chemin == "/sante":  # sonde de l'hébergeur, qui n'utilise pas toujours le nom public
            return self.json(200, {"ok": True, **self.server.pont.resume()})
        if not self.hote_ok():
            return
        if chemin == "/mcp":
            # Pas de flux serveur → client : la spécification autorise 405 ici.
            return self.envoyer(405, b"", entetes={"Allow": "POST, DELETE, OPTIONS"})
        if chemin == "/pont/etat":
            return self.json(200, {"disponible": True, "mcp": "/mcp", "versions": VERSIONS})
        if chemin == "/pont/flux":
            return self.pont_flux()
        if chemin == "/assistant/etat":
            return self.json(200, {"disponible": True, **self.server.assistant.etat()}, {"Cache-Control": "no-store"})
        if chemin in ROUTES_DEFIS and DEFI2:
            return DEFI2.Gestionnaire.do_GET(self)
        return self.statique(chemin)

    def do_POST(self):
        if not self.hote_ok():
            return
        chemin = urlsplit(self.path).path
        routes = {"/mcp": self.mcp_post, "/pont/ouvrir": self.pont_ouvrir, "/pont/reponse": self.pont_reponse,
                  "/pont/nouveau-code": self.pont_nouveau_code, "/pont/couper": self.pont_couper,
                  "/pont/quitter": self.pont_quitter,
                  "/assistant/message": self.assistant_message, "/assistant/suite": self.assistant_suite}
        if chemin in routes:
            return routes[chemin]()
        if chemin in ROUTES_DEFIS and DEFI2:
            return DEFI2.Gestionnaire.do_POST(self)
        self.json(404, {"erreur": "Introuvable"})

    def do_DELETE(self):
        if not self.hote_ok():
            return
        if urlsplit(self.path).path != "/mcp":
            return self.json(404, {"erreur": "Introuvable"})
        if not self.origine_ok() or not self.authentifier():
            return
        sid = self.headers.get("Mcp-Session-Id")
        ok = bool(sid) and self.server.mcp.fermer_session(sid)
        self.envoyer(200 if ok else 404)

    # ---------- MCP ----------
    def authentifier(self) -> Optional[str]:
        jeton = None
        auth = self.headers.get("Authorization") or ""
        if auth.lower().startswith("bearer "):
            jeton = auth[7:].strip()
        if not jeton:  # repli pour les clients qui ne savent pas poser d'en-tête (URL de connecteur)
            jeton = (parse_qs(urlsplit(self.path).query).get("cle") or [None])[0]
        droits = self.server.jetons.droits(jeton)
        if not droits:
            self.erreur_rpc(401, -32001, "Authentification requise : en-tête « Authorization: Bearer <jeton> » "
                                         "ou paramètre « ?cle=<jeton> » dans l'URL. Voir le README.",
                            {"WWW-Authenticate": 'Bearer realm="relais", error="invalid_token"'})
        return droits

    def mcp_post(self):
        if not self.origine_ok():
            return
        if not self.server.limite_mcp.autoriser(self.ip()):
            return self.erreur_rpc(429, -32000, "Trop de requêtes : ralentissez.", {"Retry-After": "10"})
        droits = self.authentifier()
        if not droits:
            return
        try:
            corps = self.lire_json(MAX_CORPS_MCP)
        except OverflowError:
            return self.erreur_rpc(413, -32600, "Message trop volumineux")
        except (ValueError, UnicodeDecodeError):
            return self.erreur_rpc(400, -32700, "JSON invalide")
        lot = isinstance(corps, list)
        messages = corps if lot else [corps]
        if not messages or not all(isinstance(m, dict) and m.get("jsonrpc") == "2.0" for m in messages) or len(messages) > 20:
            return self.erreur_rpc(400, -32600, "Requête JSON-RPC 2.0 invalide")
        mcp = self.server.mcp

        inits = [m for m in messages if m.get("method") == "initialize"]
        if inits:
            if len(messages) != 1 or "id" not in inits[0]:
                return self.erreur_rpc(400, -32600, "initialize doit être envoyé seul, comme requête")
            p = inits[0].get("params") if isinstance(inits[0].get("params"), dict) else {}
            version = mcp.negocier(p.get("protocolVersion"))
            session = mcp.ouvrir_session(droits, version, p.get("clientInfo") or {})
            reponse = {"jsonrpc": "2.0", "id": inits[0]["id"], "result": mcp.resultat_initialize(version)}
            client = session.client_affiche()
            sys.stderr.write(f"[mcp] nouvelle session · {client['nom']} {client['version']} · droits {droits} · protocole {version}\n")
            return self.json(200, [reponse] if lot else reponse, {"Mcp-Session-Id": session.id})

        sid = self.headers.get("Mcp-Session-Id")
        if not sid:
            return self.erreur_rpc(400, -32000, "En-tête Mcp-Session-Id manquant : commencez par initialize.")
        session = mcp.session(sid)
        if not session:
            return self.erreur_rpc(404, -32001, "Session inconnue ou expirée : réinitialisez la connexion.")
        if session.droits != droits:
            return self.erreur_rpc(403, -32000, "Ce jeton ne correspond pas à celui de la session.")
        pv = self.headers.get("MCP-Protocol-Version")
        if pv and pv not in VERSIONS:
            return self.erreur_rpc(400, -32000, f"Version de protocole non prise en charge : {pv[:20]}")

        reponses = [r for r in (mcp.traiter(m, session, self.base_url(), self.ip()) for m in messages) if r is not None]
        if not reponses:
            return self.envoyer(202)
        self.json(200, reponses if lot else reponses[0])

    # ---------- Pont avec le navigateur ----------
    def pont_garde(self) -> bool:
        origin = self.headers.get("Origin")
        if origin and urlsplit(origin).netloc != self.headers.get("Host", ""):
            self.json(403, {"erreur": "Le pont n'accepte que les pages du musée lui-même."})
            return False
        return True

    def pont_corps(self, maximum: int = 8_000) -> Optional[Dict[str, Any]]:
        try:
            corps = self.lire_json(maximum)
            if not isinstance(corps, dict):
                raise ValueError
            return corps
        except OverflowError:
            self.json(413, {"erreur": "Trop volumineux"})
        except (ValueError, UnicodeDecodeError):
            self.json(400, {"erreur": "JSON invalide"})
        return None

    def pont_visite(self, corps: Dict[str, Any]):
        v = self.server.pont.visite(corps.get("visite"))
        if not v:
            self.json(404, {"erreur": "Visite inconnue"})
        return v

    def pont_ouvrir(self):
        if not self.pont_garde():
            return
        if not self.server.limite_pont.autoriser("ouvrir:" + self.ip()):
            return self.json(429, {"erreur": "Trop de visites ouvertes : patientez."})
        corps = self.pont_corps()
        if corps is None:
            return
        reprendre = corps.get("reprendre") if isinstance(corps.get("reprendre"), dict) else None
        v = self.server.pont.ouvrir(reprendre)
        self.json(200, {"visite": v.id, "code": v.code, "code_affiche": afficher_code(v.code), "client": v.client})

    def pont_flux(self):
        requete = parse_qs(urlsplit(self.path).query)
        vid = (requete.get("visite") or [""])[0]
        onglet = (requete.get("onglet") or [""])[0][:64]
        pont = self.server.pont
        v = pont.visite(vid)
        if not v:
            return self.json(404, {"erreur": "Visite inconnue"})
        generation, file = pont.attacher_flux(v, onglet)
        self.close_connection = True
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache, no-transform")
            self.send_header("Connection", "close")
            self.send_header("X-Accel-Buffering", "no")
            self.end_headers()
            self.wfile.write(b"retry: 3000\n\n")
            self.wfile.flush()
            while True:
                try:
                    msg = file.get(timeout=15)
                except queue.Empty:
                    self.wfile.write(b": ping\n\n")
                    self.wfile.flush()
                    continue
                if msg is FIN:
                    break
                donnees = json.dumps(msg["donnees"], ensure_ascii=False)
                self.wfile.write(f"event: {msg['type']}\ndata: {donnees}\n\n".encode("utf-8"))
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
            pass
        finally:
            pont.detacher_flux(v, generation)

    def pont_reponse(self):
        if not self.pont_garde():
            return
        corps = self.pont_corps(MAX_CORPS_PONT)
        if corps is None:
            return
        v = self.pont_visite(corps)
        if not v:
            return
        reponse = {"ok": bool(corps.get("ok")), "resultat": corps.get("resultat"), "erreur": corps.get("erreur")}
        self.json(200, {"recu": self.server.pont.repondre(v, str(corps.get("id") or ""), reponse)})

    # ---------- Assistant intégré (même origine uniquement, comme le pont) ----------
    def assistant_message(self):
        if not self.pont_garde():
            return
        corps = self.pont_corps(8_000)
        if corps is None:
            return
        if not self.server.assistant.limite.autoriser("ip:" + self.ip()):
            return self.json(429, {"type": "erreur", "code": "debit", "message": "Beaucoup de questions d'un coup : patientez quelques secondes."})
        self.json(200, self.server.assistant.message(corps.get("conversation"), corps.get("texte"), corps.get("page")))

    def assistant_suite(self):
        if not self.pont_garde():
            return
        corps = self.pont_corps(MAX_CORPS_PONT)
        if corps is None:
            return
        self.json(200, self.server.assistant.suite(corps.get("conversation"), corps.get("id"), corps.get("reponse")))

    def pont_nouveau_code(self):
        if not self.pont_garde():
            return
        corps = self.pont_corps()
        v = corps is not None and self.pont_visite(corps)
        if not v:
            return
        code = self.server.pont.nouveau_code(v)
        self.json(200, {"code": code, "code_affiche": afficher_code(code)})

    def pont_couper(self):
        if not self.pont_garde():
            return
        corps = self.pont_corps()
        v = corps is not None and self.pont_visite(corps)
        if not v:
            return
        self.server.pont.delier(v, "Le visiteur a coupé la liaison.")
        self.json(200, {"ok": True})

    def pont_quitter(self):
        if not self.pont_garde():
            return
        corps = self.pont_corps()
        v = corps is not None and self.pont_visite(corps)
        if not v:
            return
        self.json(200, {"ok": self.server.pont.quitter(v, str(corps.get("onglet") or ""))})

    # ---------- Fichiers du site ----------
    def statique(self, chemin: str):
        rel = unquote(chemin).lstrip("/") or "index.html"
        if rel.endswith("/"):
            rel += "index.html"   # « defi 2/ », « defi 3/ »
        parties = Path(rel).parts
        if ("\x00" in rel or ".." in parties or any(p.startswith(".") for p in parties) or rel.endswith(".py")
                or not (rel == "index.html" or rel.startswith(DOSSIERS_PUBLICS))):
            return self.json(404, {"erreur": "Introuvable"})
        fichier = (self.server.racine / rel).resolve()
        try:
            fichier.relative_to(self.server.racine)
        except ValueError:
            return self.json(404, {"erreur": "Introuvable"})
        if not fichier.is_file():
            return self.json(404, {"erreur": "Introuvable"})
        corps = fichier.read_bytes()
        self.envoyer(200, corps, TYPES.get(fichier.suffix.lower(), "application/octet-stream"),
                     {"Cache-Control": "no-cache", "X-Frame-Options": "SAMEORIGIN"})


# Routes /api/* du défi 2 : on reprend ses méthodes, qui n'utilisent que l'API standard du gestionnaire HTTP
Gestionnaire.client = None
if DEFI2:
    Gestionnaire.repondre_json = DEFI2.Gestionnaire.repondre_json
    Gestionnaire.cameleon = DEFI2.Gestionnaire.cameleon


# ---------- Démarrage ----------
def bandeau(hote: str, port: int, jetons: Jetons, assistant: Assistant):
    e = assistant.etat()
    etat_assistant = (f"IA Claude ({e['modele']}), clé gardée sur ce serveur" if e["ia"]
                      else f"compréhension intégrée au site (sans IA externe). {e['raison']}")
    affiche = "127.0.0.1" if hote in ("0.0.0.0", "::") else hote
    base = os.environ.get("RELAIS_URL_PUBLIQUE", "").rstrip("/") or f"http://{affiche}:{port}"
    masque = lambda j: j if jetons.demo else (j[:4] + "…" + j[-2:] if len(j) > 8 else "****")
    print(f"""
  Relais · Musée des réussites humaines 2006 → 2046
  ─────────────────────────────────────────────────
  Site        {base}/
  Serveur MCP {base}/mcp      (Streamable HTTP)
  Jeton       {masque(jetons.complet)}   (agir dans la visite)
  Lecture     {masque(jetons.lecture)}   (consulter et regarder seulement)
  Assistant   {etat_assistant}
""", flush=True)
    if jetons.demo:
        print("  Jetons de démonstration : définissez RELAIS_JETON et RELAIS_JETON_LECTURE pour un serveur public.\n", flush=True)


def main():
    for flux in (sys.stdout, sys.stderr):   # console Windows (cp1252) : les flèches et accents du bandeau passent
        try:
            flux.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass
    p = argparse.ArgumentParser(description="Relais : le musée et son serveur MCP.")
    p.add_argument("--hote", default=os.environ.get("RELAIS_HOTE", "127.0.0.1"), help="adresse d'écoute (0.0.0.0 pour un serveur en ligne)")
    p.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8000")))
    p.add_argument("--derriere-proxy", action="store_true", help="faire confiance à X-Forwarded-For / X-Forwarded-Proto")
    p.add_argument("--stdio", action="store_true", help="relais stdio → HTTP pour les clients MCP qui ne parlent que stdio")
    p.add_argument("--url", default=os.environ.get("RELAIS_URL_MCP", "http://127.0.0.1:8000/mcp"), help="(stdio) URL du serveur MCP")
    p.add_argument("--jeton", default=os.environ.get("RELAIS_JETON", ""), help="(stdio) jeton à présenter au serveur")
    a = p.parse_args()

    if a.stdio:
        from relais_stdio import relayer
        return relayer(a.url, a.jeton or Jetons().complet)

    jetons = Jetons()
    if DEFI2:
        Gestionnaire.client = DEFI2.creer_client()   # copilote (défi 2) et Caméléon (défi 3) : Claude si clé, sinon hors ligne
    serveur = Serveur((a.hote, a.port), RACINE, jetons, a.derriere_proxy)
    bandeau(a.hote, a.port, jetons, serveur.assistant)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        print("\n  Musée fermé. À bientôt.")


if __name__ == "__main__":
    main()
