# Local AI — ton IA sur ton PC, sans compte

Une interface de chat **propre, rapide et 100 % locale** qui discute avec [Ollama](https://ollama.com).
Aucun compte, aucune clé API, aucune donnée envoyée sur Internet : le modèle tourne sur ta machine.
Aucune dépendance, aucun build : du HTML, du CSS et du JavaScript lisible.

---

## 1. Ce que ça fait

- **Chat en streaming** (les mots arrivent au fur et à mesure, comme ChatGPT)
- **Bouton stop** pour interrompre une génération
- **Rendu Markdown** propre : titres, listes, tableaux, blocs de code avec bouton *Copier*
- **Historique sauvegardé** dans ton navigateur (recherche, suppression)
- **Sélecteur de modèle** : tous les modèles installés dans Ollama apparaissent, les plus gros en premier
- **Réglages** : consigne système (personnalité), créativité, adresse d'Ollama
- **Mobile** : la barre latérale se replie

Ouvre `index.html`… mais **pas par double-clic** (voir plus bas).

---

## 2. Installer Ollama (5 minutes)

1. Va sur **https://ollama.com/download** et installe la version pour Windows / macOS / Linux.
2. Lance Ollama une fois (il reste ensuite en tâche de fond).
3. Ouvre un terminal et télécharge un modèle :

```bash
ollama pull qwen3:8b
```

Vérifie ce que tu as installé :

```bash
ollama list
```

---

## 3. Quel modèle choisir ? (le plus puissant que ton PC supporte)

Les noms évoluent vite — **le tableau ci-dessous reflète les recommandations de fin 2026**.
Le vrai critère, c'est la mémoire : plus tu as de RAM (ou de VRAM disque), plus tu peux viser gros.

| Ta mémoire (RAM / VRAM) | Modèle conseillé | Commande | Taille |
|---|---|---|---|
| 8 Go | Qwen3.5 4B | `ollama pull qwen3.5:4b` | ~4 Go |
| 16 Go | Qwen3.5 9B / Gemma 4 12B | `ollama pull qwen3.5:9b` | ~7-8 Go |
| 16 Go (raisonnement) | gpt-oss 20B | `ollama pull gpt-oss:20b` | ~14 Go |
| 24 Go | Qwen3.8 27B *(le plus complet)* | `ollama pull qwen3.8:27b` | ~18 Go |
| 24 Go (rapide) | Gemma 4 26B ou Qwen3.6 35B | `ollama pull gemma4:26b` | ~19 Go |
| 32 Go | Qwen3.6 35B (MoE, très rapide) | `ollama pull qwen3.6:35b` | ~23 Go |
| 64 Go+ | gpt-oss 120B | `ollama pull gpt-oss:120b` | ~65 Go |
| Code (24 Go) | Qwen3 Coder 30B | `ollama pull qwen3-coder:30b` | ~19 Go |

**À savoir, sans langue de bois :** un modèle local, même le plus gros, reste en dessous de Claude Opus ou GPT-5.
La vraie puissance des géants vient de modèles qui demandent des dizaines de GPU. Ici, tu gagnes en **confidentialité, en gratuité et en absence de limites** — pas en QI brut.

Si un modèle ne rentre pas dans ta carte graphique, Ollama le répartit entre le GPU et la RAM : ça marche, juste plus lentement.

---

## 4. Lancer l'interface

### Windows
Double-clique sur **`Lancer-Windows.bat`**. C'est tout : rien à installer.

Le lanceur utilise **Windows PowerShell**, présent sur tous les Windows 10 et 11. Aucun droit administrateur demandé, aucune dépendance, aucun compte. Une petite fenêtre noire s'ouvre (c'est normal, elle fait tourner l'interface) et ton navigateur s'ouvre tout seul.

> Si Windows affiche un avertissement bleu « Windows a protégé votre PC » au premier lancement : clique sur **Informations complémentaires** puis **Exécuter quand même**. C'est le réflexe habituel de Windows pour tout fichier téléchargé depuis Internet.

### macOS / Linux
```bash
chmod +x lancer-mac-linux.sh
./lancer-mac-linux.sh
```

Le navigateur s'ouvre sur **http://127.0.0.1:3000**. Garde la fenêtre ouverte pendant l'utilisation ; ferme-la pour arrêter.
Si le port 3000 est déjà pris, le lanceur choisit automatiquement le suivant (3001, 3002…) et ouvre la bonne adresse.

### Pourquoi un mini-serveur ?
Si tu ouvres `index.html` par double-clic, l'adresse de la page devient `file://` : pour des raisons de sécurité, le navigateur refuse alors toute connexion vers Ollama. Passer par `http://127.0.0.1:3000` règle ça définitivement — c'est la seule raison.

---

## 5. Dépannage

| Problème | Solution |
|---|---|
| « Ollama hors ligne » | Lance Ollama (`ollama serve` dans un terminal, ou `ollama --version`). Vérifie avec `curl http://localhost:11434/api/tags` |
| « Aucun modèle installé » | `ollama pull qwen3:8b` puis clique sur ⟳ dans l'interface |
| Le modèle répond très lentement | Il est trop gros pour ta carte graphique. Prends une taille en dessous dans le tableau |
| Erreur de connexion alors qu'Ollama tourne | Tu as sûrement ouvert `index.html` directement. Passe par le lanceur |
| La fenêtre noire se ferme aussitôt | Lis le message affiché (souvent : `serveur.ps1` manquant, ou tous les ports occupés) |
| Rien ne s'ouvre dans le navigateur | Ouvre l'adresse affichée dans la fenêtre noire, à la main |
| Ollama sur un autre port | Réglages ⚙ → « Adresse d'Ollama » |

---

## 6. Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | La page (structure de l'interface) |
| `styles.css` | Toute l'apparence : thème sombre, messages, code, mobile |
| `markdown.js` | Le rendu Markdown maison (titres, listes, tableaux, code) |
| `app.js` | État, sauvegarde de l'historique et rendu de l'interface |
| `chat.js` | Connexion à Ollama, streaming, bouton stop, réglages |
| `Lancer-Windows.bat` | Démarrage en un clic sur Windows (aucune installation) |
| `serveur.ps1` | Le mini-serveur local utilisé par le lanceur Windows (PowerShell, fourni avec Windows) |
| `lancer-mac-linux.sh` | Démarrage sur macOS / Linux |
| `README.md` | Ce guide |

---

## 7. Vie privée

Aucune requête ne quitte ton ordinateur. Pas de compte, pas de télémétrie, pas d'analytics.
L'historique est stocké uniquement dans le `localStorage` de ton navigateur (les 60 dernières conversations — vider les données du site le supprime).
