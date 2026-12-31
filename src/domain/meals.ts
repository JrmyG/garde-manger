import { convertQuantity, formatQuantity } from './quantity'
import { totalQuantity } from './stock'
import type { Ingredient, Meal, Moment, Product, Unit } from './types'

/** Dans l'ordre de la journée. */
export const moments: readonly Moment[] = ['lunch', 'dinner']

export const momentLabels: Record<Moment, string> = { lunch: 'Midi', dinner: 'Soir' }

export const momentEmojis: Record<Moment, string> = { lunch: '☀️', dinner: '🌙' }

export function mealId(day: string, moment: Moment): string {
  return `${day}-${moment}`
}

export interface MealDay {
  day: string
  meals: Meal[]
}

/** Repas groupés par jour, midi avant soir. Les jours passés sont à part, le plus récent d'abord. */
export function groupMeals(meals: readonly Meal[], today: string): { upcoming: MealDay[]; past: MealDay[] } {
  const days = new Map<string, Meal[]>()
  for (const meal of [...meals].sort((a, b) => moments.indexOf(a.moment) - moments.indexOf(b.moment))) {
    days.set(meal.day, [...(days.get(meal.day) ?? []), meal])
  }
  const sorted = [...days].map(([day, list]) => ({ day, meals: list })).sort((a, b) => (a.day < b.day ? -1 : 1))
  return {
    upcoming: sorted.filter(({ day }) => day >= today),
    past: sorted.filter(({ day }) => day < today).reverse(),
  }
}

export function formatIngredient({ name, quantity, unit }: Ingredient): string {
  return quantity === null ? name : `${formatQuantity(quantity, unit)} · ${name}`
}

/** Ce qu'on propose de retirer du stock pour un ingrédient. `note` explique ce qui demande un choix. */
export interface CookingSuggestion {
  quantity: number | null
  unit: Unit
  note: string
}

export function suggestUse(ingredient: Ingredient, product: Product | undefined): CookingSuggestion {
  if (!product) return { quantity: null, unit: ingredient.unit, note: 'Pas dans ton placard' }
  const stock = totalQuantity(product.lots)
  if (stock === 0) return { quantity: null, unit: product.unit, note: 'Épuisé dans ton placard' }

  const left = `Il en reste ${formatQuantity(stock, product.unit)}`
  const needed =
    ingredient.quantity === null ? null : convertQuantity(ingredient.quantity, ingredient.unit, product.unit)
  if (!needed) return { quantity: null, unit: product.unit, note: `${left} : indique la quantité utilisée` }
  if (needed > stock) return { quantity: stock, unit: product.unit, note: `${left}, la recette en demande plus` }
  return { quantity: ingredient.quantity, unit: ingredient.unit, note: left }
}
