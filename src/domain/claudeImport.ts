import { suggestAisle } from './aisles'
import { isDay } from './dates'
import { UserError } from './errors'
import { compatibleUnits, parseQuantity, roundQuantity, unitLabels } from './quantity'
import { findProduct, type ShoppingLine } from './shopping'
import { cleanName, normalizeName } from './text'
import { units, type Aisle, type Product, type Unit } from './types'

export const importTypes = ['stock', 'shopping', 'receipt'] as const
export type ImportType = (typeof importTypes)[number]

/** Produit lu dans la réponse de Claude. null : Claude ne sait pas, ou la valeur est inutilisable. */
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

export interface ClaudeReply {
  type: ImportType
  items: ImportedItem[]
  /** Ce que Claude a vu sans pouvoir le lire : un pense-bête, jamais enregistré. */
  unread: string[]
  /** Total imprimé sur le ticket, pour repérer un oubli. */
  total: number | null
}

interface PromptContext {
  aisles: readonly Aisle[]
  products: readonly Product[]
  lines: readonly ShoppingLine[]
}

const tasks: Record<ImportType, string> = {
  stock: 'Voici des photos de mes placards ou de mon frigo. Liste les produits que tu vois.',
  shopping:
    'Fais ma liste de courses à partir de notre conversation, ou de ce que je joins (photo, texte, recette).',
  receipt: 'Voici mon ticket de caisse. Liste les produits achetés.',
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
}

/** Consigne complète : elle suffit à elle seule dans une nouvelle conversation. */
export function buildPrompt(type: ImportType, { aisles, products, lines }: PromptContext): string {
  const example = {
    app: 'garde-manger',
    type,
    items: [
      { name: 'Exemple', quantity: 1.5, unit: 'l', labelQuantity: null, aisle: aisles[0]?.name ?? null, price: null, expiresOn: null },
    ],
    unread: [],
    total: null,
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
  return [
    tasks[type],
    'Réponds uniquement avec un bloc de code JSON complet, sans commentaire, de cette forme :',
    JSON.stringify(example),
    'Règles :',
    ...rules.map((rule) => `- ${rule}`),
  ].join('\n')
}

/**
 * Lit la réponse collée. Contrairement à une sauvegarde, une valeur douteuse n'arrête rien :
 * elle devient null, et l'aperçu demande de la compléter.
 */
export function parseReply(text: string, aisles: readonly Aisle[]): ClaudeReply {
  let content: unknown
  try {
    // Claude ajoute parfois une phrase ou ```json autour du bloc.
    content = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    throw new UserError('Réponse illisible ou incomplète. Copie tout le bloc JSON de Claude, puis recommence.')
  }
  const reply = content as Record<string, unknown>
  const type = importTypes.find((known) => known === reply.type)
  if (!type || !Array.isArray(reply.items)) {
    throw new UserError('Cette réponse ne suit pas la consigne. Recopie la consigne dans Claude, puis recommence.')
  }
  const items = reply.items.flatMap((value) => readItem(value, aisles) ?? [])
  if (items.length === 0) throw new UserError('Claude n’a reconnu aucun produit.')

  const unread = Array.isArray(reply.unread) ? reply.unread.filter((note) => typeof note === 'string') : []
  return { type, items, unread, total: readPrice(reply.total) }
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
