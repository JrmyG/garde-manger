import { suggestAisle } from './aisles'
import { formatDay, isDay } from './dates'
import { UserError } from './errors'
import { mealId } from './meals'
import { compatibleUnits, formatQuantity, parseQuantity, roundQuantity, unitLabels } from './quantity'
import { findProduct, type ShoppingLine } from './shopping'
import { avoidRules, avoidsNothing, emptyProfile, weekRules } from './profile'
import { nextExpiry, totalQuantity } from './stock'
import { cleanName, normalizeName } from './text'
import { units, type Aisle, type Moment, type Product, type Profile, type Recipe, type Unit } from './types'

export const importTypes = ['stock', 'shopping', 'receipt', 'week'] as const
export type ImportType = (typeof importTypes)[number]

/** Produit lu dans la réponse de l'IA. null : l'IA ne sait pas, ou la valeur est inutilisable. */
export interface ImportedItem {
  name: string
  quantity: number | null
  unit: Unit | null
  /** Contenu imprimé sur l'emballage, quand le reste ne se voit pas. */
  labelQuantity: number | null
  aisleId: string | null
  price: number | null
  expiresOn: string | null
}

export interface ImportedMeal {
  day: string
  moment: Moment
  title: string
  /** Nom de la recette à cuisiner, ou null. */
  recipe: string | null
  note: string | null
}

export interface ImportedWeek {
  recipes: Omit<Recipe, 'id'>[]
  meals: ImportedMeal[]
}

export interface AiReply {
  type: ImportType
  items: ImportedItem[]
  /** Ce que l'IA a vu sans pouvoir le lire : un pense-bête, jamais enregistré. */
  unread: string[]
  /** Total imprimé sur le ticket, pour repérer un oubli. */
  total: number | null
  /** Seulement pour le type « week ». */
  week: ImportedWeek | null
}

interface PromptContext {
  aisles: readonly Aisle[]
  products: readonly Product[]
  lines: readonly ShoppingLine[]
  profile: Profile | null
  today: string
}

const tasks: Record<ImportType, string> = {
  stock: 'Voici des photos de mes placards ou de mon frigo. Liste les produits que tu vois.',
  shopping:
    'Fais ma liste de courses à partir de notre conversation, ou de ce que je joins (photo, texte, recette).',
  receipt: 'Voici mon ticket de caisse. Liste les produits achetés.',
  week: 'Prépare mes repas de la semaine avec leurs recettes, et la liste de ce qu’il me manque. Si un planning est déjà validé dans notre conversation, reprends-le fidèlement. Sinon, demande-moi mes contraintes, propose un planning et attends mon accord.',
}

const typeRules: Record<ImportType, string[]> = {
  stock: [
    '"quantity" : ce qu’il reste vraiment. Si l’emballage cache le contenu, mets null.',
    '"labelQuantity" : le contenu imprimé sur l’emballage, dans la même unité, sinon null.',
    '"expiresOn" : la date de péremption si tu la lis, au format AAAA-MM-JJ, sinon null.',
    '"price" : toujours null.',
    '"unread" : décris en quelques mots chaque produit caché ou illisible et son emplacement.',
  ],
  shopping: [
    '"quantity" : la quantité à acheter, ou null.',
    '"price" : ton estimation du prix de la ligne entière en euros, ou null.',
    '"labelQuantity" et "expiresOn" : toujours null.',
  ],
  receipt: [
    '"name" : un nom clair, sans les abréviations du ticket.',
    '"quantity" : la quantité totale achetée. Deux briques de 1 L font 2 avec l’unité "l". Si le ticket ne le dit pas, mets null.',
    '"price" : le prix payé pour la ligne entière en euros, remise déduite.',
    '"labelQuantity" et "expiresOn" : toujours null.',
    '"total" : le montant total du ticket en euros.',
    'Ignore les sacs, consignes, moyens de paiement et informations de fidélité.',
    '"unread" : recopie les lignes que tu ne comprends pas.',
  ],
  week: [
    '"items" : seulement ce que je dois acheter. "price" : ton estimation pour la ligne entière en euros, ou null.',
    '"labelQuantity" et "expiresOn" : toujours null.',
    '"meals" : un élément par repas. "day" au format AAAA-MM-JJ, "moment" vaut "midi" ou "soir".',
    '"recipe" : le nom exact d’une recette de "recipes", seulement le jour où je la cuisine. Pour des restes ou un repas dehors, mets null.',
    '"note" : ce que je dois faire (réchauffer, sortir du congélateur la veille…), ou null.',
    '"recipes" : quantités pour le nombre de portions de "servings". Donne le poids ou le volume réellement utilisé.',
    'Dans les ingrédients, "quantity" vaut null pour ce qui ne se mesure pas, comme le sel.',
    'Utilise d’abord ce qui périme le plus tôt dans mon stock.',
  ],
}

