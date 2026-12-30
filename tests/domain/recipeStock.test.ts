import { describe, expect, it } from 'vitest'
import { checkIngredient, findStock, householdServings, isOnList, listMissing, matchRecipes, scaleRecipe } from '../../src/domain/recipeStock'
import type { Ingredient, Product, Recipe, Unit } from '../../src/domain/types'

const today = '2027-01-06'
const product = (name: string, unit: Unit, ...lots: [quantity: number, expiresOn: string | null][]): Product => ({
  id: name, name, unit, aisleId: null, lowThreshold: 0,
  lots: lots.map(([quantity, expiresOn], index) => ({ id: String(index), quantity, expiresOn })),
})
const need = (name: string, quantity: number | null, unit: Unit = 'g'): Ingredient => ({ name, quantity, unit })
const recipe = (name: string, ...ingredients: Ingredient[]): Recipe => ({ id: name, name, servings: 4, ingredients, steps: [] })

describe('scaleRecipe', () => {
  const quantities = (servings: number, ...ingredients: Ingredient[]) =>
    scaleRecipe(recipe('x', ...ingredients), servings).ingredients.map(({ quantity }) => quantity)

  it('arrondit à ce qui se mesure en cuisine', () => {
    expect(quantities(3, need('Pâtes', 350), need('Pommes de terre', 1, 'kg'), need('Crème', 15, 'cl'), need('Sel', null))).toEqual([265, 0.75, 11, null])
  })
  it('garde des demis, mais pas de demi-poulet', () => {
    expect(quantities(1, need('Oignons', 1, 'piece'), need('Œufs', 3, 'piece'), need('Poulet entier', 1, 'piece'))).toEqual([0.5, 1, 1])
    expect(quantities(8, need('Poulet entier', 1, 'piece'))).toEqual([2])
  })
  it('ne touche à rien pour le nombre prévu', () => {
    const exact = recipe('x', need('Levure', 233.5))
    expect(scaleRecipe(exact, 4)).toBe(exact)
  })
  it('compte une portion par personne', () => {
    expect(householdServings({ adults: 2, children: 1 })).toBe(3)
    expect(householdServings(null)).toBeNull()
  })
})

describe('checkIngredient', () => {
  const check = (ingredient: Ingredient, ...products: Product[]) => checkIngredient(ingredient, products, today)

  it('compare dans une autre unité, sous un nom proche', () => {
    expect(check(need('Lait', 50, 'cl'), product('Lait demi-écrémé', 'l', [1, null]))).toEqual({ state: 'have' })
    expect(check(need('Pâtes', 400), product('Penne', 'g', [150, null]))).toEqual({ state: 'missing', quantity: 250, partly: true })
  })
  it('n’utilise pas un lot périmé, mais accepte celui du jour', () => {
    expect(check(need('Lait', 50, 'cl'), product('Lait', 'l', [1, '2027-01-05']))).toMatchObject({ state: 'missing', partly: false })
    expect(check(need('Lait', 50, 'cl'), product('Lait', 'l', [1, today]))).toEqual({ state: 'have' })
  })
  it('se contente d’en avoir quand rien ne se compare', () => {
    expect(check(need('Carottes', 2, 'piece'), product('Carottes', 'kg', [1, null]))).toEqual({ state: 'have' })
    expect(check(need('Ail', null), product('Ail', 'piece', [1, null]))).toEqual({ state: 'have' })
  })
  it('suppose le placard de base, pas le reste', () => {
    expect(check(need('Sel', null))).toEqual({ state: 'basic' })
    expect(check(need('Ail', null))).toEqual({ state: 'missing', quantity: null, partly: false })
  })
})

it('choisit le produit qui a du stock', () => {
  const list = [product('Pâtes', 'g'), product('Penne', 'g', [500, null])]
  expect(findStock(list, 'Pâtes')?.name).toBe('Penne')
  expect(findStock([list[0]!], 'Pâtes')?.name).toBe('Pâtes')
  expect(findStock(list, 'Riz')).toBeUndefined()
})

it('liste les achats au nom du produit connu, en pièces entières', () => {
  const missing = listMissing(recipe('x', need('Oignons', 1.5, 'piece'), need('Pâtes', 400), need('Sel', null)), [product('Penne', 'g')], today)
  expect(missing).toEqual([{ name: 'Oignons', quantity: 2, unit: 'piece' }, { name: 'Penne', quantity: 400, unit: 'g' }])
})

it('reconnaît un article déjà dans la liste sous un nom proche', () => {
  const lines = [{ item: { id: 'i', kind: 'free' as const, name: 'Oeuf', unit: 'piece' as const, aisleId: null, quantity: null, checked: false, price: null }, name: 'Oeuf', unit: 'piece' as const, aisleId: null }]
  expect(isOnList(lines, 'Œufs')).toBe(true)
  expect(isOnList(lines, 'Lait')).toBe(false)
})

it('met d’abord ce qui finit un produit, puis ce qui demande le moins d’achats', () => {
  const products = [product('Yaourt', 'piece', [4, '2027-01-07']), product('Riz', 'g', [500, null])]
  const matches = matchRecipes(
    [recipe('Rien', need('Bœuf', 1), need('Kiwi', 1)), recipe('Riz seul', need('Riz', 100)), recipe('Au yaourt', need('Yaourt nature', 1, 'piece'), need('Kiwi', 1), need('Miel', 1))],
    products, today,
  )
  expect(matches.map(({ recipe: { name }, missing, uses }) => [name, missing.length, uses.length])).toEqual([['Au yaourt', 2, 1], ['Riz seul', 0, 0], ['Rien', 2, 0]])
})
