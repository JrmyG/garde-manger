# Garde-manger v1 : plan technique

## Context

Gérer courses et garde-manger sur un téléphone Android, hors ligne, sans serveur. Le périmètre est validé (`docs/specs.md`), aucun code n'existe. Ce projet servira de modèle aux suivants : peu de dépendances, du code que tu peux relire en entier.

**Tes réponses du 2026-12-27**
- Quantité : nombre + unité (pièce, g, kg, ml, cl, L). Conversion entre g et kg, et entre ml, cl et L seulement.
- Plusieurs lots par produit, chacun avec sa date facultative.
- Rayon facultatif, en français, liste complétable, avec un rayon proposé selon le produit.
- Péremption : un jour seul, sans heure.
- Recettes : relier l'app à ta tâche Claude du jeudi. Pas de Claude intégré dans la v1.
- En magasin, c'est la liste de l'app qui sert. Todoist garde les repas du jour.

## 1. Modèle de données

```ts
type Unit = 'piece' | 'g' | 'kg' | 'ml' | 'cl' | 'l'
interface Aisle { id: string; name: string; position: number }             // name en français

interface Lot { id: string; quantity: number; expiresOn: string | null }   // 'AAAA-MM-JJ', jour seul

interface Product {
  id: string; name: string; unit: Unit; aisleId: string | null
  lowThreshold: number        // 0 = suggéré seulement une fois épuisé
  lots: Lot[]                 // vide = épuisé
}

interface ShoppingBase {
  id: string; quantity: number | null; checked: boolean
  price: number | null        // prix de la ligne entière, estimé, en euros
}
type ShoppingItem =
  | ShoppingBase & { kind: 'linked'; productId: string }
  | ShoppingBase & { kind: 'free'; name: string; unit: Unit; aisleId: string | null }
```

- **Rayons en base** : la liste de départ (Frais, Fruits et légumes, Viandes et poissons, Boulangerie, Épicerie, Surgelés, Boissons, Maison et hygiène) est créée avec la base. Tu en ajoutes depuis le sélecteur, et tu les renommes ou supprimes dans Réglages.
- **Rayon proposé** : l'app reprend celui du produit déjà connu, sinon cherche dans un petit dictionnaire de mots (« lait » → Frais). Elle préremplit, tu gardes la main. Sans correspondance, le champ reste vide.

- **Lots dans le produit**, pas dans une table à part : ils sont toujours lus et écrits ensemble, donc ni jointure ni lot orphelin.
- **Union discriminée** (`kind`) : TypeScript interdit de lire `productId` sur un article libre. Un article lié prend nom, unité et rayon du produit : rien à resynchroniser après un renommage.
- **Péremption en texte** (`'2027-01-20'`) : elle ne contient que le jour. L'objet `Date` de JavaScript ajoute toujours une heure et un fuseau, donc on ne l'enregistre pas.

### Règles métier
| Sujet | Règle |
|---|---|
| Presque épuisé | somme des lots ≤ seuil |
| Suggestion | presque épuisé et absent des courses. Calculée à l'affichage, jamais stockée |
| Consommer | retire du lot qui périme en premier ; les lots sans date passent en dernier |
| Produit à zéro | reste visible comme « épuisé », pour garder seuil et suggestion. Suppression manuelle uniquement |
| Supprimer un produit | son article de courses devient libre, dans la même transaction |
| Supprimer un rayon | ses produits et articles passent en « Sans rayon », dans la même transaction |
| Même nom | comparé sans casse, accents ni espaces superflus. Doublon refusé dans le garde-manger ; dans les courses, l'article est lié au produit existant |
| Changer d'unité | lots et seuil convertis entre g et kg, ou ml, cl et L ; sinon les nombres restent et l'app avertit s'il reste du stock |
| Total estimé | somme des prix connus. Changer la quantité ajuste le prix en proportion |
| Nombres | virgule acceptée, valeurs négatives refusées, arrondi à 3 décimales (`0.1 + 0.2`) |

