"""
RELAIS — relais stdio → HTTP.

Certains clients MCP ne savent lancer qu'un programme local qui parle sur stdin/stdout.
Ce relais transmet chaque message JSON-RPC au serveur HTTP (local ou en ligne) et renvoie la réponse.
Ainsi, un seul serveur, branché au site, sert tous les clients.

    python3 serveur/relais_mcp.py --stdio --url https://exemple.org/mcp --jeton <jeton>
"""
from __future__ import annotations

import json
import sys
import threading
import urllib.error
import urllib.request


def relayer(url: str, jeton: str) -> None:
    etat = {"session": None}
    verrou_sortie = threading.Lock()

    def ecrire(obj):
        ligne = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
        with verrou_sortie:
            sys.stdout.write(ligne + "\n")
            sys.stdout.flush()

    def transmettre(brut: str):
        try:
            msg = json.loads(brut)
        except ValueError:
            return ecrire({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "JSON invalide"}})
        entetes = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream",
                   "Authorization": f"Bearer {jeton}"}
        if etat["session"]:
            entetes["Mcp-Session-Id"] = etat["session"]
        if isinstance(msg, dict) and msg.get("method") == "initialize":
            etat["session"] = None
            entetes.pop("Mcp-Session-Id", None)
        req = urllib.request.Request(url, data=brut.encode("utf-8"), headers=entetes, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                sid = r.headers.get("Mcp-Session-Id")
                if sid:
                    etat["session"] = sid
                corps = r.read()
        except urllib.error.HTTPError as e:
            corps = e.read()
        except (urllib.error.URLError, OSError) as e:
            if isinstance(msg, dict) and "id" in msg:
                ecrire({"jsonrpc": "2.0", "id": msg.get("id"),
                        "error": {"code": -32000, "message": f"Serveur Relais injoignable ({url}) : {e}"}})
            return
        if corps.strip():
            try:
                ecrire(json.loads(corps.decode("utf-8")))
            except ValueError:
                pass

    sys.stderr.write(f"[relais-stdio] relaie vers {url}\n")
    for ligne in sys.stdin:
        ligne = ligne.strip()
        if not ligne:
            continue
        # initialize doit aboutir avant tout le reste (il fixe la session) ; le reste part en parallèle,
        # pour qu'une action en attente du visiteur ne bloque pas les autres.
        if '"initialize"' in ligne:
            transmettre(ligne)
        else:
            threading.Thread(target=transmettre, args=(ligne,), daemon=True).start()
