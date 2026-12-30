import { describe, expect, it } from 'vitest'
import { foodEmoji } from '../../src/domain/emojis'
import { needsPlanning, notesForTomorrow, pickMeals, shoppingTitle, watchExpiry } from '../../src/domain/today'
import type { Meal, Moment, Product } from '../../src/domain/types'

const today = '2027-01-06' // un mercredi
const meal = (day: string, moment: Moment, note: string | null = null): Meal => ({
  id: `${day}-${moment}`, day, moment, title: 'x', recipeId: null, note, cooked: false,
})
const product = (name: string, ...dates: (string | null)[]): Product => ({
  id: name, name, unit: 'piece', aisleId: null, lowThreshold: 0,
  lots: dates.map((expiresOn, index) => ({ id: String(index), quantity: 1, expiresOn })),
})

describe('pickMeals', () => {
  const lunch = meal(today, 'lunch')
  const dinner = meal(today, 'dinner')
  it('montre le midi puis le soir', () => {
    expect(pickMeals([dinner, lunch], today, 9)).toEqual({ next: lunch, later: dinner })
    expect(pickMeals([dinner, lunch], today, 15)).toEqual({ next: dinner, later: null })
  })
  it('se contente de ce qui est prévu', () => {
    expect(pickMeals([dinner], today, 9)).toEqual({ next: dinner, later: null })
    expect(pickMeals([lunch], today, 18)).toEqual({ next: null, later: null })
    expect(pickMeals([meal('2027-01-07', 'lunch')], today, 9).next).toBeNull()
  })
})

it('annonce dès la veille ce que demande un repas', () => {
  const thaw = meal('2027-01-07', 'dinner', 'Sortir le poisson')
  expect(notesForTomorrow([meal('2027-01-07', 'lunch'), thaw, meal(today, 'dinner', 'Réchauffer')], today)).toEqual([thaw])
})

it('propose de prévoir quand rien ne suit aujourd’hui', () => {
  expect(needsPlanning([meal(today, 'dinner')], today)).toBe(true)
  expect(needsPlanning([meal('2027-01-09', 'dinner')], today)).toBe(false)
})

it('sépare ce qui est à finir de ce qui est périmé', () => {
  const list = [
    product('Riz', null), product('Yaourts', '2027-01-07'), product('Crème', '2027-01-06', '2027-02-01'),
    product('Salade', '2027-01-05'), product('Lait', '2027-01-10'), product('Vide'),
  ]
  const { soon, expired } = watchExpiry(list, today)
  expect(soon.map(({ name }) => name)).toEqual(['Crème', 'Yaourts'])
  expect(expired.map(({ name }) => name)).toEqual(['Salade'])
})

it.each([
  [3, 'C’est le jour des courses'], [4, 'Courses demain'], [6, 'Courses samedi'], [0, 'Courses dimanche'],
  ['varies' as const, 'Courses'], [null, 'Courses'],
])('titre des courses pour le jour %s', (day, title) => expect(shoppingTitle(day, today)).toBe(title))

it.each([
  ['Pommes de terre', '🥔'], ['Pommes', '🍎'], ['Jus d’orange', '🧃'], ['ŒUFS', '🥚'], ['Lait de coco', '🥥'],
  ['Vinaigre', '🥫'], ['Truc', '🥫'],
])('emoji de %s', (name, emoji) => expect(foodEmoji(name, 'grocery')).toBe(emoji))

it('n’invente pas d’emoji', () => expect(foodEmoji('Truc', 'rayon-perso')).toBeNull())
