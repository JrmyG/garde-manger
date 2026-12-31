<script setup lang="ts">
import { computed, nextTick, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import type { AisleChoice } from '../data/repository'
import { UserError } from '../domain/errors'
import { compatibleUnits, parseQuantity, toInput } from '../domain/quantity'
import { parsePrice, scalePrice, type ShoppingLine } from '../domain/shopping'
import { units, type Unit } from '../domain/types'
import { productPath } from '../router'
import AisleField from './AisleField.vue'
import QuantityField from './QuantityField.vue'

const { saveShoppingItem, removeShoppingItems } = useStore()
const { error, busy, run } = useAction()

const dialog = useTemplateRef('dialog')
const line = shallowRef<ShoppingLine | null>(null)
const priceTyped = ref(false)
interface Form {
  name: string
  quantity: string
  unit: Unit
  aisle: AisleChoice
  price: string
}
const form = reactive<Form>({
  name: '',
  quantity: '',
  unit: 'piece',
  aisle: null,
  price: '',
})

// Un article lié garde l'unité de son produit, à une conversion près.
const choices = computed(() =>
  line.value?.item.kind === 'linked' ? compatibleUnits(line.value.unit) : units,
)

const priceInput = (price: number | null) => (price === null ? '' : price.toFixed(2).replace('.', ','))

async function open(target: ShoppingLine) {
  line.value = target
  Object.assign(form, {
    name: target.name,
    quantity: target.item.quantity === null ? '' : toInput(target.item.quantity),
    unit: target.unit,
    aisle: target.aisleId === null ? null : { id: target.aisleId },
    price: priceInput(target.item.price),
  })
  priceTyped.value = false
  error.value = ''
  await nextTick()
  dialog.value?.showModal()
}
defineExpose({ open })

// Le prix suit la quantité, toujours calculé depuis les valeurs enregistrées,
// jusqu'à ce que l'utilisateur tape lui-même un prix.
watch(
  () => [form.quantity, form.unit],
  () => {
    const saved = line.value
    if (!saved || saved.item.price === null || priceTyped.value) return
    const quantity = parseQuantity(form.quantity)
    const price =
      saved.item.quantity === null || quantity === null
        ? saved.item.price
        : scalePrice(
            saved.item.price,
            { quantity: saved.item.quantity, unit: saved.unit },
            { quantity, unit: form.unit },
          )
    form.price = priceInput(price)
  },
)

async function save() {
  const id = line.value?.item.id
  if (id === undefined) return
  const saved = await run(async () => {
    const quantity = form.quantity.trim() === '' ? null : parseQuantity(form.quantity)
    if (quantity === null && form.quantity.trim() !== '') {
      throw new UserError('Quantité : indique un nombre, par exemple 1,5, ou laisse vide.')
    }
    const price = form.price.trim() === '' ? null : parsePrice(form.price)
    if (price === null && form.price.trim() !== '') {
      throw new UserError('Prix : indique un montant, par exemple 3,50, ou laisse vide.')
    }
    await saveShoppingItem(id, { name: form.name, unit: form.unit, aisle: form.aisle, quantity, price })
  })
  if (saved) dialog.value?.close()
}

async function remove() {
  const id = line.value?.item.id
  if (id !== undefined && (await run(() => removeShoppingItems([id])))) dialog.value?.close()
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="item-title">
    <form v-if="line" class="form" @submit.prevent="save">
      <h2 id="item-title">{{ line.name }}</h2>
      <a v-if="line.item.kind === 'linked'" class="back" :href="productPath(line.item.productId)">
        Voir la fiche du produit ›
      </a>
      <label v-else class="field">
        Nom
        <input v-model="form.name" autocomplete="off" autocapitalize="sentences" required />
      </label>
      <QuantityField
        v-model:quantity="form.quantity"
        v-model:unit="form.unit"
        label="Quantité (facultative)"
        :units="choices"
        optional
      />
      <label class="field">
        Prix total estimé, en euros (facultatif)
        <input v-model="form.price" inputmode="decimal" autocomplete="off" @input="priceTyped = true" />
      </label>
      <AisleField v-if="line.item.kind === 'free'" v-model="form.aisle" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Enregistrer</button>
      <button type="button" class="button danger" :disabled="busy" @click="remove">Retirer de la liste</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </form>
  </dialog>
</template>
