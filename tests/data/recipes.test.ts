import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Database } from '../../src/data/db'
import { addMissing, addShoppingItem, cook, deleteMeal, loadAll, planMeal, saveProduct, saveRecipe } from '../../src/data/repository'

let db: Database
beforeEach(async () => {
  db = await openDatabase(`test-${crypto.randomUUID()}`)
})
const quiche = { day: '2027-01-06', moment: 'dinner' as const, title: 'Quiche', recipeId: 'cookbook-quiche-lorraine' }
const crepes = { id: 'r1', name: ' Crêpes ', servings: 4, ingredients: [{ name: 'Lait ', quantity: 50, unit: 'cl' as const }], steps: ['Mélanger.'] }

describe('planning', () => {
  it('prévoit une recette du carnet, puis la remplace', async () => {
    await planMeal(db, quiche)
    await cook(db, '2027-01-06-dinner', [])
    await planMeal(db, { ...quiche, title: 'Soupe', recipeId: 'cookbook-soupe-legumes' })
    expect((await loadAll(db)).meals).toEqual([
      { id: '2027-01-06-dinner', day: '2027-01-06', moment: 'dinner', title: 'Soupe', recipeId: 'cookbook-soupe-legumes', note: null, cooked: false },
    ])
  })
  it('retire un repas', async () => {
    await planMeal(db, quiche)
    await deleteMeal(db, '2027-01-06-dinner')
    expect((await loadAll(db)).meals).toEqual([])
  })
})

describe('ajout aux courses', () => {
  it('lie au produit, convertit, et range un inconnu dans son rayon', async () => {
    await saveProduct(db, null, { name: 'Lait', unit: 'l', lowThreshold: 0, aisle: null })
    await addMissing(db, [{ name: 'Lait', quantity: 50, unit: 'cl' }, { name: 'Carottes', quantity: 4, unit: 'piece' }])
    const { shoppingItems } = await loadAll(db)
    expect(shoppingItems).toHaveLength(2)
    expect(shoppingItems).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'linked', quantity: 0.5 }),
      expect.objectContaining({ kind: 'free', name: 'Carottes', quantity: 4, aisleId: 'produce' }),
    ]))
  })
  it('laisse la quantité à préciser si elle ne se convertit pas', async () => {
    await saveProduct(db, null, { name: 'Carottes', unit: 'kg', lowThreshold: 0, aisle: null })
    await addMissing(db, [{ name: 'Carottes', quantity: 4, unit: 'piece' }])
    expect((await loadAll(db)).shoppingItems).toMatchObject([{ kind: 'linked', quantity: null }])
  })
  it('ne modifie pas un article déjà présent, même avec un double appui', async () => {
    await addShoppingItem(db, 'Oeuf')
    const missing = [{ name: 'Œufs', quantity: 8, unit: 'piece' as const }, { name: 'Riz', quantity: 250, unit: 'g' as const }]
    await Promise.all([addMissing(db, missing), addMissing(db, missing)])
    const { shoppingItems } = await loadAll(db)
    expect(shoppingItems.map((item) => item.kind === 'free' && [item.name, item.quantity]).sort()).toEqual([['Oeuf', null], ['Riz', 250]])
  })
})

describe('saveRecipe', () => {
  it('crée, nettoie les noms et modifie', async () => {
    await saveRecipe(db, crepes)
    await saveRecipe(db, { ...crepes, servings: 6 })
    expect((await loadAll(db)).recipes).toEqual([{ ...crepes, name: 'Crêpes', servings: 6, ingredients: [{ name: 'Lait', quantity: 50, unit: 'cl' }] }])
  })
  it.each([
    [{ ...crepes, name: ' ' }, 'Donne un nom'],
    [{ ...crepes, ingredients: [] }, 'au moins un ingrédient'],
    [{ ...crepes, id: 'r2', name: 'crepes' }, 'déjà une recette'],
  ])('refuse une recette incomplète ou en double', async (recipe, message) => {
    await saveRecipe(db, crepes)
    await expect(saveRecipe(db, recipe)).rejects.toThrow(message)
    expect((await loadAll(db)).recipes).toHaveLength(1)
  })
})
