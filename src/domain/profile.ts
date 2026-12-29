import { addDays, formatWeekday, weekdayOf } from './dates'
import { normalizeName } from './text'
import type { Avoid, Household, Profile } from './types'

export interface Choice {
  label: string
  emoji?: string
}

export const commonAllergies: readonly Choice[] = [
  { label: 'Gluten', emoji: '🌾' },
  { label: 'Lait', emoji: '🥛' },
  { label: 'Œufs', emoji: '🥚' },
  { label: 'Arachides', emoji: '🥜' },
  { label: 'Fruits à coque', emoji: '🌰' },
  { label: 'Poisson', emoji: '🐟' },
  { label: 'Crustacés', emoji: '🦐' },
]
/** Avec la liste ci-dessus : les 14 allergènes à déclaration obligatoire en Europe. */
export const otherAllergies: readonly Choice[] = [
  { label: 'Soja' },
  { label: 'Sésame' },
  { label: 'Moutarde' },
  { label: 'Céleri' },
  { label: 'Mollusques' },
  { label: 'Lupin' },
  { label: 'Sulfites' },
]
export const diets: readonly Choice[] = [
  { label: 'Végétarien', emoji: '🥦' },
  { label: 'Végan', emoji: '🌱' },
  { label: 'Sans porc', emoji: '🐷' },
  { label: 'Halal' },
  { label: 'Casher' },
  { label: 'Sans alcool', emoji: '🍷' },
  { label: 'Peu sucré', emoji: '🍬' },
  { label: 'Peu salé', emoji: '🧂' },
]

export const healthGoals: readonly Choice[] = [
  { label: 'Manger équilibré', emoji: '🥗' },
  { label: 'Perdre du poids', emoji: '🍃' },
  { label: 'Prendre du muscle', emoji: '💪' },
  { label: 'Plus de protéines', emoji: '🍗' },
  { label: 'Plus de légumes et de fibres', emoji: '🥕' },
  { label: 'Repas adaptés au sport', emoji: '🏃' },
  { label: 'Reprendre des forces', emoji: '🔋' },
]
export const dailyGoals: readonly Choice[] = [
  { label: 'Plaire à toute la famille', emoji: '🏡' },
  { label: 'Varier les repas', emoji: '🌍' },
  { label: 'Cuisiner vite', emoji: '⏱️' },
  { label: 'Cuisiner à l’avance', emoji: '🍱' },
  { label: 'Dépenser moins', emoji: '💶' },
  { label: 'Moins gaspiller', emoji: '♻️' },
  { label: 'Moins de viande', emoji: '🌿' },
]

/** Dans l'ordre d'affichage. `value` suit Date.getDay(). */
export const weekdays: readonly { value: number; label: string }[] = [
  { value: 1, label: 'Lundi' },
  { value: 2, label: 'Mardi' },
  { value: 3, label: 'Mercredi' },
  { value: 4, label: 'Jeudi' },
  { value: 5, label: 'Vendredi' },
  { value: 6, label: 'Samedi' },
  { value: 0, label: 'Dimanche' },
]

export const emptyProfile: Profile = { household: null, avoid: null, goals: null, shoppingDay: null, preferences: '' }

const NOT_ANSWERED = 'pas encore indiqué'

export function avoidsNothing(avoid: Avoid | null): boolean {
  return avoid !== null && avoid.allergies.length + avoid.diets.length === 0
}

/** Ajoute ou retire un choix. « gluten » tapé à la main rejoint « Gluten ». */
export function toggleChoice(list: readonly string[], label: string): string[] {
  const same = (other: string) => normalizeName(other) === normalizeName(label)
  return list.some(same) ? list.filter((other) => !same(other)) : [...list, label]
}

export function describeHousehold(household: Household | null): string {
  if (!household) return NOT_ANSWERED
  const { adults, children } = household
  const count = (value: number, word: string) => `${value} ${word}${value >= 2 ? 's' : ''}`
  return children > 0 ? `${count(adults, 'adulte')} et ${count(children, 'enfant')}` : count(adults, 'adulte')
}

export function describeAvoid(avoid: Avoid | null): string {
  if (!avoid) return NOT_ANSWERED
  return avoidsNothing(avoid) ? 'rien' : [...avoid.allergies, ...avoid.diets].join(', ')
}

export function describeGoals(goals: readonly string[] | null): string {
  if (!goals) return NOT_ANSWERED
  return goals.length === 0 ? 'aucun en particulier' : goals.join(', ')
}

export function describeShoppingDay(day: Profile['shoppingDay']): string {
  if (day === null) return NOT_ANSWERED
  return day === 'varies' ? 'ça dépend' : (weekdays.find(({ value }) => value === day)?.label.toLowerCase() ?? NOT_ANSWERED)
}

/** Sept jours à partir des prochaines courses, aujourd'hui compris. Sans jour fixe, à partir de demain. */
export function nextWeek(today: string, shoppingDay: Profile['shoppingDay']): { from: string; to: string } {
  const wait = typeof shoppingDay === 'number' ? (shoppingDay - weekdayOf(today) + 7) % 7 : 1
  const from = addDays(today, wait)
  return { from, to: addDays(from, 6) }
}

/** Ce que l'IA doit respecter. Une question sans réponse devient une question que l'IA pose. */
export function avoidRules(avoid: Avoid | null): string[] {
  if (!avoid) return ['Avant toute proposition, demande-moi si j’ai des allergies ou un régime.']
  if (avoidsNothing(avoid)) return ['Je n’ai ni allergie ni régime particulier.']
  const rules: string[] = []
  if (avoid.allergies.length > 0) {
    rules.push(
      `Allergies : ${avoid.allergies.join(', ')}. Écarte tout ingrédient qui en contient, ou qui risque d’en contenir. En cas de doute, demande-moi avant.`,
    )
  }
  if (avoid.diets.length > 0) rules.push(`Régime ou habitudes à respecter : ${avoid.diets.join(', ')}.`)
  return rules
}

/** Garde-fous : un objectif de santé ne doit ni devenir un régime strict, ni s'appliquer aux enfants. */
function goalRules(goals: readonly string[] | null, household: Household | null): string[] {
  if (!goals || goals.length === 0) return []
  const rules = [`Mes objectifs : ${goals.join(', ')}. Mes allergies et mon régime passent toujours avant. Si deux objectifs se gênent, demande-moi lequel compte le plus.`]
  if (goals.some((goal) => healthGoals.some(({ label }) => label === goal))) {
    rules.push('Reste sur des repas équilibrés et des portions normales : ni repas sauté, ni régime strict.')
    if (household && household.children > 0) rules.push('Les objectifs de santé concernent les adultes : ne réduis pas les portions des enfants.')
  }
  return rules
}

export function weekRules({ household, avoid, goals, shoppingDay, preferences }: Profile, today: string): string[] {
  const { from, to } = nextWeek(today, shoppingDay)
  const day = (value: string) => `${formatWeekday(value)} (${value})`
  return [
    `Nous sommes le ${day(today)}. Période à prévoir : du ${day(from)} au ${day(to)}, sauf si je te demande autre chose.`,
    household
      ? `Je cuisine pour ${describeHousehold(household)}. Adapte les quantités.`
      : 'Demande-moi pour combien de personnes je cuisine.',
    ...avoidRules(avoid),
    ...goalRules(goals, household),
    ...(preferences ? [`Mes préférences : ${preferences.replace(/\s+/g, ' ')}`] : []),
  ]
}
