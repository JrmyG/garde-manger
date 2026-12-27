# Courses + Garde-manger : version 1

## Garde-manger
- Ajout manuel d'un produit : nom, unité, rayon facultatif, seuil « presque épuisé ».
- Un produit contient des lots : une quantité et une date de péremption facultative (un jour, sans heure).
- Modifier les lots, consommer, modifier ou supprimer un produit.
- « Faire le point » : parcourir tous les produits et corriger les quantités d'un coup, avant la sauvegarde du jeudi.
- Suivre surtout ce qui périme et ce qui se rachète souvent, pas chaque épice.

## Courses
- Liste à cocher, groupée par rayon, avec ajout manuel. C'est elle qui sert en magasin.
- Un produit coché peut passer dans le garde-manger.
- Une liste préparée avec Claude peut être collée, avec un aperçu avant l'ajout.

## Lien entre les deux
- Un produit presque épuisé est suggéré pour les courses, jamais ajouté automatiquement.

## Données
- Stockées sur le téléphone (IndexedDB), utilisables hors ligne.
- Export et import dès la version 1. L'export se partage vers Google Drive et peut être lu par Claude pour proposer des repas.

## Règles métier
- Unités : pièce, g, kg, ml, L. Aucune conversion ; changer d'unité avertit s'il reste du stock.
- Presque épuisé : somme des lots inférieure ou égale au seuil.
- Suggestion : produit presque épuisé et absent des courses. Calculée, jamais stockée.
- Consommer retire du lot qui périme en premier ; les lots sans date passent en dernier.
- Un produit à zéro reste visible comme « épuisé ». Seul l'utilisateur le supprime.
- Supprimer un produit rend libre son article de courses.
- Les noms se comparent sans casse, accents ni espaces superflus. Pas de doublon dans le garde-manger ; dans les courses, l'article est lié au produit existant.
- Quantités : virgule acceptée, valeurs négatives refusées, 3 décimales au plus.
- Rayons en français, avec une liste de départ que l'utilisateur complète. L'app en propose un selon le nom du produit.
- Supprimer un rayon laisse ses produits « Sans rayon ».
- L'import remplace toutes les données, après aperçu et confirmation. Un fichier invalide ne modifie rien.

## Hors périmètre de la version 1
Scan de code-barres, notifications, synchronisation entre appareils, comptes utilisateurs, sauvegarde Drive automatique, Claude intégré à l'app.
