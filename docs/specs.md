# Courses + Garde-manger : version 1

## Garde-manger
- Ajout manuel d'un produit : nom, quantité, date de péremption facultative, seuil « presque épuisé ».
- Modifier la quantité, modifier ou supprimer un produit.

## Courses
- Liste à cocher, avec ajout manuel.
- Un produit coché peut passer dans le garde-manger.

## Lien entre les deux
- Un produit presque épuisé est suggéré pour les courses, jamais ajouté automatiquement.

## Données
- Stockées sur le téléphone (IndexedDB), utilisables hors ligne.
- Export et import dès la version 1.

## Hors périmètre de la version 1
Scan de code-barres, notifications, synchronisation entre appareils, comptes utilisateurs.

## À préciser avant de coder
- Unités : simple nombre, ou aussi grammes, litres... ?
- Plusieurs lots d'un même produit avec des dates différentes ?
- Catégories ou rayons ?
