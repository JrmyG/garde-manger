import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { expect, it } from 'vitest'
import { openDatabase } from '../../src/data/db'
import { loadAll, replaceAll, saveProfile } from '../../src/data/repository'
import type { Profile } from '../../src/domain/types'

const profile: Profile = { household: null, avoid: { allergies: ['Lait'], diets: [] }, goals: null, shoppingDay: 'varies', preferences: ' rapide ' }

it('migre une base de version 2 sans rien perdre', async () => {
  const name = `test-${crypto.randomUUID()}`
  const old = await openDB(name, 2, {
    upgrade(v2) {
      for (const store of ['products', 'shoppingItems', 'aisles', 'recipes', 'meals']) v2.createObjectStore(store, { keyPath: 'id' })
    },
  })
  const meal = { id: '2027-01-06-dinner', day: '2027-01-06', moment: 'dinner', title: 'Crêpes', recipeId: 'r1', note: null, cooked: true }
  const recipe = { id: 'r1', name: 'Crêpes', servings: 4, ingredients: [], steps: [] }
  await old.put('meals', meal)
  await old.put('recipes', recipe)
  old.close()

  const db = await openDatabase(name)
  expect(await loadAll(db)).toEqual({ products: [], shoppingItems: [], aisles: [], recipes: [recipe], meals: [meal], profile: null })
  await saveProfile(db, profile)
  expect((await loadAll(db)).profile).toEqual({ ...profile, preferences: 'rapide' })
})

it('complète un profil enregistré avant la question des objectifs', async () => {
  const db = await openDatabase(`test-${crypto.randomUUID()}`)
  const { goals: _goals, ...old } = profile
  await db.put('profile', old as Profile, 'me')
  expect((await loadAll(db)).profile).toEqual({ ...old, goals: null })
})

it('garde les allergies du téléphone si la sauvegarde n’a pas de profil', async () => {
  const db = await openDatabase(`test-${crypto.randomUUID()}`)
  await saveProfile(db, profile)
  const data = await loadAll(db)
  await replaceAll(db, { ...data, profile: null })
  expect((await loadAll(db)).profile?.avoid?.allergies).toEqual(['Lait'])
  await replaceAll(db, { ...data, profile: { ...profile, avoid: null } })
  expect((await loadAll(db)).profile?.avoid).toBeNull()
})
