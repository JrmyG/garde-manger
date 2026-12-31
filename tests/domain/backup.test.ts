import { describe, expect, it } from 'vitest'
import { backupFileName, backupReminder, parseBackup, serializeBackup, type AppData } from '../../src/domain/backup'

const now = new Date('2027-01-05T08:30:00Z')
const data: AppData = {
  aisles: [{ id: 'fresh', name: 'Frais', position: 0 }],
  products: [
    { id: 'p1', name: 'Lait', unit: 'l', aisleId: 'fresh', lowThreshold: 0.5, lots: [{ id: 'l1', quantity: 1.5, expiresOn: '2027-01-20' }] },
    { id: 'p2', name: 'Sel', unit: 'g', aisleId: null, lowThreshold: 0, lots: [] },
  ],
  shoppingItems: [
    { id: 'i1', kind: 'linked', productId: 'p1', quantity: 6, checked: true, price: 5.4 },
    { id: 'i2', kind: 'free', name: 'Piles', unit: 'piece', aisleId: null, quantity: null, checked: false, price: null },
  ],
  recipes: [
    { id: 'r1', name: 'Crêpes', servings: 4, ingredients: [{ name: 'Lait', quantity: 50, unit: 'cl' }, { name: 'Sel', quantity: null, unit: 'piece' }], steps: ['Mélanger.'] },
  ],
  meals: [
    { id: '2027-01-06-dinner', day: '2027-01-06', moment: 'dinner', title: 'Crêpes', recipeId: 'r1', note: null, cooked: true },
  ],
  profile: { household: { adults: 2, children: 1 }, avoid: { allergies: ['Gluten'], diets: [] }, goals: ['Cuisiner vite'], shoppingDay: 5, preferences: '60 €' },
}
/** Sauvegarde valable, modifiée ensuite par le test. */
function altered(change: (content: any) => void): string {
  const content = JSON.parse(serializeBackup(data, now))
  change(content)
  return JSON.stringify(content)
}

it('relit exactement ce qui a été sauvegardé', () => {
  expect(parseBackup(serializeBackup(data, now))).toEqual({ ...data, exportedAt: now.toISOString() })
})

it('garde le lien d’un repas vers une recette du carnet, mais pas vers une recette disparue', () => {
  const restored = (recipeId: string) => parseBackup(altered((content) => { content.meals[0].recipeId = recipeId })).meals[0]?.recipeId
  expect(restored('cookbook-quiche-lorraine')).toBe('cookbook-quiche-lorraine')
  expect(restored('disparue')).toBeNull()
})

it('nomme le fichier avec le jour local, pas le jour UTC', () => {
  expect(backupFileName(new Date('2027-01-04T23:30:00Z'))).toBe('garde-manger-2027-01-05.txt')
})

describe('refuse', () => {
  it.each(['', 'bonjour', '[]', 'null', '{"app":"autre"}'])('« %s », qui n’est pas une sauvegarde', (text) => {
    expect(() => parseBackup(text)).toThrow('n’est pas une sauvegarde')
  })

  it('un fichier coupé en route', () => {
    expect(() => parseBackup(serializeBackup(data, now).slice(0, -20))).toThrow('incomplet')
  })

  it('une version future', () => {
    expect(() => parseBackup(altered((content) => (content.formatVersion = 4)))).toThrow('plus récente')
  })

  it.each<[string, (content: any) => void]>([
    ['une version absente', (c) => delete c.formatVersion],
    ['une date de sauvegarde illisible', (c) => (c.exportedAt = 'hier')],
    ['une liste absente', (c) => delete c.products],
    ['un nom vide', (c) => (c.products[0].name = ' ')],
    ['une unité inconnue', (c) => (c.products[0].unit = 'oz')],
    ['un seuil négatif', (c) => (c.products[0].lowThreshold = -1)],
    ['un lot vide', (c) => (c.products[0].lots[0].quantity = 0)],
    ['une quantité en texte', (c) => (c.products[0].lots[0].quantity = '2')],
    ['un jour qui n’existe pas', (c) => (c.products[0].lots[0].expiresOn = '2027-02-30')],
    ['une date avec une heure', (c) => (c.products[0].lots[0].expiresOn = '2027-02-20T10:00')],
    ['deux produits de même identifiant', (c) => (c.products[1].id = 'p1')],
    ['un type d’article inconnu', (c) => (c.shoppingItems[1].kind = 'autre')],
    ['une recette sans portions', (c) => (c.recipes[0].servings = 0)],
    ['un ingrédient sans unité', (c) => delete c.recipes[0].ingredients[0].unit],
    ['un repas sans jour', (c) => (c.meals[0].day = null)],
    ['deux repas au même moment', (c) => c.meals.push({ ...c.meals[0] })],
    ['des repas absents', (c) => delete c.meals],
    ['un profil absent', (c) => delete c.profile],
    ['une allergie illisible', (c) => (c.profile.avoid.allergies = [3])],
    ['un objectif illisible', (c) => (c.profile.goals = ['', 2])],
    ['un nombre de personnes faux', (c) => (c.profile.household.adults = 1.5)],
    ['un jour de courses inconnu', (c) => (c.profile.shoppingDay = 7)],
    ['une case ni cochée ni décochée', (c) => (c.shoppingItems[1].checked = 'oui')],
  ])('%s', (_label, change) => {
    expect(() => parseBackup(altered(change))).toThrow('abîmée')
  })
})

