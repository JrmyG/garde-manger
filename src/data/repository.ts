import { suggestAisle } from '../domain/aisles'
import type { AppData } from '../domain/backup'
import type { ImportedWeek, ImportType } from '../domain/aiImport'
import { UserError } from '../domain/errors'
import { mealId } from '../domain/meals'
import { emptyProfile } from '../domain/profile'
import { convertQuantity } from '../domain/quantity'
import { isOnList, type MissingIngredient } from '../domain/recipeStock'
import { findLine, findProduct, linkItem, scalePrice, toLines, withoutOrphans } from '../domain/shopping'
import { consume, convertLots, putLot, setTotal, totalQuantity } from '../domain/stock'
import { cleanName, normalizeName } from '../domain/text'
import type { Aisle, Lot, Meal, Product, Profile, Recipe, ShoppingItem, Unit } from '../domain/types'
import type { Database } from './db'

// Dans une transaction IndexedDB, n'attendre que la base : elle se ferme toute seule
// dès qu'on attend autre chose. Les vérifications se font donc avant la première écriture.

/** Rayon existant, rayon à créer, ou aucun. */
export type AisleChoice = { id: string } | { newName: string } | null

export interface ProductDetails {
  name: string
  unit: Unit
  lowThreshold: number
  aisle: AisleChoice
}

export interface ShoppingDetails {
  name: string
  unit: Unit
  aisle: AisleChoice
  quantity: number | null
  price: number | null
}

/** Article acheté : à ranger dans le garde-manger, ou à retirer seulement si `lot` est null. */
export interface PurchasedItem {
  itemId: string
  lot: { quantity: number; unit: Unit; expiresOn: string | null } | null
  /** Utilisé seulement si le produit est nouveau. */
  lowThreshold: number
}

const PROFILE_KEY = 'me'

export async function loadAll(db: Database): Promise<AppData> {
  const tx = db.transaction(['products', 'shoppingItems', 'aisles', 'recipes', 'meals', 'profile'])
  const [products, shoppingItems, aisles, recipes, meals, stored] = await Promise.all([
    tx.objectStore('products').getAll(),
    tx.objectStore('shoppingItems').getAll(),
    tx.objectStore('aisles').getAll(),
    tx.objectStore('recipes').getAll(),
    tx.objectStore('meals').getAll(),
    tx.objectStore('profile').get(PROFILE_KEY),
  ])
  // Un profil enregistré avant l'ajout d'une question n'a pas sa réponse : elle vaut « pas répondu ».
  const profile = stored ? { ...emptyProfile, ...stored } : null
  // Une ancienne version pouvait laisser un article lié à un produit supprimé : invisible dans la
  // liste, mais compté, et refusé à la restauration.
  const items = withoutOrphans(shoppingItems, products)
  return { products, shoppingItems: items, aisles: aisles.sort((a, b) => a.position - b.position), recipes, meals, profile }
}

/**
 * Crée le produit si `id` est null, sinon modifie sa fiche. Ses lots et son article de
 * courses suivent un changement d'unité. Un article libre du même nom lui est lié.
 */
export async function saveProduct(
  db: Database,
  id: string | null,
  details: ProductDetails,
  firstLot: Omit<Lot, 'id'> | null = null,
): Promise<void> {
  const name = cleanName(details.name)
  if (name === '') throw new UserError('Donne un nom au produit.')

  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const aisleStore = tx.objectStore('aisles')
  const [products, items, aisles] = await Promise.all([
    productStore.getAll(),
    itemStore.getAll(),
    aisleStore.getAll(),
  ])

  const current = products.find((product) => product.id === id)
  if (id !== null && !current) throw new UserError('Ce produit n’existe plus.')
  const sameName = products.find(
    (product) => product.id !== id && normalizeName(product.name) === normalizeName(name),
  )
  if (sameName) throw new UserError(`« ${sameName.name} » est déjà dans ton placard. Ouvre sa fiche, puis « J’en ai racheté ».`)

  const currentLots = current ? convertLots(current.lots, current.unit, details.unit) : []
  const lots = firstLot
    ? putLot(currentLots, { ...firstLot, id: crypto.randomUUID() })
    : currentLots
  const { aisleId, created } = resolveAisle(details.aisle, aisles)

  if (created) aisleStore.put(created)
  const product: Product = {
    id: id ?? crypto.randomUUID(),
    name,
    unit: details.unit,
    aisleId,
    lowThreshold: details.lowThreshold,
    lots,
  }
  productStore.put(product)

  const linked = items.find((item) => item.kind === 'linked' && item.productId === product.id)
  const free = findLine(toLines(items.filter((item) => item.kind === 'free'), []), name)
  if (linked && current && linked.quantity !== null) {
    const quantity = convertQuantity(linked.quantity, current.unit, product.unit) ?? linked.quantity
    itemStore.put({ ...linked, quantity: quantity || null })
  } else if (!linked && free) {
    itemStore.put(linkItem(free.item, free.unit, product))
  }
  await tx.done
}

