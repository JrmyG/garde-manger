import { describe, expect, it } from 'vitest'
import { importPath, parseRoute, paths, productPath, recipeEditPath, recipePath, welcomePath } from '../src/router'

describe('parseRoute', () => {
  it.each(Object.entries(paths))('reconnaît %s', (name, path) => {
    expect(parseRoute(path)).toEqual({ name })
  })

  it.each([null, 'abc-123'])('retrouve la fiche produit %s', (id) => {
    expect(parseRoute(productPath(id))).toEqual({ name: 'product', id })
  })

  it.each([null, '2027-01-02-dinner'])('retrouve la recette et son repas %s', (mealId) => {
    expect(parseRoute(recipePath('abc-123', mealId))).toEqual({ name: 'recipe', id: 'abc-123', mealId })
  })

  it.each([[welcomePath(2), 2], [welcomePath(9), 1], ['#/bienvenue/x', 1]])('ouvre la question de %s', (hash, step) => {
    expect(parseRoute(hash)).toEqual({ name: 'welcome', step })
  })

  it.each([null, 'cookbook-quiche'])('retrouve la recette à modifier %s', (id) => {
    expect(parseRoute(recipeEditPath(id))).toEqual({ name: 'recipeEdit', id })
  })

  it.each([
    ['#/importer/repas', 'week', 1], [importPath('stock', 3), 'stock', 3], ['#/importer/ticket/9', 'receipt', 1],
  ])('ouvre l’étape de %s', (hash, type, step) => {
    expect(parseRoute(hash)).toEqual({ name: 'importStep', type, step })
  })

  it('ignore une barre oblique finale', () => {
    expect(parseRoute('#/reglages/')).toEqual({ name: 'settings' })
  })

  it.each(['', '#', '#/', '#/inconnu', '#/importer/inconnu', '#/garde-manger/produit/'])('gère « %s » sans page vide', (hash) => {
    expect(['today', 'pantry']).toContain(parseRoute(hash).name)
  })
})
