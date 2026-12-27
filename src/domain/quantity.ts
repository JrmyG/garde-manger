import type { Unit } from './types'

export const unitLabels: Record<Unit, string> = {
  piece: 'pièce',
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'L',
}

/** 0.1 + 0.2 donne 0.30000000000000004 : on garde 3 décimales. */
export function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000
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
