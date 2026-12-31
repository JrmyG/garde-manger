import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { openDatabase } from '../../src/data/db'
import { addShoppingItem, deleteProduct, importEntries, loadAll, renameAisle, replaceAll, saveProduct } from '../../src/data/repository'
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

it('ne lie jamais deux articles au même produit, et reste restaurable après sa suppression', async () => {
  // L'article trouvé en premier dépend d'identifiants tirés au hasard : on répète pour couvrir les deux ordres.
  for (let attempt = 0; attempt < 20; attempt++) {
    const db = await openDatabase(`test-${crypto.randomUUID()}`)
    const details = { unit: 'piece', lowThreshold: 0, aisle: null } as const
    await saveProduct(db, null, { ...details, name: 'Beurre' }, { quantity: 1, expiresOn: null })
    await addShoppingItem(db, 'Beurre')
    await addShoppingItem(db, 'Margarine')
    const id = (await loadAll(db)).products[0]!.id
    await saveProduct(db, id, { ...details, name: 'Margarine' })
    await importEntries(db, 'stock', [{ name: 'Margarine', quantity: 2, unit: 'piece', aisleId: null, price: null, expiresOn: null }])
    expect((await loadAll(db)).shoppingItems.filter(({ kind }) => kind === 'linked')).toHaveLength(1)

    await deleteProduct(db, id)
    const saved = await loadAll(db)
    expect(saved.shoppingItems).toHaveLength(2)
    expect(await db.getAll('shoppingItems')).toHaveLength(2)
    expect(parseBackup(serializeBackup(saved, new Date()))).toMatchObject(saved)
    db.close()
  }
})

it('répare une base où des articles étaient liés deux fois ou à un produit disparu', async () => {
  const db = await openDatabase(`test-${crypto.randomUUID()}`)
  await saveProduct(db, null, { name: 'Lait', unit: 'l', lowThreshold: 0, aisle: null })
  const productId = (await loadAll(db)).products[0]!.id
  const item = { kind: 'linked', quantity: null, checked: false, price: null } as const
  await db.put('shoppingItems', { ...item, id: 'a', productId })
  await db.put('shoppingItems', { ...item, id: 'b', productId })
  await db.put('shoppingItems', { ...item, id: 'c', productId: 'supprimé' })
  expect((await loadAll(db)).shoppingItems.map(({ id }) => id)).toEqual(['a', 'b'])
  await deleteProduct(db, productId)
  expect((await loadAll(db)).shoppingItems).toMatchObject([{ id: 'a', kind: 'free', name: 'Lait' }, { id: 'b', kind: 'free', name: 'Lait' }])
})

it('refuse une année à 5 chiffres sans rien écrire', async () => {
  const db = await openDatabase(`test-${crypto.randomUUID()}`)
  const milk = { name: 'Lait', unit: 'l', lowThreshold: 0, aisle: null } as const
  await expect(saveProduct(db, null, milk, { quantity: 1, expiresOn: '12027-01-05' })).rejects.toThrow('date')
  expect((await loadAll(db)).products).toEqual([])
})
