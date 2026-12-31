<script setup lang="ts">
import { nextTick, reactive, ref, useTemplateRef } from 'vue'
import BackLink from '../components/BackLink.vue'
import QuantityField from '../components/QuantityField.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { findRecipe, isCookbookId } from '../domain/cookbook'
import { UserError } from '../domain/errors'
import { parseQuantity, toInput } from '../domain/quantity'
import { MAX_SERVINGS } from '../domain/recipeStock'
import { units, type Ingredient, type Unit } from '../domain/types'
import { goBack, paths, recipePath } from '../router'

const props = defineProps<{ id: string | null }>()
const { recipes, saveRecipe } = useStore()
const { error, busy, run } = useAction()
const rowList = useTemplateRef('rowList')

const source = props.id === null ? undefined : findRecipe(recipes.value, props.id)
// Une recette du carnet ne change jamais : on enregistre une copie.
const isCopy = props.id !== null && isCookbookId(props.id)

interface Row {
  /** Seulement pour que Vue suive chaque ligne quand on en retire une. */
  key: number
  name: string
  quantity: string
  unit: Unit
}
let nextKey = 0
const toRow = (ingredient?: Ingredient): Row => ({
  key: nextKey++,
  name: ingredient?.name ?? '',
  quantity: ingredient?.quantity == null ? '' : toInput(ingredient.quantity),
  unit: ingredient?.unit ?? 'g',
})

const form = reactive({
  name: source ? source.name + (isCopy ? ' (ma version)' : '') : '',
  servings: String(source?.servings ?? 4),
  steps: source?.steps.join('\n') ?? '',
})
const rows = ref<Row[]>(source ? source.ingredients.map(toRow) : [toRow()])

async function addRow() {
  rows.value.push(toRow())
  await nextTick()
  rowList.value?.querySelector<HTMLInputElement>('.cook-row:last-child input')?.focus()
}

function readIngredients(): Ingredient[] {
  return rows.value
    .filter(({ name, quantity }) => name.trim() !== '' || quantity.trim() !== '')
    .map(({ name, quantity: typed, unit }) => {
      if (name.trim() === '') throw new UserError('Un ingrédient n’a pas de nom.')
      if (typed.trim() === '') return { name, quantity: null, unit }
      const quantity = parseQuantity(typed)
      if (!quantity) throw new UserError(`« ${name} » : indique un nombre, par exemple 1,5, ou laisse vide.`)
      return { name, quantity, unit }
    })
}

async function save() {
  const id = source && !isCopy ? source.id : crypto.randomUUID()
  const saved = await run(async () => {
    const servings = Number(form.servings)
    if (!Number.isInteger(servings) || servings < 1 || servings > MAX_SERVINGS) {
      throw new UserError(`Nombre de personnes : indique un nombre entre 1 et ${MAX_SERVINGS}.`)
    }
    const steps = form.steps.split('\n').map((step) => step.trim()).filter((step) => step !== '')
    await saveRecipe({ id, name: form.name, servings, ingredients: readIngredients(), steps })
  })
  if (!saved) return
  if (source && !isCopy) goBack(recipePath(id))
  // replace : Retour ne rouvre pas le formulaire, qui créerait la recette une seconde fois.
  else location.replace(recipePath(id))
}
</script>

<template>
  <BackLink :to="paths.cookbook" />

  <p v-if="id !== null && !source" class="empty">Cette recette n’existe plus.</p>
  <template v-else>
    <h1>{{ isCopy ? 'Ma version de la recette' : source ? 'Modifier la recette' : 'Nouvelle recette' }}</h1>
    <p v-if="isCopy" class="text intro">La recette d’origine reste dans le carnet.</p>

    <form class="card form" novalidate @submit.prevent="save">
      <label class="field">
        Nom
        <input v-model="form.name" autocomplete="off" autocapitalize="sentences" />
      </label>
      <label class="field">
        Pour combien de personnes ?
        <input v-model="form.servings" inputmode="numeric" autocomplete="off" />
      </label>

      <h2>Ingrédients</h2>
      <div ref="rowList" class="form">
        <fieldset v-for="(row, index) in rows" :key="row.key" class="form cook-row">
          <legend>Ingrédient {{ index + 1 }}</legend>
          <label class="field">
            Nom
            <input v-model="row.name" autocomplete="off" autocapitalize="sentences" />
          </label>
          <QuantityField v-model:quantity="row.quantity" v-model:unit="row.unit" label="Quantité (facultative)" :units="units" optional />
          <button
            type="button"
            class="button secondary"
            :aria-label="`Retirer ${row.name || `l’ingrédient ${index + 1}`}`"
            @click="rows.splice(index, 1)"
          >
            Retirer
          </button>
        </fieldset>
      </div>
      <button type="button" class="button secondary" @click="addRow">Ajouter un ingrédient</button>

      <label class="field">
        Étapes (facultatif, une par ligne)
        <textarea v-model="form.steps" rows="6" />
      </label>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Enregistrer</button>
    </form>
  </template>
</template>
