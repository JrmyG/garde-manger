import { describe, expect, it } from 'vitest'
import { buildPrompt, parseReply } from '../../src/domain/aiImport'
import { formatWeekday } from '../../src/domain/dates'
import { groupMeals, suggestUse } from '../../src/domain/meals'
import type { Meal, Moment, Product } from '../../src/domain/types'

const meal = (day: string, moment: Moment): Meal => ({ id: `${day}-${moment}`, day, moment, title: 'x', recipeId: null, note: null, cooked: false })
const milk: Product = { id: 'p1', name: 'Lait', unit: 'l', aisleId: null, lowThreshold: 0, lots: [{ id: 'l', quantity: 1, expiresOn: '2027-01-20' }] }

it('groupe par jour, midi avant soir, et met le passé à part', () => {
  const { upcoming, past } = groupMeals([
    meal('2027-01-07', 'lunch'), meal('2027-01-06', 'dinner'), meal('2027-01-06', 'lunch'), meal('2027-01-04', 'dinner'), meal('2027-01-05', 'dinner'),
  ], '2027-01-06')
  expect(upcoming.map(({ day, meals }) => [day, meals.map(({ moment }) => moment)])).toEqual([
    ['2027-01-06', ['lunch', 'dinner']], ['2027-01-07', ['lunch']],
  ])
  expect(past.map(({ day }) => day)).toEqual(['2027-01-05', '2027-01-04'])
})

it('écrit le jour en toutes lettres', () => expect(formatWeekday('2027-01-02')).toBe('samedi 2 janvier'))

describe('suggestUse', () => {
  const need = (quantity: number | null, unit: 'cl' | 'piece' = 'cl') => ({ name: 'Lait', quantity, unit })
  it('garde l’unité de la recette si le stock suffit', () => {
    expect(suggestUse(need(75), milk)).toMatchObject({ quantity: 75, unit: 'cl' })
  })
  it('propose tout le reste s’il en manque', () => {
    expect(suggestUse(need(150), milk)).toMatchObject({ quantity: 1, unit: 'l', note: expect.stringContaining('plus') })
  })
  it.each([need(null), need(2, 'piece')])('demande la quantité quand elle ne se déduit pas', (ingredient) => {
    expect(suggestUse(ingredient, milk)).toMatchObject({ quantity: null, unit: 'l' })
  })
  it('signale un produit absent ou épuisé', () => {
    expect(suggestUse(need(75), undefined).note).toContain('Pas dans')
    expect(suggestUse(need(75), { ...milk, lots: [] }).note).toContain('Épuisé')
  })
})

describe('semaine de Claude', () => {
  it('la consigne donne le stock, et son exemple est lisible', () => {
    const prompt = buildPrompt('week', { aisles: [], products: [milk], lines: [], profile: null, today: '2027-01-06' })
    expect(prompt.replace(/\s/g, ' ')).toContain('Lait : 1 L (périme le 20 janv. 2027)')
    const reply = parseReply(prompt.split('\n').find((line) => line.startsWith('{'))!, [])
    expect(reply.week).toMatchObject({ meals: [{ moment: 'dinner', recipe: 'Gratin de pâtes' }], recipes: [{ servings: 2 }] })
  })

  it('signale ce qui est illisible et garde le dernier repas d’un créneau', () => {
    const { week, unread } = parseReply(JSON.stringify({
      type: 'week', items: [],
      meals: [
        { day: '2027-01-02', moment: 'soir', title: 'A' }, { day: '2027-01-02', moment: 'soir', title: 'B', note: ' ' },
        { day: '2027-02-30', moment: 'soir', title: 'C' }, { day: '2027-01-02', moment: 'goûter', title: 'D' },
      ],
      recipes: [{ name: 'Riz', ingredients: [{ name: 'Riz', quantity: 2, unit: 'poignées' }, null], steps: ['Cuire', 3] }, { name: '' }],
    }), [])
    expect(week).toEqual({
      meals: [{ day: '2027-01-02', moment: 'dinner', title: 'B', recipe: null, note: null }],
      recipes: [{ name: 'Riz', servings: 1, ingredients: [{ name: 'Riz', quantity: null, unit: 'piece' }], steps: ['Cuire'] }],
    })
    expect(unread).toHaveLength(3)
  })

  it('refuse une semaine vide', () => {
    expect(() => parseReply('{"type":"week","items":[]}', [])).toThrow('ni repas ni recette')
  })
})
