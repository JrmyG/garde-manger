<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useAction } from '../composables/useAction'
import { useDetails } from '../composables/useDetails'
import { useStore } from '../composables/useStore'
import type { AisleChoice } from '../data/repository'
import { suggestAisle } from '../domain/aisles'
import { UserError } from '../domain/errors'
import { convertQuantity, formatQuantity, parseQuantity, toInput, unitLabels, unitNames } from '../domain/quantity'
import { totalQuantity } from '../domain/stock'
import { units, type Product, type Unit } from '../domain/types'
import AisleField from './AisleField.vue'
import AmountField from './AmountField.vue'
import ExpiryField from './ExpiryField.vue'
import MoreDetails from './MoreDetails.vue'

/** Sans produit : création, avec sa première quantité. */
const props = defineProps<{ product?: Product }>()
const emit = defineEmits<{ saved: [] }>()
const { aisles, saveProduct } = useStore()
const { error, busy, run } = useAction()
const { setOpen } = useDetails()

interface Form {
  name: string
  unit: Unit
  aisle: AisleChoice
  lowThreshold: string
  quantity: string
  expiresOn: string
}

// Copie de travail : rien ne change en base avant « Enregistrer ».
const form = reactive<Form>({
  name: props.product?.name ?? '',
  unit: props.product?.unit ?? 'piece',
  aisle: props.product?.aisleId ? { id: props.product.aisleId } : null,
  lowThreshold: toInput(props.product?.lowThreshold ?? 0),
  quantity: '1',
  expiresOn: '',
})

// Le rayon est proposé pendant la saisie du nom, jusqu'à ce que l'utilisateur choisisse.
const aisleChosen = ref(props.product !== undefined)
watch(
  () => form.name,
  (name) => {
    if (aisleChosen.value) return
    const id = suggestAisle(name, aisles.value)
    form.aisle = id === null ? null : { id }
  },
)
function chooseAisle(aisle: AisleChoice) {
  aisleChosen.value = true
  form.aisle = aisle
}

// Fiche existante : le seuil suit l'unité, comme les quantités à l'enregistrement.
// À la création, on ne touche pas au nombre : il vient d'être tapé pour la nouvelle unité.
watch(
  () => form.unit,
  (unit, previous) => {
    const threshold = parseQuantity(form.lowThreshold)
    if (!props.product || threshold === null) return
    form.lowThreshold = toInput(convertQuantity(threshold, previous, unit) ?? threshold)
  },
)

async function save() {
  const { product } = props
  if (product && product.lots.length > 0 && convertQuantity(1, product.unit, form.unit) === null) {
    const total = totalQuantity(product.lots)
    const message = `Pas de conversion possible : ${formatQuantity(total, product.unit)} deviendra ${formatQuantity(total, form.unit)}. Continuer ?`
    if (!confirm(message)) return
  }

  const saved = await run(async () => {
    if (form.name.trim() === '') throw new UserError('Écris le nom du produit.')
    const quantity = product ? 0 : parseQuantity(form.quantity)
    if (quantity === null) throw new UserError('Combien en as-tu ? Indique un nombre, par exemple 1,5.')
    const lowThreshold = parseQuantity(form.lowThreshold)
    if (lowThreshold === null) {
      setOpen('new-product', true) // le champ en erreur doit être visible
      throw new UserError('« Me prévenir » : indique un nombre, par exemple 1.')
    }
    const details = { name: form.name, unit: form.unit, aisle: form.aisle, lowThreshold }
    await saveProduct(product?.id ?? null, details, quantity > 0 ? { quantity, expiresOn: form.expiresOn || null } : null)
  })
  if (saved) emit('saved')
}
</script>

<template>
  <!-- novalidate : le navigateur ne sait pas montrer une erreur dans un bloc replié -->
  <form class="card form" novalidate @submit.prevent="save" @input="error = ''">
    <h2 v-if="product">Fiche</h2>
    <label class="field">
      {{ product ? 'Nom' : 'Quel produit ?' }}
      <input v-model="form.name" autocomplete="off" autocapitalize="sentences" />
    </label>
    <template v-if="!product">
      <AmountField v-model:quantity="form.quantity" v-model:unit="form.unit" label="Combien en as-tu ?" :units="units" />
      <ExpiryField v-model="form.expiresOn" />
    </template>
    <label v-else class="field">
      Unité
      <select v-model="form.unit">
        <option v-for="unit in units" :key="unit" :value="unit">{{ unitNames[unit] }}</option>
      </select>
    </label>

    <!-- Dans la fiche, ce formulaire est déjà dans « Plus de détails ». -->
    <component :is="product ? 'div' : MoreDetails" :class="{ form: product }" :name="product ? undefined : 'new-product'">
      <AisleField :model-value="form.aisle" @update:model-value="chooseAisle" />
      <label class="field">
        Me prévenir quand il en reste ({{ unitLabels[form.unit] }})
        <input v-model="form.lowThreshold" inputmode="decimal" autocomplete="off" aria-describedby="threshold-help" />
      </label>
      <p id="threshold-help" class="help">
        Pas de notification : il apparaîtra dans « À racheter ? », avec tes courses. 0 : seulement quand il n’y en a plus.
      </p>
    </component>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button class="button" :disabled="busy">{{ product ? 'Enregistrer' : 'Ajouter' }}</button>
  </form>
</template>
