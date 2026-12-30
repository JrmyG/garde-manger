import { describe, expect, it } from 'vitest'
import { defaultAisles, suggestAisle } from '../../src/domain/aisles'
import { cookbook, cookbookTypes, findRecipe, isCookbookId } from '../../src/domain/cookbook'
import { identify, isSameIngredient, type Tag } from '../../src/domain/ingredients'
import { findConflicts, isExcluded, listAllergens, safetyNotes } from '../../src/domain/recipeSafety'
import type { Avoid, Ingredient } from '../../src/domain/types'

const avoid = (allergies: string[], diets: string[] = []): Avoid => ({ allergies, diets })
const ingredients = (...names: string[]): Ingredient[] => names.map((name) => ({ name, quantity: null, unit: 'piece' }))
const visible = (profile: Avoid) => cookbook.filter((recipe) => !isExcluded(recipe.ingredients, profile))
const names = (profile: Avoid) => visible(profile).map(({ name }) => name)

describe('carnet', () => {
  it('a des identifiants uniques, et au moins une recette par type', () => {
    expect(new Set(cookbook.map(({ id }) => id)).size).toBe(cookbook.length)
    expect(cookbook.every(({ id }) => isCookbookId(id))).toBe(true)
    expect(cookbookTypes.every(({ value }) => cookbook.some(({ type }) => type === value))).toBe(true)
  })

  // Publiés dans des repas et des sauvegardes : on peut en ajouter, jamais en renommer.
  it('garde les identifiants déjà publiés', () => {
    expect(cookbook.map(({ id }) => id.replace('cookbook-', ''))).toEqual(expect.arrayContaining([
      'omelette-champignons', 'pates-tomate-basilic', 'pates-thon', 'riz-saute', 'croque-monsieur', 'saumon-riz-brocoli',
      'pois-chiches-epinards', 'pates-bolognaise', 'hachis-parmentier', 'gratin-pates-jambon', 'poulet-roti', 'poisson-pane',
      'boulettes-semoule', 'quiche-lorraine', 'pizza-legumes', 'curry-lentilles-corail', 'gratin-courgettes', 'soupe-legumes',
      'couscous-legumes', 'risotto-champignons', 'tomates-farcies', 'blanquette-dinde', 'boeuf-carottes', 'poulet-basquaise',
      'saucisses-lentilles', 'chili-con-carne', 'salade-riz-thon', 'salade-lentilles', 'taboule-poulet', 'wraps-poulet',
      'frittata-legumes', 'pain-perdu',
    ]))
  })

  // Un ingrédient sans fiche passerait à travers le contrôle des allergies.
  it('n’utilise que des ingrédients dont la fiche porte exactement ce nom', () => {
    for (const { name } of cookbook.flatMap((recipe) => recipe.ingredients)) expect(identify(name)?.name).toBe(name)
  })

  // Un ingrédient cité seulement dans les étapes échapperait lui aussi au contrôle.
  it('ne cite dans les étapes aucun allergène absent des ingrédients', () => {
    const words: Record<string, RegExp> = {
      Lait: /\b(lait|beurre|crème|fromage|yaourt|mozzarella)\b/i,
      Œufs: /œuf|omelette/i,
      Gluten: /\b(pâtes?|farine|semoule|chapelure|tortillas?|pain)\b/i,
      Poisson: /\b(poisson|thon|saumon)\b/i,
      Soja: /soja/i,
      Moutarde: /moutarde/i,
      Alcool: /\bvin\b/i,
    }
    for (const recipe of cookbook) {
      const text = recipe.steps.join(' ').replaceAll('lait de coco', '')
      const contained = recipe.ingredients.flatMap(({ name }) => identify(name)?.contains ?? [])
      for (const [tag, pattern] of Object.entries(words)) {
        if (pattern.test(text)) expect(contained, `${recipe.name} : ${tag}`).toContain(tag)
      }
    }
  })

  it('propose un rayon pour chaque ingrédient, sauf l’eau', () => {
    const missing = cookbook.flatMap((recipe) => recipe.ingredients).filter(({ name }) => suggestAisle(name, defaultAisles) === null)
    expect(missing.map(({ name }) => name)).toEqual([])
    expect(suggestAisle('Tomates concassées', defaultAisles)).toBe('grocery')
    expect(suggestAisle('Pâte à pizza', defaultAisles)).toBe('fresh')
  })

  it('retrouve une recette du carnet ou de l’utilisateur', () => {
    const mine = { id: 'r1', name: 'Crêpes', servings: 4, ingredients: [], steps: [] }
    expect(findRecipe([mine], 'r1')).toBe(mine)
    expect(findRecipe([], 'cookbook-pain-perdu')?.name).toBe('Pain perdu')
    expect(findRecipe([], 'r1')).toBeUndefined()
  })
})

