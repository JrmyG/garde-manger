import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import { openDatabase, type Database } from '../../src/data/db'
import {
  addShoppingItem, deleteAisle, deleteProduct, loadAll, removeShoppingItems, renameAisle, saveProduct,
  saveShoppingItem, setItemChecked, type ProductDetails, type ShoppingDetails,
} from '../../src/data/repository'

let db: Database
const milk: ProductDetails = { name: 'Lait', unit: 'l', lowThreshold: 1, aisle: { id: 'fresh' } }
const details: ShoppingDetails = { name: 'Lait', unit: 'l', aisle: null, quantity: 6, price: 5.4 }

beforeEach(async () => {
  db = await openDatabase(`test-${crypto.randomUUID()}`)
})
const items = async () => (await loadAll(db)).shoppingItems
const first = async () => (await items())[0]!
const product = async () => (await loadAll(db)).products[0]!

it('ajoute un article libre avec un rayon proposé', async () => {
  await addShoppingItem(db, '  Pommes ')
  expect(await first()).toMatchObject({ kind: 'free', name: 'Pommes', aisleId: 'produce', quantity: null, checked: false })
})

it('lie l’article au produit du même nom', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'LAIT')
  expect(await first()).toMatchObject({ kind: 'linked', productId: (await product()).id })
})

it('refuse un doublon, même avec un double appui', async () => {
  const results = await Promise.allSettled([addShoppingItem(db, 'Riz'), addShoppingItem(db, 'riz')])
  expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected'])
  expect(await items()).toHaveLength(1)
})

it('modifie un article libre et crée son rayon', async () => {
  await addShoppingItem(db, 'Pile')
  await saveShoppingItem(db, (await first()).id, { ...details, name: 'Piles', aisle: { newName: 'Bricolage' }, unit: 'piece' })
  const { shoppingItems, aisles } = await loadAll(db)
  expect(shoppingItems[0]).toMatchObject({ name: 'Piles', quantity: 6, price: 5.4, aisleId: aisles.at(-1)?.id })
  expect(aisles.at(-1)?.name).toBe('Bricolage')
})

it('refuse zéro et un nom déjà présent', async () => {
  await addShoppingItem(db, 'Riz')
  const { id } = await first()
  await addShoppingItem(db, 'Sel')
  await expect(saveShoppingItem(db, id, { ...details, quantity: 0 })).rejects.toThrow('zéro')
  await expect(saveShoppingItem(db, id, { ...details, name: 'SEL' })).rejects.toThrow('déjà')
})

it('convertit la quantité d’un article lié, puis suit l’unité du produit', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'Lait')
  await saveShoppingItem(db, (await first()).id, { ...details, quantity: 75, unit: 'cl' })
  expect((await first()).quantity).toBe(0.75)
  await saveProduct(db, (await product()).id, { ...milk, unit: 'ml' })
  expect((await first()).quantity).toBe(750)
})

it('lie un article libre quand le produit est créé ou l’article renommé', async () => {
  await addShoppingItem(db, 'lait')
  await saveProduct(db, null, milk)
  expect((await first()).kind).toBe('linked')
  await removeShoppingItems(db, [(await first()).id])
  await addShoppingItem(db, 'Brique')
  await saveShoppingItem(db, (await first()).id, details)
  expect(await first()).toMatchObject({ kind: 'linked', quantity: 6, price: 5.4 })
})

it('garde l’article, devenu libre, quand son produit est supprimé', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'Lait')
  await saveShoppingItem(db, (await first()).id, details)
  await deleteProduct(db, (await product()).id)
  const item = await first()
  expect(item).toMatchObject({ kind: 'free', name: 'Lait', unit: 'l', aisleId: 'fresh', quantity: 6, price: 5.4 })
  expect(item).not.toHaveProperty('productId')
})

it('coche plusieurs articles à la suite sans en perdre, puis les retire', async () => {
  for (const name of ['Riz', 'Sel', 'Thé']) await addShoppingItem(db, name)
  const ids = (await items()).map(({ id }) => id)
  await Promise.all(ids.slice(0, 2).map((id) => setItemChecked(db, id, true)))
  const checked = (await items()).filter((item) => item.checked)
  expect(checked).toHaveLength(2)
  await removeShoppingItems(db, checked.map(({ id }) => id))
  expect(await items()).toHaveLength(1)
})

it('renomme un rayon sans doublon, et le supprime sans rien perdre', async () => {
  await saveProduct(db, null, milk)
  await addShoppingItem(db, 'Beurre')
  await expect(renameAisle(db, 'fresh', 'EPICERIE')).rejects.toThrow('déjà')
  await renameAisle(db, 'fresh', 'Crèmerie')
  expect((await loadAll(db)).aisles.find(({ id }) => id === 'fresh')?.name).toBe('Crèmerie')
  await deleteAisle(db, 'fresh')
  const { products, shoppingItems, aisles } = await loadAll(db)
  expect(aisles).toHaveLength(7)
  expect(products[0]?.aisleId).toBeNull()
  expect(shoppingItems[0]).toMatchObject({ name: 'Beurre', aisleId: null })
})
