import { toWords } from './text'

/** Ce qu'un ingrédient contient. Les allergènes portent le même nom que dans le profil. */
export type Tag =
  | 'Gluten' | 'Lait' | 'Œufs' | 'Arachides' | 'Fruits à coque' | 'Poisson' | 'Crustacés'
  | 'Soja' | 'Sésame' | 'Moutarde' | 'Céleri' | 'Mollusques' | 'Lupin' | 'Sulfites'
  | 'Viande' | 'Porc' | 'Alcool'

export interface KnownIngredient {
  name: string
  contains: readonly Tag[]
  /** Dépend de la marque : l'app demande de lire l'étiquette. */
  mayContain: readonly Tag[]
  /** Autres noms possibles dans le placard. */
  aliases: readonly string[]
  /** Sel, huile, épices : on suppose que l'utilisateur en a. */
  basic: boolean
}

const known = (name: string, details: Partial<Omit<KnownIngredient, 'name'>> = {}): KnownIngredient => ({
  name, contains: [], mayContain: [], aliases: [], basic: false, ...details,
})

// Une seule fiche par ingrédient : les allergènes d'une recette en sont déduits, donc une
// correction ici vaut pour toutes les recettes.
export const knownIngredients: readonly KnownIngredient[] = [
  // Placard de base
  known('Sel', { basic: true }),
  known('Poivre', { basic: true }),
  known('Eau', { basic: true }),
  known('Sucre', { basic: true }),
  known('Huile', { basic: true, aliases: ['huile de tournesol', 'huile de colza'] }),
  known('Huile d’olive', { basic: true }),
  known('Herbes de Provence', { basic: true, aliases: ['thym', 'laurier'] }),
  known('Cumin', { basic: true, mayContain: ['Gluten', 'Moutarde', 'Céleri'] }),
  known('Curry', { basic: true, mayContain: ['Gluten', 'Moutarde', 'Céleri'] }),
  known('Paprika', { basic: true, mayContain: ['Gluten', 'Moutarde', 'Céleri'] }),
  known('Épices à couscous', { basic: true, aliases: ['ras el hanout'], mayContain: ['Gluten', 'Moutarde', 'Céleri'] }),

  // Fruits et légumes
  known('Ail', { aliases: ['gousse d’ail', 'tête d’ail'] }),
  known('Basilic'),
  known('Brocoli'),
  known('Carottes'),
  known('Champignons', { aliases: ['champignons de Paris'] }),
  known('Citrons'),
  known('Concombre'),
  known('Courgettes'),
  known('Épinards'),
  known('Navets'),
  known('Oignons'),
  known('Persil'),
  known('Poireaux'),
  known('Poivrons'),
  known('Pommes de terre', { aliases: ['patate'] }),
  known('Salade verte', { aliases: ['salade', 'laitue', 'batavia'] }),
  known('Tomates', { aliases: ['tomates cerises'] }),

  // Épicerie
  known('Bouillon de légumes', {
    aliases: ['bouillon cube', 'cube de bouillon'], mayContain: ['Céleri', 'Gluten', 'Lait', 'Œufs', 'Soja', 'Moutarde'],
  }),
  known('Chapelure', { contains: ['Gluten'], mayContain: ['Lait', 'Œufs', 'Soja', 'Sésame'] }),
  known('Farine', { contains: ['Gluten'], aliases: ['farine de blé'] }),
  known('Haricots rouges', { mayContain: ['Sulfites'] }),
  known('Lait de coco', { mayContain: ['Sulfites'] }),
  known('Lentilles corail', { mayContain: ['Gluten'] }),
  known('Lentilles vertes', { aliases: ['lentilles'], mayContain: ['Gluten'] }),
  known('Maïs'),
  known('Pâtes', {
    contains: ['Gluten'], mayContain: ['Œufs'],
    aliases: ['spaghetti', 'penne', 'coquillettes', 'macaroni', 'fusilli', 'farfalle', 'tagliatelles', 'torsades'],
  }),
  known('Petits pois'),
  known('Pois chiches', { mayContain: ['Sulfites'] }),
  known('Riz'),
  known('Riz à risotto', { aliases: ['riz arborio', 'riz carnaroli', 'riz rond'] }),
  known('Sauce soja', { contains: ['Soja', 'Gluten'] }),
  known('Sauce tomate', { mayContain: ['Céleri', 'Lait'] }),
  known('Semoule', { contains: ['Gluten'], aliases: ['semoule de blé', 'couscous'] }),
  known('Thon en boîte', {
    contains: ['Poisson'], aliases: ['thon', 'thon au naturel', 'thon à l’huile', 'thon à l’huile d’olive'],
  }),
  known('Tomates concassées', { aliases: ['tomates pelées', 'pulpe de tomate'] }),

  // Boulangerie
  known('Pain', { contains: ['Gluten'], aliases: ['baguette'], mayContain: ['Lait', 'Soja', 'Sésame'] }),
  known('Pain de mie', { contains: ['Gluten'], mayContain: ['Lait', 'Œufs', 'Soja', 'Sésame'] }),
  known('Tortillas de blé', { contains: ['Gluten'], aliases: ['tortillas', 'wraps'], mayContain: ['Lait'] }),

  // Frais
  known('Beurre', { contains: ['Lait'] }),
  known('Crème fraîche', { contains: ['Lait'], aliases: ['crème', 'crème liquide', 'crème épaisse'] }),
  known('Fromage râpé', { contains: ['Lait'], mayContain: ['Œufs'], aliases: ['gruyère', 'emmental', 'parmesan', 'comté'] }),
  known('Lait', { contains: ['Lait'] }),
  known('Mozzarella', { contains: ['Lait'] }),
  known('Œufs', { contains: ['Œufs'] }),
  known('Pâte à pizza', { contains: ['Gluten'], mayContain: ['Lait', 'Œufs', 'Soja'] }),
  known('Pâte brisée', { contains: ['Gluten'], mayContain: ['Lait', 'Œufs', 'Soja'] }),
  known('Yaourt nature', { contains: ['Lait'], aliases: ['yaourt'] }),

  // Viandes et poissons
  known('Blancs de poulet', { contains: ['Viande'], aliases: ['escalope de poulet', 'filet de poulet'] }),
  known('Bœuf à braiser', { contains: ['Viande'], aliases: ['bœuf à mijoter', 'paleron'] }),
  known('Bœuf haché', { contains: ['Viande'], aliases: ['steak haché', 'viande hachée'] }),
  known('Cuisses de poulet', { contains: ['Viande'] }),
  known('Filets de poisson blanc', { contains: ['Poisson'], aliases: ['cabillaud', 'colin', 'filet de cabillaud', 'filet de colin'] }),
  known('Jambon blanc', { contains: ['Viande', 'Porc'], aliases: ['jambon'], mayContain: ['Lait', 'Soja'] }),
  known('Lardons', { contains: ['Viande', 'Porc'], mayContain: ['Lait'] }),
  known('Pavés de saumon', { contains: ['Poisson'], aliases: ['saumon', 'filet de saumon'] }),
  known('Poulet entier', { contains: ['Viande'], aliases: ['poulet', 'poulet fermier'] }),
  known('Saucisses de porc', {
    contains: ['Viande', 'Porc'], aliases: ['saucisse', 'saucisses de Toulouse', 'chipolatas'],
    mayContain: ['Gluten', 'Lait', 'Soja', 'Moutarde', 'Céleri', 'Sulfites'],
  }),
  known('Sauté de dinde', { contains: ['Viande'], aliases: ['dinde', 'escalope de dinde'] }),

  // Absents du carnet : ils servent à repérer un ingrédient évité dans les autres recettes.
  known('Amandes', { contains: ['Fruits à coque'], aliases: ['poudre d’amande', 'amandes en poudre'] }),
  known('Cacahuètes', { contains: ['Arachides'], aliases: ['beurre de cacahuète', 'arachide', 'huile d’arachide'] }),
  known('Crevettes', { contains: ['Crustacés'], aliases: ['crabe', 'homard', 'langoustine', 'gambas'] }),
  known('Fromage', { contains: ['Lait'], aliases: ['feta', 'chèvre', 'camembert', 'ricotta', 'mascarpone', 'raclette', 'fromage de chèvre'] }),
  known('Graines de sésame', { contains: ['Sésame'], aliases: ['sésame', 'tahini', 'huile de sésame'] }),
  known('Moules', { contains: ['Mollusques'], aliases: ['huîtres', 'calamar', 'saint-jacques', 'noix de saint-jacques'] }),
  known('Moutarde', { contains: ['Moutarde'], mayContain: ['Sulfites'] }),
  known('Noix', { contains: ['Fruits à coque'], aliases: ['noisettes', 'noix de cajou', 'pistaches', 'noix de pécan'] }),
  known('Porc', { contains: ['Viande', 'Porc'], aliases: ['bacon', 'chorizo', 'saucisson', 'rôti de porc', 'filet mignon', 'côte de porc'] }),
  known('Céleri', { contains: ['Céleri'], aliases: ['céleri-rave', 'branche de céleri'] }),
  known('Tofu', { contains: ['Soja'] }),
  known('Viande', { contains: ['Viande'], aliases: ['bœuf', 'veau', 'agneau', 'canard', 'steak', 'merguez', 'gigot'] }),
  known('Poisson', { contains: ['Poisson'], aliases: ['sardines', 'truite', 'anchois', 'maquereau'] }),
  known('Vin', { contains: ['Alcool', 'Sulfites'], aliases: ['vin blanc', 'vin rouge', 'bière', 'cognac', 'rhum'] }),
]

