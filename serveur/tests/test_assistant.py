"""
Tests de l'assistant intégré, côté serveur (bibliothèque standard uniquement).

    python3 -m unittest discover -s serveur/tests -v

Claude est remplacé par un faux client qui rejoue un scénario : on vérifie
la boucle (outils de consultation exécutés sur le serveur, commandes
envoyées à la page, résultats rendus à l'IA), les erreurs et la sécurité.
"""
from __future__ import annotations

import http.client
import json
import os
import sys
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace as N

DOSSIER = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(DOSSIER))

from assistant import Assistant  # noqa: E402
from musee import RACINE, Musee  # noqa: E402
from relais_mcp import Serveur  # noqa: E402
from securite import Jetons  # noqa: E402


def texte(t):
    return N(type="text", text=t)


def outil(nom, args, bid="t1"):
    return N(type="tool_use", id=bid, name=nom, input=args)


class FauxClaude:
    """Rejoue des réponses préparées et garde les requêtes reçues."""

    def __init__(self, reponses):
        self.reponses = list(reponses)
        self.requetes = []
        self.beta = N(messages=N(create=self.create))

    def create(self, **params):
        self.requetes.append({**params, "messages": list(params["messages"])})
        r = self.reponses.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


MUSEE = Musee(RACINE)


class TestAssistant(unittest.TestCase):
    def test_outils_et_configuration(self):
        a = Assistant(MUSEE, client=FauxClaude([]))
        noms = {t["name"] for t in a.outils}
        self.assertNotIn("rejoindre_visite", noms)            # déjà dans la page : pas de code
        self.assertTrue({"se_rendre", "examiner_oeuvre", "creer_parcours", "rechercher_oeuvres"} <= noms)
        self.assertTrue(all("input_schema" in t and t["description"] for t in a.outils))
        self.assertEqual(a.etat(), {"ia": True, "modele": "claude-opus-5-5"})
        self.assertIn("cosmos", a.systeme)                      # le plan des salles est donné à l'IA

    def test_sans_ia(self):
        ancien = os.environ.get("ASSISTANT_IA")
        os.environ["ASSISTANT_IA"] = "0"
        try:
            a = Assistant(MUSEE)
        finally:
            if ancien is None:
                del os.environ["ASSISTANT_IA"]
            else:
                os.environ["ASSISTANT_IA"] = ancien
        self.assertFalse(a.etat()["ia"])
        r = a.message(None, "Bonjour", {})
        self.assertEqual((r["type"], r["code"]), ("erreur", "indisponible"))

    def test_commande_executee_par_la_page(self):
        faux = FauxClaude([
            N(stop_reason="tool_use", content=[texte("Je vous y conduis."), outil("se_rendre", {"lieu": "Le Cosmos"})]),
            N(stop_reason="end_turn", content=[texte("Nous voici dans le Cosmos.")]),
        ])
        a = Assistant(MUSEE, client=faux)
        r = a.message(None, "Emmène-moi au Cosmos", {"lieu": "hall", "mode": "3d", "savoirs": 2})
        conv = r["conversation"]
        self.assertEqual(r, {"type": "texte", "texte": "Je vous y conduis.", "conversation": conv})
        r = a.suite(conv, None, None)
        self.assertEqual(r["type"], "commande")
        self.assertEqual(r["outil"], "se_rendre")
        self.assertEqual(r["args"], {"lieu": "cosmos", "pupitre": False})   # nom résolu et validé par l'outil MCP
        r = a.suite(conv, r["id"], {"ok": True, "resultat": {"arrive": True, "lieu": "cosmos"}})
        self.assertEqual((r["type"], r["texte"]), ("fin", "Nous voici dans le Cosmos."))
        # Le contexte de page est donné à l'IA, séparé du texte du visiteur
        premier = faux.requetes[0]["messages"][0]["content"]
        self.assertIn("Contexte de la page", premier[0]["text"])
        self.assertIn("Le Hall", premier[0]["text"])
        self.assertEqual(premier[1]["text"], "Emmène-moi au Cosmos")
        # Le résultat de l'outil revient à l'IA
        resultat = faux.requetes[1]["messages"][-1]["content"][0]
        self.assertEqual(resultat["type"], "tool_result")
        self.assertFalse(resultat["is_error"])
        self.assertIn("cosmos", resultat["content"][0]["text"])
        # Paramètres de l'appel : modèle, effort, repli en cas de refus, cache
        p = faux.requetes[0]
        self.assertEqual(p["model"], "claude-opus-5-5")
        self.assertEqual(p["output_config"], {"effort": "low"})
        self.assertEqual(p["fallbacks"], "default")
        self.assertEqual(p["betas"], ["server-side-fallback-2026-07-01"])
        self.assertEqual(p["cache_control"], {"type": "ephemeral"})

    def test_consultation_sur_le_serveur_et_erreur_de_page(self):
        faux = FauxClaude([
            N(stop_reason="tool_use", content=[outil("rechercher_oeuvres", {"requete": "télescope"}, "a"),
                                               outil("examiner_oeuvre", {"oeuvre": "jwst"}, "b")]),
            N(stop_reason="end_turn", content=[texte("Le cartel ne s'est pas ouvert.")]),
        ])
        a = Assistant(MUSEE, client=faux)
        r = a.message(None, "Montre-moi le télescope", {})
        self.assertEqual(r["type"], "commande")                 # la recherche n'a pas eu besoin de la page
        self.assertEqual(r["args"]["oeuvre"], "jwst")
        r = a.suite(r["conversation"], r["id"], {"ok": False, "erreur": {"message": "Scène 3D indisponible"}})
        self.assertEqual(r["type"], "fin")
        resultats = faux.requetes[1]["messages"][-1]["content"]
        self.assertEqual([x["tool_use_id"] for x in resultats], ["a", "b"])   # tous les résultats dans un seul message
        self.assertFalse(resultats[0]["is_error"])
        self.assertIn("James-Webb", resultats[0]["content"][0]["text"])
        self.assertTrue(resultats[1]["is_error"])

    def test_outil_inconnu_et_arguments_invalides(self):
        faux = FauxClaude([
            N(stop_reason="tool_use", content=[outil("rejoindre_visite", {"code": "ABC123"}, "x"),
                                               outil("voyager_dans_le_temps", {"annee": "beaucoup"}, "y")]),
            N(stop_reason="end_turn", content=[texte("Désolé.")]),
        ])
        a = Assistant(MUSEE, client=faux)
        r = a.message(None, "Va très loin", {})
        self.assertEqual(r["type"], "fin")
        x, y = faux.requetes[1]["messages"][-1]["content"]
        self.assertTrue(x["is_error"] and y["is_error"])
        self.assertIn("inconnu", x["content"][0]["text"])

    def test_refus_et_erreur_api(self):
        a = Assistant(MUSEE, client=FauxClaude([N(stop_reason="refusal", content=[])]))
        self.assertEqual(a.message(None, "…", {})["type"], "fin")
        a = Assistant(MUSEE, client=FauxClaude([RuntimeError("panne")]))
        r = a.message(None, "Bonjour", {})
        self.assertEqual((r["type"], r["code"]), ("erreur", "interne"))
        self.assertNotIn("panne", r["message"])                 # pas de détail interne vers le navigateur

    def test_conversation_inconnue_et_texte_vide(self):
        a = Assistant(MUSEE, client=FauxClaude([]))
        self.assertEqual(a.suite("nimporte", None, None)["code"], "inconnue")
        self.assertEqual(a.message(None, "   ​ ", {})["code"], "vide")


