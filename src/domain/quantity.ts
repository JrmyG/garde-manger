import { units, type Unit } from './types'

export const unitLabels: Record<Unit, string> = {
  piece: 'pièce',
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  cl: 'cl',
  l: 'L',
}

/** 0.1 + 0.2 donne 0.30000000000000004 : on garde 3 décimales. */
export function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000
}

// Taille de chaque unité dans la plus petite de sa famille (g ou ml).
// Une pièce n'a pas d'équivalent : son poids dépend du produit.
const scales: Record<Unit, { family: 'count' | 'mass' | 'volume'; size: number }> = {
  piece: { family: 'count', size: 1 },
  g: { family: 'mass', size: 1 },
  kg: { family: 'mass', size: 1000 },
  ml: { family: 'volume', size: 1 },
  cl: { family: 'volume', size: 10 },
  l: { family: 'volume', size: 1000 },
}

/** Unités vers lesquelles on peut convertir, celle de départ comprise. */
export function compatibleUnits(unit: Unit): Unit[] {
  return units.filter((other) => scales[other].family === scales[unit].family)
}

/** Renvoie null si les deux unités ne mesurent pas la même chose. */
export function convertQuantity(value: number, from: Unit, to: Unit): number | null {
  if (scales[from].family !== scales[to].family) return null
  return roundQuantity((value * scales[from].size) / scales[to].size)
}

/** Lit une saisie française (« 1,5 »). Renvoie null si ce n'est pas un nombre positif ou nul. */
export function parseQuantity(input: string): number | null {
  const compact = input.replace(/\s/g, '')
  if (!/^\d+([.,]\d+)?$/.test(compact)) return null
  const value = roundQuantity(Number(compact.replace(',', '.')))
  return Number.isFinite(value) ? value : null
}

const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 })

/** Valeur pour un champ de saisie : virgule, mais pas d'espace entre les milliers. */
export function toInput(value: number): string {
  return String(value).replace('.', ',')
}

export function formatQuantity(value: number, unit: Unit): string {
  // En français, le pluriel commence à 2 : « 1,5 pièce ».
  const label = unit === 'piece' && value >= 2 ? 'pièces' : unitLabels[unit]
  return `${numberFormat.format(value)} ${label}`
}