// « Lait de coco » n'est pas du lait, « crème dessert » n'est pas de la crème : le mot qui suit
// un nom connu peut en changer le sens.
// « san » : `toWords` retire le s final de « sans ».
const OTHER_THING = new Set([
  'de', 'd', 'du', 'des', 'a', 'au', 'aux', 'san', 'vegetal', 'vegetale', 'vegan', 'dessert', 'solaire', 'sablee', 'feuilletee', 'brulee',
])

// Du nom le plus long au plus court : « tomates concassées » passe avant « tomates ».
const names = knownIngredients
  .flatMap((ingredient) => [ingredient.name, ...ingredient.aliases].map((name) => ({ words: toWords(name).trim(), ingredient })))
  .sort((a, b) => b.words.length - a.words.length)

interface Identified {
  words: string
  ingredient: KnownIngredient | undefined
}

// Le carnet compare chaque ingrédient à chaque produit : sans mémoire, le même nom serait
// analysé des centaines de fois à chaque affichage.
const cache = new Map<string, Identified>()

function analyse(name: string): Identified {
  const cached = cache.get(name)
  if (cached) return cached
  const words = toWords(name).trim()
  const result = { words, ingredient: search(words) }
  cache.set(name, result)
  return result
}

/** Reconnaît « Lait demi-écrémé » ou « Oeuf », sinon undefined. */
export function identify(name: string): KnownIngredient | undefined {
  return analyse(name).ingredient
}

function search(words: string): KnownIngredient | undefined {
  return names.find((candidate) => {
    if (words === candidate.words) return true
    if (!words.startsWith(`${candidate.words} `)) return false
    const next = words.slice(candidate.words.length + 1).split(' ')[0] ?? ''
    return !OTHER_THING.has(next)
  })?.ingredient
}

/** Même ingrédient, au pluriel ou au nom près. */
export function isSameIngredient(a: string, b: string): boolean {
  const first = analyse(a)
  const second = analyse(b)
  return first.words === second.words || (first.ingredient !== undefined && first.ingredient === second.ingredient)
}