function resolveAisle(
  choice: AisleChoice,
  aisles: Aisle[],
): { aisleId: string | null; created: Aisle | null } {
  if (choice === null) return { aisleId: null, created: null }
  if ('id' in choice) return { aisleId: choice.id, created: null }

  const name = cleanName(choice.newName)
  if (name === '') throw new UserError('Donne un nom au nouveau rayon.')
  const existing = aisles.find((aisle) => normalizeName(aisle.name) === normalizeName(name))
  if (existing) return { aisleId: existing.id, created: null }

  const position = Math.max(-1, ...aisles.map((aisle) => aisle.position)) + 1
  const created = { id: crypto.randomUUID(), name, position }
  return { aisleId: created.id, created }
}

/**
 * Relit les lots dans la transaction avant de les modifier : deux appuis rapides
 * s'appliquent l'un après l'autre, sans qu'un des deux soit perdu.
 */
export async function changeLots(
  db: Database,
  productId: string,
  change: (lots: Lot[]) => Lot[],
): Promise<void> {
  const tx = db.transaction('products', 'readwrite')
  const product = await tx.store.get(productId)
  if (!product) throw new UserError('Ce produit n’existe plus.')
  tx.store.put({ ...product, lots: change(product.lots) })
  await tx.done
}

/** Supprime le produit. Son article de courses reste dans la liste et devient libre. */
export async function deleteProduct(db: Database, productId: string): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems'], 'readwrite')
  const itemStore = tx.objectStore('shoppingItems')
  const [product, items] = await Promise.all([
    tx.objectStore('products').get(productId),
    itemStore.getAll(),
  ])
  // Tous, pas seulement le premier : un article resté lié ferait refuser la prochaine sauvegarde.
  for (const item of items) {
    if (!product || item.kind !== 'linked' || item.productId !== productId) continue
    const { id, quantity, checked, price } = item
    const { name, unit, aisleId } = product
    itemStore.put({ kind: 'free', id, quantity, checked, price, name, unit, aisleId })
  }
  tx.objectStore('products').delete(productId)
  await tx.done
}

/** Ajoute un article par son nom, lié au produit du même nom s'il existe. */
export async function addShoppingItem(db: Database, rawName: string): Promise<void> {
  const name = cleanName(rawName)
  if (name === '') throw new UserError('Écris le nom d’un article.')

  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const itemStore = tx.objectStore('shoppingItems')
  const [products, items, aisles] = await Promise.all([
    tx.objectStore('products').getAll(),
    itemStore.getAll(),
    tx.objectStore('aisles').getAll(),
  ])
  const existing = findLine(toLines(items, products), name)
  if (existing) throw new UserError(`« ${existing.name} » est déjà dans la liste.`)

  const base = { id: crypto.randomUUID(), quantity: null, checked: false, price: null }
  const product = findProduct(products, name)
  itemStore.put(
    product
      ? { ...base, kind: 'linked', productId: product.id }
      : { ...base, kind: 'free', name, unit: 'piece', aisleId: suggestAisle(name, aisles) },
  )
  await tx.done
}

