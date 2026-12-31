import 'fake-indexeddb/auto'
import { expect, it, vi } from 'vitest'
import * as repository from '../../src/data/repository'

vi.mock('../../src/data/repository', { spy: true })

it('ne dit pas « rien n’a été enregistré » quand seule la relecture échoue', async () => {
  const { useStore } = await import('../../src/composables/useStore')
  // Après l'import : Vue se croirait sinon dans un vrai navigateur.
  vi.stubGlobal('document', { addEventListener: () => {} })
  const { start, status, products, saveProduct } = useStore()
  await start()
  expect(status.value).toBe('ready')

  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.mocked(repository.loadAll).mockRejectedValueOnce(new DOMException('coupée', 'InvalidStateError'))
  const milk = { name: 'Lait', unit: 'l', lowThreshold: 0, aisle: null } as const
  await expect(saveProduct(null, milk)).rejects.toThrow('C’est enregistré')

  await expect(saveProduct(null, milk)).rejects.toThrow('déjà dans ton placard')
  await saveProduct(null, { ...milk, name: 'Riz' })
  expect(products.value).toHaveLength(2)
})
