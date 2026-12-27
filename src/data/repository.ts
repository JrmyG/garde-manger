import { suggestAisle } from '../domain/aisles'
import type { AppData } from '../domain/backup'
import { UserError } from '../domain/errors'
import { convertQuantity } from '../domain/quantity'
import { findLine, findProduct, linkItem, toLines } from '../domain/shopping'
import { convertLots, putLot, setTotal } from '../domain/stock'
import { cleanName, normalizeName } from '../domain/text'
import type { Aisle, Lot, Product, Unit } from '../domain/types'
import type { Database } from './db'

// Dans une transaction IndexedDB, n'attendre que la base : elle se ferme toute seule
// dès qu'on attend autre chose. Les vérifications se font donc avant la première écriture.

/** Rayon existant, rayon à créer, ou aucun. */
export type AisleChoice = { id: string } | { newName: string } | null

export interface ProductDetails {
  name: string
  unit: Unit
  lowThreshold: number
  aisle: AisleChoice
}

export interface ShoppingDetails {
  name: string
  unit: Unit
  aisle: AisleChoice
  quantity: number | null
  price: number | null
}

/** Article acheté : à ranger dans le garde-manger, ou à retirer seulement si `lot` est null. */
export interface PurchasedItem {
  itemId: string
  lot: { quantity: number; unit: Unit; expiresOn: string | null } | null
  /** Utilisé seulement si le produit est nouveau. */
  lowThreshold: number
}

export async function loadAll(db: Database): Promise<AppData> {
  const tx = db.transaction(['products', 'shoppingItems', 'aisles'])
  const [products, shoppingItems, aisles] = await Promise.all([
    tx.objectStore('products').getAll(),
    tx.objectStore('shoppingItems').getAll(),
    tx.objectStore('aisles').getAll(),
  ])
  return { products, shoppingItems, aisles: aisles.sort((a, b) => a.position - b.position) }
}

/**
 * Crée le produit si `id` est null, sinon modifie sa fiche. Ses lots et son article de
 * courses suivent un changement d'unité. Un article libre du même nom lui est lié.
 */
export async function saveProduct(
  db: Database,
  id: string | null,
  details: ProductDetails,
  firstLot: Omit<Lot, 'id'> | null = null,
): Promise<void> {
  const name = cleanName(details.name)
  if (name === '') throw new UserError('Donne un nom au produit.')

  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const aisleStore = tx.objectStore('aisles')
  const [products, items, aisles] = await Promise.all([
    productStore.getAll(),
    itemStore.getAll(),
    aisleStore.getAll(),
  ])

  const current = products.find((product) => product.id === id)
  if (id !== null && !current) throw new UserError('Ce produit n’existe plus.')
  const sameName = products.find(
    (product) => product.id !== id && normalizeName(product.name) === normalizeName(name),
  )
  if (sameName) throw new UserError(`« ${sameName.name} » existe déjà. Ajoute plutôt un lot.`)

  const currentLots = current ? convertLots(current.lots, current.unit, details.unit) : []
  const lots = firstLot
    ? putLot(currentLots, { ...firstLot, id: crypto.randomUUID() })
    : currentLots
  const { aisleId, created } = resolveAisle(details.aisle, aisles)

  if (created) aisleStore.put(created)
  const product: Product = {
    id: id ?? crypto.randomUUID(),
    name,
    unit: details.unit,
    aisleId,
    lowThreshold: details.lowThreshold,
    lots,
  }
  productStore.put(product)

  const linked = items.find((item) => item.kind === 'linked' && item.productId === product.id)
  const free = findLine(toLines(items.filter((item) => item.kind === 'free'), []), name)
  if (linked && current && linked.quantity !== null) {
    const quantity = convertQuantity(linked.quantity, current.unit, product.unit) ?? linked.quantity
    itemStore.put({ ...linked, quantity: quantity || null })
  } else if (!linked && free) {
    itemStore.put(linkItem(free.item, free.unit, product))
  }
  await tx.done
}

function resolveAisle(
  choice: AisleChoice,
  aisles: Aisle[],
): { aisleId: string | null; created: Aisle | null } {
  if (choice === null) return { aisleId: null, created: null }
  if ('id' in choice) return { aisleId: choice.id, created: null }

  const name = cleanName(choice.newName)
  if (name === '') throw new UserError('Donne un nom au nouveau rayon.')
  const existing = aisles.find((aisle) => normalizeName(aisle.name) === normalizeName(name))
  if (existing) return { aisleId: existing.id, created: null }

  const position = Math.max(-1, ...aisles.map((aisle) => aisle.position)) + 1
  const created = { id: crypto.randomUUID(), name, position }
  return { aisleId: created.id, created }
}

