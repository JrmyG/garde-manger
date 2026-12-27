import { onMounted, onUnmounted, readonly, ref } from 'vue'

/**
 * Installe le service worker et signale quand une nouvelle version est prête.
 * Elle ne s'applique qu'à la demande, pour ne pas recharger en pleine saisie.
 */
export function useAppUpdate() {
  const updateReady = ref(false)
  let registration: ServiceWorkerRegistration | undefined
  let reloadRequested = false

  function refreshState() {
    // Sans `controller`, c'est la toute première installation : rien à mettre à jour.
    updateReady.value = Boolean(registration?.waiting && navigator.serviceWorker.controller)
  }

  function watchInstallation() {
    registration?.installing?.addEventListener('statechange', refreshState)
  }

  function checkForUpdate() {
    // Une app installée peut rester ouverte des jours : on vérifie à chaque retour dessus.
    // Hors ligne, la vérification échoue, et c'est sans conséquence.
    if (document.visibilityState === 'visible') registration?.update().catch(() => {})
  }

  function reloadOnce() {
    if (!reloadRequested) return
    reloadRequested = false
    location.reload()
  }

  function applyUpdate() {
    reloadRequested = true
    registration?.waiting?.postMessage('activate-update')
  }

  onMounted(async () => {
    // En développement, un cache masquerait les modifications du code.
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

    document.addEventListener('visibilitychange', checkForUpdate)
    navigator.serviceWorker.addEventListener('controllerchange', reloadOnce)
    try {
      registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
        updateViaCache: 'none',
      })
      registration.addEventListener('updatefound', watchInstallation)
      watchInstallation()
      refreshState()
    } catch (error) {
      // L'app marche quand même en ligne : on ne bloque rien.
      console.error('Mode hors ligne indisponible', error)
    }
  })

  onUnmounted(() => {
    document.removeEventListener('visibilitychange', checkForUpdate)
    navigator.serviceWorker?.removeEventListener('controllerchange', reloadOnce)
    registration?.removeEventListener('updatefound', watchInstallation)
  })

  return { updateReady: readonly(updateReady), applyUpdate }
}
