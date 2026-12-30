import { addDays, weekdayOf } from './dates'
import { weekdays } from './profile'
import { expiryBadge, nextExpiry, sortProducts } from './stock'
import type { Meal, Product, Profile } from './types'

/** Après cette heure, l'écran parle du soir. */
const LUNCH_ENDS = 15

/** Repas à mettre en avant, et celui du soir s'il reste à venir après le midi. */
export function pickMeals(meals: readonly Meal[], today: string, hour: number): { next: Meal | null; later: Meal | null } {
  const find = (moment: Meal['moment']) => meals.find((meal) => meal.day === today && meal.moment === moment) ?? null
  const lunch = hour < LUNCH_ENDS ? find('lunch') : null
  const dinner = find('dinner')
  return lunch ? { next: lunch, later: dinner } : { next: dinner, later: null }
}

/** Repas de demain qui demandent quelque chose : utile dès ce soir pour sortir un plat du congélateur. */
export function notesForTomorrow(meals: readonly Meal[], today: string): Meal[] {
  const tomorrow = addDays(today, 1)
  return meals.filter(({ day, note }) => day === tomorrow && note !== null)
}

export function needsPlanning(meals: readonly Meal[], today: string): boolean {
  return !meals.some(({ day }) => day > today)
}

/** Produits à finir vite et produits dont la date est passée, les plus urgents d'abord. */
export function watchExpiry(products: readonly Product[], today: string): { soon: Product[]; expired: Product[] } {
  const withLevel = (level: 'soon' | 'expired') =>
    sortProducts(products).filter((product) => expiryBadge(nextExpiry(product), today)?.level === level)
  return { soon: withLevel('soon'), expired: withLevel('expired') }
}

export function shoppingTitle(shoppingDay: Profile['shoppingDay'], today: string): string {
  if (typeof shoppingDay !== 'number') return 'Courses'
  if (isShoppingDay(shoppingDay, today)) return 'C’est le jour des courses'
  if (isShoppingDay(shoppingDay, addDays(today, 1))) return 'Courses demain'
  return `Courses ${weekdays.find(({ value }) => value === shoppingDay)?.label.toLowerCase()}`
}

export function isShoppingDay(shoppingDay: Profile['shoppingDay'], day: string): boolean {
  return weekdayOf(day) === shoppingDay
}
