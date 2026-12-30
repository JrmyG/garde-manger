import type { Ingredient, Recipe, Unit } from './types'

export const cookbookTypes = [
  { value: 'quick', label: 'Vite fait', emoji: '⏱️' },
  { value: 'family', label: 'En famille', emoji: '🏡' },
  { value: 'meatless', label: 'Sans viande', emoji: '🥦' },
  { value: 'slow', label: 'À mijoter', emoji: '🍲' },
  { value: 'takeaway', label: 'À emporter', emoji: '🍱' },
  { value: 'leftovers', label: 'Pour finir les restes', emoji: '♻️' },
] as const
export type CookbookType = (typeof cookbookTypes)[number]['value']

/** Recette fournie avec l'app : elle vit dans le code, pas dans la base. */
export interface CookbookRecipe extends Recipe {
  type: CookbookType
  /** Préparation et cuisson, environ. */
  minutes: number
}

const PREFIX = 'cookbook-'

export function isCookbookId(id: string): boolean {
  return id.startsWith(PREFIX)
}

type Line = string | [name: string, quantity: number, unit?: Unit]

// Une chaîne seule : ingrédient sans quantité (ail, herbes, sel…).
const toIngredient = (line: Line): Ingredient =>
  typeof line === 'string'
    ? { name: line, quantity: null, unit: 'piece' }
    : { name: line[0], quantity: line[1], unit: line[2] ?? 'piece' }

function recipe(slug: string, name: string, type: CookbookType, minutes: number, lines: Line[], steps: string[]): CookbookRecipe {
  return { id: PREFIX + slug, name, type, minutes, servings: 4, ingredients: lines.map(toIngredient), steps }
}

