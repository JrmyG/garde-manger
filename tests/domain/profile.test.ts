import { describe, expect, it } from 'vitest'
import { buildPrompt } from '../../src/domain/aiImport'
import { nextWeek, toggleChoice } from '../../src/domain/profile'
import type { Profile } from '../../src/domain/types'

const profile: Profile = {
  household: { adults: 2, children: 1 },
  avoid: { allergies: ['Gluten'], diets: ['Sans porc'] },
  goals: ['Perdre du poids', 'Cuisiner vite'],
  shoppingDay: 6,
  preferences: '60 €\npar semaine',
}
const prompt = (type: 'stock' | 'shopping' | 'receipt' | 'week', value: Profile | null) =>
  buildPrompt(type, { aisles: [], products: [], lines: [], profile: value, today: '2027-01-06' })

// Le 2027-01-06 est un mercredi.
it.each([
  [6, '2027-01-09', '2027-01-15'],
  [3, '2027-01-06', '2027-01-12'],
  [2, '2027-01-12', '2027-01-18'],
  [0, '2027-01-10', '2027-01-16'],
  ['varies' as const, '2027-01-07', '2027-01-13'],
  [null, '2027-01-07', '2027-01-13'],
])('courses le %s : semaine du %s au %s', (day, from, to) => {
  expect(nextWeek('2027-01-06', day)).toEqual({ from, to })
})

it('passe la fin d’année et le changement d’heure', () => {
  expect(nextWeek('2026-12-30', 5)).toEqual({ from: '2027-01-01', to: '2027-01-07' })
  expect(nextWeek('2027-03-27', 6)).toEqual({ from: '2027-03-27', to: '2027-04-02' })
})

it('coche et décoche sans doublon', () => {
  expect(toggleChoice(['Gluten'], 'gluten')).toEqual([])
  expect(toggleChoice(['Gluten'], 'Lait')).toEqual(['Gluten', 'Lait'])
})

describe('consigne', () => {
  it('la semaine reprend tout le profil', () => {
    const text = prompt('week', profile)
    for (const part of ['2 adultes et 1 enfant', 'Allergies : Gluten', 'Sans porc', '60 € par semaine', '(2027-01-09)', '(2027-01-15)', 'Nous sommes le mercredi 6 janvier']) {
      expect(text).toContain(part)
    }
  })

  it('ne confond pas « pas répondu » et « rien à éviter »', () => {
    expect(prompt('week', null)).toContain('demande-moi si j’ai des allergies')
    const none = prompt('week', { ...profile, avoid: { allergies: [], diets: [] } })
    expect(none).toContain('ni allergie ni régime')
    expect(none).not.toContain('demande-moi si')
  })

  it('encadre les objectifs de santé, et protège les enfants', () => {
    const text = prompt('week', profile)
    expect(text).toContain('Mes objectifs : Perdre du poids, Cuisiner vite.')
    expect(text).toContain('ni régime strict')
    expect(text).toContain('portions des enfants')
    expect(prompt('week', { ...profile, household: { adults: 1, children: 0 } })).not.toContain('enfants')
    expect(prompt('week', { ...profile, goals: ['Cuisiner vite'] })).not.toContain('ni régime strict')
    for (const goals of [null, []]) expect(prompt('week', { ...profile, goals })).not.toContain('objectif')
    expect(prompt('shopping', profile)).not.toContain('objectifs')
  })

  it('ne donne les allergies que si elles servent', () => {
    expect(prompt('shopping', profile)).toContain('Gluten')
    expect(prompt('stock', profile)).not.toContain('Gluten')
    expect(prompt('receipt', profile)).not.toContain('Gluten')
  })
})
