import { UserError } from '../domain/errors'
import { convertLots, putLot } from '../domain/stock'
import { normalizeName } from '../domain/text'
import type { Aisle, Lot, Product, Unit } from '../domain/types'
import type { Database } from './db'

// Dans une transaction IndexedDB, n'attendre que la base : elle se ferme toute seule
// dès qu'on attend autre chose. Les vérifications se font donc avant la première écriture.

export interface ProductDetails {
  name: string
  unit: Unit
  lowThreshold: number
  /** Rayon existant, rayon à créer, ou aucun. */
  aisle: { id: string } | { newName: string } | null
}

export async function loadAll(db: Database): Promise<{ products: Product[]; aisles: Aisle[] }> {
  const tx = db.transaction(['products', 'aisles'])
  const [products, aisles] = await Promise.all([
    tx.objectStore('products').getAll(),
    tx.objectStore('aisles').getAll(),
  ])
  return { products, aisles: aisles.sort((a, b) => a.position - b.position) }
}

/** Crée le produit si `id` est null, sinon modifie sa fiche. Ses lots suivent un changement d'unité. */
export async function saveProduct(
  db: Database,
  id: string | null,
  details: ProductDetails,
  firstLot: Omit<Lot, 'id'> | null = null,
): Promise<void> {
  const name = details.name.trim().replace(/\s+/g, ' ')
  if (name === '') throw new UserError('Donne un nom au produit.')

  const tx = db.transaction(['products', 'aisles'], 'readwrite')
  const productStore = tx.objectStore('products')
  const aisleStore = tx.objectStore('aisles')
  const [products, aisles] = await Promise.all([productStore.getAll(), aisleStore.getAll()])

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
  productStore.put({
    id: id ?? crypto.randomUUID(),
    name,
    unit: details.unit,
    aisleId,
    lowThreshold: details.lowThreshold,
    lots,
  })
  await tx.done
}

function resolveAisle(
  choice: ProductDetails['aisle'],
  aisles: Aisle[],
): { aisleId: string | null; created: Aisle | null } {
  if (choice === null) return { aisleId: null, created: null }
  if ('id' in choice) return { aisleId: choice.id, created: null }

  const name = choice.newName.trim().replace(/\s+/g, ' ')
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

export async function deleteProduct(db: Database, productId: string): Promise<void> {
  await db.delete('products', productId)
}