/** Pour un article lié, nom et rayon viennent du produit : seuls quantité et prix changent. */
export async function saveShoppingItem(
  db: Database,
  id: string,
  details: ShoppingDetails,
): Promise<void> {
  if (details.quantity === 0) throw new UserError('Indique une quantité supérieure à zéro, ou laisse vide.')

  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const itemStore = tx.objectStore('shoppingItems')
  const aisleStore = tx.objectStore('aisles')
  const [products, items, aisles] = await Promise.all([
    tx.objectStore('products').getAll(),
    itemStore.getAll(),
    aisleStore.getAll(),
  ])
  const item = items.find((candidate) => candidate.id === id)
  if (!item) throw new UserError('Cet article n’est plus dans la liste.')
  const { quantity, price, unit } = details

  if (item.kind === 'linked') {
    const product = products.find((candidate) => candidate.id === item.productId)
    if (!product) throw new UserError('Ce produit n’existe plus.')
    const converted = quantity === null ? null : convertQuantity(quantity, unit, product.unit)
    if (quantity !== null && !converted) throw new UserError('Cette quantité ne convient pas au produit.')
    itemStore.put({ ...item, quantity: converted, price })
  } else {
    const name = cleanName(details.name)
    if (name === '') throw new UserError('Donne un nom à l’article.')
    const others = toLines(items.filter((other) => other.id !== id), products)
    const sameName = findLine(others, name)
    if (sameName) throw new UserError(`« ${sameName.name} » est déjà dans la liste.`)

    const product = findProduct(products, name)
    if (product) {
      itemStore.put(linkItem({ ...item, quantity, price }, unit, product))
    } else {
      const { aisleId, created } = resolveAisle(details.aisle, aisles)
      if (created) aisleStore.put(created)
      itemStore.put({ ...item, name, unit, aisleId, quantity, price })
    }
  }
  await tx.done
}

export async function setItemChecked(db: Database, id: string, checked: boolean): Promise<void> {
  const tx = db.transaction('shoppingItems', 'readwrite')
  const item = await tx.store.get(id)
  if (!item) throw new UserError('Cet article n’est plus dans la liste.')
  tx.store.put({ ...item, checked })
  await tx.done
}

export async function removeShoppingItems(db: Database, ids: readonly string[]): Promise<void> {
  const tx = db.transaction('shoppingItems', 'readwrite')
  for (const id of ids) tx.store.delete(id)
  await tx.done
}

/**
 * Range les achats, crée les produits inconnus et retire les articles de la liste.
 * Tout passe dans une transaction : en cas d'erreur, rien n'est rangé à moitié.
 */
export async function putAway(db: Database, purchases: readonly PurchasedItem[]): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const [products, items] = await Promise.all([productStore.getAll(), itemStore.getAll()])
  const lines = toLines(items, products)

  // Tout calculer d'abord : une erreur ici n'a encore rien écrit.
  // Deux articles peuvent viser le même produit (après un renommage) : on cumule leurs lots.
  const changed = new Map<string, Product>()
  for (const { itemId, lot, lowThreshold } of purchases) {
    const line = lines.find(({ item }) => item.id === itemId)
    // Couvre aussi le double appui : au second, les articles ont déjà quitté la liste.
    if (!line) throw new UserError('La liste a changé. Reviens aux courses, puis recommence.')
    if (lot === null) continue

    const product = findProduct([...changed.values(), ...products], line.name) ?? {
      id: crypto.randomUUID(),
      name: line.name,
      unit: lot.unit,
      aisleId: line.aisleId,
      lowThreshold,
      lots: [],
    }
    const quantity = convertQuantity(lot.quantity, lot.unit, product.unit)
    if (!quantity) throw new UserError(`« ${line.name} » : cette quantité ne convient pas.`)
    const added = { id: crypto.randomUUID(), quantity, expiresOn: lot.expiresOn }
    changed.set(product.id, { ...product, lots: putLot(product.lots, added) })
  }

  for (const product of changed.values()) productStore.put(product)
  for (const { itemId } of purchases) itemStore.delete(itemId)
  await tx.done
}

/** « Faire le point » : enregistre d'un coup les quantités comptées, dans l'unité de chaque produit. */
export async function saveStocktake(
  db: Database,
  counts: readonly { productId: string; quantity: number }[],
): Promise<void> {
  const tx = db.transaction('products', 'readwrite')
  const products = await tx.store.getAll()
  const changed = counts.map(({ productId, quantity }) => {
    const product = products.find(({ id }) => id === productId)
    if (!product) throw new UserError('Un produit n’existe plus. Rouvre cet écran.')
    return { ...product, lots: setTotal(product.lots, quantity, crypto.randomUUID()) }
  })
  for (const product of changed) tx.store.put(product)
  await tx.done
}

/** Ligne d'un import de l'IA, vérifiée par l'utilisateur. */
export interface ImportEntry {
  name: string
  /** Facultative pour les courses seulement. */
  quantity: number | null
  unit: Unit
  aisleId: string | null
  price: number | null
  expiresOn: string | null
}

