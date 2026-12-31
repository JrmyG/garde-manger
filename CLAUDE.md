# Garde-manger
PWA de courses et de garde-manger. Périmètre et règles métier : `docs/specs.md`. Avancement : `STATUS.md`.
Plan technique et étapes : `docs/plan.md`.
Stack : Vue + TypeScript, Vite, Vitest, IndexedDB (`idb`), GitHub Pages.

## Commandes
- `npm run dev` : développement, http://localhost:5173/garde-manger/
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` : à lancer avant de dire qu'une tâche est finie
- `npm run preview` : version construite, http://localhost:4173/garde-manger/ (faire `build` avant)

## Tester sur Android
1. Activer le débogage USB sur le téléphone, le brancher, accepter la demande.
2. Dans Chrome sur le PC : `chrome://inspect/#devices`, « Port forwarding », `4173` vers `localhost:4173`.
3. Sur le téléphone : `http://localhost:4173/garde-manger/`.

L'adresse Wi-Fi du PC ne suffit pas : hors `localhost` et HTTPS, le navigateur bloque service worker et `crypto.randomUUID()`.

## Mise en ligne
- Une PR de `develop` vers `main`, fusionnée par « merge commit » (jamais « squash »), met l'app en ligne après le job `check`.
- Changer `version` dans `package.json` à chaque mise en ligne : elle s'affiche dans Réglages.
- `scripts/build-sw.mjs` écrit `dist/sw.js` après le build. Sur `preview`, une nouvelle version s'applique avec le bandeau « Recharger ».
- Icônes PNG : captures de `public/icons/icon.svg` par Chrome sans interface, à refaire si le SVG change.

## Pièges
- Arrêter `dev` et `preview` avant `npm ci` : Windows verrouille leurs fichiers (`EPERM`).
- TypeScript reste en 6.0.x : le serveur de langage installé ne reconnaît pas la 7.
- Routes en `#/...` : GitHub Pages renverrait une 404 au rechargement d'une autre adresse.
- Toutes les apps GitHub Pages du compte partagent le même domaine, donc IndexedDB et les caches : préfixer les noms par `garde-manger`.
- Ne jamais donner un objet `reactive` à IndexedDB (`DataCloneError`) : `shallowRef` et objets simples.
- Schéma de base publié : ne plus modifier son bloc dans `src/data/db.ts`, en ajouter un et le tester depuis l'ancienne version.
- Le jour courant se construit en heure locale : `toISOString()` donne le jour UTC.
- Dépôt public : aucune sauvegarde réelle ni donnée personnelle.
- Tailles en `rem` dans `src/style.css` : le réglage « Taille du texte » agrandit la racine. Vérifier chaque écran en « Très grand » à 375 px.
- Nouveau champ enregistré : l'ajouter aussi à `parseBackup` (`src/domain/backup.ts`), sinon l'import le perd. Les anciennes sauvegardes doivent rester lisibles.
- Carnet (`src/domain/cookbook.ts`) : ne jamais renommer un identifiant publié, les repas et sauvegardes le gardent.
- Tout ingrédient du carnet a sa fiche dans `src/domain/ingredients.ts` : les allergènes en sont déduits, un oubli serait dangereux.
- Essais automatiques : Chrome avec un profil temporaire (`--user-data-dir`). Le navigateur intégré de Claude contient les essais de Jérémy, ne pas y toucher.
- `defineModel` : après une affectation, la valeur lue reste l'ancienne jusqu'à la mise à jour du parent. Passer par une variable locale.
- Message d'erreur : il dit toujours quoi faire. Cas techniques dans `errorMessage` (`src/domain/errors.ts`).
