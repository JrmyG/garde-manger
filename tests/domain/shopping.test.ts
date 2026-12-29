import { describe, expect, it } from 'vitest'
import {
  estimateTotal, formatPrice, groupByAisle, linkItem, parsePrice, scalePrice, suggestProducts, suggestRestock,
  toLines,
} from '../../src/domain/shopping'
import type { Product, ShoppingItem, Unit } from '../../src/domain/types'

const milk: Product = { id: 'p1', name: 'Lait', unit: 'l', aisleId: 'fresh', lowThreshold: 0, lots: [] }
const linked: ShoppingItem = { id: 'i1', kind: 'linked', productId: 'p1', quantity: 6, checked: false, price: 5.4 }
const free = (name: string, aisleId: string | null = null, price: number | null = null, unit: Unit = 'piece'): ShoppingItem => ({
  id: name, kind: 'free', name, unit, aisleId, quantity: null, checked: false, price,
})
const aisles = [{ id: 'produce', name: 'Fruits', position: 0 }, { id: 'fresh', name: 'Frais', position: 1 }]

it('un article lié prend nom, unité et rayon du produit', () => {
  expect(toLines([linked], [milk])[0]).toMatchObject({ name: 'Lait', unit: 'l', aisleId: 'fresh' })
})

it('groupe par rayon, dans leur ordre, « Sans rayon » en dernier', () => {
  const lines = toLines([free('Piles'), free('Yaourt', 'fresh'), linked, free('Poire', 'produce'), free('Clou', 'supprimé')], [milk])
  expect(groupByAisle(lines, aisles).map((group) => [group.name, group.lines.map(({ name }) => name)])).toEqual([
    ['Fruits', ['Poire']], ['Frais', ['Lait', 'Yaourt']], ['Sans rayon', ['Clou', 'Piles']],
  ])
})

it('propose les produits connus qui ne sont pas déjà dans la liste', () => {
  const coconut = { ...milk, id: 'p2', name: 'Lait de coco' }
  expect(suggestProducts('LAI', [milk, coconut], toLines([linked], [milk]))).toEqual([coconut])
  expect(suggestProducts(' ', [milk], [])).toEqual([])
})

it('suggère de racheter ce qui est presque épuisé et absent des courses', () => {
  const stock = (name: string, quantity: number): Product => ({
    ...milk, id: name, name, lowThreshold: 1, lots: [{ id: name, quantity, expiresOn: null }],
  })
  const products = [stock('Riz', 2), stock('Sel', 1), stock('Beurre', 0.5), milk]
  expect(suggestRestock(products, toLines([linked], products)).map(({ name }) => name)).toEqual(['Beurre', 'Sel'])
  expect(suggestRestock([milk], [])).toEqual([milk])
})

it('lie un article en convertissant sa quantité, ou la vide si c’est impossible', () => {
  expect(linkItem({ ...free('Lait'), quantity: 75 }, 'cl', milk)).toMatchObject({ kind: 'linked', productId: 'p1', quantity: 0.75 })
  expect(linkItem({ ...free('Lait'), quantity: 2 }, 'piece', milk).quantity).toBeNull()
})

describe('prix', () => {
  it.each([['3,50', 3.5], ['3.5 €', 3.5], ['12', 12], ['0', 0]])('lit « %s »', (input, expected) =>
    expect(parsePrice(input)).toBe(expected),
  )
  it.each(['', '-1', '1,234', 'abc', '1e3'])('refuse « %s »', (input) => expect(parsePrice(input)).toBeNull())

  it('s’affiche en euros', () => {
    expect(formatPrice(3.5).replace(/\s/g, ' ')).toBe('3,50 €')
  })

  it('suit la quantité, même si l’unité change', () => {
    expect(scalePrice(1, { quantity: 3, unit: 'piece' }, { quantity: 2, unit: 'piece' })).toBe(0.67)
    expect(scalePrice(2, { quantity: 1, unit: 'l' }, { quantity: 50, unit: 'cl' })).toBe(1)
  })

  it('ne change pas sans comparaison possible', () => {
    expect(scalePrice(2, { quantity: 1, unit: 'piece' }, { quantity: 3, unit: 'kg' })).toBe(2)
  })

  it('totalise sans erreur d’arrondi et compte les prix manquants', () => {
    expect(estimateTotal([free('a', null, 0.1), free('b', null, 0.2), free('c')])).toEqual({ total: 0.3, missing: 1 })
  })
})
