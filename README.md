# 📄 CV Commercial Pro — Générateur de CV ATS intelligent

Application web **100% front-end** (aucun backend, aucune donnée envoyée) qui :

1. **Importe** un CV existant (PDF via `pdf.js`, ou texte collé)
2. **Analyse** une offre d'emploi commerciale et détecte la **famille de poste**
3. **Réadapte** le CV : score de correspondance ATS, mots-clés manquants, suggestions de chiffrage et reformulations
4. **Exporte** un PDF propre, **ATS-compliant**, au format de votre choix

Vos données restent dans votre navigateur. Aucune clé, aucun compte requis.

---

## ✨ Fonctionnalités

| Étape | Détail |
|-------|--------|
| **1 · Import** | Drag & drop PDF (parsing texte via pdf.js) ou collage texte |
| **2 · Poste visé** | Autocomplétion parmi 12 familles de postes commerciaux + collage de l'offre |
| **3 · Analyse** | Score de correspondance %, mots-clés ATS manquants (cliquables), KPI détectés (cases à cocher), conseils de chiffrage, templates de reformulation par famille, éditeur visuel live |
| **4 · Export** | 3 formats, couleur d'accent personnalisable, photo optionnelle, aperçu live A4, export PDF + impression |

### 12 familles de postes reconnues
Chef des Ventes · Sales Manager · Business Developer · Key Account Manager · Chef de Secteur · Directeur Commercial · Formateur Commercial · Account Executive · Channel Manager · Customer Success Manager · Pre-Sales/Ingénieur Commercial · Team Leader Force de Vente.

Chaque famille embarque ses **mots-clés ATS**, **compétences à valoriser**, **verbes d'action** et **templates de bullets chiffrés** (voir `templates.js`).

### 3 formats de CV
- **A — Double Colonne Premium** : colonne latérale colorée (contact, compétences à barres, langues, outils, certifications) + colonne principale (profil, expériences, formations). Photo optionnelle.
- **B — ATS Pure List** : une seule colonne, sections RH standardisées en MAJUSCULES, zéro image/tableau, 100% robot-friendly.
- **C — Blocs Modulaires** : cartes avec ombres légères, bandeau « Chiffres clés » en haut, responsive natif.

### Règles ATS appliquées
Polices Arial/Helvetica/Calibri · marges 15 mm (haut/bas) / 12 mm (gauche/droite) · interligne 1.4 · dates `MM/AAAA` · titres de section RH standard · bullets avec verbe d'action + chiffres · format A4 sans débordement (indicateur de pages en temps réel).

### 🤖 IA optionnelle
L'app fonctionne **entièrement sans API**. Pour des reformulations enrichies, vous pouvez coller une clé OpenAI (étape 3, section repliable) — la clé n'est **jamais stockée ni transmise** ailleurs qu'à l'API OpenAI.

---

## 🚀 Lancement local

Aucune installation, aucun build. Comme l'app charge des fichiers (`templates.js`, `app.js`) et lit des PDF, servez-la via un petit serveur local (les navigateurs bloquent certains accès en `file://`) :

```bash
# Option 1 — Python
python3 -m http.server 8080
# puis ouvrez http://localhost:8080

# Option 2 — Node (serveur inclus, zéro dépendance)
node server.js          # puis http://localhost:8080
# ou : npx serve .

# Option 3 — VS Code : extension "Live Server"
```

Un simple double-clic sur `index.html` fonctionne aussi dans la plupart des cas (le parsing PDF peut nécessiter le serveur local selon le navigateur).

---

## 🌐 Déploiement sur GitHub Pages

```bash
git init
git add .
git commit -m "CV Commercial Pro"
git branch -M main
git remote add origin https://github.com/<votre-compte>/<votre-repo>.git
git push -u origin main
```

Puis sur GitHub : **Settings → Pages → Source : `main` / `/root` → Save**.
L'app sera disponible sur `https://<votre-compte>.github.io/<votre-repo>/`.

> Tout est statique : Pages, Netlify (glisser-déposer du dossier), Vercel ou Cloudflare Pages fonctionnent à l'identique.

---

## 🗂 Structure du projet

```
.
├── index.html      # UI multi-étapes (wizard 4 étapes)
├── style.css       # Design responsive mobile-first + dark mode
├── app.js          # Parsing, extraction KPI, matching ATS, éditeur, export PDF
├── templates.js    # Dictionnaire métier : 12 familles de postes
└── README.md
```

### Dépendances (CDN, déjà incluses dans `index.html`)
- [pdf.js](https://mozilla.github.io/pdf.js/) — import & parsing PDF
- [pdfmake](http://pdfmake.org/) — export PDF (texte sélectionnable = ATS-friendly, contrôle A4/marges/sauts de page)

---

## 🔍 Comment fonctionne la « logique IA » sans API ?

Tout est en JavaScript pur (`app.js`) :

1. **Extraction** — regex sur le CV : KPIs (`%`, `€`, `k€`, `M€`, tailles d'équipe…), verbes d'action, compétences, sections.
2. **Matching** — tokenisation de l'offre (hors mots vides), pondération par les mots-clés de la famille détectée, comparaison au CV → **score %** + liste des mots-clés absents.
3. **Reformulation** — templates de bullets paramétrés par famille de poste.
4. **Conseil chiffres** — détection des bullets parlant d'équipe/CA/croissance **sans chiffre** → suggestion de quantification.

---

## ⚠️ Notes & limites

- Le **parsing automatique** d'un CV est heuristique : vérifiez/ajustez toujours le résultat dans l'éditeur (étape 3). Les CV très graphiques (multi-colonnes dans le PDF source) se parsent moins bien — le collage texte donne alors un meilleur résultat.
- L'export PDF utilise la police **Roboto** (embarquée par pdfmake) : une sans-serif propre, parfaitement lisible par les ATS (qui lisent le **texte**, pas le nom de la police). Le rendu reste sélectionnable et indexable.
- L'indicateur de pages (étape 4) est une **estimation** : utilisez « Aperçu impression » pour la mise en page finale.

---

## 📜 Licence

Libre d'utilisation et de modification. Aucune garantie.
