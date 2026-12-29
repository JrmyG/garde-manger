<script setup lang="ts">
import { reactive, ref, useTemplateRef } from 'vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { UserError } from '../domain/errors'
import { formatIngredient, suggestUse } from '../domain/meals'
import { compatibleUnits, parseQuantity, toInput } from '../domain/quantity'
import { findProduct } from '../domain/shopping'
import type { Ingredient, Product, Recipe, Unit } from '../domain/types'
import { goBack, paths } from '../router'
import QuantityField from './QuantityField.vue'

interface Row {
  ingredient: Ingredient
  /** Vide : rien à retirer pour cet ingrédient. */
  productId: string
  quantity: string
  unit: Unit
  note: string
}

const props = defineProps<{ recipe: Recipe; mealId: string | null }>()
const { products, cook } = useStore()
const { error, busy, run } = useAction()
const dialog = useTemplateRef('dialog')
const rows = ref<Row[]>([])

const productOf = (row: Row) => products.value.find(({ id }) => id === row.productId)

function fill(row: Row, product: Product | undefined) {
  const { quantity, unit, note } = suggestUse(row.ingredient, product)
  // Un produit épuisé n'a rien à retirer : on ne le présélectionne pas.
  row.productId = product && product.lots.length > 0 ? product.id : ''
  row.quantity = quantity === null ? '' : toInput(quantity)
  row.unit = unit
  row.note = note
}

function open() {
  rows.value = props.recipe.ingredients.map((ingredient) => {
    const row = reactive<Row>({ ingredient, productId: '', quantity: '', unit: ingredient.unit, note: '' })
    fill(row, findProduct(products.value, ingredient.name))
    return row
  })
  error.value = ''
  dialog.value?.showModal()
}
defineExpose({ open })

function chooseProduct(row: Row) {
  const product = productOf(row)
  if (product) fill(row, product)
  else row.note = ''
}

async function save() {
  const saved = await run(async () => {
    const uses = rows.value
      .filter(({ productId }) => productId !== '')
      .map(({ productId, quantity: typed, unit, ingredient }) => {
        const quantity = parseQuantity(typed)
        if (!quantity) throw new UserError(`« ${ingredient.name} » : indique la quantité utilisée, ou choisis « Ne rien retirer ».`)
        return { productId, quantity, unit }
      })
    await cook(props.mealId, uses)
  })
  if (!saved) return
  dialog.value?.close()
  goBack(paths.meals)
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="cook-title">
    <form class="form" novalidate @submit.prevent="save">
      <h2 id="cook-title">Retirer du garde-manger</h2>
      <p class="help">Vérifie ce que tu as vraiment utilisé. Le stock baisse seulement quand tu valides.</p>
      <fieldset v-for="(row, index) in rows" :key="index" class="form cook-row">
        <legend>{{ formatIngredient(row.ingredient) }}</legend>
        <p v-if="row.note" class="help">{{ row.note }}</p>
        <label class="field">
          Produit utilisé
          <select v-model="row.productId" @change="chooseProduct(row)">
            <option value="">Ne rien retirer</option>
            <option v-for="product in products.filter(({ lots }) => lots.length > 0)" :key="product.id" :value="product.id">
              {{ product.name }}
            </option>
          </select>
        </label>
        <QuantityField
          v-if="productOf(row)"
          v-model:quantity="row.quantity"
          v-model:unit="row.unit"
          label="Quantité utilisée"
          :units="compatibleUnits(productOf(row)!.unit)"
        />
      </fieldset>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Valider</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </form>
  </dialog>
</template>
