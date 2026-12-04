# Images des œuvres

Chaque œuvre peut montrer une vraie image de référence : une photo, un schéma, une archive. Elle apparaît à deux endroits :

- sur la stèle de l'œuvre, dans la salle en 3D ;
- en tête du cartel, en 3D comme en mode texte.

Tant qu'une image manque, le musée affiche à sa place une planche dessinée (un motif tracé par le code). Rien ne casse si le dossier est vide.

## Ajouter une image en 3 étapes

1. **Trouver une image libre de droits.** Chaque œuvre a un champ `visuel.recherche` dans `data/oeuvres.json` qui dit quoi chercher et où (Wikimedia Commons, agences spatiales, organisations internationales). Vérifiez la licence : domaine public, CC0, CC BY ou CC BY-SA.
2. **Préparer le fichier**, puis le déposer ici sous le nom `<id>.webp`, par exemple `crispr.webp`. L'`id` est celui de l'œuvre dans `data/oeuvres.json`.
3. **Déclarer l'image** dans `data/oeuvres.json`, dans le bloc `visuel` de l'œuvre :

   ```json
   "visuel": {
     "fichier": "assets/visuels/crispr.webp",
     "disponible": true,
     "legende": "Le complexe Cas9 et son ARN guide fixés sur la double hélice d'ADN.",
     "recherche": "Modèle moléculaire de Cas9 (structure PDB 4OO8) ; Wikimedia Commons, vérifier la licence",
     "credit": "Auteur, licence CC BY 4.0, via Wikimedia Commons",
     "motif": "helice"
   }
   ```

   Passez `disponible` à `true` et remplissez `credit`, qui s'affiche sous l'image. Laissez `motif` en place : il sert de secours si l'image ne charge pas.

Rechargez la page : l'image remplace la planche sur la stèle et dans le cartel.

## Format conseillé

| | Valeur |
|---|---|
| Format | WebP (JPEG accepté : changez alors l'extension dans `fichier`) |
| Proportions | 4:3, en paysage |
| Taille | 1280 × 960 px |
| Poids | 200 Ko au plus, soit environ 8 Mo pour les 41 images |
| Cadrage | sujet centré. Le cartel affiche l'image en 4:3 ; la stèle la recadre très légèrement en haut et en bas |

Pour convertir une image avec l'outil `cwebp` :

```bash
cwebp -q 78 -resize 1280 960 source.jpg -o crispr.webp
```

## Crédits et licences

- Une image sous CC BY ou CC BY-SA doit citer l'auteur et la licence : c'est le rôle du champ `credit`.
- Les images des agences publiques (NASA, ESA, ESO) sont souvent réutilisables, avec leurs conditions propres ; lisez la page de chaque image.
- N'utilisez pas d'images de presse ou de banques d'images sans licence explicite.
- Le texte alternatif de l'image reprend la description de l'œuvre (champ `alt`), ou à défaut sa légende.
