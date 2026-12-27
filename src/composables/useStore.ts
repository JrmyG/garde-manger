import { ref, shallowRef } from 'vue'
import { openDatabase, type Database } from '../data/db'
import * as repository from '../data/repository'
import { toDay } from '../domain/dates'
import type { Aisle, Lot, Product } from '../domain/types'

// État partagé par tous les écrans : créé une seule fois, au chargement de ce module.
// shallowRef et non ref : Vue garderait sinon des objets « proxy », qu'IndexedDB refuse.
const products = shallowRef<Product[]>([])
const aisles = shallowRef<Aisle[]>([])
const today = ref(toDay(new Date()))
const status = ref<'loading' | 'ready' | 'failed' | 'outdated'>('loading')

let db: Database

async function refresh() {
  const data = await repository.loadAll(db)
  products.value = data.products
  aisles.value = data.aisles
  today.value = toDay(new Date())
}

/** À appeler une fois, au démarrage. */
async function start() {
  try {
    db = await openDatabase(undefined, () => {
      status.value = 'outdated'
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

// Chaque action écrit en base puis relit : l'écran montre toujours ce qui est enregistré.
async function saveProduct(
  id: string | null,
  details: repository.ProductDetails,
  firstLot?: Omit<Lot, 'id'> | null,
) {
  await repository.saveProduct(db, id, details, firstLot)
  await refresh()
}

async function changeLots(productId: string, change: (lots: Lot[]) => Lot[]) {
  await repository.changeLots(db, productId, change)
  await refresh()
}

async function deleteProduct(productId: string) {
  await repository.deleteProduct(db, productId)
  await refresh()
}

export function useStore() {
  return { products, aisles, today, status, start, saveProduct, changeLots, deleteProduct }
}
