import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { beforeEach, describe, expect, it } from 'vitest'
import { DB_VERSION, openDatabase, type Database } from '../../src/data/db'
import { cook, deleteRecipe, importEntries, loadAll, replaceAll, saveProduct } from '../../src/data/repository'
import type { ImportedWeek } from '../../src/domain/aiImport'

let db: Database
const recipe = { name: 'Crêpes', servings: 4, ingredients: [{ name: 'Lait', quantity: 50, unit: 'cl' as const }], steps: ['Mélanger.'] }
const week = (title = 'Crêpes', name: string | null = 'crepes'): ImportedWeek => ({
  recipes: [recipe], meals: [{ day: '2027-01-06', moment: 'dinner', title, recipe: name, note: null }],
})
const milkEntry = { name: 'Lait', quantity: 1, unit: 'l' as const, aisleId: null, price: null, expiresOn: null }
const product = async () => (await loadAll(db)).products[0]!

beforeEach(async () => {
  db = await openDatabase(`test-${crypto.randomUUID()}`)
  await saveProduct(db, null, { name: 'Lait', unit: 'l', lowThreshold: 0, aisle: null }, { quantity: 1, expiresOn: '2027-01-20' })
})

it('migre une base de version 1 sans rien perdre', async () => {
  const name = `test-${crypto.randomUUID()}`
  const old = await openDB(name, 1, {
    upgrade(v1) {
      for (const store of ['products', 'shoppingItems', 'aisles']) v1.createObjectStore(store, { keyPath: 'id' })
    },
  })
  const milk = { id: 'p1', name: 'Lait', unit: 'l', aisleId: 'a1', lowThreshold: 1, lots: [{ id: 'l1', quantity: 2, expiresOn: null }] }
  const item = { id: 'i1', kind: 'linked', productId: 'p1', quantity: 6, checked: true, price: 5.4 }
  await old.put('products', milk)
  await old.put('shoppingItems', item)
  await old.put('aisles', { id: 'a1', name: 'Mon rayon', position: 0 })
  old.close()

  const migrated = await openDatabase(name)
  expect(migrated.version).toBe(DB_VERSION)
  expect(await loadAll(migrated)).toEqual({
    products: [milk], shoppingItems: [item], aisles: [{ id: 'a1', name: 'Mon rayon', position: 0 }], recipes: [], meals: [], profile: null,
  })
})

it('enregistre courses, repas et recettes ensemble', async () => {
  await importEntries(db, 'week', [milkEntry], week())
  const { shoppingItems, recipes, meals } = await loadAll(db)
  expect(shoppingItems).toMatchObject([{ kind: 'linked', quantity: 1 }])
  expect(recipes).toMatchObject([recipe])
  expect(meals).toEqual([
    { id: '2027-01-06-dinner', day: '2027-01-06', moment: 'dinner', title: 'Crêpes', recipeId: recipes[0]?.id, note: null, cooked: false },
  ])
})

it('réimporte sans doublon, et garde « cuisiné » seulement pour la même recette', async () => {
  await importEntries(db, 'week', [], week())
  await cook(db, '2027-01-06-dinner', [])
  await importEntries(db, 'week', [], week())
  let data = await loadAll(db)
  expect([data.recipes.length, data.meals.length, data.meals[0]?.cooked]).toEqual([1, 1, true])
  await importEntries(db, 'week', [], week('Restaurant', null))
  data = await loadAll(db)
  expect(data.meals).toMatchObject([{ title: 'Restaurant', recipeId: null, cooked: false }])
})

it('n’enregistre aucun repas si un article pose problème', async () => {
  await expect(importEntries(db, 'week', [{ ...milkEntry, unit: 'piece' }], week())).rejects.toThrow('Lait')
  expect(await loadAll(db)).toMatchObject({ recipes: [], meals: [], shoppingItems: [] })
})

describe('J’ai cuisiné', () => {
  it('retire le stock dans une autre unité et marque le repas', async () => {
    await importEntries(db, 'week', [], week())
    await cook(db, '2027-01-06-dinner', [{ productId: (await product()).id, quantity: 75, unit: 'cl' }])
    expect((await product()).lots).toMatchObject([{ quantity: 0.25 }])
    expect((await loadAll(db)).meals[0]?.cooked).toBe(true)
  })

  it('ne retire pas deux fois avec un double appui', async () => {
    await importEntries(db, 'week', [], week())
    const uses = [{ productId: (await product()).id, quantity: 25, unit: 'cl' as const }]
    const results = await Promise.allSettled([1, 2].map(() => cook(db, '2027-01-06-dinner', uses)))
    expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected'])
    expect((await product()).lots).toMatchObject([{ quantity: 0.75 }])
  })

  it('cumule deux ingrédients du même produit, et ne retire rien s’il en manque', async () => {
    const { id } = await product()
    await expect(cook(db, null, [{ productId: id, quantity: 60, unit: 'cl' }, { productId: id, quantity: 60, unit: 'cl' }])).rejects.toThrow('Lait')
    expect((await product()).lots).toMatchObject([{ quantity: 1 }])
    await cook(db, null, [{ productId: id, quantity: 60, unit: 'cl' }, { productId: id, quantity: 40, unit: 'cl' }])
    expect((await product()).lots).toEqual([])
  })
})

it('supprime une recette sans supprimer ses repas', async () => {
  await importEntries(db, 'week', [], week())
  await deleteRecipe(db, (await loadAll(db)).recipes[0]!.id)
  expect(await loadAll(db)).toMatchObject({ recipes: [], meals: [{ title: 'Crêpes', recipeId: null }] })
})

it('la restauration remplace aussi recettes et repas', async () => {
  await importEntries(db, 'week', [], week())
  const before = await loadAll(db)
  await replaceAll(db, { ...before, recipes: [], meals: [] })
  expect(await loadAll(db)).toMatchObject({ recipes: [], meals: [] })
  await replaceAll(db, before)
  expect(await loadAll(db)).toEqual(before)
})
