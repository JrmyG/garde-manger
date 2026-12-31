import { isCookbookId } from './cookbook'
import { daysBetween, isDay, toDay } from './dates'
import { UserError } from './errors'
import { mealId, moments } from './meals'
import { withoutOrphans } from './shopping'
import {
  units, type Aisle, type Ingredient, type Lot, type Meal, type Product, type Profile, type Recipe, type ShoppingItem,
} from './types'

const APP = 'garde-manger'
/**
 * Version du fichier, indépendante de celle de la base. À augmenter si son contenu change de forme :
 * une ancienne app refuse alors le fichier, au lieu de perdre ce qu'elle ne connaît pas.
 * 2 : ajoute recettes et repas. 3 : ajoute le profil.
 */
const FORMAT_VERSION = 3
const REMINDER_DAYS = 7
/** Pas de rappel « jamais sauvegardé » pour quelques produits d'essai. */
const REMINDER_MIN_PRODUCTS = 5

export interface AppData {
  products: Product[]
  shoppingItems: ShoppingItem[]
  aisles: Aisle[]
  recipes: Recipe[]
  meals: Meal[]
  profile: Profile | null
}

export interface Backup extends AppData {
  /** Date et heure au format ISO. */
  exportedAt: string
}

export function serializeBackup(data: AppData, now: Date): string {
  const { products, shoppingItems, aisles, recipes, meals, profile } = data
  const content = {
    app: APP,
    formatVersion: FORMAT_VERSION,
    exportedAt: now.toISOString(),
    products,
    shoppingItems,
    aisles,
    recipes,
    meals,
    profile,
  }
  return JSON.stringify(content, null, 2)
}

// .txt et non .json : Chrome ne sait pas partager un fichier .json.
export function backupFileName(now: Date): string {
  return `${APP}-${toDay(now)}.txt`
}

/** Message à afficher s'il est temps de sauvegarder, sinon null. */
export function backupReminder(lastBackup: string | null, today: string, productCount: number): string | null {
  if (lastBackup === null) {
    return productCount >= REMINDER_MIN_PRODUCTS ? 'Tes données ne sont pas encore sauvegardées.' : null
  }
  const days = daysBetween(toDay(new Date(lastBackup)), today)
  return days > REMINDER_DAYS ? `Dernière sauvegarde il y a ${days} jours.` : null
}

/**
 * Lit une sauvegarde. Tout est vérifié avant de renvoyer quoi que ce soit : l'import
 * efface les données actuelles, un fichier abîmé ne doit donc jamais arriver jusqu'à la base.
 */
export function parseBackup(text: string): Backup {
  let content: unknown
  try {
    content = JSON.parse(text)
  } catch {
    throw new UserError('Ce fichier n’est pas une sauvegarde de Garde-manger, ou il est incomplet.')
  }
  if (!isRecord(content) || content.app !== APP) {
    throw new UserError('Ce fichier n’est pas une sauvegarde de Garde-manger.')
  }
  const version = content.formatVersion
  if (typeof version === 'number' && version > FORMAT_VERSION) {
    throw new UserError('Cette sauvegarde vient d’une version plus récente. Mets d’abord l’app à jour.')
  }
  if (version !== 1 && version !== 2 && version !== 3) damaged('version')

  const exportedAt = readText(content.exportedAt, 'date de sauvegarde')
  if (Number.isNaN(Date.parse(exportedAt))) damaged('date de sauvegarde')

  const aisles = readList(content.aisles, 'rayons', readAisle)
  const aisleIds = new Set(aisles.map(({ id }) => id))
  const products = readList(content.products, 'produits', (value) => readProduct(value, aisleIds))
  const items = readList(content.shoppingItems, 'courses', (value) => readShoppingItem(value, aisleIds))
  // Avant la 0.13.1, l'app pouvait enregistrer un article lié à un produit supprimé.
  const shoppingItems = withoutOrphans(items, products)
  // Les sauvegardes de version 1 datent d'avant les recettes.
  const recipes = version === 1 ? [] : readList(content.recipes, 'recettes', readRecipe)
  const recipeIds = new Set(recipes.map(({ id }) => id))
  const meals = version === 1 ? [] : readList(content.meals, 'repas', (value) => readMeal(value, recipeIds))
  const profile = version < 3 || content.profile === null ? null : readProfile(content.profile)
  return { exportedAt, products, shoppingItems, aisles, recipes, meals, profile }
}

// JSON.parse peut renvoyer n'importe quoi. `unknown` oblige à vérifier chaque valeur avant de
// s'en servir, là où `any` laisserait tout passer. Chaque fonction ci-dessous reconstruit un
// objet sûr, sans les champs inconnus.

// `never` : la fonction ne rend jamais la main, TypeScript le sait après l'appel.
function damaged(where: string): never {
  throw new UserError(`Cette sauvegarde est abîmée (${where}). Tes données n’ont pas changé.`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readRecord(value: unknown, where: string): Record<string, unknown> {
  return isRecord(value) ? value : damaged(where)
}

function readText(value: unknown, where: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value : damaged(where)
}

function readNumber(value: unknown, where: string): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : damaged(where)
}

function readPositive(value: unknown, where: string): number {
  return readNumber(value, where) || damaged(where)
}

/** Lit une liste et refuse deux éléments de même identifiant : l'un écraserait l'autre. */
function readList<T extends { id: string }>(value: unknown, where: string, read: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) damaged(where)
  const list = value.map(read)
  if (new Set(list.map(({ id }) => id)).size !== list.length) damaged(where)
  return list
}

function readUnit(value: unknown, where: string) {
  return units.find((unit) => unit === value) ?? damaged(where)
}