/**
 * Enregistre un import de l'IA en une transaction.
 * - stock : la quantité vue remplace celle enregistrée, comme « Faire le point » ;
 * - receipt : l'achat s'ajoute au stock et quitte la liste de courses ;
 * - shopping : l'article rejoint la liste, ou met à jour celui qui y est déjà ;
 * - week : comme shopping, avec en plus les repas et les recettes de la semaine.
 */
export async function importEntries(
  db: Database,
  type: ImportType,
  entries: readonly ImportEntry[],
  week: ImportedWeek | null = null,
): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems', 'recipes', 'meals'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const recipeStore = tx.objectStore('recipes')
  const mealStore = tx.objectStore('meals')
  const [products, storedItems, storedRecipes, storedMeals] = await Promise.all([
    productStore.getAll(),
    itemStore.getAll(),
    recipeStore.getAll(),
    mealStore.getAll(),
  ])

  // Tout calculer d'abord : une erreur ici n'a encore rien écrit.
  const changedProducts = new Map<string, Product>()
  const items = new Map(storedItems.map((item) => [item.id, item]))
  const changedItems = new Map<string, ShoppingItem>()
  const removedItems = new Set<string>()

  for (const entry of entries) {
    const name = cleanName(entry.name)
    if (name === '') throw new UserError('Un produit n’a pas de nom.')
    const convert = (unit: Unit) => {
      const quantity = entry.quantity === null ? null : convertQuantity(entry.quantity, entry.unit, unit)
      if (entry.quantity !== null && !quantity) throw new UserError(`« ${name} » : cette quantité ne convient pas.`)
      return quantity
    }
    const allProducts = [...changedProducts.values(), ...products]
    const known = findProduct(allProducts, name)
    const line = findLine(toLines([...items.values()], allProducts), name)

    if (type === 'shopping' || type === 'week') {
      const item = line
        ? updateItem(line.item, line.unit, convert(line.unit), entry.price)
        : createItem(entry, name, known, convert(known?.unit ?? entry.unit))
      items.set(item.id, item)
      changedItems.set(item.id, item)
      continue
    }

    const product = known ?? {
      id: crypto.randomUUID(), name, unit: entry.unit, aisleId: entry.aisleId, lowThreshold: 0, lots: [],
    }
    const quantity = convert(product.unit)
    if (quantity === null) throw new UserError(`« ${name} » : indique la quantité.`)
    // Un même produit vu deux fois sur les photos : le premier remplace, les suivants s'ajoutent.
    const replaces = type === 'stock' && product.lots.length > 0 && !changedProducts.has(product.id)
    const newLotId = crypto.randomUUID()
    const lots = replaces
      ? setTotal(product.lots, quantity, newLotId)
      : putLot(product.lots, { id: newLotId, quantity, expiresOn: entry.expiresOn })
    const saved = { ...product, lots }
    changedProducts.set(saved.id, saved)

    if (line && type === 'receipt') {
      items.delete(line.item.id)
      removedItems.add(line.item.id)
    } else if (line?.item.kind === 'free' && !hasLinkedItem(items.values(), saved.id)) {
      const linked = linkItem(line.item, line.unit, saved)
      items.set(linked.id, linked)
      changedItems.set(linked.id, linked)
    }
  }

  const { recipes, meals } = week ? mergeWeek(week, storedRecipes, storedMeals) : { recipes: [], meals: [] }

  for (const recipe of recipes) recipeStore.put(recipe)
  for (const meal of meals) mealStore.put(meal)
  for (const product of changedProducts.values()) productStore.put(product)
  for (const item of changedItems.values()) itemStore.put(item)
  for (const id of removedItems) itemStore.delete(id)
  await tx.done
}

/** Une recette de même nom est mise à jour. Un repas remplace celui du même créneau. */
function mergeWeek(week: ImportedWeek, storedRecipes: readonly Recipe[], storedMeals: readonly Meal[]) {
  const byName = new Map(storedRecipes.map((recipe) => [normalizeName(recipe.name), recipe]))
  const recipes = new Map<string, Recipe>()
  for (const recipe of week.recipes) {
    const key = normalizeName(recipe.name)
    const saved = { ...recipe, id: byName.get(key)?.id ?? crypto.randomUUID() }
    byName.set(key, saved)
    recipes.set(saved.id, saved)
  }
  const meals = week.meals.map(({ day, moment, title, recipe, note }): Meal => {
    const id = mealId(day, moment)
    const recipeId = recipe === null ? null : (byName.get(normalizeName(recipe))?.id ?? null)
    const previous = storedMeals.find((meal) => meal.id === id)
    // Réimporter la semaine ne doit pas proposer de recuisiner, donc de retirer le stock deux fois.
    const cooked = previous?.cooked === true && previous.recipeId === recipeId
    return { id, day, moment, title, recipeId, note, cooked }
  })
  return { recipes: [...recipes.values()], meals }
}

