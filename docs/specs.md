# Courses + Garde-manger : version 1

Utilisateurs visés et principes d'interface : `docs/personas.md`.

## Profil et accueil
- Au premier lancement, quatre questions qu'on peut toutes passer : nombre de personnes, aliments à éviter, objectifs, jour des courses.
- « Pas répondu » n'est jamais confondu avec « rien à éviter » : sans réponse, la consigne demande à l'IA de poser la question.
- Le profil se modifie dans Réglages, avec un texte libre : goûts, budget, temps de cuisine.
- Objectifs : plusieurs choix possibles (santé et forme, quotidien) ou texte libre. Ils ne vont que dans la consigne « repas ». Les allergies passent avant, un objectif de santé ne devient pas un régime strict et ne réduit pas les portions des enfants.
- Période proposée : sept jours à partir des prochaines courses, aujourd'hui compris. Sans jour fixe, à partir de demain.
- Les aliments à éviter vont dans les consignes « repas » et « liste de courses » seulement, pas avec les photos ni le ticket.
- L'app signale les ingrédients évités qu'elle reconnaît. Elle ne garantit jamais une recette, et le dit.
- Une sauvegarde sans profil laisse celui du téléphone en place.

## Affichage
- Taille du texte (normal, grand, très grand), contraste renforcé, emojis affichés ou masqués. Réglages propres au téléphone, absents de la sauvegarde.
- « Texte plus grand » est proposé dès la première question.
- Emoji d'un produit : d'après son nom, sinon celui de son rayon, sinon aucun.
- Un emoji ou une couleur accompagne toujours un mot ou une coche, et les lecteurs d'écran ignorent les emojis.

## Aujourd'hui (écran d'accueil)
- Une seule action en vert plein : les courses le jour des courses si la liste n'est pas vide, sinon la recette du repas à venir.
- Avant 15 h, le repas du midi d'abord ; ensuite, celui du soir. Ce que demande un repas de demain s'affiche dès la veille.
- « À manger vite » : date dans les 3 jours. Un produit périmé est à part, sous « Date dépassée ».
- Courses : nombre d'articles, produits à racheter, « Ranger » quand tout est coché.
- « Que cuisiner avec ? » s'affiche si une recette permise utilise un produit à finir vite.
- Rien dans l'app : trois façons de commencer (liste, placard, repas).

## Placard (le garde-manger)
- Nom affiché : « Placard ». Le code et les adresses gardent `pantry` et `garde-manger`.
- Ajout d'un produit : nom, quantité, date facultative. Rayon proposé et seuil (« Me prévenir quand il en reste ») sont dans « Plus de détails ».
- Un produit contient des lots : une quantité et une date facultative (un jour, sans heure). Le mot « lot » n'apparaît jamais à l'écran.
- « J'en ai utilisé » retire du stock, « J'en ai racheté » ajoute un lot. Corriger ou supprimer se fait dans « Plus de détails ».
- « Corriger mes quantités » (« Faire le point ») : parcourir tous les produits et corriger les quantités d'un coup, avant une sauvegarde ou les courses.
- Suivre surtout ce qui périme et ce qui se rachète souvent, pas chaque épice.

## Courses
- Liste à cocher, groupée par rayon, avec ajout manuel. C'est elle qui sert en magasin.
- « Ranger » : chaque article coché passe dans le garde-manger avec sa quantité et sa date facultative, ou quitte seulement la liste. Un article inconnu crée son produit, avec un seuil de 0. Une ligne par article, à déplier pour la date ; une quantité inconnue est signalée.
- Prix facultatif par article et total estimé, recalculé à chaque changement. L'app indique combien d'articles n'ont pas de prix.

## Repas
- Afficher le planning et les recettes de la semaine importés depuis une IA, même hors ligne.
- « J'ai cuisiné » propose de retirer les ingrédients du stock, après vérification, puis marque le repas comme cuisiné.
- Un seul repas par créneau (jour + midi ou soir) : en importer un autre le remplace. Une recette du même nom est mise à jour.
- « Prévoir ce repas » : jour (14 prochains) et moment. Un repas prévu se retire depuis sa fiche.
- Les recettes importées ou saisies restent dans « Mes recettes » jusqu'à leur suppression. Un repas garde son titre si sa recette est supprimée.

