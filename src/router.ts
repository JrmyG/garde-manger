import { onMounted, onUnmounted, readonly, ref } from 'vue'

export type Route = 'shopping' | 'pantry' | 'settings'

// `satisfies` vérifie que chaque route a son adresse, sans perdre les valeurs exactes.
export const paths = {
  shopping: '#/courses',
  pantry: '#/garde-manger',
  settings: '#/reglages',
} satisfies Record<Route, string>

/** Une adresse inconnue ramène à l'accueil plutôt qu'à une page vide. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/\/+$/, '')
  if (path === paths.pantry) return 'pantry'
  if (path === paths.settings) return 'settings'
  return 'shopping'
}

/**
 * Suit la partie `#/...` de l'adresse. Les liens sont de simples `<a href>` :
 * le navigateur gère l'historique, donc le bouton Retour d'Android, tout seul.
 */
export function useRoute() {
  const route = ref<Route>(parseRoute(location.hash))
  const update = () => {
    route.value = parseRoute(location.hash)
  }

  onMounted(() => window.addEventListener('hashchange', update))
  onUnmounted(() => window.removeEventListener('hashchange', update))

  // readonly : on change d'écran par l'adresse, jamais en modifiant la valeur.
  return readonly(route)
}
