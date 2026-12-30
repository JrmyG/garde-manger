<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../composables/useStore'
import type { ImportedWeek } from '../domain/aiImport'
import { formatWeekday } from '../domain/dates'
import { findConflicts } from '../domain/recipeSafety'
import { formatIngredient, mealId, momentLabels } from '../domain/meals'

const props = defineProps<{ week: ImportedWeek }>()
const { meals, profile } = useStore()
const conflicts = computed(() =>
  props.week.recipes.flatMap(({ name, ingredients }) =>
    findConflicts(ingredients, profile.value?.avoid ?? null)
      .filter(({ certain }) => certain)
      .map((conflict) => ({ ...conflict, name })),
  ),
)
const allergies = computed(() => profile.value?.avoid?.allergies.join(', ') ?? '')

const planned = computed(() =>
  [...props.week.meals]
    .sort((a, b) => (a.day === b.day ? (a.moment === 'lunch' ? -1 : 1) : a.day < b.day ? -1 : 1))
    .map((meal) => {
      const current = meals.value.find(({ id }) => id === mealId(meal.day, meal.moment))
      return { ...meal, replaces: current && current.title !== meal.title ? current.title : null }
    }),
)
</script>

<template>
  <section v-if="planned.length > 0" class="aisle">
    <h2>Repas ({{ planned.length }})</h2>
    <ul class="list">
      <li v-for="meal in planned" :key="mealId(meal.day, meal.moment)" class="row">
        <span class="row-main">
          <span class="row-title">{{ meal.title }}</span>
          <span class="row-details">
            <span>{{ formatWeekday(meal.day) }}, {{ momentLabels[meal.moment].toLowerCase() }}</span>
            <span v-if="meal.note">{{ meal.note }}</span>
            <span v-if="meal.replaces">Remplace « {{ meal.replaces }} »</span>
          </span>
        </span>
      </li>
    </ul>
  </section>

  <section v-if="week.recipes.length > 0" class="aisle">
    <h2>Recettes ({{ week.recipes.length }})</h2>
    <p v-if="allergies" class="warning-note">
      <strong>Vérifie chaque recette : {{ allergies }}.</strong> Une IA peut se tromper, et l’app ne reconnaît pas tous les ingrédients.
    </p>
    <div v-if="conflicts.length > 0" class="danger-note">
      <strong>Tu évites ces ingrédients :</strong>
      <ul class="notes">
        <li v-for="(conflict, index) in conflicts" :key="index">
          {{ conflict.name }} : {{ conflict.ingredients.join(', ') }} ({{ conflict.avoided }})
        </li>
      </ul>
    </div>
    <details v-for="(recipe, index) in week.recipes" :key="index">
      <summary>{{ recipe.name }}</summary>
      <ul class="notes">
        <li v-for="(ingredient, position) in recipe.ingredients" :key="position">{{ formatIngredient(ingredient) }}</li>
      </ul>
      <ol class="notes">
        <li v-for="(step, position) in recipe.steps" :key="position">{{ step }}</li>
      </ol>
    </details>
  </section>
</template>
