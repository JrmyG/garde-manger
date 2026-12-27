import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { openDatabase } from '../../src/data/db'
import { addShoppingItem, loadAll, renameAisle, replaceAll, saveProduct } from '../../src/data/repository'
import { parseBackup, serializeBackup } from '../../src/domain/backup'

it('restaure dans une autre base exactement les mêmes données, à la place des anciennes', async () => {
  const source = await openDatabase(`test-${crypto.randomUUID()}`)
  const milk = { name: 'Lait', unit: 'l', lowThreshold: 1, aisle: { newName: 'Crèmerie' } } as const
  await saveProduct(source, null, milk, { quantity: 1.5, expiresOn: '2027-01-20' })
  await addShoppingItem(source, 'Lait')
  await addShoppingItem(source, 'Piles')
  await renameAisle(source, 'fresh', 'Rayon frais')
  const saved = await loadAll(source)

  const target = await openDatabase(`test-${crypto.randomUUID()}`)
  await saveProduct(target, null, { ...milk, name: 'Ancien' })
  await addShoppingItem(target, 'Ancien article')
  await replaceAll(target, parseBackup(serializeBackup(saved, new Date())))
  expect(await loadAll(target)).toEqual(saved)
})
