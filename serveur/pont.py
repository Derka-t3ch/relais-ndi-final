"""
RELAIS — le pont entre l'IA et le navigateur du visiteur.

Le visiteur choisit d'ouvrir sa visite à une IA : sa page reçoit un code court
(ex. « K7P 4XM ») et une connexion d'événements (SSE) avec le serveur.
L'IA donne ce code à l'outil `rejoindre_visite` ; ses commandes passent ensuite
par ce pont, la page les exécute (marcher, ouvrir un cartel…) et renvoie le résultat.

Aucune donnée de progression n'est stockée ici : elle reste dans le navigateur.
"""
from __future__ import annotations

import os
import queue
import secrets
import threading
import time
from typing import Any, Dict, List, Optional

ALPHABET_CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # ni I, O, 0, 1 : rien à confondre à l'oral
LONGUEUR_CODE = 6
DUREE_SANS_PAGE = 15 * 60   # une visite dont la page est fermée depuis 15 min est oubliée
FIN = object()


class ErreurPont(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


def normaliser_code(code: Any) -> str:
    return "".join(c for c in str(code or "").upper() if c.isalnum())


def afficher_code(code: str) -> str:
    return f"{code[:3]} {code[3:]}"


class Attente:
    __slots__ = ("evenement", "reponse")

    def __init__(self):
        self.evenement = threading.Event()
        self.reponse: Optional[Dict[str, Any]] = None


class Visite:
    def __init__(self, vid: str, code: str):
        self.id = vid
        self.code = code
        self.cree = time.time()
        self.vue = time.time()
        self.file: "queue.Queue[Any]" = queue.Queue()
        self.generation = 0
        self.onglet = ""
        self.connectee = False
        self.attentes: Dict[str, Attente] = {}
        self.session_mcp: Optional[str] = None
        self.client: Optional[Dict[str, str]] = None
        self.verrou = threading.Lock()


class Pont:
    def __init__(self):
        self.verrou = threading.Lock()
        self.visites: Dict[str, Visite] = {}
        self.par_code: Dict[str, str] = {}
        self.code_test = normaliser_code(os.environ.get("RELAIS_CODE_TEST", "")) or None

    # ---------- Cycle de vie ----------
    def _nouveau_code(self) -> str:
        if self.code_test and self.code_test not in self.par_code:
            return self.code_test  # tests automatisés uniquement (variable RELAIS_CODE_TEST)
        while True:
            c = "".join(secrets.choice(ALPHABET_CODE) for _ in range(LONGUEUR_CODE))
            if c not in self.par_code:
                return c

    def ouvrir(self, reprendre: Optional[Dict[str, Any]] = None) -> Visite:
        """Ouvre une visite, ou la reprend après un rechargement de page ou un redémarrage du serveur."""
        with self.verrou:
            self._menage()
            if reprendre:
                vid = str(reprendre.get("visite") or "")
                code = normaliser_code(reprendre.get("code"))
                v = self.visites.get(vid)
                if v and v.code == code:
                    v.vue = time.time()
                    return v
                # Serveur redémarré : on recrée la visite avec le même code s'il est libre
                valide = len(vid) >= 32 and vid.replace("-", "").replace("_", "").isalnum()
                if valide and vid not in self.visites and len(code) == LONGUEUR_CODE \
                        and all(c in ALPHABET_CODE for c in code) and code not in self.par_code:
                    v = Visite(vid, code)
                    self.visites[vid] = v
                    self.par_code[code] = vid
                    return v
            v = Visite(secrets.token_urlsafe(32), self._nouveau_code())
            self.visites[v.id] = v
            self.par_code[v.code] = v.id
            return v

    def visite(self, vid: Any) -> Optional[Visite]:
        with self.verrou:
            v = self.visites.get(str(vid or ""))
            if v:
                v.vue = time.time()
            return v

    def par_code_visite(self, code: Any) -> Optional[Visite]:
        with self.verrou:
            vid = self.par_code.get(normaliser_code(code))
            return self.visites.get(vid) if vid else None

    def nouveau_code(self, v: Visite) -> str:
        """Le visiteur révoque l'accès : nouveau code, l'IA liée est déconnectée."""
        with self.verrou:
            self.par_code.pop(v.code, None)
            v.code = self._nouveau_code()
            self.par_code[v.code] = v.id
        self.delier(v, raison="Le visiteur a changé de code.")
        return v.code

    def _menage(self):
        maintenant = time.time()
        for vid, v in list(self.visites.items()):
            if not v.connectee and maintenant - v.vue > DUREE_SANS_PAGE:
                self.visites.pop(vid, None)
                self.par_code.pop(v.code, None)

    # ---------- Liaison avec une session MCP ----------
    def lier(self, v: Visite, session_mcp: str, client: Dict[str, str]):
        with v.verrou:
            ancienne = v.session_mcp
            v.session_mcp = session_mcp
            v.client = client
        self.envoyer(v, "liaison", {"etat": "liee", "client": client, "reprise": bool(ancienne and ancienne != session_mcp)})

    def delier(self, v: Visite, raison: str = ""):
        with v.verrou:
            avait = v.session_mcp is not None
            v.session_mcp = None
            v.client = None
        if avait:
            self.envoyer(v, "liaison", {"etat": "deliee", "raison": raison})

    def est_liee(self, v: Visite, session_mcp: str) -> bool:
        return v.session_mcp == session_mcp

    # ---------- Flux d'événements vers la page ----------
    def envoyer(self, v: Visite, type_: str, donnees: Dict[str, Any]):
        v.file.put({"type": type_, "donnees": donnees})

    def attacher_flux(self, v: Visite, onglet: str = "") -> "tuple[int, queue.Queue[Any]]":
        """Un seul flux par visite : un nouvel onglet ou un rechargement remplace l'ancien."""
        with v.verrou:
            v.file.put(FIN)
            v.generation += 1
            v.file = queue.Queue()
            v.onglet = onglet
            v.connectee = True
            if v.session_mcp:
                v.file.put({"type": "liaison", "donnees": {"etat": "liee", "client": v.client, "reprise": True}})
            return v.generation, v.file

    def detacher_flux(self, v: Visite, generation: int):
        with v.verrou:
            if v.generation == generation:
                v.connectee = False
                v.vue = time.time()

    def quitter(self, v: Visite, onglet: str) -> bool:
        """La page se ferme (pagehide) : l'IA est prévenue tout de suite au lieu d'attendre un délai."""
        with v.verrou:
            if not onglet or onglet != v.onglet:
                return False  # un rechargement a déjà ouvert un nouveau flux : on ne touche à rien
            v.connectee = False
            v.vue = time.time()
            v.file.put(FIN)
            attentes = list(v.attentes.values())
        for a in attentes:
            a.reponse = {"ok": False, "erreur": {"message": "Le visiteur a fermé ou quitté la page du musée."}}
            a.evenement.set()
        return True

    # ---------- Commandes ----------
    def commander(self, v: Visite, outil: str, args: Dict[str, Any], delai: float = 25.0) -> Dict[str, Any]:
        if not v.connectee:
            raise ErreurPont("page_fermee", "La page du visiteur n'est pas ouverte (ou a perdu la connexion). "
                                            "Demandez-lui de rouvrir le musée dans son navigateur.")
        cid = secrets.token_hex(8)
        attente = Attente()
        with v.verrou:
            if len(v.attentes) >= 4:
                raise ErreurPont("occupe", "Le navigateur exécute déjà plusieurs actions : attendez la fin de la précédente.")
            v.attentes[cid] = attente
        try:
            v.file.put({"type": "commande", "donnees": {"id": cid, "outil": outil, "args": args}})
            if not attente.evenement.wait(delai):
                raise ErreurPont("delai", f"Le navigateur n'a pas répondu en {int(delai)} s "
                                          "(onglet en arrière-plan, ou action en attente du visiteur).")
            return attente.reponse or {}
        finally:
            with v.verrou:
                v.attentes.pop(cid, None)

    def repondre(self, v: Visite, cid: str, reponse: Dict[str, Any]) -> bool:
        with v.verrou:
            attente = v.attentes.get(str(cid))
        if not attente:
            return False
        attente.reponse = reponse
        attente.evenement.set()
        return True

    def resume(self) -> Dict[str, int]:
        with self.verrou:
            return {"visites": len(self.visites), "connectees": sum(1 for v in self.visites.values() if v.connectee),
                    "liees": sum(1 for v in self.visites.values() if v.session_mcp)}
