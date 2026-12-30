import { expect, it } from 'vitest'
import { errorMessage, UserError } from '../../src/domain/errors'

it.each([
  [new UserError('Écris le nom du produit.'), 'Écris le nom du produit.'],
  [new DOMException('', 'QuotaExceededError'), 'place'],
  [new DOMException('', 'InvalidStateError'), 'rouvre'],
  [new Error('détail technique'), 'Réessaie'],
  ['inattendu', 'Réessaie'],
])('explique quoi faire (%s)', (cause, expected) => {
  expect(errorMessage(cause)).toContain(expected)
  expect(errorMessage(cause)).not.toContain('technique')
})
