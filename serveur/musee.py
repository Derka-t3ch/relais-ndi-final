"""
RELAIS — le musée vu par le serveur.

Lit les mêmes fichiers que le site (data/musee.json et data/oeuvres.json) :
une œuvre corrigée dans le JSON l'est aussi pour l'IA, sans rien recopier.
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path
from typing import Any, Dict, List, Optional

RACINE = Path(__file__).resolve().parent.parent

# Lieux qui ne sont pas des salles (mêmes identifiants que js/plan-musee.js)
LIEUX_COMMUNS = {
    "parvis": "Le Parvis, devant l'entrée du musée",
    "hall": "Le Hall d'accueil",
    "nef": "La Nef du Temps, dont le sol porte la frise 2006 → 2046",
    "socle": "Le socle du témoin, au centre de l'Agora",
}

# Adjacences : les portes de js/plan-musee.js (PORTES)
PORTES = [
    ("parvis", "hall"), ("hall", "nef"), ("hall", "vivant"), ("vivant", "cosmos"),
    ("nef", "cosmos"), ("cosmos", "planete"), ("planete", "nef"), ("nef", "savoirs"),
    ("savoirs", "dignite"), ("nef", "dignite"), ("dignite", "ensemble"),
    ("ensemble", "hall"), ("nef", "agora"),
]
PARCOURS = ["hall", "vivant", "cosmos", "planete", "savoirs", "dignite", "ensemble", "nef", "agora"]

MOTS_VIDES = set("""
a au aux avec ce ces dans de des du en et est il elle je l la le les leur lui ma me mes mon ne nous on ou par
pas pour qu que qui quoi sa se ses son sur ta te tes ton tu un une vos votre vous y d s c n j m t quel quelle
quels quelles comment pourquoi the of and to in moi montre trouve cherche oeuvre oeuvres sujet parle parlent
""".split())

# Quelques rapprochements pour les requêtes en langage naturel
SYNONYMES = {
    "espace": ["cosmos", "spatial", "lune", "galaxie", "telescope", "station", "orbite"],
    "sante": ["medecine", "vaccin", "soigner", "maladie", "traitement", "therapie"],
    "medecine": ["sante", "vaccin", "maladie", "traitement"],
    "ia": ["intelligence artificielle", "alphafold", "machine", "algorithme"],
    "intelligence": ["alphafold", "machine", "algorithme"],
    "climat": ["climat", "carbone", "ozone", "energie", "rechauffement"],
    "ecologie": ["climat", "biodiversite", "ocean", "planete", "energie"],
    "environnement": ["climat", "biodiversite", "ocean", "planete"],
    "droits": ["droit", "dignite", "convention", "egalite"],
    "ecole": ["education", "apprendre", "savoir", "lecture"],
    "education": ["ecole", "apprendre", "savoir"],
    "cooperation": ["ensemble", "entraide", "solidarite", "international"],
    "solidarite": ["ensemble", "entraide", "cooperation"],
    "handicap": ["handicapees", "aveugles", "accessibilite", "inclusion"],
}


def normaliser(texte: Any) -> str:
    """Minuscules, sans accents ni ponctuation : « L'Agora ! » → « l agora »."""
    t = unicodedata.normalize("NFD", str(texte or "")).lower()
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = t.replace("œ", "oe").replace("æ", "ae")
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def _racine(mot: str) -> str:
    return mot[:-1] if len(mot) > 4 and mot[-1] in "sx" else mot


