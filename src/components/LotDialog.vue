<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { UserError } from '../domain/errors'
import { compatibleUnits, convertQuantity, parseQuantity, toInput } from '../domain/quantity'
import { putLot, removeLot } from '../domain/stock'
import type { Lot, Product } from '../domain/types'
import AmountField from './AmountField.vue'

const props = defineProps<{ product: Product }>()
const { changeLots } = useStore()
const { error, busy, run } = useAction()

const dialog = useTemplateRef('dialog')
const lotId = ref<string | null>(null)
const quantity = ref('')
const unit = ref(props.product.unit)
const expiresOn = ref('')

/** Sans lot : ajout. Avec un lot : modification. */
function open(lot?: Lot) {
  lotId.value = lot?.id ?? null
  quantity.value = lot ? toInput(lot.quantity) : props.product.unit === 'piece' ? '1' : ''
  unit.value = props.product.unit
  expiresOn.value = lot?.expiresOn ?? ''
  error.value = ''
  dialog.value?.showModal()
}
defineExpose({ open })

async function save() {
  const saved = await run(async () => {
    const typed = parseQuantity(quantity.value)
    if (typed === null) throw new UserError('Indique une quantité, par exemple 1,5.')
    const value = convertQuantity(typed, unit.value, props.product.unit)
    if (value === null) throw new UserError('Cette unité ne convient pas au produit.')
    const lot = { id: lotId.value ?? crypto.randomUUID(), quantity: value, expiresOn: expiresOn.value || null }
    await changeLots(props.product.id, (lots) => putLot(lots, lot))
  })
  if (saved) dialog.value?.close()
}

async function remove() {
  const id = lotId.value
  if (id === null) return
  if (await run(() => changeLots(props.product.id, (lots) => removeLot(lots, id)))) dialog.value?.close()
}
</script>

<template>
  <!-- <dialog> natif : focus et fermeture au clavier gérés par le navigateur -->
  <dialog ref="dialog" aria-labelledby="lot-title">
    <form class="form" novalidate @submit.prevent="save">
      <h2 id="lot-title">{{ lotId ? 'Corriger' : 'J’en ai racheté' }}</h2>
      <AmountField v-model:quantity="quantity" v-model:unit="unit" label="Combien ?" :units="compatibleUnits(product.unit)" />
      <label class="field">
        Date sur l’emballage (facultatif)
        <input v-model="expiresOn" type="date" />
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Enregistrer</button>
      <button v-if="lotId" type="button" class="button danger" :disabled="busy" @click="remove">Retirer du placard</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </form>
  </dialog>
</template>
