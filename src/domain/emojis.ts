import { toWords } from './text'

const aisleEmojis: Record<string, string> = {
  produce: '🥕',
  'meat-fish': '🥩',
  fresh: '🧀',
  bakery: '🥖',
  grocery: '🥫',
  drinks: '🧃',
  frozen: '🧊',
  household: '🧻',
}

// La première règle trouvée gagne : « pomme de terre » avant « pomme », « jus » avant « orange ».
const foodEmojis: readonly (readonly [emoji: string, keywords: readonly string[]])[] = [
  ['🧻', ['papier toilette', 'essuie-tout', 'mouchoir']],
  ['🧼', ['savon', 'gel douche', 'shampoing', 'liquide vaisselle']],
  ['🧽', ['éponge']],
  ['🧺', ['lessive']],
  ['🥥', ['coco']],
  ['🥜', ['cacahuète', 'arachide']],
  ['🥔', ['pomme de terre', 'patate']],
  ['🧃', ['jus']],
  ['🍨', ['glace', 'sorbet']],
  ['🥧', ['tarte', 'quiche']],
  ['🍕', ['pizza']],
  ['🍲', ['soupe', 'velouté']],
  ['🥤', ['soda', 'cola', 'limonade']],
  ['🍺', ['bière']],
  ['🍷', ['vin']],
  ['💧', ['eau']],
  ['🥐', ['croissant']],
  ['🥖', ['baguette']],
  ['🍞', ['pain', 'brioche', 'pain de mie']],
  ['🍗', ['poulet', 'dinde']],
  ['🥓', ['lardon', 'bacon', 'jambon']],
  ['🦐', ['crevette']],
  ['🐟', ['poisson', 'saumon', 'cabillaud', 'thon', 'sardine']],
  ['🥩', ['steak', 'boeuf', 'viande', 'veau', 'porc', 'agneau']],
  ['🧈', ['beurre']],
  ['🧀', ['fromage', 'emmental', 'comté', 'mozzarella', 'parmesan', 'chèvre', 'feta']],
  ['🥚', ['oeuf']],
  ['🍫', ['chocolat']],
  ['🥛', ['lait', 'yaourt', 'crème']],
  ['🍪', ['biscuit', 'cookie']],
  ['🍯', ['miel']],
  ['🧂', ['sel']],
  ['☕', ['café']],
  ['🍵', ['thé', 'tisane']],
  ['🍚', ['riz']],
  ['🍝', ['pâte', 'spaghetti', 'coquillette', 'nouille']],
  ['🍎', ['pomme', 'compote']],
  ['🍌', ['banane']],
  ['🍊', ['orange', 'clémentine', 'mandarine']],
  ['🍋', ['citron']],
  ['🍐', ['poire']],
  ['🍓', ['fraise']],
  ['🍇', ['raisin']],
  ['🥑', ['avocat']],
  ['🥝', ['kiwi']],
  ['🍅', ['tomate']],
  ['🥕', ['carotte']],
  ['🥒', ['concombre', 'courgette']],
  ['🍆', ['aubergine']],
  ['🧅', ['oignon', 'échalote']],
  ['🧄', ['ail']],
  ['🥬', ['salade', 'épinard', 'chou', 'poireau']],
  ['🥦', ['brocoli']],
  ['🍄', ['champignon']],
  ['🌽', ['maïs']],
]

export function aisleEmoji(aisleId: string | null): string | null {
  return (aisleId !== null && aisleEmojis[aisleId]) || null
}

// Préparés une seule fois : la liste du placard cherche un emoji pour chaque produit.
const rules = foodEmojis.map(([emoji, keywords]) => ({ emoji, words: keywords.map(toWords) }))

/** Emoji d'un produit d'après son nom, sinon celui de son rayon, sinon rien. */
export function foodEmoji(name: string, aisleId: string | null): string | null {
  const words = toWords(name)
  const rule = rules.find((candidate) => candidate.words.some((keyword) => words.includes(keyword)))
  return rule?.emoji ?? aisleEmoji(aisleId)
}
