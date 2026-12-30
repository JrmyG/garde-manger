import { computed, ref } from 'vue'
import { backupFileName, backupReminder, serializeBackup } from '../domain/backup'
import { UserError } from '../domain/errors'
import { useStore } from './useStore'

// localStorage suffit pour une seule date. Si elle se perd, l'app rappelle trop tôt : sans danger.
const STORAGE_KEY = 'garde-manger-last-backup'

const { products, shoppingItems, aisles, recipes, meals, profile, today } = useStore()
const lastBackup = ref(localStorage.getItem(STORAGE_KEY))
const postponed = ref(false)

const reminder = computed(() =>
  postponed.value ? null : backupReminder(lastBackup.value, today.value, products.value.length),
)

function markSaved(date: string) {
  lastBackup.value = date
  localStorage.setItem(STORAGE_KEY, date)
}

function createFile(now: Date): File {
  const data = {
    products: products.value,
    shoppingItems: shoppingItems.value,
    aisles: aisles.value,
    recipes: recipes.value,
    meals: meals.value,
    profile: profile.value,
  }
  return new File([serializeBackup(data, now)], backupFileName(now), { type: 'text/plain' })
}

// Tous les navigateurs ne partagent pas des fichiers : on pose la question avec un fichier d'essai.
const canShare = navigator.canShare?.({ files: [new File([''], 'test.txt', { type: 'text/plain' })] }) ?? false

/** Ouvre le partage d'Android. Fermer cette fenêtre n'est pas une erreur. */
async function share(): Promise<void> {
  const now = new Date()
  try {
    // Pas d'attente avant cet appel : le navigateur n'autorise le partage que juste après un appui.
    await navigator.share({ files: [createFile(now)] })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') return
    console.error(cause)
    throw new UserError('Le partage n’a pas marché. Ouvre « Plus de détails », puis « Télécharger le fichier ».')
  }
  markSaved(now.toISOString())
}

async function download(): Promise<void> {
  const now = new Date()
  const file = createFile(now)
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // Libère la mémoire plus tard : le navigateur lit encore le fichier juste après le clic.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  markSaved(now.toISOString())
}

export function useBackup() {
  return { lastBackup, reminder, canShare, share, download, markSaved, postpone: () => (postponed.value = true) }
}