### IndexedDB
- Base `garde-manger`, version 1, stores `products`, `shoppingItems` et `aisles`, clé `id`. Pas d'index : quelques centaines de produits tiennent en mémoire.
- Migrations cumulatives (`if (oldVersion < 2) …`). Une migration publiée n'est plus modifiée. Chaque nouvelle version ajoute un test qui part d'une base de l'ancienne.
- Export JSON : `{ app, formatVersion: 1, exportedAt, products, shoppingItems, aisles }`. `formatVersion` est indépendant de la version de la base.
- Fichier nommé `garde-manger-AAAA-MM-JJ.txt` : le contenu est du JSON, mais Chrome n'annonce pas `.json` parmi les types partageables, alors que `.txt` l'est.
- L'import **remplace tout**, sans fusion : validation complète, résumé, proposition d'exporter l'existant, confirmation, puis une seule transaction. Un fichier invalide ne modifie rien.

### Sauvegarde Google Drive et recettes
Ta sauvegarde sur Google est une bonne idée : le même fichier protège tes données **et** donne ton stock à Claude.

1. **App → Drive** : le bouton « Sauvegarder » ouvre le partage Android, tu choisis Drive. Pas de compte Google à connecter dans l'app. Si le partage est impossible, le fichier est téléchargé.
2. **Drive → tâche du jeudi** : elle lit la sauvegarde la plus récente au lieu de te demander ce qu'il reste. Si elle date de plus de 2 jours, elle te le signale et te pose la question comme aujourd'hui.
3. **Claude → app** : un seul bloc JSON par semaine contient les courses, le planning et les recettes. « Coller » affiche un aperçu, puis tu confirmes.
4. **Todoist** garde les repas du jour. La tâche n'y crée plus la liste de courses.

### Importer depuis Claude
- Format commun : `{ app, type, items }`, où `type` vaut `stock`, `shopping`, `receipt` ou `week`. `week` ajoute les repas et leurs recettes.
- Article : `{ name, quantity, unit, aisle, price }`. Une valeur inconnue vaut `null`, jamais une supposition.
- La consigne contient le format, les unités et les rayons de l'utilisateur, plus la liste de courses pour un ticket. Une nouvelle conversation suffit donc.
- **Base** : « Copier la consigne », joindre la photo dans Claude, copier la réponse, « Coller ». Testé le 2026-12-27 sur une vraie photo : nom, quantité, unité et rayon justes.
- **En plus, si le navigateur l'accepte** (`navigator.canShare`) : partager photo et consigne ensemble. La photo est d'abord convertie en JPEG, ce qui la réduit et retire sa position GPS.
- **Leçons d'un test sur 5 photos** (41 produits reconnus, 9 sans quantité) :
  - Emballage et reste sont deux choses différentes. La consigne demandera aussi `labelQuantity`, le contenu imprimé ; l'aperçu proposera « plein », « moitié » ou « presque vide » pour en déduire le reste.
  - Une réponse peut oublier des produits cachés ou illisibles. La consigne demandera une liste `unread` (« boîte bleue, étagère du haut »), affichée comme pense-bête à compléter.
  - L'aperçu montre d'abord les produits incomplets, puis les autres, à valider d'un coup. Chaque ligne peut être décochée.
  - Les recettes devront reprendre les noms exacts du stock, sinon « J'ai cuisiné » ne retrouvera pas les ingrédients.
  - Les tests automatiques utilisent des données inventées, jamais ce stock réel.
- La réponse est une donnée non fiable : validation complète, puis aperçu. Rien n'est enregistré sans confirmation.
- Ticket : la même conversation peut noter le montant réel des courses pour le bilan mensuel.

**Repoussé après la v1**
- *Sauvegarde Drive automatique* : sans serveur, Google ne fournit que des accès courts, à renouveler par un appui. Elle ne serait donc pas vraiment automatique. L'app affiche plutôt un rappel si la dernière sauvegarde a plus de 7 jours.
- *Appel direct de Claude par l'app* : la clé API serait dans le navigateur, ce qu'Anthropic déconseille, et l'usage serait payant avec un abonnement Pro. Le format d'import resterait le même.

## 2. Écrans et parcours

Quatre onglets en bas : **Aujourd'hui** (accueil), **Courses**, **Repas**, **Placard**. Réglages : lien en haut des onglets.

