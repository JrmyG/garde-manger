import { describe, expect, it } from 'vitest'
import { parseRoute, paths, productPath, recipePath } from '../src/router'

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

  it('ignore une barre oblique finale', () => {
    expect(parseRoute('#/reglages/')).toEqual({ name: 'settings' })
  })

  it.each(['', '#', '#/', '#/inconnu', '#/garde-manger/produit/'])('gère « %s » sans page vide', (hash) => {
    expect(['shopping', 'pantry']).toContain(parseRoute(hash).name)
  })
})
