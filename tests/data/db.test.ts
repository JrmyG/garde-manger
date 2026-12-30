import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { expect, it, vi } from 'vitest'
import { openDatabase } from '../../src/data/db'

it('signale une autre fenêtre qui retient la base, puis s’ouvre dès qu’elle se ferme', async () => {
  const name = `test-${crypto.randomUUID()}`
  const old = await openDB(name, 1) // sans gestion des mises à jour : ne se ferme pas seule
  const onBlocked = vi.fn(() => old.close())
  const db = await openDatabase(name, { onBlocked })
  expect(onBlocked).toHaveBeenCalledOnce()
  db.close()
})

it('laisse la place à une version plus récente', async () => {
  const name = `test-${crypto.randomUUID()}`
  const onOutdated = vi.fn()
  const db = await openDatabase(name, { onOutdated })
  const newer = await openDB(name, db.version + 1)
  expect(onOutdated).toHaveBeenCalledOnce()
  newer.close()
})
