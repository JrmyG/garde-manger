import { daysBetween, toDay } from './dates'
import { UserError } from './errors'
import { units, type Aisle, type Lot, type Product, type ShoppingItem } from './types'

const APP = 'garde-manger'
/** Version du fichier, indépendante de celle de la base. À augmenter si son contenu change de forme. */
const FORMAT_VERSION = 1
const REMINDER_DAYS = 7
/** Pas de rappel « jamais sauvegardé » pour quelques produits d'essai. */
const REMINDER_MIN_PRODUCTS = 5

export interface AppData {
  products: Product[]
  shoppingItems: ShoppingItem[]
  aisles: Aisle[]
}

export interface Backup extends AppData {
  /** Date et heure au format ISO. */
  exportedAt: string
}

export function serializeBackup({ products, shoppingItems, aisles }: AppData, now: Date): string {
  const content = {
    app: APP,
    formatVersion: FORMAT_VERSION,
    exportedAt: now.toISOString(),
    products,
    shoppingItems,
    aisles,
  }
  return JSON.stringify(content, null, 2)
}

// .txt et non .json : Chrome ne sait pas partager un fichier .json.
export function backupFileName(now: Date): string {
  return `${APP}-${toDay(now)}.txt`
}

/** Message à afficher s'il est temps de sauvegarder, sinon null. */
export function backupReminder(lastBackup: string | null, today: string, productCount: number): string | null {
  if (lastBackup === null) {
    return productCount >= REMINDER_MIN_PRODUCTS ? 'Tes données ne sont pas encore sauvegardées.' : null
  }
  const days = daysBetween(toDay(new Date(lastBackup)), today)
  return days > REMINDER_DAYS ? `Dernière sauvegarde il y a ${days} jours.` : null
}

/**
 * Lit une sauvegarde. Tout est vérifié avant de renvoyer quoi que ce soit : l'import
 * efface les données actuelles, un fichier abîmé ne doit donc jamais arriver jusqu'à la base.
 */
export function parseBackup(text: string): Backup {
  let content: unknown
  try {
    content = JSON.parse(text)
  } catch {
    throw new UserError('Ce fichier n’est pas une sauvegarde de Garde-manger, ou il est incomplet.')
  }
  if (!isRecord(content) || content.app !== APP) {
    throw new UserError('Ce fichier n’est pas une sauvegarde de Garde-manger.')
  }
  if (typeof content.formatVersion === 'number' && content.formatVersion > FORMAT_VERSION) {
    throw new UserError('Cette sauvegarde vient d’une version plus récente. Mets d’abord l’app à jour.')
  }
  if (content.formatVersion !== FORMAT_VERSION) damaged('version')

  const exportedAt = readText(content.exportedAt, 'date de sauvegarde')
  if (Number.isNaN(Date.parse(exportedAt))) damaged('date de sauvegarde')

  const aisles = readList(content.aisles, 'rayons', readAisle)
  const aisleIds = new Set(aisles.map(({ id }) => id))
  const products = readList(content.products, 'produits', (value) => readProduct(value, aisleIds))
  const productIds = new Set(products.map(({ id }) => id))
  const shoppingItems = readList(content.shoppingItems, 'courses', (value) =>
    readShoppingItem(value, aisleIds, productIds),
  )
  return { exportedAt, products, shoppingItems, aisles }
}

// JSON.parse peut renvoyer n'importe quoi. `unknown` oblige à vérifier chaque valeur avant de
// s'en servir, là où `any` laisserait tout passer. Chaque fonction ci-dessous reconstruit un
// objet sûr, sans les champs inconnus.

// `never` : la fonction ne rend jamais la main, TypeScript le sait après l'appel.
function damaged(where: string): never {
  throw new UserError(`Cette sauvegarde est abîmée (${where}). Tes données n’ont pas changé.`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readRecord(value: unknown, where: string): Record<string, unknown> {
  return isRecord(value) ? value : damaged(where)
}

function readText(value: unknown, where: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value : damaged(where)
}

function readNumber(value: unknown, where: string): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : damaged(where)
}

function readPositive(value: unknown, where: string): number {
  return readNumber(value, where) || damaged(where)
}

/** Lit une liste et refuse deux éléments de même identifiant : l'un écraserait l'autre. */
function readList<T extends { id: string }>(value: unknown, where: string, read: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) damaged(where)
  const list = value.map(read)
  if (new Set(list.map(({ id }) => id)).size !== list.length) damaged(where)
  return list
}

function readUnit(value: unknown, where: string) {
  return units.find((unit) => unit === value) ?? damaged(where)
}

/** Un rayon disparu n'empêche pas l'import : l'élément passe en « Sans rayon ». */
function readAisleId(value: unknown, known: Set<string>): string | null {
  return typeof value === 'string' && known.has(value) ? value : null
}

function readDay(value: unknown, where: string): string | null {
  if (value === null) return null
  const day = readText(value, where)
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN
  // « 2027-02-30 » a la bonne forme mais n'existe pas : on compare après relecture.
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) damaged(where)
  return day
}

function readAisle(value: unknown): Aisle {
  const aisle = readRecord(value, 'rayons')
  return {
    id: readText(aisle.id, 'rayons'),
    name: readText(aisle.name, 'rayons'),
    position: readNumber(aisle.position, 'rayons'),
  }
}

function readProduct(value: unknown, aisleIds: Set<string>): Product {
  const product = readRecord(value, 'produits')
  const name = readText(product.name, 'produits')
  const where = `produit « ${name} »`
  return {
    id: readText(product.id, where),
    name,
    unit: readUnit(product.unit, where),
    aisleId: readAisleId(product.aisleId, aisleIds),
    lowThreshold: readNumber(product.lowThreshold, where),
    lots: readList(product.lots, where, (lot) => readLot(lot, where)),
  }
}

function readLot(value: unknown, where: string): Lot {
  const lot = readRecord(value, where)
  return {
    id: readText(lot.id, where),
    quantity: readPositive(lot.quantity, where),
    expiresOn: readDay(lot.expiresOn, where),
  }
}

function readShoppingItem(value: unknown, aisleIds: Set<string>, productIds: Set<string>): ShoppingItem {
  const where = 'courses'
  const item = readRecord(value, where)
  if (typeof item.checked !== 'boolean') damaged(where)
  const base = {
    id: readText(item.id, where),
    quantity: item.quantity === null ? null : readPositive(item.quantity, where),
    checked: item.checked,
    price: item.price === null ? null : readNumber(item.price, where),
  }
  if (item.kind === 'linked') {
    const productId = readText(item.productId, where)
    if (!productIds.has(productId)) damaged(where)
    return { ...base, kind: 'linked', productId }
  }
  if (item.kind !== 'free') damaged(where)
  return {
    ...base,
    kind: 'free',
    name: readText(item.name, where),
    unit: readUnit(item.unit, where),
    aisleId: readAisleId(item.aisleId, aisleIds),
  }
}
