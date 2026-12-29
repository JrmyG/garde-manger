<script lang="ts">
import type { Unit } from '../domain/types'

/** Ligne de l'aperçu, avec les champs tels qu'ils sont saisis. */
export interface ImportDraft {
  id: number
  included: boolean
  open: boolean
  name: string
  quantity: string
  unit: Unit
  /** Contenu imprimé, avec son unité d'origine. */
  label: { quantity: number; unit: Unit } | null
  aisleId: string | null
  price: string
  expiresOn: string
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../composables/useStore'
import { fillLevels, remaining, type ImportType } from '../domain/claudeImport'
import { formatDay } from '../domain/dates'
import { compatibleUnits, formatQuantity, parseQuantity, toInput } from '../domain/quantity'
import { findLine, findProduct, formatPrice, parsePrice, toLines } from '../domain/shopping'
import { totalQuantity } from '../domain/stock'
import { units } from '../domain/types'
import QuantityField from './QuantityField.vue'

const props = defineProps<{ type: ImportType }>()
const draft = defineModel<ImportDraft>({ required: true })
const { products, shoppingItems, aisles } = useStore()

const product = computed(() => findProduct(products.value, draft.value.name))
const line = computed(() => findLine(toLines(shoppingItems.value, products.value), draft.value.name))
const unitChoices = computed(() => {
  if (product.value) return compatibleUnits(product.value.unit)
  return props.type === 'shopping' && line.value ? compatibleUnits(line.value.unit) : units
})

// Un produit déjà en stock garde ses lots, donc ses dates : on corrige seulement la quantité.
const asksDate = computed(
  () => props.type === 'receipt' || (props.type === 'stock' && !product.value?.lots.length),
)

/** Ce que l'enregistrement va changer. */
const effect = computed(() => {
  if (props.type === 'shopping') return line.value ? 'Déjà dans la liste : sera mis à jour' : ''
  if (!product.value) return 'Nouveau produit'
  const stock = formatQuantity(totalQuantity(product.value.lots), product.value.unit)
  return props.type === 'stock' ? `Remplace ${stock}` : `S’ajoute à ${stock}`
})

const summary = computed(() => {
  const { quantity, unit, price, expiresOn } = draft.value
  const amount = parseQuantity(quantity)
  const cost = parsePrice(price)
  return [
    amount === null ? '' : formatQuantity(amount, unit),
    cost === null ? '' : formatPrice(cost),
    expiresOn === '' ? '' : `périme le ${formatDay(expiresOn)}`,
  ].filter((text) => text !== '').join(' · ')
})

function fill(part: number) {
  const label = draft.value.label
  if (!label) return
  draft.value.quantity = toInput(remaining(label.quantity, part))
  draft.value.unit = label.unit
}
</script>

<template>
  <li class="import-row">
    <div class="row">
      <label class="check-row">
        <input v-model="draft.included" type="checkbox" />
        <span class="row-main">
          <span class="row-title">{{ draft.name || 'Sans nom' }}</span>
          <span class="row-details">
            <span v-if="summary">{{ summary }}</span>
            <span v-if="effect">{{ effect }}</span>
          </span>
        </span>
      </label>
      <button
        v-if="draft.included"
        type="button"
        class="button secondary"
        :aria-expanded="draft.open"
        :aria-label="`${draft.open ? 'Fermer' : 'Modifier'} : ${draft.name}`"
        @click="draft.open = !draft.open"
      >
        {{ draft.open ? 'Fermer' : 'Modifier' }}
      </button>
    </div>

    <div v-if="draft.included && draft.open" class="form import-fields">
      <label class="field">
        Nom
        <input v-model="draft.name" autocomplete="off" autocapitalize="sentences" />
      </label>
      <QuantityField
        v-model:quantity="draft.quantity"
        v-model:unit="draft.unit"
        :label="type === 'stock' ? 'Quantité restante' : type === 'receipt' ? 'Quantité achetée' : 'Quantité (facultative)'"
        :units="unitChoices"
      />
      <div v-if="draft.label && type === 'stock'" class="suggestions" role="group" :aria-label="`Reste de : ${draft.name}`">
        <span class="help">Emballage de {{ formatQuantity(draft.label.quantity, draft.label.unit) }} :</span>
        <button v-for="level in fillLevels" :key="level.label" type="button" class="button secondary" @click="fill(level.part)">
          {{ level.label }}
        </button>
      </div>
      <label v-if="asksDate" class="field">
        Date de péremption (facultative)
        <input v-model="draft.expiresOn" type="date" />
      </label>
      <label v-if="type === 'shopping'" class="field">
        Prix total estimé, en euros (facultatif)
        <input v-model="draft.price" inputmode="decimal" autocomplete="off" />
      </label>
      <label v-if="!product && !(type === 'shopping' && line)" class="field">
        Rayon
        <select v-model="draft.aisleId">
          <option :value="null">Sans rayon</option>
          <option v-for="aisle in aisles" :key="aisle.id" :value="aisle.id">{{ aisle.name }}</option>
        </select>
      </label>
    </div>
  </li>
</template>