class TestRoutes(unittest.TestCase):
    """Les routes /assistant/ du serveur : même origine, limites, IA absente."""

    @classmethod
    def setUpClass(cls):
        cls.serveur = Serveur(("127.0.0.1", 0), RACINE, Jetons("a" * 24, "b" * 24))
        cls.port = cls.serveur.server_address[1]
        threading.Thread(target=cls.serveur.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.serveur.shutdown()
        cls.serveur.server_close()

    def requete(self, methode, chemin, corps=None, entetes=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=30)
        h = {"Content-Type": "application/json", **(entetes or {})}
        c.request(methode, chemin, body=json.dumps(corps).encode() if corps is not None else None, headers=h)
        r = c.getresponse()
        d = r.read()
        c.close()
        return r.status, json.loads(d) if d else None

    def test_etat_et_message_avec_faux_client(self):
        self.serveur.assistant.client = FauxClaude([N(stop_reason="end_turn", content=[texte("Bonjour !")])])
        s, d = self.requete("GET", "/assistant/etat")
        self.assertEqual((s, d["disponible"], d["ia"]), (200, True, True))
        self.assertNotIn("cle", json.dumps(d).lower())
        s, d = self.requete("POST", "/assistant/message", {"texte": "Salut", "page": {}})
        self.assertEqual((s, d["type"], d["texte"]), (200, "fin", "Bonjour !"))

    def test_autre_origine_refusee(self):
        s, d = self.requete("POST", "/assistant/message", {"texte": "Salut"}, {"Origin": "https://pirate.example"})
        self.assertEqual(s, 403)

    def test_json_invalide(self):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        c.request("POST", "/assistant/message", body=b"{pas du json", headers={"Content-Type": "application/json"})
        self.assertEqual(c.getresponse().status, 400)
        c.close()


if __name__ == "__main__":
    unittest.main()
