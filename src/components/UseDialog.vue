<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { UserError } from '../domain/errors'
import { compatibleUnits, convertQuantity, formatQuantity, parseQuantity } from '../domain/quantity'
import { consume, totalQuantity } from '../domain/stock'
import type { Product, Unit } from '../domain/types'
import AmountField from './AmountField.vue'

const props = defineProps<{ product: Product }>()
const { changeLots } = useStore()
const { error, busy, run } = useAction()
const dialog = useTemplateRef('dialog')
const quantity = ref('')
const unit = ref<Unit>('piece')

function open() {
  quantity.value = props.product.unit === 'piece' ? '1' : ''
  unit.value = props.product.unit
  error.value = ''
  dialog.value?.showModal()
}
defineExpose({ open })

async function use(all: boolean) {
  const { id, unit: stockUnit } = props.product
  const saved = await run(async () => {
    const typed = parseQuantity(quantity.value)
    if (!all && !typed) throw new UserError('Indique la quantité utilisée, par exemple 1,5.')
    const used = typed === null ? null : convertQuantity(typed, unit.value, stockUnit)
    // « Tout » relit le stock au moment d'écrire, pas celui affiché.
    await changeLots(id, (lots) => (all ? [] : consume(lots, used ?? 0)))
  })
  if (saved) dialog.value?.close()
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="use-title">
    <form class="form" novalidate @submit.prevent="use(false)">
      <h2 id="use-title">J’en ai utilisé</h2>
      <p class="help">Il en reste {{ formatQuantity(totalQuantity(product.lots), product.unit) }}. Ce qui périme en premier part d’abord.</p>
      <AmountField v-model:quantity="quantity" v-model:unit="unit" label="Combien ?" :units="compatibleUnits(product.unit)" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Valider</button>
      <button type="button" class="button secondary" :disabled="busy" @click="use(true)">Il n’y en a plus</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </form>
  </dialog>
</template>