/** Consigne complète : elle suffit à elle seule dans une nouvelle conversation. */
export function buildPrompt(type: ImportType, { aisles, products, lines, profile, today }: PromptContext): string {
  const example = {
    app: 'garde-manger',
    type,
    items: [
      { name: 'Exemple', quantity: 1.5, unit: 'l', labelQuantity: null, aisle: aisles[0]?.name ?? null, price: null, expiresOn: null },
    ],
    unread: [],
    total: null,
    ...(type === 'week' && {
      meals: [{ day: '2027-01-02', moment: 'soir', title: 'Gratin de pâtes', recipe: 'Gratin de pâtes', note: null }],
      recipes: [
        {
          name: 'Gratin de pâtes',
          servings: 2,
          ingredients: [{ name: 'Pâtes', quantity: 200, unit: 'g' }],
          steps: ['Cuire les pâtes.', 'Gratiner 15 minutes.'],
        },
      ],
    }),
  }
  const known = new Map(products.map(({ name, unit }) => [normalizeName(name), `${name} (${unit})`]))
  for (const { name, unit } of lines) known.set(normalizeName(name), `${name} (${unit})`)

  const rules = [
    'Une ligne par produit. Une valeur inconnue vaut null : ne devine jamais.',
    `"unit" : ${units.join(', ')}. Utilise "piece" pour ce qui se compte.`,
    `"aisle" : un de mes rayons, recopié exactement, sinon null. Mes rayons : ${aisles.map(({ name }) => name).join(', ')}.`,
    ...typeRules[type],
  ]
  if (known.size > 0) {
    rules.push(`Si un produit est déjà dans cette liste, reprends son nom exact et son unité : ${[...known.values()].join(', ')}.`)
  }
  // Les photos et le ticket n'ont pas besoin du profil : on ne donne pas ses allergies pour rien.
  if (type === 'shopping' && profile?.avoid && !avoidsNothing(profile.avoid)) rules.push(...avoidRules(profile.avoid))
  if (type === 'week') {
    rules.push(...weekRules(profile ?? emptyProfile, today))
    const stock = products
      .filter(({ lots }) => lots.length > 0)
      .map((product) => {
        const expiry = nextExpiry(product)
        const amount = `${product.name} : ${formatQuantity(totalQuantity(product.lots), product.unit)}`
        return expiry === null ? amount : `${amount} (périme le ${formatDay(expiry)})`
      })
    rules.push(`Mon stock : ${stock.length > 0 ? stock.join(', ') : 'vide, demande-moi ce que j’ai'}.`)
  }
  return [
    tasks[type],
    type === 'week'
      ? 'Quand tout est validé, réponds uniquement avec un bloc de code JSON complet, sans commentaire, de cette forme :'
      : 'Réponds uniquement avec un bloc de code JSON complet, sans commentaire, de cette forme :',
    JSON.stringify(example),
    'Règles :',
    ...rules.map((rule) => `- ${rule}`),
  ].join('\n')
}

/** Le message contient un exemple lisible : collé par erreur à la place de la réponse, il passerait pour elle. */
export function isPrompt(text: string): boolean {
  return Object.values(tasks).some((task) => text.trimStart().startsWith(task))
}

/**
 * Lit la réponse collée. Contrairement à une sauvegarde, une valeur douteuse n'arrête rien :
 * elle devient null, et l'aperçu demande de la compléter.
 */
export function parseReply(text: string, aisles: readonly Aisle[]): AiReply {
  let content: unknown
  try {
    // L'IA ajoute parfois une phrase ou ```json autour du bloc.
    content = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    throw new UserError('Réponse illisible ou incomplète. Copie toute la réponse de ton IA, puis recommence.')
  }
  const reply = content as Record<string, unknown>
  const type = importTypes.find((known) => known === reply.type)
  if (!type || !Array.isArray(reply.items)) {
    throw new UserError('Cette réponse n’a pas la forme attendue. Renvoie le message à ton IA, puis recommence.')
  }
  const items = reply.items.flatMap((value) => readItem(value, aisles) ?? [])
  const unread = Array.isArray(reply.unread) ? reply.unread.filter((note) => typeof note === 'string') : []
  const week = type === 'week' ? readWeek(reply, unread) : null
  // Une semaine peut n'avoir rien à acheter, mais pas être vide.
  if (week ? week.meals.length + week.recipes.length === 0 : items.length === 0) {
    throw new UserError(week ? 'Ton IA n’a donné ni repas ni recette.' : 'Ton IA n’a reconnu aucun produit.')
  }
  return { type, items, unread, total: readPrice(reply.total), week }
}

