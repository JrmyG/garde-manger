import { onMounted, onUnmounted, readonly, shallowRef } from 'vue'
import type { ImportType } from './domain/aiImport'

export type Tab = 'today' | 'shopping' | 'meals' | 'pantry'
type Screen = Tab | 'settings' | 'profile' | 'putAway' | 'stocktake' | 'import' | 'importPreview' | 'cookbook' | 'cookbookSoon'

// `id: null` : création d'un produit.
export type Route =
  | { name: Screen }
  | { name: 'importStep'; type: ImportType; step: number }
  | { name: 'welcome'; step: number }
  | { name: 'product'; id: string | null }
  | { name: 'recipe'; id: string; mealId: string | null }
  | { name: 'recipeEdit'; id: string | null }

// `satisfies` vérifie que chaque écran a son adresse, sans perdre les valeurs exactes.
export const paths = {
  today: '#/aujourdhui',
  shopping: '#/courses',
  pantry: '#/garde-manger',
  meals: '#/repas',
  cookbook: '#/repas/recettes',
  /** Seulement les recettes qui utilisent un produit à finir vite. */
  cookbookSoon: '#/repas/recettes/a-finir',
  settings: '#/reglages',
  putAway: '#/courses/ranger',
  stocktake: '#/garde-manger/point',
  import: '#/importer',
  importPreview: '#/importer/apercu',
  profile: '#/reglages/profil',
} satisfies Record<Screen, string>

const PRODUCT_PREFIX = `${paths.pantry}/produit/`
const NEW_PRODUCT = 'nouveau'

/** Questions du premier lancement. Une adresse par question : Retour revient à la précédente. */
export const WELCOME_STEPS = 4
const WELCOME_PREFIX = '#/bienvenue/'

export function welcomePath(step: number): string {
  return WELCOME_PREFIX + step
}

/** Copier le message, l'envoyer à son IA, coller la réponse. Une adresse par étape, comme à l'accueil. */
export const IMPORT_STEPS = 3
const importSlugs: Record<ImportType, string> = { week: 'repas', stock: 'placard', receipt: 'ticket', shopping: 'courses' }

export function importPath(type: ImportType, step = 1): string {
  return `${paths.import}/${importSlugs[type]}${step === 1 ? '' : `/${step}`}`
}

function parseImportStep(path: string): Route | null {
  if (!path.startsWith(`${paths.import}/`)) return null
  const [slug, step = '1'] = path.slice(paths.import.length + 1).split('/')
  const type = (Object.keys(importSlugs) as ImportType[]).find((known) => importSlugs[known] === slug)
  const number = Number(step)
  if (!type) return null
  return { name: 'importStep', type, step: Number.isInteger(number) && number >= 1 && number <= IMPORT_STEPS ? number : 1 }
}

const RECIPE_PREFIX = `${paths.meals}/recette/`

/** `mealId` : le repas prévu qui mène à cette recette, à marquer comme cuisiné. */
export function recipePath(id: string, mealId: string | null = null): string {
  return RECIPE_PREFIX + id + (mealId === null ? '' : `/${mealId}`)
}

const RECIPE_EDIT_PREFIX = `${paths.meals}/modifier/`
const NEW_RECIPE = 'nouvelle'

/** `null` : nouvelle recette. Une recette du carnet s'ouvre comme une copie à enregistrer. */
export function recipeEditPath(id: string | null): string {
  return RECIPE_EDIT_PREFIX + (id ?? NEW_RECIPE)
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
  if (path.startsWith(RECIPE_EDIT_PREFIX)) {
    const id = path.slice(RECIPE_EDIT_PREFIX.length)
    return { name: 'recipeEdit', id: id === NEW_RECIPE ? null : id }
  }
  if (path.startsWith(WELCOME_PREFIX)) {
    const step = Number(path.slice(WELCOME_PREFIX.length))
    return { name: 'welcome', step: Number.isInteger(step) && step >= 1 && step <= WELCOME_STEPS ? step : 1 }
  }
  const importStep = parseImportStep(path)
  if (importStep) return importStep
  // Object.keys renvoie des string : on précise qu'il s'agit bien des noms d'écran.
  const name = (Object.keys(paths) as Screen[]).find((screen) => paths[screen] === path)
  return { name: name ?? 'today' }
}

// Vrai dès qu'on a changé d'écran dans l'app : revenir en arrière ne la quittera pas.
let hasHistory = false

/** Ferme une fiche : revient en arrière, ou ouvre `fallback` si l'app a démarré sur elle. */
export function goBack(fallback: string) {
  if (hasHistory) history.back()
  else location.replace(fallback)
}

/**
 * Termine un parcours en plusieurs écrans : revient à l'écran d'avant, puis ouvre `target`.
 * Le bouton Retour d'Android ne repasse donc pas par des étapes déjà finies.
 */
export async function leaveFlow(prefix: string, target: string): Promise<void> {
  // Absente des navigateurs anciens : on remplace alors seulement le dernier écran.
  const history: Navigation | undefined = window.navigation
  const current = history?.currentEntry?.index ?? 0
  const before = history?.entries()
    .slice(0, current)
    // url null : page que le navigateur masque, donc hors de l'app.
    .findLast(({ url }) => url === null || !new URL(url).hash.startsWith(prefix))
  if (!history || !before?.sameDocument) return location.replace(target)
  await history.traverseTo(before.key).finished
  if (location.hash !== target) location.hash = target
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
