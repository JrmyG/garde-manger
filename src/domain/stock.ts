import { daysBetween, isDay } from './dates'
import { UserError } from './errors'
import { convertQuantity, roundQuantity } from './quantity'
import { normalizeName } from './text'
import type { Lot, Product, Unit } from './types'

const SOON_DAYS = 3

export function totalQuantity(lots: readonly Lot[]): number {
  return roundQuantity(lots.reduce((total, lot) => total + lot.quantity, 0))
}

export function isLow(product: Product): boolean {
  return totalQuantity(product.lots) <= product.lowThreshold
}

/** Dates les plus proches d'abord, sans date à la fin. */
function compareExpiry(a: string | null, b: string | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a < b ? -1 : 1 // l'ordre alphabétique de AAAA-MM-JJ est l'ordre des dates
}

export function sortLots(lots: readonly Lot[]): Lot[] {
  return [...lots].sort((a, b) => compareExpiry(a.expiresOn, b.expiresOn))
}

export function nextExpiry(product: Product): string | null {
  return sortLots(product.lots)[0]?.expiresOn ?? null
}

export function sortProducts(products: readonly Product[]): Product[] {
  return [...products].sort(
    (a, b) => compareExpiry(nextExpiry(a), nextExpiry(b)) || a.name.localeCompare(b.name, 'fr'),
  )
}

export interface ExpiryBadge {
  level: 'expired' | 'soon'
  label: string
}

/** Rien à signaler au-delà de 3 jours. Le jour même, le produit est encore bon. */
export function expiryBadge(expiresOn: string | null, today: string): ExpiryBadge | null {
  if (expiresOn === null) return null
  const days = daysBetween(today, expiresOn)
  if (days < 0) return { level: 'expired', label: 'Périmé' }
  if (days === 0) return { level: 'soon', label: 'Aujourd’hui' }
  if (days === 1) return { level: 'soon', label: 'Demain' }
  return days <= SOON_DAYS ? { level: 'soon', label: `Dans ${days} jours` } : null
}

/** Retire une quantité en vidant d'abord les lots qui périment en premier. */
export function consume(lots: readonly Lot[], quantity: number): Lot[] {
  if (quantity <= 0) throw new UserError('Indique une quantité supérieure à zéro.')
  if (quantity > totalQuantity(lots)) throw new UserError('Il n’en reste pas autant.')

  let remaining = quantity
  return sortLots(lots).flatMap((lot) => {
    const taken = Math.min(lot.quantity, remaining)
    remaining = roundQuantity(remaining - taken)
    const left = roundQuantity(lot.quantity - taken)
    return left > 0 ? [{ ...lot, quantity: left }] : []
  })
}

/** Ajoute un lot, ou remplace celui qui a le même identifiant. */
export function putLot(lots: readonly Lot[], lot: Lot): Lot[] {
  if (lot.quantity <= 0) throw new UserError('Indique une quantité supérieure à zéro.')
  // Le champ de date du navigateur accepte l'an 12027, que `parseBackup` refuserait ensuite.
  if (lot.expiresOn !== null && !isDay(lot.expiresOn)) throw new UserError('Vérifie la date : l’année doit avoir 4 chiffres.')
  return sortLots([...lots.filter(({ id }) => id !== lot.id), lot])
}

/**
 * Lots après avoir compté ce qu'il reste. En moins : on consomme. En plus : on corrige le lot
 * s'il est seul, sinon on ajoute au lot sans date, car on ignore quelle date est concernée.
 */
export function setTotal(lots: readonly Lot[], total: number, newLotId: string): Lot[] {
  const difference = roundQuantity(total - totalQuantity(lots))
  if (difference === 0) return [...lots]
  if (difference < 0) return consume(lots, -difference)
  const target = lots.length === 1 ? lots[0] : lots.find(({ expiresOn }) => expiresOn === null)
  return putLot(
    lots,
    target
      ? { ...target, quantity: roundQuantity(target.quantity + difference) }
      : { id: newLotId, quantity: difference, expiresOn: null },
  )
}

/** Lots après un changement d'unité. Entre pièces et poids ou volume, les nombres restent tels quels. */
export function convertLots(lots: readonly Lot[], from: Unit, to: Unit): Lot[] {
  return lots.map((lot) => {
    const quantity = convertQuantity(lot.quantity, from, to) ?? lot.quantity
    if (quantity <= 0) throw new UserError('Il en reste trop peu pour cette unité. Choisis-en une plus petite.')
    return { ...lot, quantity }
  })
}

export function removeLot(lots: readonly Lot[], lotId: string): Lot[] {
  return lots.filter(({ id }) => id !== lotId)
}

export function matchesSearch(product: Product, search: string): boolean {
  return normalizeName(product.name).includes(normalizeName(search))
}
