import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { defaultAisles } from '../domain/aisles'
import type { Aisle, Meal, Product, Profile, Recipe, ShoppingItem } from '../domain/types'

interface Schema extends DBSchema {
  products: { key: string; value: Product }
  shoppingItems: { key: string; value: ShoppingItem }
  aisles: { key: string; value: Aisle }
  recipes: { key: string; value: Recipe }
  meals: { key: string; value: Meal }
  profile: { key: string; value: Profile }
}

export type Database = IDBPDatabase<Schema>

// Le nom porte celui de l'app : les autres apps du même domaine partagent IndexedDB.
export const DB_NAME = 'garde-manger'
export const DB_VERSION = 3

export interface DatabaseEvents {
  /** Une autre fenêtre a besoin d'une base plus récente : la connexion est fermée pour ne pas la bloquer. */
  onOutdated?: () => void
  /** Une autre fenêtre retient l'ancienne base : l'ouverture attend sa fermeture. */
  onBlocked?: () => void
  /** Le navigateur a coupé la connexion, par exemple si les données du site sont effacées. */
  onClosed?: () => void
}

export function openDatabase(name = DB_NAME, { onOutdated, onBlocked, onClosed }: DatabaseEvents = {}): Promise<Database> {
  return openDB<Schema>(name, DB_VERSION, {
    // idb attend la fin de la transaction, même si son type annonce une fonction sans promesse.
    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    async upgrade(db, oldVersion, _newVersion, transaction) {
      // Chaque bloc fait passer à la version suivante. Un bloc publié ne se modifie plus :
      // des téléphones l'ont déjà exécuté.
      if (oldVersion < 1) {
        db.createObjectStore('products', { keyPath: 'id' })
        db.createObjectStore('shoppingItems', { keyPath: 'id' })
        db.createObjectStore('aisles', { keyPath: 'id' })
        const aisles = transaction.objectStore('aisles')
        await Promise.all(defaultAisles.map((aisle) => aisles.add(aisle)))
      }
      if (oldVersion < 2) {
        db.createObjectStore('recipes', { keyPath: 'id' })
        db.createObjectStore('meals', { keyPath: 'id' })
      }
      // Un seul profil par téléphone : la clé est donnée à l'écriture (voir repository.ts).
      if (oldVersion < 3) db.createObjectStore('profile')
    },
    blocking(_currentVersion, _blockedVersion, event) {
      ;(event.target as IDBDatabase).close()
      onOutdated?.()
    },
    blocked: () => onBlocked?.(),
    terminated: () => onClosed?.(),
  })
}
