import { ref } from 'vue'
import { UserError } from '../domain/errors'

/** Lance une action en gérant l'attente et le message d'erreur à afficher. */
export function useAction() {
  const error = ref('')
  const busy = ref(false)

  function fail(cause: unknown) {
    if (!(cause instanceof UserError)) console.error(cause)
    error.value = cause instanceof UserError ? cause.message : 'L’enregistrement a échoué. Réessaie.'
  }

  /** Renvoie true si l'action a réussi. */
  async function run(action: () => Promise<void>): Promise<boolean> {
    if (busy.value) return false // double appui
    busy.value = true
    error.value = ''
    try {
      await action()
      return true
    } catch (cause) {
      fail(cause)
      return false
    } finally {
      busy.value = false
    }
  }

  return { error, busy, run, fail }
}