class Musee:
    def __init__(self, racine: Path = RACINE):
        self.racine = Path(racine)
        with open(self.racine / "data" / "musee.json", encoding="utf-8") as f:
            self.meta = json.load(f)
        with open(self.racine / "data" / "oeuvres.json", encoding="utf-8") as f:
            brut = json.load(f)["oeuvres"]

        self.salles: List[Dict[str, Any]] = self.meta["salles"]
        self.salle_par_id = {s["id"]: s for s in self.salles}
        self.horizons = {h["id"]: h for h in self.meta["horizons"]}
        self.poles = {p["id"]: p for p in self.meta["poles"]}

        self.oeuvres: List[Dict[str, Any]] = []
        for i, o in enumerate(brut):
            o = dict(o)
            o["ordre"] = i
            o["horizon"] = 1 if o["annee"] <= 2026 else 2
            self.oeuvres.append(o)
        self.par_id = {o["id"]: o for o in self.oeuvres}
        for s in self.salles:
            for rang, o in enumerate(self.oeuvres_de(s["id"]), start=1):
                o["rang"] = rang

        self.lieux = ["parvis", "hall", "nef"] + [s["id"] for s in self.salles] + ["socle"]
        self.annee_min = min(o["annee"] for o in self.oeuvres)
        self.annee_max = max(o["annee"] for o in self.oeuvres)

        # Index de recherche (textes normalisés par champ, avec un poids)
        self._index = {}
        for o in self.oeuvres:
            s = self.salle_par_id[o["salle"]]
            self._index[o["id"]] = [
                (normaliser(o["titre"]), 6),
                (normaliser(o["transmission"]), 3),
                (normaliser(o["chapo"]), 2),
                (normaliser(s["nom"] + " " + s["sous"]), 2),
                (normaliser(o["pourquoi"] + " " + o["approfondir"] + " " + o.get("question", "")), 1),
                (normaliser(o["chiffre"]["valeur"] + " " + o["chiffre"]["legende"]), 1),
            ]

    # ---------- Accès ----------
    def oeuvres_de(self, salle_id: str) -> List[Dict[str, Any]]:
        return [o for o in self.oeuvres if o["salle"] == salle_id]

    def nom_lieu(self, lieu: str) -> str:
        if lieu in self.salle_par_id:
            s = self.salle_par_id[lieu]
            return f"Salle {s['numero']} · {s['nom']}"
        return {"parvis": "Le Parvis", "hall": "Le Hall", "nef": "La Nef du Temps",
                "socle": "Le socle du témoin (Agora)", "carrefour": "Le nord de la Nef"}.get(lieu, lieu)

    def trouver_salle(self, texte: Any) -> Optional[str]:
        n = normaliser(texte)
        if not n:
            return None
        n = re.sub(r"^(la |le |les |l )?(salle )?(n |numero )?", "", n).strip()
        for s in self.salles:
            if n in (s["id"], normaliser(s["nom"]), normaliser(s["nom"]).split(" ", 1)[-1], str(s["numero"])):
                return s["id"]
        for s in self.salles:
            if n and (n in normaliser(s["nom"] + " " + s["sous"]) or s["id"] in n):
                return s["id"]
        return None

    def trouver_lieu(self, texte: Any) -> Optional[str]:
        n = normaliser(texte)
        if n in self.lieux:
            return n
        n = re.sub(r"^(a |au |vers |dans )?(la |le |les |l )?", "", n).strip()
        if n in self.lieux:
            return n
        alias = {
            "entree": "parvis", "dehors": "parvis", "exterieur": "parvis", "accueil": "hall",
            "nef du temps": "nef", "frise": "nef", "la nef": "nef", "le hall": "hall", "le parvis": "parvis",
            "socle du temoin": "socle", "le socle": "socle", "temoin": "socle", "centre de l agora": "socle",
        }
        if n in alias:
            return alias[n]
        return self.trouver_salle(texte)

    def trouver_oeuvre(self, texte: Any) -> Dict[str, Any]:
        """Renvoie {"id": ...} si une seule œuvre correspond, sinon {"candidats": [...]}."""
        brut = str(texte or "").strip()
        if brut in self.par_id:
            return {"id": brut}
        n = normaliser(brut)
        if n.replace(" ", "-") in self.par_id:
            return {"id": n.replace(" ", "-")}
        exacts = [o["id"] for o in self.oeuvres if normaliser(o["titre"]) == n]
        if len(exacts) == 1:
            return {"id": exacts[0]}
        contient = [o["id"] for o in self.oeuvres if n and n in normaliser(o["titre"])]
        if len(contient) == 1:
            return {"id": contient[0]}
        res = self.rechercher(brut, limite=5)
        if res and (len(res) == 1 or res[0]["_score"] >= 2 * res[1]["_score"]):
            return {"id": res[0]["id"]}
        return {"candidats": [{"id": r["id"], "titre": r["titre"]} for r in res]}

    # ---------- Recherche ----------
    def rechercher(self, requete: str = "", salle: Optional[str] = None, horizon: Optional[int] = None,
                   annee_min: Optional[int] = None, annee_max: Optional[int] = None,
                   pieces_maitresses: bool = False, limite: int = 10) -> List[Dict[str, Any]]:
        mots = [_racine(m) for m in normaliser(requete).split() if m not in MOTS_VIDES]
        groupes = []
        for m in mots:
            g = [m] + [normaliser(x) for x in SYNONYMES.get(m, [])]
            groupes.append(g)
        resultats = []
        for o in self.oeuvres:
            if salle and o["salle"] != salle:
                continue
            if horizon and o["horizon"] != horizon:
                continue
            if annee_min is not None and o["annee"] < annee_min:
                continue
            if annee_max is not None and o["annee"] > annee_max:
                continue
            if pieces_maitresses and not o.get("cle"):
                continue
            score = 0.0
            for g in groupes:
                meilleur = 0.0
                for i, m in enumerate(g):
                    poids_terme = 1.0 if i == 0 else 0.5
                    if m.isdigit() and int(m) == o["annee"]:
                        meilleur = max(meilleur, 8.0)
                        continue
                    for champ, poids in self._index[o["id"]]:
                        if len(m) >= 3 and m in champ:
                            meilleur = max(meilleur, poids * poids_terme)
                score += meilleur
            if groupes and score == 0:
                continue
            r = self.resume(o)
            r["_score"] = round(score, 2)
            resultats.append(r)
        if groupes:
            resultats.sort(key=lambda r: (-r["_score"], self.par_id[r["id"]]["ordre"]))
        return resultats[: max(1, min(int(limite), len(self.oeuvres)))]

    # ---------- Fiches ----------
    def resume(self, o: Dict[str, Any]) -> Dict[str, Any]:
        s = self.salle_par_id[o["salle"]]
        return {
            "id": o["id"],
            "titre": o["titre"],
            "annee": o["annee"],
            "salle": o["salle"],
            "salle_nom": s["nom"],
            "horizon": self.horizons[o["horizon"]]["nom"],
            "piece_maitresse": bool(o.get("cle")),
            "savoir_transmis": o["transmission"],
        }

    def fiche_oeuvre(self, oid: str, base_url: str = "") -> Dict[str, Any]:
        o = self.par_id[oid]
        s = self.salle_par_id[o["salle"]]
        fiche = {
            "id": o["id"],
            "titre": o["titre"],
            "annee": o["annee"],
            "salle": {"id": s["id"], "nom": s["nom"], "numero": s["numero"]},
            "numero_dans_la_salle": f"{o['rang']}/{len(self.oeuvres_de(s['id']))}",
            "horizon": f"{self.horizons[o['horizon']]['nom']} ({self.horizons[o['horizon']]['periode']})",
            "piece_maitresse": bool(o.get("cle")),
            "accroche": o["chapo"],
            "chiffre_cle": f"{o['chiffre']['valeur']} : {o['chiffre']['legende']}",
            "pourquoi_c_est_une_reussite": o["pourquoi"],
            "savoir_transmis": o["transmission"],
            "pour_aller_plus_loin": o["approfondir"],
            "sculpture": o.get("alt", ""),
            "sources": [{"titre": x["label"], "url": x["url"]} for x in o.get("sources", [])],
            "echos": [{"id": e, "titre": self.par_id[e]["titre"], "annee": self.par_id[e]["annee"]}
                      for e in o.get("echos", []) if e in self.par_id],
        }
        if o.get("question"):
            fiche["question_posee"] = o["question"]
        if base_url:
            fiche["lien"] = f"{base_url}/#/salle/{s['id']}/{o['id']}"
        return fiche

    def fiche_salle(self, sid: str, base_url: str = "") -> Dict[str, Any]:
        s = self.salle_par_id[sid]
        q = s["quiz"]
        quiz: Dict[str, Any] = {"question": q["question"]}
        if q.get("ouverte"):
            quiz["type"] = "question ouverte : pas de bonne réponse, le visiteur écrit librement (280 caractères)"
        else:
            quiz["type"] = "QCM : une seule bonne réponse, que le musée ne révèle pas"
            quiz["choix"] = {lettre: texte for lettre, texte in zip("ABC", q["choix"])}
        voisines = sorted({b if a == sid else a for a, b in PORTES if sid in (a, b)})
        fiche = {
            "id": s["id"],
            "nom": s["nom"],
            "numero": s["numero"],
            "pole": self.poles[s["pole"]]["nom"],
            "theme": s["sous"],
            "question_de_la_salle": s["question"],
            "introduction": s["intro"],
            "mot_du_voyageur": s["guide"],
            "pupitre": quiz,
            "oeuvres": [{"id": o["id"], "titre": o["titre"], "annee": o["annee"], "piece_maitresse": bool(o.get("cle"))}
                        for o in self.oeuvres_de(sid)],
            "lieux_voisins": [{"id": v, "nom": self.nom_lieu(v)} for v in voisines],
        }
        if base_url:
            fiche["lien"] = f"{base_url}/#/salle/{sid}"
        return fiche

    def plan(self) -> Dict[str, Any]:
        poles = []
        for pid, p in self.poles.items():
            poles.append({
                "pole": p["nom"],
                "description": p["desc"],
                "salles": [{"id": s["id"], "numero": s["numero"], "nom": s["nom"], "theme": s["sous"],
                            "question": s["question"], "nb_oeuvres": len(self.oeuvres_de(s["id"]))}
                           for s in self.salles if s["pole"] == pid],
            })
        return {
            "musee": self.meta["identite"]["titre"],
            "recit": " ".join(self.meta["identite"]["accueil"]),
            "devise": self.meta["identite"]["devise"],
            "lieux": [{"id": k, "description": v} for k, v in LIEUX_COMMUNS.items()],
            "poles": poles,
            "portes": [f"{a} ↔ {b}" for a, b in PORTES],
            "parcours_conseille": PARCOURS,
            "disposition": ("Le Parvis mène au Hall. À l'ouest, l'aile Sciences : Vivant → Cosmos → Planète. "
                            "À l'est, l'aile Humain : Savoirs → Dignité → Ensemble. Au centre, la Nef du Temps "
                            "(frise 2006 → 2046 au sol, un pas par année, seuil 2026 | 2027), qui mène à l'Agora, "
                            "rotonde de philosophie avec le socle du témoin en son centre."),
            "horizons": [{"nom": h["nom"], "periode": h["periode"], "sous_titre": h["sous"]} for h in self.horizons.values()],
            "regles_du_jeu": [
                "Chaque œuvre est en plâtre tant que son savoir n'est pas reçu ; « Recevoir ce savoir » la fait passer en bronze.",
                "Chaque salle a un pupitre : la bonne réponse à la question du Voyageur scelle la salle.",
                "Sept pièces maîtresses (une par salle), des échos entre œuvres, des rangs et dix jalons.",
                "À la fin, le visiteur grave sa transmission sur le socle de l'Agora : trois savoirs et un message pour 2046.",
            ],
            "rangs": [{"a_partir_de": r["n"], "nom": r["nom"]} for r in self.meta["rangs"]],
            "jalons": [{"id": j["id"], "nom": j["nom"], "condition": j["desc"]} for j in self.meta["jalons"]],
            "nb_oeuvres": len(self.oeuvres),
        }

    def rang(self, n: int) -> Dict[str, Any]:
        actuel, suivant = self.meta["rangs"][0], None
        for r in self.meta["rangs"]:
            if n >= r["n"]:
                actuel = r
            else:
                suivant = r
                break
        return {"actuel": actuel["nom"], "suivant": suivant["nom"] if suivant else None,
                "manque_pour_suivant": (suivant["n"] - n) if suivant else 0}

    def annee(self, annee: int) -> Dict[str, Any]:
        """Ce que la frise de la Nef montre pour une année donnée."""
        cette_annee = [self.resume(o) for o in self.oeuvres if o["annee"] == annee]
        avant = [o for o in self.oeuvres if o["annee"] < annee]
        apres = [o for o in self.oeuvres if o["annee"] > annee]
        res: Dict[str, Any] = {"annee": annee, "sur_la_frise": cette_annee}
        if not cette_annee:
            if avant:
                a = max(avant, key=lambda o: o["annee"])
                res["juste_avant"] = {"id": a["id"], "titre": a["titre"], "annee": a["annee"]}
            if apres:
                b = min(apres, key=lambda o: o["annee"])
                res["juste_apres"] = {"id": b["id"], "titre": b["titre"], "annee": b["annee"]}
        res["horizon"] = self.horizons[1 if annee <= 2026 else 2]["nom"] if self.annee_min <= annee <= self.annee_max else None
        return res

    # ---------- Textes pour les ressources MCP ----------
    def markdown_oeuvre(self, oid: str) -> str:
        f = self.fiche_oeuvre(oid)
        l = [f"# {f['titre']} ({f['annee']})", "",
             f"*Salle {f['salle']['numero']} · {f['salle']['nom']} · {f['horizon']}*"
             + (" · **Pièce maîtresse**" if f["piece_maitresse"] else ""), "",
             f["accroche"], "", f"**{f['chiffre_cle']}**", "",
             "## Pourquoi c'est une réussite", f["pourquoi_c_est_une_reussite"], "",
             "## Ce que le Voyageur transmet", f["savoir_transmis"], "",
             "## Pour aller plus loin", f["pour_aller_plus_loin"], ""]
        if f.get("question_posee"):
            l += ["## La question posée", f["question_posee"], ""]
        l += ["## Sources"] + [f"- [{s['titre']}]({s['url']})" for s in f["sources"]]
        if f["echos"]:
            l += ["", "## Échos dans le musée"] + [f"- {e['annee']} · {e['titre']} (`{e['id']}`)" for e in f["echos"]]
        return "\n".join(l)

    def markdown_salle(self, sid: str) -> str:
        f = self.fiche_salle(sid)
        l = [f"# Salle {f['numero']} · {f['nom']}", "", f"*Pôle {f['pole']} · {f['theme']}*", "",
             f"> {f['question_de_la_salle']}", "", f["introduction"], "",
             f"**Le Voyageur :** {f['mot_du_voyageur']}", "", "## Œuvres"]
        l += [f"- {o['annee']} · {o['titre']} (`{o['id']}`)" + (" · pièce maîtresse" if o["piece_maitresse"] else "")
              for o in f["oeuvres"]]
        l += ["", "## Pupitre", f["pupitre"]["question"]]
        for k, v in (f["pupitre"].get("choix") or {}).items():
            l.append(f"- {k}. {v}")
        return "\n".join(l)

    def markdown_plan(self) -> str:
        p = self.plan()
        l = [f"# {p['musee']}", "", p["recit"], "", "## Disposition", p["disposition"], ""]
        for pole in p["poles"]:
            l.append(f"## Pôle {pole['pole']}")
            l += [f"- Salle {s['numero']} · {s['nom']} (`{s['id']}`) : {s['question']}" for s in pole["salles"]]
            l.append("")
        l += ["## Règles du jeu"] + [f"- {r}" for r in p["regles_du_jeu"]]
        return "\n".join(l)
