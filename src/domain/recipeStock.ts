import { identify, isSameIngredient } from './ingredients'
import { convertQuantity, roundQuantity } from './quantity'
import { findLine, findProduct, type ShoppingLine } from './shopping'
import { expiryBadge, nextExpiry, totalQuantity } from './stock'
import type { Household, Ingredient, Lot, Product, Recipe, Unit } from './types'

export const MAX_SERVINGS = 20

/** Un enfant compte pour une portion : plus simple à comprendre, et facile à changer sur la recette. */
export function householdServings(household: Household | null): number | null {
  return household && household.adults + household.children
}

/** Un demi-oignon a un sens, un demi-poulet ou une demi-pâte à tarte non. */
const WHOLE = ['Poulet entier', 'Pâte brisée', 'Pâte à pizza']

function scaleQuantity(quantity: number, unit: Unit, ratio: number, name: string): number {
  const scaled = quantity * ratio
  if (unit === 'piece') {
    return WHOLE.includes(identify(name)?.name ?? '') ? Math.max(1, Math.round(scaled)) : Math.max(0.5, Math.ceil(scaled * 2) / 2)
  }
  if (unit === 'kg' || unit === 'l') return Math.max(0.01, Math.round(scaled * 100) / 100)
  // Au gramme près sous 20, sinon à 5 près : personne ne pèse 233 g de pâtes.
  const step = scaled >= 20 ? 5 : 1
  return Math.max(1, Math.round(scaled / step) * step)
}

export function scaleRecipe<T extends Recipe>(recipe: T, servings: number): T {
  if (servings === recipe.servings) return recipe // garde les quantités exactes
  const ratio = servings / recipe.servings
  const ingredients = recipe.ingredients.map((ingredient) =>
    ingredient.quantity === null
      ? ingredient
      : { ...ingredient, quantity: scaleQuantity(ingredient.quantity, ingredient.unit, ratio, ingredient.name) },
  )
  return { ...recipe, servings, ingredients }
}

/** Un lot périmé ne compte pas comme disponible. */
function usableLots(product: Product, today: string): Lot[] {
  return product.lots.filter(({ expiresOn }) => expiresOn === null || expiresOn >= today)
}

/** Produit du placard pour cet ingrédient. À noms proches, celui qui a du stock passe devant. */
export function findStock(products: readonly Product[], name: string): Product | undefined {
  const exact = findProduct(products, name)
  if (exact && exact.lots.length > 0) return exact
  const similar = products.filter((product) => isSameIngredient(product.name, name))
  return similar.find(({ lots }) => lots.length > 0) ?? exact ?? similar[0]
}

export type IngredientStatus =
  | { state: 'have' }
  /** Sel, huile, épices : supposés présents, sans vérifier. */
  | { state: 'basic' }
  | { state: 'missing'; quantity: number | null; partly: boolean }

export function checkIngredient(ingredient: Ingredient, products: readonly Product[], today: string): IngredientStatus {
  const candidates = products.filter((product) => isSameIngredient(product.name, ingredient.name))
  const { quantity, unit } = ingredient
  let best = 0
  for (const product of candidates) {
    const stock = totalQuantity(usableLots(product, today))
    if (stock === 0) continue
    const available = convertQuantity(stock, product.unit, unit)
    // Sans quantité, ou entre pièces et poids, on ne peut pas comparer : en avoir suffit.
    if (quantity === null || available === null) return { state: 'have' }
    best = Math.max(best, available)
  }
  if (quantity !== null && best >= quantity) return { state: 'have' }
  if (best === 0 && identify(ingredient.name)?.basic) return { state: 'basic' }
  return { state: 'missing', quantity: quantity === null ? null : roundQuantity(quantity - best), partly: best > 0 }
}

export interface MissingIngredient {
  name: string
  quantity: number | null
  unit: Unit
}

/** À acheter, au nom du produit s'il est déjà connu du placard. */
export function listMissing(recipe: Recipe, products: readonly Product[], today: string): MissingIngredient[] {
  return recipe.ingredients.flatMap((ingredient) => {
    const status = checkIngredient(ingredient, products, today)
    if (status.state !== 'missing') return []
    const { quantity } = status
    return [{
      name: findStock(products, ingredient.name)?.name ?? ingredient.name,
      // On n'achète pas un demi-oignon.
      quantity: quantity !== null && ingredient.unit === 'piece' ? Math.ceil(quantity) : quantity,
      unit: ingredient.unit,
    }]
  })
}

export function isOnList(lines: readonly ShoppingLine[], name: string): boolean {
  return findLine(lines, name) !== undefined || lines.some((line) => isSameIngredient(line.name, name))
}

export function expiringSoon(products: readonly Product[], today: string): Product[] {
  return products.filter((product) => expiryBadge(nextExpiry(product), today)?.level === 'soon')
}

export interface RecipeMatch<T extends Recipe = Recipe> {
  recipe: T
  missing: MissingIngredient[]
  /** Produits à finir vite que la recette utilise. */
  uses: Product[]
}

/** D'abord ce qui finit des produits, puis ce qui demande le moins d'achats. */
export function matchRecipes<T extends Recipe>(recipes: readonly T[], products: readonly Product[], today: string): RecipeMatch<T>[] {
  const soon = expiringSoon(products, today)
  return recipes
    .map((recipe) => ({
      recipe,
      missing: listMissing(recipe, products, today),
      uses: soon.filter((product) => recipe.ingredients.some(({ name }) => isSameIngredient(product.name, name))),
    }))
    .sort(
      (a, b) =>
        b.uses.length - a.uses.length || a.missing.length - b.missing.length || a.recipe.name.localeCompare(b.recipe.name, 'fr'),
    )
}
