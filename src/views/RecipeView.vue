<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import CookDialog from '../components/CookDialog.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { formatWeekday } from '../domain/dates'
import { formatIngredient, momentLabels } from '../domain/meals'
import { goBack, paths } from '../router'

const props = defineProps<{ id: string; mealId: string | null }>()
const { recipes, meals, today, deleteRecipe } = useStore()
const { error, busy, run } = useAction()
const cookDialog = useTemplateRef('cookDialog')

const recipe = computed(() => recipes.value.find(({ id }) => id === props.id))
// Ouverte depuis « Mes recettes », la fiche retrouve quand même le repas prévu aujourd'hui.
const meal = computed(
  () =>
    meals.value.find(({ id }) => id === props.mealId) ??
    meals.value.find(({ recipeId, day, cooked }) => recipeId === props.id && day === today.value && !cooked),
)

async function remove() {
  if (!confirm(`Supprimer la recette « ${recipe.value?.name} » ? Les repas prévus gardent leur titre.`)) return
  if (await run(() => deleteRecipe(props.id))) goBack(paths.meals)
}
</script>

<template>
  <a class="back" :href="paths.meals" @click.prevent="goBack(paths.meals)">‹ Repas</a>

  <p v-if="!recipe" class="empty">Cette recette n’existe plus.</p>
  <template v-else>
    <h1>{{ recipe.name }}</h1>
    <p v-if="meal" class="text intro">
      {{ momentLabels[meal.moment] }}, {{ formatWeekday(meal.day) }}
      <span v-if="meal.cooked" class="badge">Cuisiné</span>
      <template v-if="meal.note"><br />{{ meal.note }}</template>
    </p>

    <section class="card" aria-labelledby="ingredients-title">
      <h2 id="ingredients-title">Ingrédients pour {{ recipe.servings }} {{ recipe.servings >= 2 ? 'portions' : 'portion' }}</h2>
      <ul class="notes">
        <li v-for="(ingredient, index) in recipe.ingredients" :key="index">{{ formatIngredient(ingredient) }}</li>
      </ul>
    </section>
    <section v-if="recipe.steps.length > 0" class="card" aria-labelledby="steps-title">
      <h2 id="steps-title">Étapes</h2>
      <ol class="notes">
        <li v-for="(step, index) in recipe.steps" :key="index">{{ step }}</li>
      </ol>
    </section>

    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <button type="button" class="button danger import-link" :disabled="busy" @click="remove">Supprimer la recette</button>

    <div v-if="!meal?.cooked" class="actions">
      <button type="button" class="button" @click="cookDialog?.open()">J’ai cuisiné</button>
    </div>
    <CookDialog ref="cookDialog" :recipe="recipe" :meal-id="meal?.id ?? null" />
  </template>
</template>