it('lit une sauvegarde de version 1, faite avant les recettes', () => {
  const old = altered((content) => {
    content.formatVersion = 1
    delete content.recipes
    delete content.meals
    delete content.profile
  })
  expect(parseBackup(old)).toEqual({ ...data, exportedAt: now.toISOString(), recipes: [], meals: [], profile: null })
})

it('lit une sauvegarde de version 2, faite avant le profil', () => {
  const old = altered((content) => {
    content.formatVersion = 2
    delete content.profile
  })
  expect(parseBackup(old)).toEqual({ ...data, exportedAt: now.toISOString(), profile: null })
})

it('lit un profil enregistré avant la question des objectifs', () => {
  expect(parseBackup(altered((content) => delete content.profile.goals)).profile?.goals).toBeNull()
})

it('garde la différence entre « pas répondu » et « rien à éviter »', () => {
  const avoidOf = (avoid: unknown) => parseBackup(altered((content) => (content.profile.avoid = avoid))).profile?.avoid
  expect(avoidOf(null)).toBeNull()
  expect(avoidOf({ allergies: [], diets: [] })).toEqual({ allergies: [], diets: [] })
})

it('garde un repas dont la recette a disparu', () => {
  const backup = parseBackup(altered((content) => (content.recipes = [])))
  expect(backup.meals[0]).toMatchObject({ title: 'Crêpes', recipeId: null })
})

it('récupère les fichiers abîmés par les versions d’avant la 0.13.1', () => {
  const orphan = parseBackup(altered((content) => (content.shoppingItems[0].productId = 'supprimé')))
  expect(orphan.shoppingItems).toEqual([data.shoppingItems[1]])
  const longYear = parseBackup(altered((content) => (content.products[0].lots[0].expiresOn = '12027-01-05')))
  expect(longYear.products[0]?.lots).toEqual([{ id: 'l1', quantity: 1.5, expiresOn: null }])
})

it('accepte un rayon disparu et ignore les champs inconnus', () => {
  const backup = parseBackup(altered((content) => {
    content.products[0].aisleId = 'supprimé'
    content.products[0].inconnu = 1
  }))
  expect(backup.products[0]).toEqual({ ...data.products[0], aisleId: null })
})

describe('rappel', () => {
  it('se tait jusqu’à 7 jours, puis compte les jours', () => {
    expect(backupReminder(now.toISOString(), '2027-01-12', 50)).toBeNull()
    expect(backupReminder(now.toISOString(), '2027-01-13', 50)).toContain('8 jours')
  })

  it('sans aucune sauvegarde, attend quelques produits', () => {
    expect(backupReminder(null, '2027-01-05', 4)).toBeNull()
    expect(backupReminder(null, '2027-01-05', 5)).toContain('pas encore')
  })
})
