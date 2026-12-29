import { onMounted, onUnmounted, readonly, shallowRef } from 'vue'

export type Tab = 'shopping' | 'pantry' | 'meals' | 'settings'

// `id: null` : création d'un produit.
export type Route =
  | { name: Tab | 'putAway' | 'stocktake' | 'import' | 'profile' }
  | { name: 'welcome'; step: number }
  | { name: 'product'; id: string | null }
  | { name: 'recipe'; id: string; mealId: string | null }

// `satisfies` vérifie que chaque écran a son adresse, sans perdre les valeurs exactes.
export const paths = {
  shopping: '#/courses',
  pantry: '#/garde-manger',
  meals: '#/repas',
  settings: '#/reglages',
  putAway: '#/courses/ranger',
  stocktake: '#/garde-manger/point',
  import: '#/importer',
  profile: '#/reglages/profil',
} satisfies Record<Tab | 'putAway' | 'stocktake' | 'import' | 'profile', string>

const PRODUCT_PREFIX = `${paths.pantry}/produit/`
const NEW_PRODUCT = 'nouveau'

/** Questions du premier lancement. Une adresse par question : Retour revient à la précédente. */
export const WELCOME_STEPS = 4
const WELCOME_PREFIX = '#/bienvenue/'

export function welcomePath(step: number): string {
  return WELCOME_PREFIX + step
}

const RECIPE_PREFIX = `${paths.meals}/recette/`

/** `mealId` : le repas prévu qui mène à cette recette, à marquer comme cuisiné. */
export function recipePath(id: string, mealId: string | null = null): string {
  return RECIPE_PREFIX + id + (mealId === null ? '' : `/${mealId}`)
}

export function productPath(id: string | null): string {
  return PRODUCT_PREFIX + (id ?? NEW_PRODUCT)
}

/** Une adresse inconnue ramène à l'accueil plutôt qu'à une page vide. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/\/+$/, '')
  if (path.startsWith(PRODUCT_PREFIX)) {
    const id = path.slice(PRODUCT_PREFIX.length)
    return { name: 'product', id: id === NEW_PRODUCT ? null : id }
  }
  if (path.startsWith(RECIPE_PREFIX)) {
    const [id = '', mealId = null] = path.slice(RECIPE_PREFIX.length).split('/')
    return { name: 'recipe', id, mealId }
  }
  if (path.startsWith(WELCOME_PREFIX)) {
    const step = Number(path.slice(WELCOME_PREFIX.length))
    return { name: 'welcome', step: Number.isInteger(step) && step >= 1 && step <= WELCOME_STEPS ? step : 1 }
  }
  if (path === paths.profile) return { name: 'profile' }
  if (path === paths.meals) return { name: 'meals' }
  if (path === paths.pantry) return { name: 'pantry' }
  if (path === paths.settings) return { name: 'settings' }
  if (path === paths.putAway) return { name: 'putAway' }
  if (path === paths.stocktake) return { name: 'stocktake' }
  if (path === paths.import) return { name: 'import' }
  return { name: 'shopping' }
}

// Vrai dès qu'on a changé d'écran dans l'app : revenir en arrière ne la quittera pas.
let hasHistory = false

/** Ferme une fiche : revient en arrière, ou ouvre `fallback` si l'app a démarré sur elle. */
export function goBack(fallback: string) {
  if (hasHistory) history.back()
  else location.replace(fallback)
}

/**
 * Suit la partie `#/...` de l'adresse. Les liens sont de simples `<a href>` :
 * le navigateur gère l'historique, donc le bouton Retour d'Android, tout seul.
 */
export function useRoute() {
  const route = shallowRef<Route>(parseRoute(location.hash))
  const update = () => {
    hasHistory = true
    route.value = parseRoute(location.hash)
  }

  onMounted(() => window.addEventListener('hashchange', update))
  onUnmounted(() => window.removeEventListener('hashchange', update))

  // readonly : on change d'écran par l'adresse, jamais en modifiant la valeur.
  return readonly(route)
}
