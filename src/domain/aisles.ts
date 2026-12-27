import { normalizeName } from './text'
import type { Aisle } from './types'

// Identifiants fixes : la proposition de rayon marche encore si l'utilisateur le renomme.
export const defaultAisles: readonly Aisle[] = [
  { id: 'produce', name: 'Fruits et légumes', position: 0 },
  { id: 'meat-fish', name: 'Viandes et poissons', position: 1 },
  { id: 'fresh', name: 'Frais', position: 2 },
  { id: 'bakery', name: 'Boulangerie', position: 3 },
  { id: 'grocery', name: 'Épicerie', position: 4 },
  { id: 'drinks', name: 'Boissons', position: 5 },
  { id: 'frozen', name: 'Surgelés', position: 6 },
  { id: 'household', name: 'Maison et hygiène', position: 7 },
]

// La première règle trouvée gagne. Les expressions précises passent donc avant les mots
// courants : « lait de coco » avant « lait », « sauce » avant « tomate ».
const rules: readonly (readonly [aisleId: string, keywords: readonly string[]])[] = [
  ['frozen', ['surgelé', 'surgelée', 'congelé', 'congelée', 'glace', 'glaçon', 'sorbet']],
  ['household', ['liquide vaisselle', 'lessive', 'éponge', 'papier toilette', 'essuie-tout', 'savon', 'shampoing', 'gel douche', 'dentifrice', 'sac poubelle', 'javel', 'mouchoir', 'déodorant']],
  ['grocery', ['lait de coco', 'crème de coco', 'pois chiche', 'pomme dauphine', 'fruit sec', 'sauce', 'soupe', 'conserve', 'boîte', 'bocal', 'concentré', 'coulis', 'compote', 'confiture', 'chips', 'en poudre', 'moulu', 'séché', 'vinaigre', 'huile']],
  ['drinks', ['jus', 'eau', 'soda', 'sirop', 'bière', 'vin', 'limonade', 'cola', 'thé glacé']],
  ['bakery', ['pain', 'baguette', 'brioche', 'croissant', 'pain de mie']],
  ['meat-fish', ['poulet', 'boeuf', 'porc', 'veau', 'agneau', 'dinde', 'canard', 'steak', 'viande', 'saucisse', 'merguez', 'saumon', 'cabillaud', 'poisson', 'crevette', 'filet']],
  ['fresh', ['lait', 'yaourt', 'beurre', 'crème', 'fromage', 'oeuf', 'jambon', 'lardon', 'mozzarella', 'emmental', 'parmesan', 'comté', 'chèvre', 'feta', 'tofu']],
  ['grocery', ['pâte', 'spaghetti', 'coquillette', 'nouille', 'riz', 'semoule', 'quinoa', 'lentille', 'farine', 'sucre', 'sel', 'poivre', 'épice', 'curry', 'cumin', 'paprika', 'cannelle', 'moutarde', 'ketchup', 'mayonnaise', 'miel', 'chocolat', 'café', 'thé', 'céréale', 'biscuit', 'thon', 'sardine', 'maïs', 'chapelure', 'levure']],
  ['produce', ['pomme', 'pomme de terre', 'banane', 'orange', 'citron', 'poire', 'fraise', 'raisin', 'ananas', 'avocat', 'kiwi', 'mangue', 'tomate', 'carotte', 'courgette', 'aubergine', 'poivron', 'oignon', 'ail', 'échalote', 'salade', 'concombre', 'champignon', 'brocoli', 'chou', 'poireau', 'haricot vert', 'épinard', 'radis', 'patate', 'persil', 'basilic', 'légume', 'fruit']],
]

/** Mots au singulier, entourés d'espaces pour ne comparer que des mots entiers. */
function toWords(text: string): string {
  const words = normalizeName(text)
    .split(/[^a-z0-9-]+/)
    .map((word) => word.replace(/[sx]$/, ''))
  return ` ${words.join(' ')} `
}

/** Propose un rayon existant d'après le nom du produit, ou null. */
export function suggestAisle(name: string, aisles: readonly Aisle[]): string | null {
  const words = toWords(name)
  const rule = rules.find(([, keywords]) => keywords.some((keyword) => words.includes(toWords(keyword))))
  const aisle = aisles.find(({ id }) => id === rule?.[0])
  return aisle?.id ?? null
}