| Route | Contenu |
|---|---|
| `#/aujourdhui` | Repas à venir, produits à finir, courses, repas à prévoir |
| `#/courses` | Ajout rapide avec produits connus proposés, liste par rayon, section « À racheter ? », boutons « Ranger (n) » et « Importer », total estimé en bas |
| `#/importer` | Quatre choix : repas, placard, ticket, courses |
| `#/importer/:choix/:étape` | Copier le message, l'envoyer, coller la réponse |
| `#/importer/apercu` | Aperçu à corriger, puis confirmer |
| `#/repas` | Planning, accès aux recettes et à l'import |
| `#/repas/recettes` (et `/a-finir`) | Carnet et recettes de l'utilisateur, triés d'après le placard |
| `#/repas/recette/:id` | Portions, ingrédients manquants, étapes, prévoir, « J'ai cuisiné » |
| `#/repas/modifier/:id` (ou `nouvelle`) | Saisie d'une recette, ou copie d'une recette du carnet |
| `#/courses/ranger` | Pour chaque article coché : quantité, date facultative, seuil si produit nouveau ; choix « ranger » ou « retirer seulement » |
| `#/garde-manger` | Recherche, produits triés par péremption la plus proche, badges « périmé », « Dans 2 jours » (3 jours ou moins), « presque épuisé », bouton « − » pour les pièces |
| `#/garde-manger/produit/:id` (ou `nouveau`) | Fiche, lots, consommer, ajouter un lot, supprimer |
| `#/garde-manger/point` | « Faire le point » : tous les produits à la suite, quantité restante à corriger, un seul enregistrement |
| `#/reglages` | Sauvegarder, importer, date de la dernière sauvegarde, rayons, version de l'app |

**Parcours principal** : consommer un produit → il passe sous son seuil → suggestion dans Courses → un appui l'ajoute → cocher en magasin → « Ranger » → le lot arrive dans le garde-manger.

Cibles de 44 px minimum, actions principales en bas, libellés sur tous les champs, thème clair/sombre du système.

## 3. Arborescence et choix

```
.github/workflows/ci.yml   .github/dependabot.yml
.gitattributes  .gitignore  .npmrc  README.md
index.html  package.json  package-lock.json  tsconfig.json  vite.config.ts
public/            manifest.webmanifest, icônes 192/512/maskable
scripts/build-sw.mjs   génère dist/sw.js après le build
src/
  main.ts  App.vue  router.ts  style.css  sw-template.js
  domain/          règles pures, sans Vue ni IndexedDB : types, stock, shopping, aisles,
                   quantity, dates, backup, claude-import, meals
  data/            db.ts (ouverture, migrations), repository.ts (transactions)
  composables/     useStore.ts, useAppUpdate.ts
  views/           un fichier par écran
  components/      seulement ce qui sert au moins deux fois
tests/             domain/, data/
```

- **`domain/` séparé** : équivalent de tes services Symfony sans dépendance au framework. Il se teste sans navigateur.
- **Un composable partagé** (`useStore`) au lieu de Pinia : il écrit en base, puis met à jour l'affichage. IndexedDB reste la source de vérité.
- **Routes avec `#`** : GitHub Pages renvoie une 404 au rechargement de `/garde-manger/courses`. Avec `#`, il sert toujours `index.html`. Les fiches sont des routes, donc le bouton Retour d'Android les ferme.
- **Service worker écrit à la main** : son seul rôle est de mettre toute l'app en cache. Le script liste les fichiers de `dist/` et en tire un identifiant de version.
- **Mise à jour sur demande** : un bandeau « Nouvelle version, recharger » évite un rechargement en pleine saisie.
- **TypeScript `~6.0.3`** : ton serveur de langage ne reconnaît pas la 7. Mode `strict`, plus `noUncheckedIndexedAccess` (`tab[0]` peut être `undefined`).

## 4. Dépendances à approuver

Versions vérifiées sur npm le 2026-12-27, toutes publiées depuis plus de 7 jours.

**Embarquées dans l'app**
| Paquet | Version | Licence | Utilité | Sans elle |
|---|---|---|---|---|
| `vue` | 3.5.48 | MIT | Interface | DOM manuel, beaucoup plus de code |
| `idb` | 8.0.4 | ISC | Promesses et types pour IndexedDB, sans sous-dépendance | Petit adaptateur maison autour des événements natifs. Faisable, mais facile à rater |