// Ne jamais renommer un identifiant publié : les repas prévus et les sauvegardes le gardent.
// Les étapes ne répètent pas les quantités : elles changent avec le nombre de portions.
export const cookbook: readonly CookbookRecipe[] = [
  recipe('omelette-champignons', 'Omelette aux champignons, salade', 'quick', 15,
    [['Œufs', 8], ['Champignons', 300, 'g'], ['Salade verte', 1], ['Citrons', 0.5], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Lave et émince les champignons. Fais-les dorer 5 minutes à la poêle avec un peu d’huile.',
      'Bats les œufs avec du sel et du poivre, puis verse-les sur les champignons.',
      'Laisse cuire à feu moyen, jusqu’à ce que l’omelette soit prise.',
      'Sers avec la salade, assaisonnée d’huile et de jus de citron.',
    ]),
  recipe('pates-tomate-basilic', 'Pâtes tomate et basilic', 'quick', 20,
    [['Pâtes', 400, 'g'], ['Tomates concassées', 800, 'g'], 'Ail', 'Basilic', 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Fais revenir une ou deux gousses d’ail hachées 1 minute dans l’huile, à feu doux.',
      'Ajoute les tomates, du sel et du poivre. Laisse mijoter 15 minutes.',
      'Pendant ce temps, cuis les pâtes dans l’eau bouillante salée.',
      'Égoutte les pâtes, mélange avec la sauce et ajoute le basilic.',
    ]),
  recipe('pates-thon', 'Pâtes au thon', 'quick', 20,
    [['Pâtes', 400, 'g'], ['Thon en boîte', 280, 'g'], ['Tomates concassées', 400, 'g'], ['Oignons', 1], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Cuis les pâtes dans l’eau bouillante salée.',
      'Pendant ce temps, fais revenir l’oignon émincé 5 minutes dans l’huile.',
      'Ajoute les tomates et laisse mijoter 8 minutes. Ajoute le thon égoutté et poivre.',
      'Mélange la sauce avec les pâtes égouttées.',
    ]),
  recipe('riz-saute', 'Riz sauté aux légumes et aux œufs', 'quick', 25,
    [['Riz', 300, 'g'], ['Œufs', 4], ['Carottes', 2], ['Petits pois', 200, 'g'], ['Oignons', 1], 'Sauce soja', 'Huile'],
    [
      'Cuis le riz selon le paquet, puis égoutte-le bien.',
      'Fais revenir l’oignon émincé et les carottes en petits dés 8 minutes. Ajoute les petits pois et poursuis 4 minutes.',
      'Pousse les légumes sur le côté, verse les œufs battus et remue jusqu’à ce qu’ils soient cuits.',
      'Ajoute le riz et un peu de sauce soja. Fais sauter 3 minutes à feu vif.',
    ]),
  recipe('croque-monsieur', 'Croque-monsieur au four, salade', 'quick', 20,
    ['Pain de mie', ['Jambon blanc', 180, 'g'], ['Fromage râpé', 150, 'g'], ['Beurre', 30, 'g'], ['Salade verte', 1], 'Huile d’olive', 'Sel'],
    [
      'Préchauffe le four à 200 °C. Compte deux tranches de pain par personne et beurre un côté de chacune.',
      'Côté beurré à l’extérieur, garnis de jambon et de la moitié du fromage, puis referme.',
      'Ajoute le reste du fromage dessus et enfourne 10 minutes, jusqu’à ce que ce soit doré.',
      'Sers avec la salade assaisonnée.',
    ]),
  recipe('saumon-riz-brocoli', 'Saumon, riz et brocoli', 'quick', 25,
    [['Pavés de saumon', 4], ['Riz', 250, 'g'], ['Brocoli', 1], ['Citrons', 1], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Cuis le riz selon le paquet.',
      'Coupe le brocoli en petits bouquets et cuis-les 8 minutes à la vapeur ou dans l’eau bouillante.',
      'Cuis le saumon à la poêle avec un peu d’huile, 4 à 5 minutes de chaque côté : la chair doit se détacher facilement.',
      'Sers avec du jus de citron.',
    ]),
  recipe('pois-chiches-epinards', 'Poêlée de pois chiches et épinards', 'quick', 20,
    [['Pois chiches', 500, 'g'], ['Épinards', 400, 'g'], ['Tomates concassées', 400, 'g'], ['Oignons', 1], 'Ail', 'Cumin', 'Huile d’olive', 'Sel'],
    [
      'Prends des pois chiches déjà cuits, en boîte ou en bocal. Rince-les et égoutte-les.',
      'Fais revenir l’oignon et l’ail hachés 5 minutes dans l’huile, avec un peu de cumin.',
      'Ajoute les tomates et les pois chiches. Laisse mijoter 8 minutes.',
      'Ajoute les épinards et remue 3 minutes, le temps qu’ils fondent. Sale.',
    ]),

  recipe('pates-bolognaise', 'Pâtes bolognaise', 'family', 40,
    [['Pâtes', 400, 'g'], ['Bœuf haché', 400, 'g'], ['Tomates concassées', 800, 'g'], ['Carottes', 2], ['Oignons', 1], 'Ail', 'Herbes de Provence', 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Fais revenir l’oignon, l’ail et les carottes en petits dés 5 minutes dans l’huile.',
      'Ajoute la viande et fais-la bien dorer en l’émiettant : elle ne doit plus être rose.',
      'Ajoute les tomates et les herbes, sale, poivre et laisse mijoter 25 minutes.',
      'Cuis les pâtes pendant la fin de la cuisson, puis sers avec la sauce.',
    ]),
  recipe('hachis-parmentier', 'Hachis parmentier', 'family', 60,
    [['Pommes de terre', 1, 'kg'], ['Bœuf haché', 500, 'g'], ['Oignons', 2], ['Lait', 20, 'cl'], ['Beurre', 40, 'g'], 'Huile', 'Sel', 'Poivre'],
    [
      'Épluche les pommes de terre, coupe-les en morceaux et cuis-les 20 minutes dans l’eau salée.',
      'Fais revenir les oignons émincés, ajoute la viande et cuis-la jusqu’à ce qu’elle ne soit plus rose. Sale et poivre.',
      'Écrase les pommes de terre avec le lait chaud et le beurre.',
      'Étale la viande dans un plat, couvre de purée et enfourne 20 minutes à 200 °C.',
    ]),
  recipe('gratin-pates-jambon', 'Gratin de pâtes au jambon', 'family', 40,
    [['Pâtes', 350, 'g'], ['Jambon blanc', 200, 'g'], ['Crème fraîche', 20, 'cl'], ['Lait', 20, 'cl'], ['Fromage râpé', 120, 'g'], 'Sel', 'Poivre'],
    [
      'Préchauffe le four à 200 °C. Cuis les pâtes 2 minutes de moins que sur le paquet.',
      'Mélange la crème, le lait et la moitié du fromage. Sale peu, poivre.',
      'Ajoute les pâtes égouttées et le jambon en morceaux, puis verse dans un plat.',
      'Couvre du reste de fromage et enfourne 20 minutes.',
    ]),
  recipe('poulet-roti', 'Poulet rôti, pommes de terre et carottes', 'family', 90,
    [['Poulet entier', 1], ['Pommes de terre', 1, 'kg'], ['Carottes', 4], ['Oignons', 2], 'Ail', 'Herbes de Provence', 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Préchauffe le four à 190 °C. Coupe les légumes en gros morceaux et mets-les dans un grand plat avec l’ail.',
      'Pose le poulet dessus. Huile, sale, poivre et ajoute les herbes.',
      'Enfourne environ 1 h 15 pour un poulet de 1,5 kg. Arrose-le et remue les légumes deux fois.',
      'Pique la cuisse : le jus doit être clair, sans trace rose. Sinon, prolonge la cuisson.',
    ]),
  recipe('poisson-pane', 'Poisson pané maison, purée', 'family', 40,
    [['Filets de poisson blanc', 4], ['Pommes de terre', 1, 'kg'], ['Chapelure', 120, 'g'], ['Farine', 50, 'g'], ['Œufs', 2], ['Lait', 20, 'cl'], ['Beurre', 30, 'g'], 'Huile', 'Sel'],
    [
      'Épluche les pommes de terre, coupe-les en morceaux et cuis-les 20 minutes dans l’eau salée.',
      'Retire les arêtes du poisson. Passe chaque filet dans la farine, dans l’œuf battu, puis dans la chapelure.',
      'Cuis le poisson à la poêle dans un peu d’huile, 4 minutes de chaque côté : l’intérieur doit être bien blanc.',
      'Écrase les pommes de terre avec le lait chaud et le beurre, puis sers.',
    ]),
  recipe('boulettes-semoule', 'Boulettes de bœuf, semoule', 'family', 45,
    [['Bœuf haché', 500, 'g'], ['Semoule', 300, 'g'], ['Tomates concassées', 800, 'g'], ['Chapelure', 40, 'g'], ['Œufs', 1], ['Oignons', 1], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Mélange la viande, la chapelure, l’œuf, du sel et du poivre. Forme des petites boulettes.',
      'Fais-les dorer 5 minutes dans l’huile, puis mets-les de côté.',
      'Dans la même poêle, fais revenir l’oignon émincé et ajoute les tomates. Remets les boulettes et laisse mijoter 20 minutes : elles doivent être cuites à cœur.',
      'Prépare la semoule selon le paquet et sers.',
    ]),
  recipe('quiche-lorraine', 'Quiche lorraine', 'family', 50,
    [['Pâte brisée', 1], ['Lardons', 200, 'g'], ['Œufs', 3], ['Crème fraîche', 20, 'cl'], ['Lait', 10, 'cl'], 'Poivre'],
    [
      'Préchauffe le four à 180 °C. Étale la pâte dans un moule et pique-la à la fourchette.',
      'Fais dorer les lardons à la poêle, sans matière grasse, et égoutte-les.',
      'Bats les œufs avec la crème et le lait, puis poivre. Les lardons salent déjà.',
      'Répartis les lardons sur la pâte, verse le mélange et enfourne 35 minutes.',
    ]),
  recipe('pizza-legumes', 'Pizza aux légumes', 'family', 40,
    [['Pâte à pizza', 2], ['Sauce tomate', 200, 'g'], ['Mozzarella', 250, 'g'], ['Champignons', 150, 'g'], ['Poivrons', 1], ['Oignons', 1], 'Huile d’olive', 'Herbes de Provence'],
    [
      'Préchauffe le four à 220 °C. Émince les légumes finement.',
      'Fais-les revenir 8 minutes à la poêle avec un peu d’huile.',
      'Étale la pâte, puis la sauce, les légumes et la mozzarella en morceaux. Ajoute les herbes.',
      'Enfourne 12 à 15 minutes, jusqu’à ce que le bord soit doré.',
    ]),

  recipe('curry-lentilles-corail', 'Curry de lentilles corail au coco, riz', 'meatless', 30,
    [['Lentilles corail', 300, 'g'], ['Riz', 250, 'g'], ['Lait de coco', 40, 'cl'], ['Tomates concassées', 400, 'g'], ['Oignons', 1], 'Ail', 'Curry', 'Huile', 'Sel'],
    [
      'Rince les lentilles. Fais revenir l’oignon et l’ail hachés 5 minutes dans l’huile, avec le curry.',
      'Ajoute les lentilles, les tomates, le lait de coco et un grand verre d’eau.',
      'Laisse mijoter 15 à 20 minutes en remuant. Ajoute de l’eau si ça accroche. Sale.',
      'Cuis le riz pendant ce temps et sers.',
    ]),
  recipe('gratin-courgettes', 'Gratin de courgettes et pommes de terre', 'meatless', 60,
    [['Courgettes', 3], ['Pommes de terre', 800, 'g'], ['Crème fraîche', 20, 'cl'], ['Lait', 10, 'cl'], ['Fromage râpé', 100, 'g'], 'Ail', 'Sel', 'Poivre'],
    [
      'Préchauffe le four à 190 °C. Coupe les pommes de terre et les courgettes en rondelles très fines.',
      'Précuis les pommes de terre 5 minutes dans l’eau bouillante, puis égoutte-les.',
      'Frotte un plat avec l’ail et alterne les légumes. Verse la crème mélangée au lait, sale et poivre.',
      'Couvre de fromage et enfourne 40 minutes : la lame d’un couteau doit entrer facilement.',
    ]),
  recipe('soupe-legumes', 'Soupe de légumes', 'meatless', 40,
    [['Carottes', 4], ['Poireaux', 2], ['Pommes de terre', 400, 'g'], ['Courgettes', 1], ['Oignons', 1], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Lave et coupe tous les légumes en morceaux.',
      'Fais revenir l’oignon et les poireaux 5 minutes dans l’huile.',
      'Ajoute le reste, couvre d’eau, sale et laisse cuire 25 minutes.',
      'Mixe, ou écrase à la fourchette pour garder des morceaux. Poivre.',
    ]),
  recipe('couscous-legumes', 'Couscous aux légumes et pois chiches', 'meatless', 45,
    [['Semoule', 300, 'g'], ['Pois chiches', 400, 'g'], ['Carottes', 4], ['Courgettes', 2], ['Navets', 2], ['Tomates concassées', 400, 'g'], ['Oignons', 1], 'Bouillon de légumes', 'Épices à couscous', 'Huile d’olive', 'Sel'],
    [
      'Fais revenir l’oignon 5 minutes dans l’huile avec les épices.',
      'Ajoute les carottes et les navets en morceaux, les tomates, le bouillon et de l’eau à hauteur. Laisse cuire 20 minutes.',
      'Ajoute les courgettes et les pois chiches déjà cuits, puis poursuis 12 minutes.',
      'Prépare la semoule selon le paquet et sers.',
    ]),
  recipe('risotto-champignons', 'Risotto aux champignons', 'meatless', 40,
    [['Riz à risotto', 320, 'g'], ['Champignons', 400, 'g'], ['Oignons', 1], ['Fromage râpé', 80, 'g'], ['Beurre', 30, 'g'], 'Bouillon de légumes', 'Huile d’olive', 'Poivre'],
    [
      'Prépare le bouillon et garde-le chaud. Compte environ un litre pour quatre personnes.',
      'Fais dorer les champignons émincés dans l’huile, puis mets-les de côté.',
      'Fais revenir l’oignon, ajoute le riz et remue 2 minutes. Ajoute le bouillon louche par louche, 18 à 20 minutes, en attendant qu’il soit absorbé.',
      'Hors du feu, ajoute le beurre, le fromage et les champignons. Poivre.',
    ]),
  recipe('tomates-farcies', 'Tomates farcies au riz', 'meatless', 60,
    [['Tomates', 8], ['Riz', 200, 'g'], ['Courgettes', 1], ['Oignons', 1], 'Ail', 'Herbes de Provence', 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Préchauffe le four à 180 °C. Cuis le riz 3 minutes de moins que sur le paquet.',
      'Coupe le haut des tomates, vide-les et garde la chair.',
      'Fais revenir l’oignon, l’ail et la courgette en dés 8 minutes. Ajoute la chair des tomates, le riz et les herbes. Sale et poivre.',
      'Remplis les tomates, ajoute un filet d’huile et enfourne 35 minutes.',
    ]),

  recipe('blanquette-dinde', 'Blanquette de dinde', 'slow', 75,
    [['Sauté de dinde', 700, 'g'], ['Riz', 250, 'g'], ['Carottes', 4], ['Champignons', 250, 'g'], ['Oignons', 1], ['Beurre', 40, 'g'], ['Farine', 40, 'g'], ['Crème fraîche', 15, 'cl'], 'Bouillon de légumes', 'Sel', 'Poivre'],
    [
      'Mets la dinde en morceaux, les carottes en rondelles, l’oignon et le bouillon dans une cocotte. Couvre d’eau et laisse mijoter 40 minutes.',
      'Ajoute les champignons émincés et poursuis 10 minutes. Garde le jus de cuisson.',
      'Fais fondre le beurre, ajoute la farine et remue 1 minute. Verse peu à peu deux verres de jus en fouettant, jusqu’à ce que la sauce épaississe.',
      'Ajoute la crème, puis la viande et les légumes égouttés. Sale, poivre et sers avec le riz cuit à part.',
    ]),
  recipe('boeuf-carottes', 'Bœuf aux carottes', 'slow', 150,
    [['Bœuf à braiser', 800, 'g'], ['Carottes', 1, 'kg'], ['Oignons', 2], 'Ail', 'Herbes de Provence', 'Huile', 'Sel', 'Poivre'],
    [
      'Fais dorer la viande en morceaux dans l’huile, puis mets-la de côté.',
      'Fais revenir les oignons et l’ail 5 minutes dans la même cocotte. Remets la viande.',
      'Ajoute les herbes, sale, poivre et couvre d’eau à mi-hauteur. Laisse mijoter 1 h à couvert.',
      'Ajoute les carottes en rondelles et poursuis environ 1 h : la viande doit être fondante.',
    ]),
  recipe('poulet-basquaise', 'Poulet basquaise', 'slow', 60,
    [['Cuisses de poulet', 4], ['Riz', 250, 'g'], ['Poivrons', 3], ['Tomates concassées', 800, 'g'], ['Oignons', 2], 'Ail', 'Paprika', 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Fais dorer le poulet 8 minutes dans l’huile, puis mets-le de côté.',
      'Fais revenir les oignons et les poivrons en lanières 8 minutes, avec l’ail et le paprika.',
      'Ajoute les tomates et le poulet, sale et poivre. Laisse mijoter 35 minutes à couvert : la chair ne doit plus être rose près de l’os.',
      'Sers avec le riz cuit à part.',
    ]),
  recipe('saucisses-lentilles', 'Saucisses aux lentilles', 'slow', 50,
    [['Saucisses de porc', 4], ['Lentilles vertes', 350, 'g'], ['Carottes', 2], ['Oignons', 1], 'Herbes de Provence', 'Huile', 'Sel', 'Poivre'],
    [
      'Fais dorer les saucisses dans un peu d’huile, puis mets-les de côté.',
      'Fais revenir l’oignon et les carottes en dés 5 minutes. Ajoute les lentilles rincées, les herbes et trois fois leur volume d’eau.',
      'Laisse mijoter 15 minutes, remets les saucisses et poursuis 15 à 20 minutes, jusqu’à ce qu’elles soient cuites à cœur.',
      'Sale en fin de cuisson, pour garder les lentilles tendres, et poivre.',
    ]),
  recipe('chili-con-carne', 'Chili con carne, riz', 'slow', 50,
    [['Bœuf haché', 500, 'g'], ['Haricots rouges', 500, 'g'], ['Tomates concassées', 800, 'g'], ['Riz', 250, 'g'], ['Poivrons', 1], ['Oignons', 1], 'Ail', 'Cumin', 'Paprika', 'Huile', 'Sel'],
    [
      'Fais revenir l’oignon, l’ail et le poivron en dés 5 minutes dans l’huile, avec le cumin et le paprika.',
      'Ajoute la viande et fais-la bien dorer en l’émiettant : elle ne doit plus être rose.',
      'Ajoute les tomates et des haricots déjà cuits, rincés et égouttés. Laisse mijoter 30 minutes. Sale.',
      'Sers avec le riz cuit à part.',
    ]),

  recipe('salade-riz-thon', 'Salade de riz, thon et maïs', 'takeaway', 25,
    [['Riz', 250, 'g'], ['Thon en boîte', 280, 'g'], ['Maïs', 300, 'g'], ['Tomates', 3], ['Œufs', 4], ['Citrons', 1], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Cuis le riz selon le paquet, rince-le à l’eau froide et égoutte-le.',
      'Cuis les œufs 10 minutes dans l’eau bouillante, refroidis-les et coupe-les.',
      'Mélange le riz, le thon et le maïs égouttés, les tomates et les œufs. Assaisonne d’huile et de citron, sale et poivre.',
      'Garde la salade au frais et mange-la le lendemain au plus tard.',
    ]),
  recipe('salade-lentilles', 'Salade de lentilles, carottes et œufs', 'takeaway', 35,
    [['Lentilles vertes', 300, 'g'], ['Carottes', 3], ['Œufs', 4], ['Oignons', 1], ['Citrons', 1], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Cuis les lentilles rincées 25 minutes dans trois fois leur volume d’eau. Égoutte et laisse refroidir.',
      'Cuis les œufs 10 minutes dans l’eau bouillante, refroidis-les et coupe-les.',
      'Râpe les carottes et émince l’oignon très finement.',
      'Mélange tout avec l’huile et le citron, sale et poivre. Garde au frais et mange la salade sous deux jours.',
    ]),
  recipe('taboule-poulet', 'Taboulé au poulet', 'takeaway', 30,
    [['Semoule', 250, 'g'], ['Blancs de poulet', 400, 'g'], ['Tomates', 4], ['Concombre', 1], ['Citrons', 2], 'Persil', 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Prépare la semoule selon le paquet et laisse-la refroidir.',
      'Coupe le poulet en morceaux et cuis-le 8 à 10 minutes à la poêle : il ne doit plus être rose. Laisse refroidir.',
      'Coupe les tomates et le concombre en petits dés, hache le persil.',
      'Mélange avec l’huile et le citron, sale et poivre. Garde au frais et mange le taboulé le lendemain au plus tard.',
    ]),
  recipe('wraps-poulet', 'Wraps poulet et crudités', 'takeaway', 20,
    [['Tortillas de blé', 8], ['Blancs de poulet', 400, 'g'], ['Salade verte', 1], ['Tomates', 2], ['Carottes', 2], ['Yaourt nature', 1], ['Citrons', 0.5], 'Huile', 'Sel', 'Poivre'],
    [
      'Coupe le poulet en lanières et cuis-le 8 minutes à la poêle avec un peu d’huile : il ne doit plus être rose.',
      'Mélange le yaourt, le citron, du sel et du poivre.',
      'Râpe les carottes, coupe les tomates et lave la salade.',
      'Étale la sauce sur les tortillas, garnis et roule bien serré. Garde au frais jusqu’au repas.',
    ]),

  recipe('frittata-legumes', 'Frittata aux légumes', 'leftovers', 25,
    [['Œufs', 8], ['Courgettes', 1], ['Poivrons', 1], ['Oignons', 1], 'Huile d’olive', 'Sel', 'Poivre'],
    [
      'Coupe les légumes en petits dés. Tu peux les remplacer par un reste de légumes cuits.',
      'Fais-les revenir 10 minutes à la poêle avec un peu d’huile.',
      'Bats les œufs avec du sel et du poivre, puis verse-les sur les légumes.',
      'Couvre et laisse cuire à feu doux 8 à 10 minutes, jusqu’à ce que le dessus soit pris.',
    ]),
  recipe('pain-perdu', 'Pain perdu', 'leftovers', 15,
    ['Pain', ['Œufs', 3], ['Lait', 30, 'cl'], ['Beurre', 20, 'g'], ['Sucre', 40, 'g']],
    [
      'Prends du pain rassis, sans trace de moisissure. Compte deux tranches par personne.',
      'Bats les œufs avec le lait et le sucre.',
      'Trempe chaque tranche quelques secondes de chaque côté.',
      'Fais-les dorer dans le beurre 3 minutes de chaque côté, à feu moyen.',
    ]),
]

export function findRecipe(recipes: readonly Recipe[], id: string): Recipe | undefined {
  return recipes.find((recipe) => recipe.id === id) ?? findCookbookRecipe(id)
}

export function findCookbookRecipe(id: string): CookbookRecipe | undefined {
  return cookbook.find((recipe) => recipe.id === id)
}