/**
 * « J'ai cuisiné » : retire les quantités du stock, dans l'unité donnée, et marque le repas.
 * En cas d'erreur sur un produit, rien n'est retiré.
 */
export async function cook(
  db: Database,
  mealToMark: string | null,
  uses: readonly { productId: string; quantity: number; unit: Unit }[],
): Promise<void> {
  const tx = db.transaction(['products', 'meals'], 'readwrite')
  const productStore = tx.objectStore('products')
  const mealStore = tx.objectStore('meals')
  const [products, meal] = await Promise.all([
    productStore.getAll(),
    mealToMark === null ? undefined : mealStore.get(mealToMark),
  ])
  if (meal?.cooked) throw new UserError('Ce repas est déjà marqué comme cuisiné.')

  // Deux ingrédients peuvent utiliser le même produit : le second part de ce que laisse le premier.
  const changed = new Map(products.map((product) => [product.id, product]))
  for (const { productId, quantity, unit } of uses) {
    const product = changed.get(productId)
    if (!product) throw new UserError('Un produit n’existe plus. Rouvre cette recette.')
    const used = convertQuantity(quantity, unit, product.unit)
    if (!used) throw new UserError(`« ${product.name} » : cette quantité ne convient pas.`)
    if (used > totalQuantity(product.lots)) throw new UserError(`« ${product.name} » : il n’en reste pas autant.`)
    changed.set(productId, { ...product, lots: consume(product.lots, used) })
  }

  for (const id of new Set(uses.map(({ productId }) => productId))) productStore.put(changed.get(id)!)
  if (meal) mealStore.put({ ...meal, cooked: true })
  await tx.done
}

/** Prévoit une recette. Le repas déjà prévu sur ce créneau est remplacé. */
export async function planMeal(
  db: Database,
  { day, moment, title, recipeId }: Pick<Meal, 'day' | 'moment' | 'title' | 'recipeId'>,
): Promise<void> {
  await db.put('meals', { id: mealId(day, moment), day, moment, title, recipeId, note: null, cooked: false })
}

export async function deleteMeal(db: Database, id: string): Promise<void> {
  await db.delete('meals', id)
}

/** Ajoute aux courses ce qui manque pour une recette. Un article déjà dans la liste n'est pas modifié. */
export async function addMissing(db: Database, missing: readonly MissingIngredient[]): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const itemStore = tx.objectStore('shoppingItems')
  const [products, items, aisles] = await Promise.all([
    tx.objectStore('products').getAll(),
    itemStore.getAll(),
    tx.objectStore('aisles').getAll(),
  ])
  const lines = toLines(items, products)
  for (const { name, quantity, unit } of missing) {
    if (isOnList(lines, name)) continue
    const product = findProduct(products, name)
    // Entre pièces et poids, pas de conversion : la quantité reste à préciser.
    const converted = quantity === null || !product ? quantity : convertQuantity(quantity, unit, product.unit) || null
    const entry = { name, quantity, unit, aisleId: suggestAisle(name, aisles), price: null, expiresOn: null }
    const item = createItem(entry, name, product, converted)
    itemStore.put(item)
    lines.push(...toLines([item], products))
  }
  await tx.done
}

/** Crée ou modifie une recette de l'utilisateur. */
export async function saveRecipe(db: Database, recipe: Recipe): Promise<void> {
  const name = cleanName(recipe.name)
  if (name === '') throw new UserError('Donne un nom à la recette.')
  const ingredients = recipe.ingredients.map((ingredient) => ({ ...ingredient, name: cleanName(ingredient.name) }))
  if (ingredients.length === 0) throw new UserError('Ajoute au moins un ingrédient.')
  if (ingredients.some((ingredient) => ingredient.name === '')) throw new UserError('Un ingrédient n’a pas de nom.')

  const tx = db.transaction('recipes', 'readwrite')
  const others = await tx.store.getAll()
  // L'import d'une semaine retrouve les recettes par leur nom : deux noms égaux le tromperaient.
  const sameName = others.some((other) => other.id !== recipe.id && normalizeName(other.name) === normalizeName(name))
  if (sameName) throw new UserError(`Tu as déjà une recette « ${name} ».`)
  tx.store.put({ ...recipe, name, ingredients })
  await tx.done
}