/**
 * Relit les lots dans la transaction avant de les modifier : deux appuis rapides
 * s'appliquent l'un après l'autre, sans qu'un des deux soit perdu.
 */
export async function changeLots(
  db: Database,
  productId: string,
  change: (lots: Lot[]) => Lot[],
): Promise<void> {
  const tx = db.transaction('products', 'readwrite')
  const product = await tx.store.get(productId)
  if (!product) throw new UserError('Ce produit n’existe plus.')
  tx.store.put({ ...product, lots: change(product.lots) })
  await tx.done
}

/** Supprime le produit. Son article de courses reste dans la liste et devient libre. */
export async function deleteProduct(db: Database, productId: string): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems'], 'readwrite')
  const itemStore = tx.objectStore('shoppingItems')
  const [product, items] = await Promise.all([
    tx.objectStore('products').get(productId),
    itemStore.getAll(),
  ])
  const linked = items.find((item) => item.kind === 'linked' && item.productId === productId)
  if (product && linked) {
    const { id, quantity, checked, price } = linked
    const { name, unit, aisleId } = product
    itemStore.put({ kind: 'free', id, quantity, checked, price, name, unit, aisleId })
  }
  tx.objectStore('products').delete(productId)
  await tx.done
}

/** Ajoute un article par son nom, lié au produit du même nom s'il existe. */
export async function addShoppingItem(db: Database, rawName: string): Promise<void> {
  const name = cleanName(rawName)
  if (name === '') throw new UserError('Écris le nom d’un article.')

  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const itemStore = tx.objectStore('shoppingItems')
  const [products, items, aisles] = await Promise.all([
    tx.objectStore('products').getAll(),
    itemStore.getAll(),
    tx.objectStore('aisles').getAll(),
  ])
  const existing = findLine(toLines(items, products), name)
  if (existing) throw new UserError(`« ${existing.name} » est déjà dans la liste.`)

  const base = { id: crypto.randomUUID(), quantity: null, checked: false, price: null }
  const product = findProduct(products, name)
  itemStore.put(
    product
      ? { ...base, kind: 'linked', productId: product.id }
      : { ...base, kind: 'free', name, unit: 'piece', aisleId: suggestAisle(name, aisles) },
  )
  await tx.done
}

/** Pour un article lié, nom et rayon viennent du produit : seuls quantité et prix changent. */
export async function saveShoppingItem(
  db: Database,
  id: string,
  details: ShoppingDetails,
): Promise<void> {
  if (details.quantity === 0) throw new UserError('Indique une quantité supérieure à zéro, ou laisse vide.')

  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const itemStore = tx.objectStore('shoppingItems')
  const aisleStore = tx.objectStore('aisles')
  const [products, items, aisles] = await Promise.all([
    tx.objectStore('products').getAll(),
    itemStore.getAll(),
    aisleStore.getAll(),
  ])
  const item = items.find((candidate) => candidate.id === id)
  if (!item) throw new UserError('Cet article n’est plus dans la liste.')
  const { quantity, price, unit } = details

  if (item.kind === 'linked') {
    const product = products.find((candidate) => candidate.id === item.productId)
    if (!product) throw new UserError('Ce produit n’existe plus.')
    const converted = quantity === null ? null : convertQuantity(quantity, unit, product.unit)
    if (quantity !== null && !converted) throw new UserError('Cette quantité ne convient pas au produit.')
    itemStore.put({ ...item, quantity: converted, price })
  } else {
    const name = cleanName(details.name)
    if (name === '') throw new UserError('Donne un nom à l’article.')
    const others = toLines(items.filter((other) => other.id !== id), products)
    const sameName = findLine(others, name)
    if (sameName) throw new UserError(`« ${sameName.name} » est déjà dans la liste.`)

    const product = findProduct(products, name)
    if (product) {
      itemStore.put(linkItem({ ...item, quantity, price }, unit, product))
    } else {
      const { aisleId, created } = resolveAisle(details.aisle, aisles)
      if (created) aisleStore.put(created)
      itemStore.put({ ...item, name, unit, aisleId, quantity, price })
    }
  }
  await tx.done
}

