<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import CookDialog from '../components/CookDialog.vue'
import PlanDialog from '../components/PlanDialog.vue'
import RecipeSafety from '../components/RecipeSafety.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { findRecipe, isCookbookId } from '../domain/cookbook'
import { formatWeekday } from '../domain/dates'
import { formatIngredient, momentLabels } from '../domain/meals'
import { formatQuantity } from '../domain/quantity'
import { checkIngredient, householdServings, isOnList, listMissing, scaleRecipe } from '../domain/recipeStock'
import { toLines } from '../domain/shopping'
import type { Ingredient } from '../domain/types'
import { goBack, paths, recipeEditPath } from '../router'

const MAX_SERVINGS = 20
const props = defineProps<{ id: string; mealId: string | null }>()
const { recipes, meals, products, shoppingItems, profile, today, deleteRecipe, deleteMeal, addMissing } = useStore()
const { error, busy, run } = useAction()
const cookDialog = useTemplateRef('cookDialog')
const planDialog = useTemplateRef('planDialog')
const message = ref('')

const isOwn = computed(() => !isCookbookId(props.id))
const source = computed(() => findRecipe(recipes.value, props.id))
/** null : pas encore changé à la main. */
const chosenServings = ref<number | null>(null)
const servings = computed(() => {
  const initial = source.value?.servings ?? 1
  // Une recette importée ou saisie est déjà prévue pour le bon nombre de personnes.
  return chosenServings.value ?? (isOwn.value ? initial : (householdServings(profile.value?.household ?? null) ?? initial))
})
const recipe = computed(() => source.value && scaleRecipe(source.value, servings.value))

// Ouverte depuis le carnet, la fiche retrouve quand même le repas prévu aujourd'hui.
const meal = computed(
  () =>
    meals.value.find(({ id }) => id === props.mealId) ??
    meals.value.find(({ recipeId, day, cooked }) => recipeId === props.id && day === today.value && !cooked),
)
const cookNow = computed(() => meal.value !== undefined && !meal.value.cooked && meal.value.day <= today.value)

const missing = computed(() => (recipe.value ? listMissing(recipe.value, products.value, today.value) : []))
const lines = computed(() => toLines(shoppingItems.value, products.value))
const toAdd = computed(() => missing.value.filter(({ name }) => !isOnList(lines.value, name)))
const onList = computed(() => missing.value.filter(({ name }) => isOnList(lines.value, name)))

function statusLabel(ingredient: Ingredient): string {
  const status = checkIngredient(ingredient, products.value, today.value)
  if (status.state === 'have') return '✓ dans mon placard'
  if (status.state === 'basic') return ''
  return status.partly && status.quantity !== null ? `il manque ${formatQuantity(status.quantity, ingredient.unit)}` : 'à acheter'
}

function changeServings(step: number) {
  chosenServings.value = Math.min(MAX_SERVINGS, Math.max(1, servings.value + step))
}

async function addToList() {
  const count = toAdd.value.length
  message.value = ''
  if (await run(() => addMissing(toAdd.value))) {
    message.value = count >= 2 ? `${count} articles ajoutés à ta liste.` : '1 article ajouté à ta liste.'
  }
}

async function remove() {
  if (!confirm(`Supprimer la recette « ${source.value?.name} » ? Les repas prévus gardent leur titre.`)) return
  if (await run(() => deleteRecipe(props.id))) goBack(paths.meals)
}

async function unplan(id: string) {
  if (!confirm('Retirer ce repas du planning ? La recette reste disponible.')) return
  if (await run(() => deleteMeal(id))) goBack(paths.meals)
}
</script>

<template>
  <a class="back" :href="paths.meals" @click.prevent="goBack(paths.meals)">‹ Retour</a>

  <p v-if="!recipe" class="empty">Cette recette n’existe plus.</p>
  <template v-else>
    <h1>{{ recipe.name }}</h1>
    <p v-if="meal" class="text intro">
      {{ momentLabels[meal.moment] }}, {{ formatWeekday(meal.day) }}
      <span v-if="meal.cooked" class="badge">Cuisiné</span>
      <template v-if="meal.note"><br />{{ meal.note }}</template>
    </p>
    <RecipeSafety :ingredients="recipe.ingredients" :own="isOwn" />

    <section class="card" aria-labelledby="ingredients-title">
      <h2 id="ingredients-title">Ingrédients</h2>
      <div class="stepper" role="group" aria-label="Nombre de personnes">
        <span>Pour {{ servings }} {{ servings >= 2 ? 'personnes' : 'personne' }}</span>
        <span class="stepper-controls">
          <button type="button" class="button secondary square" aria-label="Une personne de moins" @click="changeServings(-1)">−</button>
          <button type="button" class="button secondary square" aria-label="Une personne de plus" @click="changeServings(1)">+</button>
        </span>
      </div>
      <ul class="list">
        <li v-for="(ingredient, index) in recipe.ingredients" :key="index" class="ingredient-row">
          <span>{{ formatIngredient(ingredient) }}</span>
          <span v-if="products.length > 0" class="help">{{ statusLabel(ingredient) }}</span>
        </li>
      </ul>
      <button v-if="toAdd.length > 0" type="button" class="button secondary" :disabled="busy" @click="addToList">
        Ajouter ce qui manque à ma liste ({{ toAdd.length }})
      </button>
      <p v-if="onList.length > 0" class="help">
        Sur ta liste : {{ onList.map(({ name }) => name).join(', ') }}. Vérifie les quantités si tu prévois plusieurs repas.
      </p>
    </section>
    <section v-if="recipe.steps.length > 0" class="card" aria-labelledby="steps-title">
      <h2 id="steps-title">Étapes</h2>
      <ol class="notes">
        <li v-for="(step, index) in recipe.steps" :key="index">{{ step }}</li>
      </ol>
    </section>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="form">
      <button v-if="!cookNow && !meal?.cooked" type="button" class="button secondary" @click="cookDialog?.open()">J’ai cuisiné</button>
      <button v-else-if="cookNow" type="button" class="button secondary" @click="planDialog?.open()">Prévoir un autre jour</button>
      <a class="button secondary" :href="recipeEditPath(id)">{{ isOwn ? 'Modifier la recette' : 'Modifier une copie' }}</a>
      <button v-if="meal" type="button" class="button secondary" :disabled="busy" @click="unplan(meal.id)">Retirer du planning</button>
      <button v-if="isOwn" type="button" class="button danger" :disabled="busy" @click="remove">Supprimer la recette</button>
    </div>

    <div class="actions">
      <p v-if="message" class="text" role="status">{{ message }}</p>
      <button v-if="cookNow" type="button" class="button" @click="cookDialog?.open()">J’ai cuisiné</button>
      <button v-else type="button" class="button" @click="planDialog?.open()">Prévoir ce repas</button>
    </div>
    <CookDialog ref="cookDialog" :recipe="recipe" :meal-id="meal?.id ?? null" />
    <PlanDialog ref="planDialog" :recipe-id="id" :title="recipe.name" @planned="message = $event" />
  </template>
</template>
