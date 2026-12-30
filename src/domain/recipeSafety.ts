import { identify, type Tag } from './ingredients'
import { commonAllergies, otherAllergies } from './profile'
import { normalizeName, toWords } from './text'
import type { Avoid, Ingredient } from './types'

const allergens = [...commonAllergies, ...otherAllergies].map(({ label }) => label)

const dietTags: Record<string, readonly Tag[]> = {
  Végétarien: ['Viande', 'Porc', 'Poisson', 'Crustacés', 'Mollusques'],
  Végan: ['Viande', 'Porc', 'Poisson', 'Crustacés', 'Mollusques', 'Lait', 'Œufs'],
  'Sans porc': ['Porc'],
  'Sans alcool': ['Alcool'],
  Halal: ['Porc', 'Alcool'],
  Casher: ['Porc', 'Crustacés', 'Mollusques'],
}

/** Régimes que la liste d'ingrédients ne suffit pas à vérifier. */
const dietNotes: Record<string, string> = {
  Végétarien: 'Végétarien : certains fromages contiennent de la présure animale, vérifie l’étiquette.',
  Halal: 'Halal : choisis une viande certifiée.',
  Casher: 'Casher : choisis des produits certifiés.',
  'Peu sucré': 'Peu sucré : l’app ne mesure pas le sucre.',
  'Peu salé': 'Peu salé : l’app ne mesure pas le sel.',
}

export interface Conflict {
  /** Ce que l'utilisateur évite, comme écrit dans son profil. */
  avoided: string
  ingredients: string[]
  /** false : cela dépend de la marque. */
  certain: boolean
}

const tagsOf = (label: string): readonly string[] | undefined =>
  allergens.includes(label) ? [label] : dietTags[label]

const avoidedLabels = (avoid: Avoid | null) => (avoid ? [...avoid.allergies, ...avoid.diets] : [])

/** Ingrédients qui posent problème. Une liste vide ne garantit rien : voir `safetyNotes`. */
export function findConflicts(ingredients: readonly Ingredient[], avoid: Avoid | null): Conflict[] {
  const names = ingredients.map(({ name }) => name)
  return avoidedLabels(avoid).flatMap((avoided): Conflict[] => {
    const tags = tagsOf(avoided)
    if (!tags) {
      // Texte libre : « kiwi », « sans tomates ». On ne peut que comparer les mots.
      const words = toWords(normalizeName(avoided).replace(/^(sans|pas de|pas d')\s*/, ''))
      const found = names.filter((name) => words.trim() !== '' && toWords(name).includes(words))
      return found.length > 0 ? [{ avoided, ingredients: found, certain: true }] : []
    }
    const having = (list: 'contains' | 'mayContain', wanted: readonly string[]) =>
      names.filter((name) => identify(name)?.[list].some((tag) => wanted.includes(tag)))
    const certain = having('contains', tags)
    const possible = having('mayContain', tags).filter((name) => !certain.includes(name))
    const meat = having('contains', ['Viande'])
    const milk = having('contains', ['Lait'])
    // Casher : viande et lait séparément sont permis, pas ensemble.
    if (avoided === 'Casher' && certain.length === 0 && meat.length > 0 && milk.length > 0) certain.push(...meat, ...milk)
    return [
      ...(certain.length > 0 ? [{ avoided, ingredients: certain, certain: true }] : []),
      ...(possible.length > 0 ? [{ avoided, ingredients: possible, certain: false }] : []),
    ]
  })
}

/** Le carnet masque ces recettes. */
export function isExcluded(ingredients: readonly Ingredient[], avoid: Avoid | null): boolean {
  return findConflicts(ingredients, avoid).some(({ certain }) => certain)
}

/** Ce que l'app ne sait pas vérifier dans ce profil. */
export function safetyNotes(avoid: Avoid | null): string[] {
  return avoidedLabels(avoid).flatMap((label) => {
    const note = dietNotes[label]
    if (note) return [note]
    return tagsOf(label) ? [] : [`« ${label} » : l’app cherche seulement ce mot dans les ingrédients. Relis chaque recette.`]
  })
}

/** Allergènes connus, à afficher même si l'utilisateur n'a rien indiqué. */
export function listAllergens(ingredients: readonly Ingredient[]): string[] {
  return allergens.filter((label) =>
    ingredients.some(({ name }) => identify(name)?.contains.some((tag) => tag === label)),
  )
}
