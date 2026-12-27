import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { openDatabase, type Database } from '../../src/data/db'
import {
  addShoppingItem, loadAll, putAway, saveProduct, saveStocktake, type ProductDetails, type PurchasedItem,
} from '../../src/data/repository'

let db: Database
const milk: ProductDetails = { name: 'Lait', unit: 'l', lowThreshold: 1, aisle: { id: 'fresh' } }
const purchase = (itemId: string, quantity: number, unit: 'l' | 'cl' | 'piece' = 'l'): PurchasedItem => ({
  itemId, lot: { quantity, unit, expiresOn: '2027-01-20' }, lowThreshold: 2,
})

beforeEach(async () => {
  db = await openDatabase(`test-${crypto.randomUUID()}`)
})
const items = async () => (await loadAll(db)).shoppingItems
const products = async () => (await loadAll(db)).products
const idOf = async (index: number) => (await items())[index]!.id

it('ajoute un lot au produit connu, dans son unité, sans toucher à son seuil', async () => {
  await saveProduct(db, null, milk, { quantity: 1, expiresOn: null })
  await addShoppingItem(db, 'Lait')
  await putAway(db, [purchase(await idOf(0), 150, 'cl')])
  const [product] = await products()
  expect(product?.lowThreshold).toBe(1)
  expect(product?.lots).toMatchObject([{ quantity: 1.5, expiresOn: '2027-01-20' }, { quantity: 1, expiresOn: null }])
  expect(await items()).toEqual([])
})

it('crée le produit d’un article libre, avec son rayon et son seuil', async () => {
  await addShoppingItem(db, 'Pommes')
  await putAway(db, [purchase(await idOf(0), 6, 'piece')])
  expect(await products()).toMatchObject([
    { name: 'Pommes', unit: 'piece', aisleId: 'produce', lowThreshold: 2, lots: [{ quantity: 6 }] },
  ])
})

it('peut retirer un article sans le ranger, et laisse les autres', async () => {
  await addShoppingItem(db, 'Piles')
  await addShoppingItem(db, 'Riz')
  const piles = (await items()).find((item) => item.kind === 'free' && item.name === 'Piles')!
  await putAway(db, [{ itemId: piles.id, lot: null, lowThreshold: 0 }])
  expect(await products()).toEqual([])
  expect(await items()).toMatchObject([{ name: 'Riz' }])
})

it('ne range pas deux fois avec un double appui', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'Lait')
  const purchases = [purchase(await idOf(0), 6)]
  const results = await Promise.allSettled([putAway(db, purchases), putAway(db, purchases)])
  expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected'])
  expect((await products())[0]?.lots).toHaveLength(1)
})

it('ne range rien si un seul article pose problème', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'Lait')
  await addShoppingItem(db, 'Riz')
  const all = await items()
  const milkItem = all.find(({ kind }) => kind === 'linked')!
  const rice = all.find(({ kind }) => kind === 'free')!
  await expect(putAway(db, [purchase(rice.id, 1), purchase(milkItem.id, 2, 'piece')])).rejects.toThrow('Lait')
  expect(await products()).toHaveLength(1)
  expect(await items()).toHaveLength(2)
})

it('cumule deux articles qui visent le même produit après un renommage', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'Lait')
  await addShoppingItem(db, 'Lait entier')
  await saveProduct(db, (await products())[0]!.id, { ...milk, name: 'Lait entier' })
  await putAway(db, [purchase(await idOf(0), 1), purchase(await idOf(1), 2)])
  expect(await products()).toHaveLength(1)
  expect((await products())[0]?.lots.map(({ quantity }) => quantity).sort()).toEqual([1, 2])
})

it('fait le point sur plusieurs produits d’un coup, ou aucun', async () => {
  await saveProduct(db, null, milk, { quantity: 6, expiresOn: '2027-01-20' })
  await saveProduct(db, null, { ...milk, name: 'Jus' })
  const byName = async (name: string) => (await products()).find((product) => product.name === name)!
  const milkId = (await byName('Lait')).id
  await saveStocktake(db, [{ productId: milkId, quantity: 0 }, { productId: (await byName('Jus')).id, quantity: 2 }])
  expect((await byName('Lait')).lots).toEqual([])
  expect((await byName('Jus')).lots).toMatchObject([{ quantity: 2, expiresOn: null }])

  await expect(
    saveStocktake(db, [{ productId: milkId, quantity: 3 }, { productId: 'supprimé', quantity: 1 }]),
  ).rejects.toThrow('n’existe plus')
  expect((await byName('Lait')).lots).toEqual([])
})