## Carnet de recettes
- 32 recettes écrites pour l'app, disponibles hors ligne et sans IA. Une recette du carnet ne se modifie pas : on enregistre une copie.
- Quantités adaptées au foyer (une portion par personne, enfants compris), modifiables sur la fiche. Une recette importée ou saisie garde son nombre de personnes.
- Tri d'après le placard : faisable, 1 ou 2 ingrédients manquants, puis le reste. Les produits à finir vite passent devant. Un lot périmé ne compte pas.
- Sel, huile et épices sont supposés présents. Entre pièces et poids, en avoir suffit, car rien ne se convertit.
- « Ajouter ce qui manque à ma liste » ne modifie jamais un article déjà présent.
- Allergies et régimes : une recette du carnet qui contient un ingrédient évité est masquée. Ce qui dépend de la marque reste visible, avec « Lis l'étiquette ». Les recettes de l'utilisateur ne sont pas masquées, mais signalées.
- Ce que l'app ne sait pas vérifier (texte libre, halal, casher, peu salé, peu sucré) est dit à l'écran.

## Vocabulaire à l'écran
- Quantité et date (pas « lot »), « Me prévenir quand il en reste » (pas « seuil »), message (pas « consigne »), « Me faire aider par mon IA » (pas « importer »), récupérer une sauvegarde.
- « Plus de détails » contient ce qui n'est pas essentiel. L'app retient, sur ce téléphone, les blocs laissés ouverts.

## Import depuis une IA
- Quatre choix, puis trois étapes : copier le message, l'envoyer à son IA, coller la réponse. Retour ramène à l'étape précédente.
- « J'ai déjà sa réponse » mène directement au collage, sans toucher au presse-papiers (utile quand l'IA a préparé la liste d'elle-même).
- Coller le message lui-même au lieu de la réponse est refusé avec une explication.
- Après l'enregistrement ou l'abandon, le bouton Retour d'Android ne repasse pas par les étapes finies.
- Même consigne pour toutes les IA (ChatGPT, Claude, Gemini…), à envoyer soi-même ; sa réponse, en JSON, se colle dans l'app.
- Quatre usages : photos des placards (surtout au départ), liste de courses, ticket de caisse, repas de la semaine.
- Un aperçu à corriger précède toujours l'enregistrement. Une quantité inconnue doit être complétée ou l'article retiré.
- Photos : la quantité vue remplace celle du stock ; un produit inconnu est créé.
- Liste de courses : l'article rejoint la liste, ou met à jour celui qui y est déjà.
- Semaine : repas, recettes et articles à acheter dans un seul bloc.
- Ticket : les achats s'ajoutent au stock et quittent la liste. L'aperçu compare le total du ticket à la somme des lignes. L'utilisateur ajoute les dates, absentes du ticket. Les prix payés ne sont pas encore conservés.

## Lien entre les deux
- Un produit presque épuisé est suggéré pour les courses, jamais ajouté automatiquement.

## Données
- Stockées sur le téléphone (IndexedDB), utilisables hors ligne.
- Export et import dès la version 1. L'export se partage vers Google Drive et peut être lu par une IA pour proposer des repas.

## Règles métier
- Unités : pièce, g, kg, ml, cl, L. Conversion automatique entre g et kg, et entre ml, cl et L : à la saisie, dans les recettes et au changement d'unité d'un produit.
- Aucune conversion entre pièces, poids et volumes ; un tel changement avertit s'il reste du stock.
- Presque épuisé : somme des lots inférieure ou égale au seuil.
- Suggestion : produit presque épuisé et absent des courses. Calculée, jamais stockée.
- Consommer retire du lot qui périme en premier ; les lots sans date passent en dernier.
- « Faire le point » : en moins, retire comme une consommation ; en plus, corrige le lot s'il est seul, sinon ajoute au lot sans date.
- Un produit à zéro reste visible comme « épuisé ». Seul l'utilisateur le supprime.
- Supprimer un produit rend libre son article de courses.
- Les noms se comparent sans casse, accents ni espaces superflus. Pas de doublon dans le garde-manger ; dans les courses, l'article est lié au produit existant.
- Quantités : virgule acceptée, valeurs négatives refusées, 3 décimales au plus.
- Rayons en français, avec une liste de départ que l'utilisateur complète. L'app en propose un selon le nom du produit.
- Supprimer un rayon laisse ses produits « Sans rayon ».
- Rappel de sauvegarde au bout de 7 jours, ou dès 5 produits si rien n'a encore été sauvegardé.
- L'import remplace toutes les données, après aperçu et confirmation. Un fichier invalide ne modifie rien.

## Hors périmètre de la version 1
Scan de code-barres, notifications, synchronisation entre appareils, comptes utilisateurs, sauvegarde Drive automatique, appel direct d'une IA par l'app (clé API).

Écarté : cartes de fidélité (utiles dans tous les magasins, donc plutôt Google Wallet ou une app séparée) ; promotions en direct (pas de source gratuite et fiable connue).

## Plus tard
- Historique des prix payés par enseigne, pour comparer et affiner l'estimation.
- Transmettre date, enseigne et total d'un ticket à une future app de compta.