**Développement uniquement**
| Paquet | Version | Licence | Utilité | Sans elle |
|---|---|---|---|---|
| `vite` | 8.4.4 | MIT | Serveur local et build | Aucune réaliste avec des fichiers `.vue` |
| `@vitejs/plugin-vue` | 6.1.2 | MIT | Compile les `.vue` | Composants sans `.vue`, moins lisibles |
| `typescript` | 6.0.3 | Apache-2.0 | Typage | JavaScript + JSDoc |
| `vue-tsc` | 3.4.3 | MIT | Vérifie les types dans les templates, ce que Vite ne fait pas | Erreurs vues à l'exécution |
| `vitest` | 5.1.2 | MIT | Tests, avec la configuration Vite | `node:test`, possible mais configuration séparée |
| `fake-indexeddb` | 6.2.9 | Apache-2.0 | Teste base et migrations dans Node | Tests manuels dans le navigateur |

Le lien avec Drive et Claude n'ajoute aucune dépendance.

**Écartées** : `vue-router` (6 écrans, routeur d'une trentaine de lignes), `pinia` (un seul état partagé), `vite-plugin-pwa` (tire Workbox et Babel pour un cache simple), bibliothèque d'interface, ESLint/Prettier (à revoir si le besoin apparaît).

**Actions GitHub**, toutes officielles, fixées par SHA de commit : `checkout` v7.0.1, `setup-node` v7.2.0, `upload-pages-artifact` v5.0.1, `deploy-pages` v5.0.1.

## 5. Tests et mise en ligne

**Tests automatiques**
- `domain/` : consommation sur plusieurs lots, seuil, suggestions, noms, virgules et arrondis, jours autour de minuit et du changement d'heure, rayon proposé, import depuis Claude (texte autour du JSON, champs invalides, doublons, rayon inconnu), total estimé.
- `data/` : création de la base et des rayons, rangement en une transaction, double appui sans doublon, suppression d'un produit lié ou d'un rayon utilisé.
- Sauvegarde : export puis import identique ; fichier corrompu, d'une autre app ou d'une version future refusé sans perte.

**CI (`ci.yml`)**
- Job `check` sur les PR et les push vers `develop` et `main` : `npm ci`, types, tests, build.
- Job `deploy` sur `main` uniquement, après `check`. Lui seul reçoit `pages: write` et `id-token: write`.

**Dependabot** : npm et actions, une fois par mois, mineures et correctifs groupés, délai de 7 jours (`cooldown`), TypeScript 7 ignoré. Pas de fusion automatique.

**GitHub : on le fera ensemble à l'étape 2**
1. Créer le dépôt public `garde-manger`, vide, puis pousser `main` et `develop`.
2. Choisir `develop` comme branche par défaut : Dependabot lit sa configuration et ouvre ses PR là.
3. Pages : source « GitHub Actions ». Dans l'environnement `github-pages`, autoriser `main` et retirer `develop`.
4. Protéger `main` : PR obligatoire, `check` au vert, ni push forcé ni suppression, **0 approbation** (tu ne peux pas approuver ta propre PR).
5. Activer les alertes Dependabot et la protection contre l'envoi de secrets.

## 6. Étapes

Une branche `feat/...` par étape, fusionnée dans `develop` après ton test, avec `STATUS.md` à jour.

| # | Livraison | Test sur ton Android |
|---|---|---|
| 1 | Socle : Vite, onglets, styles, premier test, `CLAUDE.md` et `specs.md` complétés | Naviguer, bouton Retour |
| 2 | PWA et CI : manifeste, icônes, service worker, déploiement | Installer depuis Pages, ouvrir en mode avion |
| 3 | Garde-manger : base v1, produits, lots, consommation | Créer un lait à deux dates, consommer, relancer l'app |
| 4 | Courses : ajout, cochage, rayons, prix facultatif et total estimé | Faire une liste, cocher hors ligne |
| 5 | Suggestions, rangement et « Faire le point » | Parcours principal complet, puis correction du stock |
| 6 | Sauvegarde : partage vers Drive, téléchargement, import, rappel | Sauvegarder sur Drive, effacer les données, importer |
| 7 | Importer depuis Claude : placards, courses, ticket. Tâche du jeudi adaptée, après accord sur le texte | Photo d'un placard et d'un ticket, puis un jeudi complet |
| 8 | Repas : planning, recettes, « J'ai cuisiné ». Première migration de la base (version 2) | Cuisiner une recette et voir le stock baisser |
| 9 | Refonte du parcours selon `docs/personas.md`, après accord sur les maquettes : a) profil, accueil, consigne pour toutes les IA ; b) navigation et « Aujourd'hui » ; c) recettes sans IA ; d) écrans simplifiés | Premier lancement sans aide, puis essai par une personne proche du persona C |
| 10 | Finitions : accessibilité, messages d'erreur, README | Une vraie semaine de courses, puis v1 |