describe('allergies et régimes', () => {
  // Un écart signale une fiche d'ingrédient oubliée. « Saucisses aux lentilles » reste visible sans
  // gluten ou sans lait : cela dépend de la marque, donc l'app demande de lire l'étiquette.
  it.each([
    [avoid([], ['Végétarien']), 14], [avoid(['Gluten']), 17], [avoid(['Lait']), 21], [avoid([], ['Sans porc']), 28],
    [avoid([], ['Sans alcool']), 32], [avoid(['Arachides', 'Fruits à coque']), 32], [avoid([]), 32],
  ])('laisse le bon nombre de recettes pour %o', (profile, count) => expect(visible(profile)).toHaveLength(count))

  it.each<[Avoid, Tag[]]>([
    [avoid(['Gluten', 'Lait'], ['Végétarien']), ['Gluten', 'Lait', 'Viande', 'Porc', 'Poisson']],
    [avoid(['Œufs', 'Poisson', 'Soja']), ['Œufs', 'Poisson', 'Soja']],
    [avoid([], ['Végan']), ['Viande', 'Porc', 'Poisson', 'Lait', 'Œufs']],
    [avoid([], ['Halal']), ['Porc', 'Alcool']],
  ])('ne laisse passer aucun ingrédient interdit pour %o', (profile, forbidden) => {
    const left = visible(profile).flatMap((recipe) => recipe.ingredients.flatMap(({ name }) => identify(name)?.contains ?? []))
    expect(left.filter((tag) => forbidden.includes(tag))).toEqual([])
    expect(visible(profile).length).toBeGreaterThan(0)
  })

  it('ne mélange pas viande et lait pour un profil casher', () => {
    expect(names(avoid([], ['Casher']))).not.toContain('Hachis parmentier')
    expect(names(avoid([], ['Casher']))).toEqual(expect.arrayContaining(['Pâtes bolognaise', 'Risotto aux champignons']))
  })

  it('cherche un texte libre dans les noms, et prévient de cette limite', () => {
    expect(names(avoid(['sans champignon']))).not.toContain('Risotto aux champignons')
    expect(safetyNotes(avoid(['Kiwi', 'Lait']))).toEqual([expect.stringContaining('« Kiwi »')])
    expect(safetyNotes(avoid([], ['Halal', 'Sans porc']))).toEqual([expect.stringContaining('certifiée')])
    expect(safetyNotes(null)).toEqual([])
  })

  it('distingue ce qui contient de ce qui dépend de la marque', () => {
    expect(findConflicts(ingredients('Chapelure', 'Lait demi-écrémé'), avoid(['Lait']))).toEqual([
      { avoided: 'Lait', ingredients: ['Lait demi-écrémé'], certain: true },
      { avoided: 'Lait', ingredients: ['Chapelure'], certain: false },
    ])
    expect(isExcluded(ingredients('Chapelure'), avoid(['Lait']))).toBe(false)
  })

  it('repère aussi un ingrédient évité dans une recette qui n’est pas du carnet', () => {
    const found = findConflicts(ingredients('Crevettes roses', 'Noix de cajou', 'Vin blanc', 'Kiwi'), avoid(['Crustacés', 'Fruits à coque'], ['Sans alcool']))
    expect(found.map(({ ingredients: [name] }) => name)).toEqual(['Crevettes roses', 'Noix de cajou', 'Vin blanc'])
    expect(listAllergens(ingredients('Crevettes roses', 'Farine'))).toEqual(['Gluten', 'Crustacés'])
  })
})

describe('reconnaissance des noms', () => {
  it.each([
    ['oeuf', 'Œufs'], ['Spaghetti n°5', 'Pâtes'], ['Lait demi-écrémé', 'Lait'], ['Riz basmati', 'Riz'], ['Riz arborio', 'Riz à risotto'],
    ['Tomates concassées', 'Tomates concassées'], ['Tomates cerises', 'Tomates'], ['Beurre de cacahuète', 'Cacahuètes'],
    ['Thon à l’huile d’olive', 'Thon en boîte'], ['Gruyère râpé', 'Fromage râpé'], ['Steak haché', 'Bœuf haché'],
  ])('%s → %s', (name, expected) => expect(identify(name)?.name).toBe(expected))

  it.each(['Lait d’avoine', 'Lait végétal', 'Pâte à tartiner', 'Crème dessert', 'Pâtes sans gluten', 'Riz au lait', 'Biscuit'])(
    'ne confond pas %s', (name) => expect(identify(name)).toBeUndefined())

  it('compare deux noms au pluriel près', () => {
    expect(isSameIngredient('Kiwis', 'kiwi')).toBe(true)
    expect(isSameIngredient('Penne', 'Pâtes')).toBe(true)
    expect(isSameIngredient('Pommes', 'Pommes de terre')).toBe(false)
  })
})
