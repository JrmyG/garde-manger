import { describe, expect, it } from 'vitest'
import {
  consume, expiryBadge, isLow, matchesSearch, putLot, setTotal, sortProducts, totalQuantity,
} from '../../src/domain/stock'
import type { Lot, Product } from '../../src/domain/types'

const lot = (id: string, quantity: number, expiresOn: string | null = null): Lot => ({ id, quantity, expiresOn })
const product = (name: string, lots: Lot[], lowThreshold = 0): Product => ({
  id: name, name, unit: 'piece', aisleId: null, lowThreshold, lots,
})

describe('consume', () => {
  const lots = [lot('sans date', 5), lot('tard', 2, '2027-01-20'), lot('tôt', 1, '2027-01-03')]

  it('vide d’abord le lot qui périme en premier', () => {
    expect(consume(lots, 1)).toEqual([lot('tard', 2, '2027-01-20'), lot('sans date', 5)])
  })

  it('continue sur les lots suivants, sans date en dernier', () => {
    expect(consume(lots, 4)).toEqual([lot('sans date', 4)])
  })

  it('peut tout consommer', () => {
    expect(consume(lots, 8)).toEqual([])
  })

  it('ne laisse pas de reste dû aux décimales', () => {
    expect(consume([lot('a', 0.1), lot('b', 0.2)], 0.3)).toEqual([])
  })

  it.each([0, -1, 9])('refuse %s', (quantity) => {
    expect(() => consume(lots, quantity)).toThrow()
  })

  it('ne modifie pas les lots reçus', () => {
    const copy = structuredClone(lots)
    consume(lots, 4)
    expect(lots).toEqual(copy)
  })
})

it('additionne les lots sans erreur d’arrondi', () => {
  expect(totalQuantity([lot('a', 0.1), lot('b', 0.2)])).toBe(0.3)
})

it('est presque épuisé quand le total atteint le seuil', () => {
  expect(isLow(product('Lait', [lot('a', 1), lot('b', 1)], 1))).toBe(false)
  expect(isLow(product('Lait', [lot('a', 1)], 1))).toBe(true)
  expect(isLow(product('Lait', [], 0))).toBe(true)
})

it('remplace un lot existant et refuse une quantité nulle', () => {
  expect(putLot([lot('a', 1)], lot('a', 3))).toEqual([lot('a', 3)])
  expect(() => putLot([], lot('a', 0))).toThrow()
})

it('trie par péremption, puis par nom', () => {
  const sorted = sortProducts([
    product('Riz', [lot('a', 1)]),
    product('Épices', []),
    product('Lait', [lot('a', 1, '2027-02-01'), lot('b', 1, '2027-01-02')]),
    product('Yaourt', [lot('a', 1, '2027-01-05')]),
  ])
  expect(sorted.map(({ name }) => name)).toEqual(['Lait', 'Yaourt', 'Épices', 'Riz'])
})

it.each([
  ['2026-12-30', 'Périmé'],
  ['2026-12-31', 'Aujourd’hui'],
  ['2027-01-01', 'Demain'],
  ['2027-01-03', 'Dans 3 jours'],
  ['2027-01-04', undefined],
  [null, undefined],
])('signale la péremption du %s : %s', (expiresOn, label) => {
  expect(expiryBadge(expiresOn, '2026-12-31')?.label).toBe(label)
})

it('cherche sans tenir compte des accents ni des majuscules', () => {
  expect(matchesSearch(product('Crème fraîche', []), 'CREME')).toBe(true)
  expect(matchesSearch(product('Lait', []), 'riz')).toBe(false)
})

describe('setTotal', () => {
  const dated = [lot('tôt', 2, '2027-01-03'), lot('tard', 3, '2027-01-20')]

  it('retire d’abord ce qui périme en premier', () => {
    expect(setTotal(dated, 2, 'new')).toEqual([lot('tard', 2, '2027-01-20')])
    expect(setTotal(dated, 0, 'new')).toEqual([])
  })

  it('ne change rien si le compte est bon', () => {
    expect(setTotal(dated, 5, 'new')).toEqual(dated)
  })

  it('corrige un lot seul en gardant sa date', () => {
    expect(setTotal([lot('a', 0.1, '2027-01-03')], 0.3, 'new')).toEqual([lot('a', 0.3, '2027-01-03')])
  })

  it('met le surplus dans un lot sans date quand il y en a plusieurs, ou aucun', () => {
    expect(setTotal(dated, 6, 'new')).toEqual([...dated, lot('new', 1)])
    expect(setTotal([...dated, lot('vrac', 1)], 8, 'new')).toEqual([...dated, lot('vrac', 3)])
    expect(setTotal([], 4, 'new')).toEqual([lot('new', 4)])
  })
})
