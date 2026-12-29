export const units = ['piece', 'g', 'kg', 'ml', 'cl', 'l'] as const
// Le type est déduit de la liste ci-dessus : une seule source à maintenir.
export type Unit = (typeof units)[number]

export interface Aisle {
  id: string
  name: string
  position: number
}

export interface Lot {
  id: string
  quantity: number
  /** Jour seul, au format AAAA-MM-JJ. */
  expiresOn: string | null
}

export interface Product {
  id: string
  name: string
  unit: Unit
  aisleId: string | null
  /** 0 : presque épuisé seulement quand il n'y en a plus. */
  lowThreshold: number
  /** Vide : produit épuisé. */
  lots: Lot[]
}

interface ShoppingBase {
  id: string
  quantity: number | null
  checked: boolean
  /** Prix estimé de la ligne entière, en euros. */
  price: number | null
}

// Union discriminée : TypeScript n'autorise `productId` qu'après avoir vérifié `kind`.
export type ShoppingItem =
  | (ShoppingBase & { kind: 'linked'; productId: string })
  | (ShoppingBase & { kind: 'free'; name: string; unit: Unit; aisleId: string | null })

export interface Ingredient {
  name: string
  /** null : « sel », « un filet d'huile »… */
  quantity: number | null
  unit: Unit
}

export interface Recipe {
  id: string
  name: string
  servings: number
  ingredients: Ingredient[]
  steps: string[]
}

export type Moment = 'lunch' | 'dinner'

export interface Meal {
  /** Jour et moment, par exemple `2027-01-03-dinner` : un seul repas possible par créneau. */
  id: string
  day: string
  moment: Moment
  title: string
  /** Recette à cuisiner. null : restes, repas dehors… */
  recipeId: string | null
  /** À faire : réchauffer, sortir du congélateur… */
  note: string | null
  cooked: boolean
}

export interface Household {
  adults: number
  children: number
}

export interface Avoid {
  allergies: string[]
  /** Régime ou habitudes : végétarien, sans porc… */
  diets: string[]
}

/** Dans tout le profil, null veut dire « pas répondu », jamais « non » ou « aucun ». */
export interface Profile {
  household: Household | null
  /** Deux listes vides : l'utilisateur a répondu qu'il n'évite rien. */
  avoid: Avoid | null
  /** Liste vide : pas d'objectif particulier. */
  goals: string[] | null
  /** 0 = dimanche … 6 = samedi, comme Date.getDay(). */
  shoppingDay: number | 'varies' | null
  /** Texte libre pour l'IA : goûts, budget, temps de cuisine, objectifs. */
  preferences: string
}
