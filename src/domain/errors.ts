/** Erreur dont le message peut être montré tel quel à l'utilisateur. */
export class UserError extends Error {}

/** Message à afficher : il dit toujours quoi faire. Le détail technique reste dans la console. */
export function errorMessage(cause: unknown): string {
  if (cause instanceof UserError) return cause.message
  const name = cause instanceof Error || cause instanceof DOMException ? cause.name : ''
  if (name === 'QuotaExceededError') {
    return 'Rien n’a été enregistré : ton téléphone n’a plus assez de place. Libère de l’espace, puis réessaie.'
  }
  if (name === 'InvalidStateError') {
    return 'Rien n’a été enregistré : l’app a perdu l’accès à tes données. Ferme-la, rouvre-la, puis recommence.'
  }
  return 'Ça n’a pas marché. Réessaie. Si ça continue, ferme l’app et rouvre-la.'
}
