import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { openDatabase, type Database } from '../../src/data/db'
import {
  addShoppingItem, importEntries, loadAll, saveProduct, saveShoppingItem, type ImportEntry, type ProductDetails,
} from '../../src/data/repository'

let db: Database
const milk: ProductDetails = { name: 'Lait', unit: 'l', lowThreshold: 1, aisle: { id: 'fresh' } }
const entry = (name: string, quantity: number | null, more: Partial<ImportEntry> = {}): ImportEntry => ({
  name, quantity, unit: 'l', aisleId: 'fresh', price: null, expiresOn: null, ...more,
})
const products = async () => (await loadAll(db)).products
const items = async () => (await loadAll(db)).shoppingItems

beforeEach(async () => {
  db = await openDatabase(`test-${crypto.randomUUID()}`)
})

it('photos : remplace le stock connu et crée les autres produits', async () => {
  await saveProduct(db, null, milk, { quantity: 6, expiresOn: '2027-01-20' })
  await importEntries(db, 'stock', [entry('LAIT', 150, { unit: 'cl' }), entry('Jus', 1, { expiresOn: '2027-02-01' })])
  const all = await products()
  expect(all.find(({ name }) => name === 'Lait')).toMatchObject({ lowThreshold: 1, lots: [{ quantity: 1.5, expiresOn: '2027-01-20' }] })
  expect(all.find(({ name }) => name === 'Jus')).toMatchObject({ aisleId: 'fresh', lots: [{ quantity: 1, expiresOn: '2027-02-01' }] })
})

it('photos : cumule un produit vu deux fois', async () => {
  await saveProduct(db, null, milk, { quantity: 6, expiresOn: null })
  await importEntries(db, 'stock', [entry('Lait', 1), entry('lait', 2)])
  expect((await products())[0]?.lots.reduce((sum, { quantity }) => sum + quantity, 0)).toBe(3)
})

it('photos : garde l’article de courses et le lie au nouveau produit', async () => {
  await addShoppingItem(db, 'Jus')
  await importEntries(db, 'stock', [entry('Jus', 1)])
  expect(await items()).toMatchObject([{ kind: 'linked', productId: (await products())[0]?.id }])
})

it('ticket : ajoute au stock et retire l’article de la liste', async () => {
  await saveProduct(db, null, milk, { quantity: 1, expiresOn: null })
  await addShoppingItem(db, 'Lait')
  await addShoppingItem(db, 'Pain')
  await importEntries(db, 'receipt', [entry('Lait', 6, { price: 5.4 })])
  expect((await products())[0]?.lots.map(({ quantity }) => quantity).sort()).toEqual([1, 6])
  expect(await items()).toMatchObject([{ name: 'Pain' }])
})

it('courses : lie, crée, et met à jour sans doublon', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'Pain')
  const pain = (await items())[0]!
  await saveShoppingItem(db, pain.id, { name: 'Pain', unit: 'piece', aisle: null, quantity: 1, price: 1.2 })
  await importEntries(db, 'shopping', [
    entry('Lait', 50, { unit: 'cl' }), entry('pain', 2, { unit: 'piece' }), entry('Sel', null, { unit: 'g' }), entry('sel', 500, { unit: 'g', price: 0.8 }),
  ])
  const all = await items()
  expect(all).toHaveLength(3)
  expect(all.find(({ kind }) => kind === 'linked')).toMatchObject({ quantity: 0.5, checked: false })
  expect(all.find(({ id }) => id === pain.id)).toMatchObject({ quantity: 2, price: 2.4 })
  expect(all.find((item) => item.kind === 'free' && item.name === 'Sel')).toMatchObject({ quantity: 500, price: 0.8 })
})

it('n’enregistre rien si une seule ligne pose problème', async () => {
  await saveProduct(db, null, milk)
  await expect(importEntries(db, 'receipt', [entry('Jus', 1), entry('Lait', 2, { unit: 'piece' })])).rejects.toThrow('Lait')
  await expect(importEntries(db, 'stock', [entry('Jus', null)])).rejects.toThrow('quantité')
  expect(await products()).toHaveLength(1)
})
