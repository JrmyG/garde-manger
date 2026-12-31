/** Forme comparable d'un nom : sans casse, accents ni espaces superflus. */
export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('’', "'")
    .normalize('NFD') // sépare chaque lettre de son accent...
    .replace(/\p{Diacritic}/gu, '') // ...puis retire les accents
    .replace(/\s+/g, ' ')
    .trim()
}

/** Même nom, à la casse, aux accents et aux espaces près. */
export function isSameName(a: string, b: string): boolean {
  return normalizeName(a) === normalizeName(b)
}

/** « 1 produit », « 2 produits » : en français, le pluriel commence à 2. */
export function countOf(count: number, word: string): string {
  return `${count} ${word}${count >= 2 ? 's' : ''}`
}

const MAX_NAMES = 3

/** « Lait, Riz, Pain… » : les premiers noms d'une liste. */
export function firstNames(list: readonly { name: string }[]): string {
  return list.slice(0, MAX_NAMES).map(({ name }) => name).join(', ') + (list.length > MAX_NAMES ? '…' : '')
}

/** Nom à enregistrer : sans espaces au bord ni en double. */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

/** Mots au singulier, entourés d'espaces pour ne comparer que des mots entiers. */
export function toWords(text: string): string {
  const words = normalizeName(text)
    .split(/[^a-z0-9-]+/)
    .map((word) => word.replace(/[sx]$/, ''))
  return ` ${words.join(' ')} `
}
