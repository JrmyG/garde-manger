import { ref, shallowRef } from 'vue'
import { openDatabase, type Database } from '../data/db'
import * as repository from '../data/repository'
import { toDay } from '../domain/dates'
import { UserError } from '../domain/errors'
import type { Aisle, Meal, Product, Profile, Recipe, ShoppingItem } from '../domain/types'

// État partagé par tous les écrans : créé une seule fois, au chargement de ce module.
// shallowRef et non ref : Vue garderait sinon des objets « proxy », qu'IndexedDB refuse.
const products = shallowRef<Product[]>([])
const shoppingItems = shallowRef<ShoppingItem[]>([])
const aisles = shallowRef<Aisle[]>([])
const recipes = shallowRef<Recipe[]>([])
const meals = shallowRef<Meal[]>([])
/** null : les questions d'accueil n'ont pas encore été vues. */
const profile = shallowRef<Profile | null>(null)
const today = ref(toDay(new Date()))
const status = ref<'loading' | 'blocked' | 'ready' | 'failed' | 'outdated' | 'closed'>('loading')

let db: Database

async function refresh() {
  const data = await repository.loadAll(db)
  products.value = data.products
  shoppingItems.value = data.shoppingItems
  aisles.value = data.aisles
  recipes.value = data.recipes
  meals.value = data.meals
  profile.value = data.profile
  today.value = toDay(new Date())
}

/** À appeler une fois, au démarrage. */
async function start() {
  try {
    db = await openDatabase(undefined, {
      onOutdated: () => (status.value = 'outdated'),
      onBlocked: () => (status.value = 'blocked'),
      onClosed: () => (status.value = 'closed'),
    })
    await refresh()
    status.value = 'ready'
  } catch (error) {
    console.error('Ouverture de la base impossible', error)
    status.value = 'failed'
    return
  }

  // Demande à Android de ne pas effacer les données s'il manque de place. Il peut refuser.
  navigator.storage?.persist?.().catch(() => {})

  // Au retour sur l'app, le jour a pu changer, ou un autre onglet modifier les données.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && status.value === 'ready') {
      refresh().catch((error) => console.error('Relecture impossible', error))
    }
  })
}

/**
 * Chaque action écrit en base puis relit : l'écran montre toujours ce qui est enregistré.
 * `Args` reprend les paramètres de la fonction d'origine, sans la base : TypeScript vérifie
 * donc les appels comme si on l'appelait directement.
 */
function action<Args extends unknown[]>(write: (db: Database, ...args: Args) => Promise<void>) {
  return async (...args: Args): Promise<void> => {
    await write(db, ...args)
    try {
      await refresh()
    } catch (error) {
      // L'écriture a réussi : annoncer un échec ferait recommencer, donc retirer ou ajouter deux fois.
      console.error('Relecture impossible', error)
      throw new UserError('C’est enregistré, mais l’écran n’est pas à jour. Ferme l’app et rouvre-la, sans recommencer.')
    }
  }
}

const actions = {
  saveProduct: action(repository.saveProduct),
  changeLots: action(repository.changeLots),
  deleteProduct: action(repository.deleteProduct),
  addShoppingItem: action(repository.addShoppingItem),
  saveShoppingItem: action(repository.saveShoppingItem),
  setItemChecked: action(repository.setItemChecked),
  removeShoppingItems: action(repository.removeShoppingItems),
  putAway: action(repository.putAway),
  saveStocktake: action(repository.saveStocktake),
  importEntries: action(repository.importEntries),
  cook: action(repository.cook),
  planMeal: action(repository.planMeal),
  deleteMeal: action(repository.deleteMeal),
  addMissing: action(repository.addMissing),
  saveRecipe: action(repository.saveRecipe),
  deleteRecipe: action(repository.deleteRecipe),
  saveProfile: action(repository.saveProfile),
  replaceAll: action(repository.replaceAll),
  renameAisle: action(repository.renameAisle),
  deleteAisle: action(repository.deleteAisle),
}

export function useStore() {
  return { products, shoppingItems, aisles, recipes, meals, profile, today, status, start, ...actions }
}
