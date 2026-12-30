import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Database } from '../../src/data/db'
import {
  changeLots, deleteProduct, loadAll, saveProduct, type ProductDetails,
} from '../../src/data/repository'
import { consume } from '../../src/domain/stock'

let db: Database
let name: string
const milk: ProductDetails = { name: 'Lait', unit: 'piece', lowThreshold: 1, aisle: { id: 'fresh' } }

beforeEach(async () => {
  name = `test-${crypto.randomUUID()}` // une base neuve par test
  db = await openDatabase(name)
})

const onlyProduct = async () => {
  const { products } = await loadAll(db)
  expect(products).toHaveLength(1)
  return products[0]!
}

it('crée les rayons de départ une seule fois', async () => {
  const first = (await loadAll(db)).aisles
  expect(first).toHaveLength(8)
  expect(first[0]?.name).toBe('Fruits et légumes')
  db.close()
  db = await openDatabase(name)
  expect((await loadAll(db)).aisles).toEqual(first)
})

describe('saveProduct', () => {
  it('crée un produit avec son premier lot, conservé après fermeture', async () => {
    await saveProduct(db, null, { ...milk, name: '  Lait  entier ' }, { quantity: 2, expiresOn: '2027-01-20' })
    db.close()
    db = await openDatabase(name)
    expect(await onlyProduct()).toMatchObject({
      name: 'Lait entier', aisleId: 'fresh', lots: [{ quantity: 2, expiresOn: '2027-01-20' }],
    })
  })

  it('refuse un doublon ou un nom vide sans rien écrire', async () => {
    await saveProduct(db, null, milk)
    await expect(saveProduct(db, null, { ...milk, name: ' LAIT ', aisle: { newName: 'Bio' } })).rejects.toThrow('déjà dans ton placard')
    await expect(saveProduct(db, null, { ...milk, name: ' ' })).rejects.toThrow('nom')
    await onlyProduct()
    expect((await loadAll(db)).aisles).toHaveLength(8)
  })

  it('modifie la fiche sans toucher aux lots', async () => {
    await saveProduct(db, null, milk, { quantity: 2, expiresOn: null })
    const before = await onlyProduct()
    await saveProduct(db, before.id, { ...milk, name: 'Lait bio', aisle: null })
    expect(await onlyProduct()).toEqual({ ...before, name: 'Lait bio', aisleId: null })
  })

  it('convertit les lots avec l’unité, sauf si c’est impossible', async () => {
    await saveProduct(db, null, { ...milk, unit: 'l' }, { quantity: 5.25, expiresOn: null })
    const { id } = await onlyProduct()
    await saveProduct(db, id, { ...milk, unit: 'cl' })
    expect((await onlyProduct()).lots[0]?.quantity).toBe(525)
    await saveProduct(db, id, { ...milk, unit: 'piece' })
    expect((await onlyProduct()).lots[0]?.quantity).toBe(525)
  })

  it('refuse un changement d’unité qui ramènerait un lot à zéro', async () => {
    await saveProduct(db, null, { ...milk, unit: 'ml' }, { quantity: 0.4, expiresOn: null })
    const before = await onlyProduct()
    await expect(saveProduct(db, before.id, { ...milk, unit: 'l' })).rejects.toThrow('trop peu')
    expect(await onlyProduct()).toEqual(before)
  })

  it('crée un rayon, puis le réutilise si le nom existe', async () => {
    await saveProduct(db, null, { ...milk, aisle: { newName: 'Bio' } })
    await saveProduct(db, null, { ...milk, name: 'Riz', aisle: { newName: ' bio ' } })
    const { products, aisles } = await loadAll(db)
    expect(aisles).toHaveLength(9)
    expect(aisles.at(-1)?.name).toBe('Bio')
    expect(new Set(products.map((product) => product.aisleId))).toEqual(new Set([aisles.at(-1)?.id]))
  })
})

it('ne perd aucun appui quand deux consommations se suivent', async () => {
  await saveProduct(db, null, milk, { quantity: 3, expiresOn: null })
  const { id } = await onlyProduct()
  await Promise.all([1, 2].map(() => changeLots(db, id, (lots) => consume(lots, 1))))
  expect((await onlyProduct()).lots[0]?.quantity).toBe(1)
})

it('laisse le stock intact si la consommation est refusée', async () => {
  await saveProduct(db, null, milk, { quantity: 1, expiresOn: null })
  const before = await onlyProduct()
  await expect(changeLots(db, before.id, (lots) => consume(lots, 2))).rejects.toThrow()
  expect(await onlyProduct()).toEqual(before)
})

it('supprime un produit', async () => {
  await saveProduct(db, null, milk)
  await deleteProduct(db, (await onlyProduct()).id)
  expect((await loadAll(db)).products).toEqual([])
})
