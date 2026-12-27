<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { UserError } from '../domain/errors'
import { parseQuantity, toInput, unitLabels } from '../domain/quantity'
import { putLot, removeLot } from '../domain/stock'
import type { Lot, Product } from '../domain/types'

const props = defineProps<{ product: Product }>()
const { changeLots } = useStore()
const { error, busy, run } = useAction()

const dialog = useTemplateRef('dialog')
const lotId = ref<string | null>(null)
const quantity = ref('')
const expiresOn = ref('')

/** Sans lot : ajout. Avec un lot : modification. */
function open(lot?: Lot) {
  lotId.value = lot?.id ?? null
  quantity.value = lot ? toInput(lot.quantity) : props.product.unit === 'piece' ? '1' : ''
  expiresOn.value = lot?.expiresOn ?? ''
  error.value = ''
  dialog.value?.showModal()
}
defineExpose({ open })

async function save() {
  const saved = await run(async () => {
    const value = parseQuantity(quantity.value)
    if (value === null) throw new UserError('Indique une quantité, par exemple 1,5.')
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
    <form class="form" @submit.prevent="save">
      <h2 id="lot-title">{{ lotId ? 'Modifier le lot' : 'Ajouter un lot' }}</h2>
      <label class="field">
        Quantité ({{ unitLabels[product.unit] }})
        <input v-model="quantity" inputmode="decimal" autocomplete="off" required />
      </label>
      <label class="field">
        Date de péremption (facultative)
        <input v-model="expiresOn" type="date" />
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Enregistrer</button>
      <button v-if="lotId" type="button" class="button danger" :disabled="busy" @click="remove">Supprimer ce lot</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </form>
  </dialog>
</template>
