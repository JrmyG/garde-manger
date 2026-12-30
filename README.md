# Garde-manger

Application web pour gérer ses courses, son placard et ses repas depuis un téléphone, même sans réseau.

**Ouvrir l'app : https://jrmyg.github.io/garde-manger/**

## Ce qu'elle fait
- **Aujourd'hui** : le prochain repas, ce qui périme bientôt et ce qu'il manque.
- **Courses** : une liste par rayon, à cocher en magasin, puis à ranger dans le placard.
- **Repas** : un carnet de recettes intégré, tes propres recettes et un planning. Les recettes tiennent compte des aliments à éviter.
- **Placard** : les quantités et les dates de chaque produit.
- **Avec ou sans IA** : l'app peut préparer un message pour ChatGPT, Claude, Gemini ou une autre, puis lire sa réponse. Elle ne contacte jamais une IA elle-même.

> Les allergènes sont déduits des ingrédients. L'app ne remplace pas la lecture des étiquettes ni un avis médical.

## Installer sur Android
1. Ouvre l'adresse ci-dessus dans Chrome.
2. Menu ⋮, puis « Ajouter à l'écran d'accueil » et « Installer ».
3. L'app s'ouvre ensuite comme les autres, même en mode avion.

## Tes données
- Elles restent dans le navigateur de ton téléphone : pas de compte, pas de serveur, pas de statistiques.
- Deux navigateurs ou deux téléphones ont donc des données séparées.
- **Désinstaller l'app ou effacer les données du site peut tout supprimer.** Dans Réglages, « Sauvegarder mes données » crée un fichier à garder ailleurs, par exemple dans Drive.
- Pour les retrouver : Réglages, « Plus de détails », « Récupérer une sauvegarde ».
- Le fichier de sauvegarde n'est pas chiffré, et contient ton profil et tes aliments à éviter.

## Développement
Vue, TypeScript, Vite, Vitest et IndexedDB (`idb`). Il faut Node 26 ou plus récent.

```sh
npm ci
npm run dev        # http://localhost:5173/garde-manger/
npm run typecheck
npm test
npm run build
npm run preview    # version construite, http://localhost:4173/garde-manger/
```

| Dossier | Contenu |
|---|---|
| `src/domain/` | Règles métier, sans Vue ni stockage |
| `src/data/` | Base IndexedDB et ses migrations |
| `src/composables/` | État partagé et actions |
| `src/views/`, `src/components/` | Écrans et composants |
| `docs/` | [Périmètre et règles](docs/specs.md), [plan technique](docs/plan.md), [utilisateurs visés](docs/personas.md) |

`main` est mise en ligne sur GitHub Pages après les tests. Le travail se fait sur `develop`.
