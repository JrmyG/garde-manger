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

/** Nom à enregistrer : sans espaces au bord ni en double. */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}