/** Supprime la recette. Les repas qui l'utilisaient gardent leur titre. */
export async function deleteRecipe(db: Database, id: string): Promise<void> {
  const tx = db.transaction(['recipes', 'meals'], 'readwrite')
  const mealStore = tx.objectStore('meals')
  for (const meal of await mealStore.getAll()) {
    if (meal.recipeId === id) mealStore.put({ ...meal, recipeId: null })
  }
  tx.objectStore('recipes').delete(id)
  await tx.done
}

/** Un produit n'a qu'un article lié. Après un renommage, un article libre peut porter le même nom. */
function hasLinkedItem(items: Iterable<ShoppingItem>, productId: string): boolean {
  return [...items].some((item) => item.kind === 'linked' && item.productId === productId)
}

function createItem(entry: ImportEntry, name: string, product: Product | undefined, quantity: number | null): ShoppingItem {
  const base = { id: crypto.randomUUID(), checked: false, quantity, price: entry.price }
  return product
    ? { ...base, kind: 'linked', productId: product.id }
    : { ...base, kind: 'free', name, unit: entry.unit, aisleId: entry.aisleId }
}

/** Une valeur absente de l'import laisse celle de la liste. Le prix connu suit la nouvelle quantité. */
function updateItem(item: ShoppingItem, unit: Unit, quantity: number | null, price: number | null): ShoppingItem {
  const scaled =
    item.price !== null && item.quantity !== null && quantity !== null
      ? scalePrice(item.price, { quantity: item.quantity, unit }, { quantity, unit })
      : item.price
  return { ...item, quantity: quantity ?? item.quantity, price: price ?? scaled }
}

/** Import : remplace toutes les données, déjà vérifiées par `parseBackup`, en une transaction. */
export async function replaceAll(
  db: Database,
  { products, shoppingItems, aisles, recipes, meals, profile }: AppData,
): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems', 'aisles', 'recipes', 'meals', 'profile'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const aisleStore = tx.objectStore('aisles')
  const recipeStore = tx.objectStore('recipes')
  const mealStore = tx.objectStore('meals')
  for (const store of [productStore, itemStore, aisleStore, recipeStore, mealStore]) store.clear()
  for (const product of products) productStore.put(product)
  for (const item of shoppingItems) itemStore.put(item)
  for (const aisle of aisles) aisleStore.put(aisle)
  for (const recipe of recipes) recipeStore.put(recipe)
  for (const meal of meals) mealStore.put(meal)
  // Une ancienne sauvegarde n'a pas de profil : celui du téléphone reste, surtout ses allergies.
  if (profile) tx.objectStore('profile').put(profile, PROFILE_KEY)
  await tx.done
}

export async function saveProfile(db: Database, profile: Profile): Promise<void> {
  await db.put('profile', { ...profile, preferences: profile.preferences.trim() }, PROFILE_KEY)
}

export async function renameAisle(db: Database, id: string, rawName: string): Promise<void> {
  const name = cleanName(rawName)
  if (name === '') throw new UserError('Donne un nom au rayon.')
  const tx = db.transaction('aisles', 'readwrite')
  const aisles = await tx.store.getAll()
  const aisle = aisles.find((candidate) => candidate.id === id)
  if (!aisle) throw new UserError('Ce rayon n’existe plus.')
  const sameName = aisles.some(
    (other) => other.id !== id && normalizeName(other.name) === normalizeName(name),
  )
  if (sameName) throw new UserError('Un autre rayon porte déjà ce nom.')
  tx.store.put({ ...aisle, name })
  await tx.done
}

/** Supprime le rayon. Ses produits et articles passent en « Sans rayon ». */
export async function deleteAisle(db: Database, id: string): Promise<void> {
  const tx = db.transaction(['products', 'shoppingItems', 'aisles'], 'readwrite')
  const productStore = tx.objectStore('products')
  const itemStore = tx.objectStore('shoppingItems')
  const [products, items] = await Promise.all([productStore.getAll(), itemStore.getAll()])
  for (const product of products) {
    if (product.aisleId === id) productStore.put({ ...product, aisleId: null })
  }
  for (const item of items) {
    if (item.kind === 'free' && item.aisleId === id) itemStore.put({ ...item, aisleId: null })
  }
  tx.objectStore('aisles').delete(id)
  await tx.done
}