export async function setItemChecked(db: Database, id: string, checked: boolean): Promise<void> {
  const tx = db.transaction('shoppingItems', 'readwrite')
  const item = await tx.store.get(id)
  if (!item) throw new UserError('Cet article n’est plus dans la liste.')
  tx.store.put({ ...item, checked })
  await tx.done
}

export async function removeShoppingItems(db: Database, ids: readonly string[]): Promise<void> {
  const tx = db.transaction('shoppingItems', 'readwrite')
  for (const id of ids) tx.store.delete(id)
  await tx.done
}

/**
 * Range les achats, crée les produits inconnus et retire les articles de la liste.
 * Tout passe dans une transaction : en cas d'erreur, rien n'est rangé à moitié.
 */
export async function putAway(db: Database, purchases: readonly PurchasedItem[]): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const [products, items] = await Promise.all([productStore.getAll(), itemStore.getAll()])
  const lines = toLines(items, products)

  // Tout calculer d'abord : une erreur ici n'a encore rien écrit.
  // Deux articles peuvent viser le même produit (après un renommage) : on cumule leurs lots.
  const changed = new Map<string, Product>()
  for (const { itemId, lot, lowThreshold } of purchases) {
    const line = lines.find(({ item }) => item.id === itemId)
    // Couvre aussi le double appui : au second, les articles ont déjà quitté la liste.
    if (!line) throw new UserError('La liste a changé. Reviens aux courses, puis recommence.')
    if (lot === null) continue

    const product = findProduct([...changed.values(), ...products], line.name) ?? {
      id: crypto.randomUUID(),
      name: line.name,
      unit: lot.unit,
      aisleId: line.aisleId,
      lowThreshold,
      lots: [],
    }
    const quantity = convertQuantity(lot.quantity, lot.unit, product.unit)
    if (!quantity) throw new UserError(`« ${line.name} » : cette quantité ne convient pas.`)
    const added = { id: crypto.randomUUID(), quantity, expiresOn: lot.expiresOn }
    changed.set(product.id, { ...product, lots: putLot(product.lots, added) })
  }

  for (const product of changed.values()) productStore.put(product)
  for (const { itemId } of purchases) itemStore.delete(itemId)
  await tx.done
}

/** « Faire le point » : enregistre d'un coup les quantités comptées, dans l'unité de chaque produit. */
export async function saveStocktake(
  db: Database,
  counts: readonly { productId: string; quantity: number }[],
): Promise<void> {
  const tx = db.transaction('products', 'readwrite')
  const products = await tx.store.getAll()
  const changed = counts.map(({ productId, quantity }) => {
    const product = products.find(({ id }) => id === productId)
    if (!product) throw new UserError('Un produit n’existe plus. Rouvre cet écran.')
    return { ...product, lots: setTotal(product.lots, quantity, crypto.randomUUID()) }
  })
  for (const product of changed) tx.store.put(product)
  await tx.done
}

/** Import : remplace toutes les données, déjà vérifiées par `parseBackup`, en une transaction. */
export async function replaceAll(db: Database, { products, shoppingItems, aisles }: AppData): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const aisleStore = tx.objectStore('aisles')
  productStore.clear()
  itemStore.clear()
  aisleStore.clear()
  for (const product of products) productStore.put(product)
  for (const item of shoppingItems) itemStore.put(item)
  for (const aisle of aisles) aisleStore.put(aisle)
  await tx.done
}

export async function renameAisle(db: Database, id: string, rawName: string): Promise<void> {
  const name = cleanName(rawName)
  if (name === '') throw new UserError('Donne un nom au rayon.')
  const tx = db.transaction('aisles', 'readwrite')
  const aisles = await tx.store.getAll()
  const aisle = aisles.find((candidate) => candidate.id === id)
  if (!aisle) throw new UserError('Ce rayon n’existe plus.')
  const sameName = aisles.some(
    (other) => other.id !== id && normalizeName(other.name) === normalizeName(name),
  )
  if (sameName) throw new UserError('Un autre rayon porte déjà ce nom.')
  tx.store.put({ ...aisle, name })
  await tx.done
}

/** Supprime le rayon. Ses produits et articles passent en « Sans rayon ». */
export async function deleteAisle(db: Database, id: string): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const [products, items] = await Promise.all([productStore.getAll(), itemStore.getAll()])
  for (const product of products) {
    if (product.aisleId === id) productStore.put({ ...product, aisleId: null })
  }
  for (const item of items) {
    if (item.kind === 'free' && item.aisleId === id) itemStore.put({ ...item, aisleId: null })
  }
  tx.objectStore('aisles').delete(id)
  await tx.done
}
