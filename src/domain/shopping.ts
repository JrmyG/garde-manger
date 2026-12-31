import { convertQuantity, roundQuantity } from './quantity'
import { isLow } from './stock'
import { isSameName, normalizeName } from './text'
import type { Aisle, Product, ShoppingItem, Unit } from './types'

/** Article prêt à afficher : un article lié prend nom, unité et rayon de son produit. */
export interface ShoppingLine {
  item: ShoppingItem
  name: string
  unit: Unit
  aisleId: string | null
}

export function toLines(items: readonly ShoppingItem[], products: readonly Product[]): ShoppingLine[] {
  return items.flatMap((item) => {
    // Après ce test, TypeScript sait que l'article est lié et que `productId` existe.
    const source = item.kind === 'free' ? item : products.find(({ id }) => id === item.productId)
    return source ? [{ item, name: source.name, unit: source.unit, aisleId: source.aisleId }] : []
  })
}

/** Retire les articles liés à un produit qui n'existe plus. */
export function withoutOrphans(items: readonly ShoppingItem[], products: readonly Product[]): ShoppingItem[] {
  const known = new Set(products.map(({ id }) => id))
  return items.filter((item) => item.kind === 'free' || known.has(item.productId))
}

export function findLine(lines: readonly ShoppingLine[], name: string): ShoppingLine | undefined {
  return lines.find((line) => isSameName(line.name, name))
}

/** Produit du garde-manger qui porte ce nom. Les noms y sont uniques. */
export function findProduct(products: readonly Product[], name: string): Product | undefined {
  return products.find((product) => isSameName(product.name, name))
}

/** « À racheter ? » : produits presque épuisés et absents des courses. Calculé, jamais stocké. */
export function suggestRestock(products: readonly Product[], lines: readonly ShoppingLine[]): Product[] {
  // Un Set plutôt que `findLine` : chaque nom n'est préparé qu'une fois, même avec 200 produits.
  const listed = new Set(lines.map(({ name }) => normalizeName(name)))
  return products
    .filter((product) => isLow(product) && !listed.has(normalizeName(product.name)))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

export interface AisleGroup<T> {
  id: string | null
  name: string
  lines: T[]
}

/** Groupes non vides, dans l'ordre des rayons. « Sans rayon » vient en dernier. */
// Générique : accepte tout ce qui a un nom et un rayon, article de courses ou produit.
export function groupByAisle<T extends { name: string; aisleId: string | null }>(
  lines: readonly T[],
  aisles: readonly Aisle[],
): AisleGroup<T>[] {
  const known = new Set(aisles.map(({ id }) => id))
  const sorted = [...lines].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const groups: AisleGroup<T>[] = aisles.map(({ id, name }) => ({
    id,
    name,
    lines: sorted.filter((line) => line.aisleId === id),
  }))
  groups.push({
    id: null,
    name: 'Sans rayon',
    lines: sorted.filter((line) => line.aisleId === null || !known.has(line.aisleId)),
  })
  return groups.filter((group) => group.lines.length > 0)
}

/** Lie un article libre à un produit. Une quantité impossible à convertir est à redonner. */
export function linkItem(item: ShoppingItem, from: Unit, product: Product): ShoppingItem {
  const quantity = item.quantity === null ? null : convertQuantity(item.quantity, from, product.unit)
  return {
    id: item.id,
    checked: item.checked,
    price: item.price,
    quantity: quantity || null, // 0 après arrondi : quantité inconnue
    kind: 'linked',
    productId: product.id,
  }
}

/** Produits connus à proposer pendant la saisie, sauf ceux déjà dans la liste. */
export function suggestProducts(
  search: string,
  products: readonly Product[],
  lines: readonly ShoppingLine[],
  limit = 4,
): Product[] {
  const text = normalizeName(search)
  if (text === '') return []
  return products
    .filter(({ name }) => normalizeName(name).includes(text) && !findLine(lines, name))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    .slice(0, limit)
}

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100
}

/** Lit un prix (« 3,50 » ou « 3.5 € »). Renvoie null s'il n'est pas valable. */
export function parsePrice(input: string): number | null {
  const compact = input.replace(/[\s€]/g, '')
  if (!/^\d{1,6}([.,]\d{1,2})?$/.test(compact)) return null
  return Number(compact.replace(',', '.'))
}

const priceFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export function formatPrice(value: number): string {
  return priceFormat.format(value)
}

/** Prix de la ligne après un changement de quantité : deux fois plus coûte deux fois plus. */
export function scalePrice(
  price: number,
  before: { quantity: number; unit: Unit },
  after: { quantity: number; unit: Unit },
): number {
  // On convertit l'ancienne quantité vers la nouvelle unité pour comparer des nombres comparables.
  const previous = convertQuantity(before.quantity, before.unit, after.unit)
  if (!previous || after.quantity <= 0) return price
  return roundPrice((price * roundQuantity(after.quantity)) / previous)
}

export function estimateTotal(items: readonly { price: number | null }[]): { total: number; missing: number } {
  return {
    total: roundPrice(items.reduce((sum, { price }) => sum + (price ?? 0), 0)),
    missing: items.filter(({ price }) => price === null).length,
  }
}
