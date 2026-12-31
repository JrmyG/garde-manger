Objectif: gérer mes courses et mon garde-manger depuis mon téléphone, même hors ligne
État: en cours, 0.13.1 en ligne depuis le 2026-12-31 (sauvegardes toujours restaurables)
Prochaine étape: une vraie semaine de courses, puis corriger, fusionner `feat/eslint` (nettoyage du code et ESLint) et publier la v1
Décisions:
- 2026-12-27 : PWA Vue + TypeScript sans serveur, car un seul utilisateur et hébergement gratuit sur GitHub Pages
- 2026-12-27 : suggestion plutôt qu'ajout automatique aux courses, pour garder la main sur la liste
- 2026-12-27 : nombre + unité, conversions exactes seulement (g/kg, ml/cl/L), et plusieurs lots par produit, pour des dates justes à chaque rachat
- 2026-12-27 : rayons en français, complétables, avec un rayon proposé selon le produit
- 2026-12-27 : sauvegarde partagée vers Drive et lue par Claude pour les repas, sans clé API ni coût en plus
- 2026-12-27 : la liste de l'app sert en magasin, car elle seule peut remplir le garde-manger
- 2026-12-27 : ni vue-router, ni Pinia, ni Workbox, car le besoin est petit et le code reste relisible
- 2026-12-27 : écran « Faire le point » ajouté, pour rattraper les consommations oubliées
- 2026-12-27 : photos et tickets analysés dans la conversation Claude, puis réponse collée dans l'app, sans clé API
- 2026-12-27 : recettes, « J'ai cuisiné » et total estimé ajoutés à la v1 ; cartes de fidélité hors de cette app
- 2026-12-31 : ESLint ajouté avant la v1, pour vérifier automatiquement les règles TypeScript et Vue
- 2026-12-30 : app utilisable par d'autres, avec ou sans IA, chacun ses données sur son téléphone ; personas dans `docs/personas.md`