/** Ce qui est illisible rejoint `unread`, pour que rien ne disparaisse en silence. */
function readWeek(reply: Record<string, unknown>, unread: string[]): ImportedWeek {
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
  const recipes = list(reply.recipes).flatMap((value) => {
    const recipe = readRecipe(value)
    if (!recipe) unread.push('Une recette illisible')
    return recipe ?? []
  })
  // Une Map par créneau : si l'IA donne deux repas pour le même soir, le dernier gagne.
  const meals = new Map<string, ImportedMeal>()
  for (const value of list(reply.meals)) {
    const meal = readMeal(value)
    if (meal) meals.set(mealId(meal.day, meal.moment), meal)
    else unread.push('Un repas illisible')
  }
  return { recipes, meals: [...meals.values()] }
}

function readRecipe(value: unknown): Omit<Recipe, 'id'> | null {
  if (typeof value !== 'object' || value === null) return null
  const { name, servings, ingredients, steps } = value as Record<string, unknown>
  if (typeof name !== 'string' || name.trim() === '' || !Array.isArray(ingredients)) return null
  return {
    name: cleanName(name),
    servings: readQuantity(servings) ?? 1,
    ingredients: ingredients.flatMap((ingredient) => {
      const item = readItem(ingredient, [])
      if (!item) return []
      // Sans unité connue, le nombre ne veut rien dire.
      return { name: item.name, quantity: item.unit === null ? null : item.quantity, unit: item.unit ?? 'piece' }
    }),
    steps: readTexts(steps),
  }
}

function readMeal(value: unknown): ImportedMeal | null {
  if (typeof value !== 'object' || value === null) return null
  const { day, moment, title, recipe, note } = value as Record<string, unknown>
  if (typeof day !== 'string' || !isDay(day) || typeof title !== 'string' || title.trim() === '') return null
  if (moment !== 'midi' && moment !== 'soir') return null
  return {
    day,
    moment: moment === 'midi' ? 'lunch' : 'dinner',
    title: cleanName(title),
    recipe: readTexts([recipe])[0] ?? null,
    note: readTexts([note])[0] ?? null,
  }
}

function readTexts(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((text) => (typeof text === 'string' && text.trim() !== '' ? text.trim() : []))
}

function readItem(value: unknown, aisles: readonly Aisle[]): ImportedItem | null {
  if (typeof value !== 'object' || value === null) return null
  const item = value as Record<string, unknown>
  const name = typeof item.name === 'string' ? cleanName(item.name) : ''
  if (name === '') return null

  const aisleName = typeof item.aisle === 'string' ? normalizeName(item.aisle) : ''
  const aisle = aisles.find((candidate) => normalizeName(candidate.name) === aisleName)
  return {
    name,
    quantity: readQuantity(item.quantity),
    unit: readUnit(item.unit),
    labelQuantity: readQuantity(item.labelQuantity),
    aisleId: aisle?.id ?? suggestAisle(name, aisles),
    price: readPrice(item.price),
    expiresOn: typeof item.expiresOn === 'string' && isDay(item.expiresOn) ? item.expiresOn : null,
  }
}

function readQuantity(value: unknown): number | null {
  // String(1e21) ou « environ 2 » : parseQuantity refuse. 0 : quantité inconnue.
  return typeof value === 'number' || typeof value === 'string' ? parseQuantity(String(value)) || null : null
}

function readUnit(value: unknown): Unit | null {
  if (typeof value !== 'string') return null
  const text = normalizeName(value)
  if (text === 'pieces') return 'piece'
  return units.find((unit) => unit === text || normalizeName(unitLabels[unit]) === text) ?? null
}

function readPrice(value: unknown): number | null {
  return typeof value === 'number' && value >= 0 && value < 1_000_000 ? Math.round(value * 100) / 100 : null
}

/** Quantité et unité à préremplir. Sans unité utilisable pour ce produit, le nombre n'a pas de sens. */
export function startingQuantity(
  item: ImportedItem,
  products: readonly Product[],
): { quantity: number | null; labelQuantity: number | null; unit: Unit } {
  const product = findProduct(products, item.name)
  const usable = item.unit !== null && (!product || compatibleUnits(product.unit).includes(item.unit))
  if (usable && item.unit !== null) {
    return { quantity: item.quantity, labelQuantity: item.labelQuantity, unit: item.unit }
  }
  return { quantity: null, labelQuantity: null, unit: product?.unit ?? 'piece' }
}

/** Raccourcis quand on connaît l'emballage mais pas le reste. */
export const fillLevels = [
  { label: 'Plein', part: 1 },
  { label: 'Moitié', part: 0.5 },
  { label: 'Presque vide', part: 0.1 },
]

export function remaining(labelQuantity: number, part: number): number {
  return roundQuantity(labelQuantity * part)
}