/** Un rayon disparu n'empêche pas l'import : l'élément passe en « Sans rayon ». */
function readAisleId(value: unknown, known: Set<string>): string | null {
  return typeof value === 'string' && known.has(value) ? value : null
}

function readDay(value: unknown, where: string): string | null {
  if (value === null) return null
  const day = readText(value, where)
  return isDay(day) ? day : damaged(where)
}

function isLongYear(value: unknown): boolean {
  return typeof value === 'string' && /^\d{5,6}-\d{2}-\d{2}$/.test(value)
}

function readAisle(value: unknown): Aisle {
  const aisle = readRecord(value, 'rayons')
  return {
    id: readText(aisle.id, 'rayons'),
    name: readText(aisle.name, 'rayons'),
    position: readNumber(aisle.position, 'rayons'),
  }
}

function readProduct(value: unknown, aisleIds: Set<string>): Product {
  const product = readRecord(value, 'produits')
  const name = readText(product.name, 'produits')
  const where = `produit « ${name} »`
  return {
    id: readText(product.id, where),
    name,
    unit: readUnit(product.unit, where),
    aisleId: readAisleId(product.aisleId, aisleIds),
    lowThreshold: readNumber(product.lowThreshold, where),
    lots: readList(product.lots, where, (lot) => readLot(lot, where)),
  }
}

function readLot(value: unknown, where: string): Lot {
  const lot = readRecord(value, where)
  return {
    id: readText(lot.id, where),
    quantity: readPositive(lot.quantity, where),
    // Avant la 0.13.1, l'app acceptait une année à 5 ou 6 chiffres : mieux vaut perdre cette date que tout le fichier.
    expiresOn: isLongYear(lot.expiresOn) ? null : readDay(lot.expiresOn, where),
  }
}

function readShoppingItem(value: unknown, aisleIds: Set<string>): ShoppingItem {
  const where = 'courses'
  const item = readRecord(value, where)
  if (typeof item.checked !== 'boolean') damaged(where)
  const base = {
    id: readText(item.id, where),
    quantity: item.quantity === null ? null : readPositive(item.quantity, where),
    checked: item.checked,
    price: item.price === null ? null : readNumber(item.price, where),
  }
  if (item.kind === 'linked') {
    return { ...base, kind: 'linked', productId: readText(item.productId, where) }
  }
  if (item.kind !== 'free') damaged(where)
  return {
    ...base,
    kind: 'free',
    name: readText(item.name, where),
    unit: readUnit(item.unit, where),
    aisleId: readAisleId(item.aisleId, aisleIds),
  }
}

function readRecipe(value: unknown): Recipe {
  const recipe = readRecord(value, 'recettes')
  const name = readText(recipe.name, 'recettes')
  const where = `recette « ${name} »`
  if (!Array.isArray(recipe.ingredients) || !Array.isArray(recipe.steps)) damaged(where)
  return {
    id: readText(recipe.id, where),
    name,
    servings: readPositive(recipe.servings, where),
    ingredients: recipe.ingredients.map((ingredient) => readIngredient(ingredient, where)),
    steps: recipe.steps.map((step) => readText(step, where)),
  }
}

function readIngredient(value: unknown, where: string): Ingredient {
  const ingredient = readRecord(value, where)
  return {
    name: readText(ingredient.name, where),
    quantity: ingredient.quantity === null ? null : readPositive(ingredient.quantity, where),
    unit: readUnit(ingredient.unit, where),
  }
}

function readMeal(value: unknown, recipeIds: Set<string>): Meal {
  const where = 'repas'
  const meal = readRecord(value, where)
  const day = readDay(meal.day, where) ?? damaged(where)
  const moment = moments.find((known) => known === meal.moment) ?? damaged(where)
  if (typeof meal.cooked !== 'boolean') damaged(where)
  return {
    id: mealId(day, moment),
    day,
    moment,
    title: readText(meal.title, where),
    // Une recette disparue n'empêche pas l'import : le repas garde son titre.
    // Celles du carnet sont dans l'app, pas dans la sauvegarde.
    recipeId:
      typeof meal.recipeId === 'string' && (recipeIds.has(meal.recipeId) || isCookbookId(meal.recipeId)) ? meal.recipeId : null,
    note: meal.note === null ? null : readText(meal.note, where),
    cooked: meal.cooked,
  }
}

function readProfile(value: unknown): Profile {
  const where = 'profil'
  const profile = readRecord(value, where)
  const { shoppingDay, preferences } = profile
  if (typeof preferences !== 'string') damaged(where)
  const isWeekday = typeof shoppingDay === 'number' && Number.isInteger(shoppingDay) && shoppingDay >= 0 && shoppingDay <= 6
  if (shoppingDay !== null && shoppingDay !== 'varies' && !isWeekday) damaged(where)
  return {
    household: profile.household === null ? null : readHousehold(profile.household, where),
    avoid: profile.avoid === null ? null : readAvoid(profile.avoid, where),
    // Absent des toutes premières sauvegardes de version 3.
    goals: profile.goals == null ? null : readTexts(profile.goals, where),
    shoppingDay,
    preferences,
  }
}

function readHousehold(value: unknown, where: string) {
  const household = readRecord(value, where)
  const adults = readPositive(household.adults, where)
  const children = readNumber(household.children, where)
  if (!Number.isInteger(adults) || !Number.isInteger(children)) damaged(where)
  return { adults, children }
}

function readAvoid(value: unknown, where: string) {
  const avoid = readRecord(value, where)
  // Une allergie illisible refuse tout le fichier : mieux vaut un échec visible qu'un oubli.
  return { allergies: readTexts(avoid.allergies, where), diets: readTexts(avoid.diets, where) }
}

function readTexts(value: unknown, where: string): string[] {
  return Array.isArray(value) ? value.map((text) => readText(text, where)) : damaged(where)
}