**Pas de vraies données avant l'étape 6** : sans export, un incident les perdrait.

**Tester avant la mise en ligne** : téléphone en USB et redirection de port de Chrome (`chrome://inspect`), puis `localhost:4173` sur le téléphone. Il faut activer le débogage USB, et parfois un pilote Windows.

## 7. Pièges

1. **Domaine partagé** : tous tes projets Pages vivent sur `jrmyg.github.io`, donc partagent IndexedDB, caches et quota. Noms préfixés, et le service worker ne supprime que ses propres caches. Effacer les données du site touche toutes tes apps.
2. **Données séparées par navigateur** : Chrome et Opera GX ont chacun leur garde-manger. Installer et utiliser l'app dans un seul, de préférence Chrome.
3. **L'adresse Wi-Fi du PC ne suffit pas** : en `http://192.168…`, ni service worker ni `crypto.randomUUID()`. D'où l'USB.
4. **Données effaçables par Android** : l'app demande un stockage persistant, que Chrome peut refuser. La copie sur Drive est la vraie sauvegarde, mais elle demande un geste : tout ce qui suit la dernière copie peut être perdu.
5. **Données séparées par adresse** : celles de `localhost` n'apparaissent pas sur la version en ligne.
6. **Proxies Vue** : IndexedDB refuse un objet `reactive` (`DataCloneError`). On utilise `shallowRef` et des objets simples.
7. **Transactions IndexedDB** : elles se ferment dès qu'on attend autre chose que la base. Tout calcul se fait avant ou de façon synchrone.
8. **Deux onglets pendant une migration** : l'ancien bloque le nouveau. Il ferme sa connexion et demande un rechargement.
9. **Retour à une ancienne version** : elle ne peut pas ouvrir une base plus récente. Après une migration, on corrige par une nouvelle version.
10. **`toISOString()` donne le jour UTC** : faux juste après minuit en France. Le jour est construit en heure locale.
11. **`develop` → `main` par « merge commit »**, jamais « squash » : sinon les branches divergent et créent de faux conflits.
12. **Règle des 7 jours** : elle est sur ton PC, pas dans le dépôt. Je l'ajoute au `.npmrc` du projet. Une mise à jour de sécurité Dependabot ignore ce délai et peut donc être refusée en local.
13. **Windows et Linux** : la CI distingue les majuscules dans les imports, et `.gitattributes` fixe les fins de ligne.
14. **Dépôt public** : aucune sauvegarde réelle dans Git (`garde-manger-*.txt` ignoré), et le texte de ta tâche du jeudi n'y va pas non plus. Ton commit existant utilise déjà ton adresse GitHub anonyme.
15. **Partage vers Drive à vérifier tôt** : la prise en charge dépend du téléphone. Je le teste au début de l'étape 6, avec la lecture du fichier par Claude. Repli : téléchargement, puis envoi manuel.
16. **Drive accumule les fichiers** : chaque sauvegarde en crée un nouveau. La tâche prend le plus récent, et tu supprimes les anciens quand tu veux.

## Vérification

- À chaque étape : `npm run typecheck`, `npm test`, `npm run build`, contrôle à 375 px de large dans le navigateur, puis ton test Android.
- Étapes 2 et suivantes : `npm run preview`, chargement, coupure réseau, rechargement ; puis nouveau build pour vérifier le bandeau de mise à jour.
- Fin de v1 : parcours principal en mode avion, puis sauvegarde, effacement et import avec données identiques. Enfin, un cycle complet du jeudi avec Claude.
