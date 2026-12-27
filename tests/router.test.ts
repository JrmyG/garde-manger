import { describe, expect, it } from 'vitest'
import { parseRoute, paths, type Route } from '../src/router'

describe('parseRoute', () => {
  it.each(Object.entries(paths) as [Route, string][])('reconnaît %s', (route, path) => {
    expect(parseRoute(path)).toBe(route)
  })

  it('ignore une barre oblique finale', () => {
    expect(parseRoute('#/reglages/')).toBe('settings')
  })

  it.each(['', '#', '#/', '#/inconnu'])('ramène « %s » à l’accueil', (hash) => {
    expect(parseRoute(hash)).toBe('shopping')
  })
})
