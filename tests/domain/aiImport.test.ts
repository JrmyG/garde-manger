import { describe, expect, it } from 'vitest'
import { buildPrompt, importTypes, isPrompt, parseReply, remaining, startingQuantity } from '../../src/domain/aiImport'
import type { Product } from '../../src/domain/types'

const aisles = [{ id: 'fresh', name: 'Frais', position: 0 }, { id: 'grocery', name: 'Épicerie', position: 1 }]
const milk: Product = { id: 'p1', name: 'Lait', unit: 'l', aisleId: 'fresh', lowThreshold: 0, lots: [] }
const reply = (item: object, more: object = {}) =>
  JSON.stringify({ app: 'garde-manger', type: 'stock', items: [item], ...more })
const first = (item: object) => parseReply(reply(item), aisles).items[0]!

it.each(importTypes)('la consigne « %s » porte son type, les rayons et les noms connus', (type) => {
  const prompt = buildPrompt(type, { aisles, products: [milk], lines: [], profile: null, today: '2027-01-06' })
  expect(prompt).toContain(`"type":"${type}"`)
  expect(prompt).toContain('Frais, Épicerie')
  expect(prompt).toContain('Lait (l)')
})

it.each(importTypes)('reconnaît le message « %s » collé à la place de la réponse', (type) => {
  expect(isPrompt(` ${buildPrompt(type, { aisles, products: [], lines: [], profile: null, today: '2027-01-06' })}`)).toBe(true)
  expect(isPrompt(reply({ name: 'Riz' }))).toBe(false)
})

it('l’exemple de la consigne est lui-même une réponse lisible', () => {
  const example = buildPrompt('receipt', { aisles, products: [], lines: [], profile: null, today: '2027-01-06' }).split('\n').find((line) => line.startsWith('{'))!
  expect(parseReply(example, aisles)).toMatchObject({ type: 'receipt', items: [{ quantity: 1.5, unit: 'l', aisleId: 'fresh' }] })
})

describe('parseReply', () => {
  it('trouve le bloc au milieu du texte', () => {
    const text = 'Voici :\n```json\n' + reply({ name: 'Riz' }, { unread: ['boîte bleue', 3], total: 12.5 }) + '\n```\nBonne journée !'
    expect(parseReply(text, aisles)).toMatchObject({ type: 'stock', unread: ['boîte bleue'], total: 12.5 })
  })

  it.each(['', 'désolé', reply({ name: 'Riz' }).slice(0, -5)])('refuse un texte sans bloc complet', (text) => {
    expect(() => parseReply(text, aisles)).toThrow('illisible')
  })

  it('refuse un autre JSON, ou une liste vide', () => {
    expect(() => parseReply('{"type":"autre","items":[]}', aisles)).toThrow('forme attendue')
    expect(() => parseReply(reply({ name: ' ' }), aisles)).toThrow('aucun produit')
  })

  it('accepte les petites variantes d’écriture', () => {
    expect(first({ name: ' Pâtes ', quantity: '1,5', unit: 'KG', aisle: 'epicerie' })).toMatchObject({
      name: 'Pâtes', quantity: 1.5, unit: 'kg', aisleId: 'grocery',
    })
    expect(first({ name: 'Œufs', quantity: 6, unit: 'pièces' }).unit).toBe('piece')
  })

  it('vide ce qui est inutilisable au lieu de deviner', () => {
    expect(first({ name: 'X', quantity: -2, unit: 'oz', price: 'cher', expiresOn: '2027-02-30', aisle: 'Inconnu' })).toEqual({
      name: 'X', quantity: null, unit: null, labelQuantity: null, aisleId: null, price: null, expiresOn: null,
    })
  })
})

it('ne préremplit pas une quantité dont l’unité ne va pas au produit connu', () => {
  const item = first({ name: 'lait', quantity: 2, unit: 'piece' })
  expect(startingQuantity(item, [milk])).toEqual({ quantity: null, labelQuantity: null, unit: 'l' })
  expect(startingQuantity(item, [])).toMatchObject({ quantity: 2, unit: 'piece' })
  expect(startingQuantity(first({ name: 'Lait', quantity: 50, unit: 'cl' }), [milk])).toMatchObject({ quantity: 50, unit: 'cl' })
})

it('déduit le reste de l’emballage', () => {
  expect(remaining(0.75, 0.5)).toBe(0.375)
})
