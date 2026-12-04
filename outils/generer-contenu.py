#!/usr/bin/env python3
"""Régénère docs/CONTENU-VALIDE.md à partir de data/*.json.

Usage (depuis le dossier du projet) :  python3 outils/generer-contenu.py
Les JSON restent la référence : on corrige les données, puis on relance ce script.
"""
import json
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
M = json.loads((RACINE / "data/musee.json").read_text(encoding="utf-8"))
O = json.loads((RACINE / "data/oeuvres.json").read_text(encoding="utf-8"))["oeuvres"]
PAR_ID = {o["id"]: o for o in O}
POLES = {p["id"]: p["nom"] for p in M["poles"]}


def horizon(annee):
    for h in M["horizons"]:
        if h["debut"] <= annee <= h["fin"]:
            return h
    return M["horizons"][-1]


def ligne(nom, valeur):
    return f"- **{nom}** : {valeur}" if valeur else ""


out = []
w = out.append
w("# Relais : le contenu validé")
w("")
w("Les 41 œuvres du musée, salle par salle, avec leurs sources et l'emplacement prévu pour chaque image.")
w("Ce document est produit à partir de `data/musee.json` et `data/oeuvres.json`, qui font foi :")
w("pour corriger un texte, modifiez le JSON puis relancez `python3 outils/generer-contenu.py`.")
w("")
w("## Méthode de vérification")
w("")
w("- Chaque œuvre cite au moins une source institutionnelle ou primaire : agence spatiale ou sanitaire, revue, texte officiel, organisation internationale.")
w("- Dates, chiffres et noms ont été recoupés avec ces sources. Le chiffre mis en avant sur chaque cartel figure dans la source citée.")
w("- Pour les années à venir, la source atteste le point d'appui du récit : programme engagé, calendrier officiel, traité adopté, essai en cours. Les calendriers bougent : relisez ces liens juste avant chaque présentation.")
w("- Les inventions de la collection Lépine de la V1, qu'on n'a pas pu vérifier, ne figurent plus dans le musée.")
w("")
w("## Les images : un emplacement par œuvre")
w("")
w("Chaque œuvre a un bloc `visuel`. Tant que `disponible` vaut `false`, le musée affiche une planche dessinée (le `motif`), sur les stèles 3D comme dans le cartel.")
w("Pour mettre une vraie image, suivez [assets/visuels/LISEZMOI.md](../assets/visuels/LISEZMOI.md). Le champ `recherche` indique où trouver une image libre de droits, `credit` reçoit la mention obligatoire.")
w("")
w("## Sommaire")
w("")
for s in M["salles"]:
    n = sum(1 for o in O if o["salle"] == s["id"])
    w(f"- [Salle {s['numero']} · {s['nom']}](#salle-{s['numero']}) ({POLES[s['pole']]}, {n} œuvres) : *{s['question']}*")
w("")

for s in M["salles"]:
    w(f'<a id="salle-{s["numero"]}"></a>')
    w("")
    w(f"## Salle {s['numero']} · {s['nom']}")
    w("")
    w(f"Pôle {POLES[s['pole']]} · {s.get('sous', '')}".rstrip(" ·"))
    w("")
    w(f"> {s['question']}")
    w("")
    w(s.get("intro", ""))
    w("")
    oeuvres = sorted((o for o in O if o["salle"] == s["id"]), key=lambda o: o["annee"])
    w("| Année | Œuvre | Horizon | Pièce maîtresse | Image |")
    w("|---|---|---|---|---|")
    for o in oeuvres:
        h = horizon(o["annee"])
        w(f"| {o['annee']} | {o['titre']} | {h['nom']} | {'oui' if o.get('cle') else ''} | {'prête' if o['visuel'].get('disponible') else 'à fournir'} |")
    w("")
    q = s.get("quiz")
    if q:
        w("**Question du pupitre** (sceau de la salle)")
        w("")
        if q.get("choix"):
            w(f"{q['question']}")
            w("")
            for i, c in enumerate(q["choix"]):
                w(f"- {'ABC'[i]}. {c}{' **(bonne réponse)**' if i == q.get('bonne') else ''}")
            if q.get("indice") in PAR_ID:
                w("")
                w(f"Indice : le cartel « {PAR_ID[q['indice']]['titre']} ».")
        else:
            w(f"{q['question']} (réponse libre, non notée)")
        w("")
    for o in oeuvres:
        h = horizon(o["annee"])
        w(f"### {o['annee']} · {o['titre']}")
        w("")
        w(f"`{o['id']}` · {h['nom']} ({h['periode']}){' · pièce maîtresse' if o.get('cle') else ''}")
        w("")
        w(o["chapo"])
        w("")
        lignes = [
            ligne("Chiffre", f"{o['chiffre']['valeur']} · {o['chiffre']['legende']}" if o.get("chiffre") else ""),
            ligne("Pourquoi c'est une réussite", o.get("pourquoi")),
            ligne("Le savoir transmis", o.get("transmission")),
            ligne("Pour aller plus loin", o.get("approfondir")),
            ligne("Question posée", o.get("question")),
            ligne("Sources", " ; ".join(f"[{x['label']}]({x['url']})" for x in o["sources"])),
            ligne("Échos", ", ".join(f"{PAR_ID[e]['titre']} ({PAR_ID[e]['annee']})" for e in o.get("echos", []) if e in PAR_ID)),
            ligne("Sculpture", f"{o['forme']}, {o['matiere']}. {o.get('alt', '')}"),
        ]
        out.extend(l for l in lignes if l)
        v = o["visuel"]
        w("")
        w("Emplacement d'image :")
        w("")
        w("```json")
        w(json.dumps({k: v[k] for k in ("fichier", "disponible", "legende", "recherche", "credit", "motif") if k in v}, ensure_ascii=False, indent=2))
        w("```")
        w("")

(RACINE / "docs").mkdir(exist_ok=True)
(RACINE / "docs/CONTENU-VALIDE.md").write_text("\n".join(out).replace("\n\n\n", "\n\n") + "\n", encoding="utf-8")
print(f"docs/CONTENU-VALIDE.md : {len(O)} œuvres, {sum(len(o['sources']) for o in O)} sources")
