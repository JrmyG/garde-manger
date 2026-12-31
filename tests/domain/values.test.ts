import { describe, expect, it } from 'vitest'
import { defaultAisles, suggestAisle } from '../../src/domain/aisles'
import { daysBetween, toDay } from '../../src/domain/dates'
import { compatibleUnits, convertQuantity, formatQuantity, parseQuantity, stepQuantity, toInput } from '../../src/domain/quantity'
import { countOf, firstNames, normalizeName } from '../../src/domain/text'

it.each([
  ['2', 'piece', 1, '3'], ['0', 'piece', -1, '0'], ['', 'piece', 1, '1'], ['abc', 'g', 1, '50'], ['1,5', 'l', 1, '2'], ['0,2', 'kg', -1, '0'],
] as const)('« %s » %s, appui %i → %s', (input, unit, direction, expected) => expect(stepQuantity(input, unit, direction)).toBe(expected))

describe('parseQuantity', () => {
  it.each([
    ['2', 2], ['1,5', 1.5], ['1.5', 1.5], [' 1 000 ', 1000], ['0', 0], ['0,12345', 0.123],
  ])('lit « %s »', (input, expected) => expect(parseQuantity(input)).toBe(expected))

  it.each(['', '-1', 'abc', '1,', ',5', '1,2,3', '1e3', '9'.repeat(400)])('refuse « %s »', (input) =>
    expect(parseQuantity(input)).toBeNull(),
  )

  it('relit ce qu’elle affiche dans un champ', () => {
    expect(parseQuantity(toInput(1234.5))).toBe(1234.5)
  })
})

describe('conversions', () => {
  it.each([
    [75, 'cl', 'l', 0.75], [750, 'ml', 'l', 0.75], [0.75, 'l', 'cl', 75], [1, 'ml', 'l', 0.001],
    [250, 'g', 'kg', 0.25], [1.5, 'kg', 'g', 1500], [2, 'piece', 'piece', 2],
  ] as const)('%s %s en %s = %s', (value, from, to, expected) =>
    expect(convertQuantity(value, from, to)).toBe(expected),
  )

  it.each([['g', 'ml'], ['piece', 'l'], ['kg', 'piece']] as const)('refuse %s vers %s', (from, to) =>
    expect(convertQuantity(1, from, to)).toBeNull(),
  )

  it('ne propose que les unités de la même famille', () => {
    expect(compatibleUnits('l')).toEqual(['ml', 'cl', 'l'])
    expect(compatibleUnits('piece')).toEqual(['piece'])
  })
})

it('accorde les pièces à partir de 2', () => {
  expect(formatQuantity(1.5, 'piece')).toBe('1,5 pièce')
  expect(formatQuantity(2, 'piece')).toBe('2 pièces')
  expect(formatQuantity(1.5, 'l')).toBe('1,5 L')
})

describe('dates', () => {
  it('s’exécute à l’heure de Paris, sinon les tests suivants ne prouvent rien', () => {
    expect(new Date(2026, 11, 28).getTimezoneOffset()).toBe(-60)
  })

  it('garde le jour local juste après minuit', () => {
    expect(toDay(new Date(2026, 11, 28, 0, 30))).toBe('2026-12-28')
  })

  it('compte des jours entiers au changement d’heure', () => {
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2)
    expect(daysBetween('2027-10-30', '2027-11-01')).toBe(2)
  })
})

it('compare les noms sans casse, accents ni espaces superflus', () => {
  expect(normalizeName('  Bœuf   HACHÉ ')).toBe('boeuf hache')
})

describe('suggestAisle', () => {
  it.each([
    ['Lait demi-écrémé', 'fresh'],
    ['Lait de coco', 'grocery'],
    ['Œufs', 'fresh'],
    ['Pommes de terre', 'produce'],
    ['Jus de pomme', 'drinks'],
    ['Sauce tomate', 'grocery'],
    ['Tomates', 'produce'],
    ['Courgettes surgelées', 'frozen'],
    ['Vinaigre', 'grocery'],
    ['Ananas', 'produce'],
    ['Truc inconnu', null],
    ['', null],
  ])('%s : %s', (name, expected) => expect(suggestAisle(name, defaultAisles)).toBe(expected))

  it('ne propose pas un rayon supprimé', () => {
    expect(suggestAisle('Lait', [])).toBeNull()
  })
})

it('compte en français et raccourcit une liste de noms', () => {
  expect([0, 1, 2].map((count) => countOf(count, 'article'))).toEqual(['0 article', '1 article', '2 articles'])
  const list = ['Lait', 'Riz', 'Pain', 'Sel'].map((name) => ({ name }))
  expect(firstNames(list.slice(0, 3))).toBe('Lait, Riz, Pain')
  expect(firstNames(list)).toBe('Lait, Riz, Pain…')
})
