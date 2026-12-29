<script setup lang="ts">
import { computed } from 'vue'
import MealDayCard from '../components/MealDayCard.vue'
import { useStore } from '../composables/useStore'
import { groupMeals } from '../domain/meals'
import { paths, recipePath } from '../router'

const { meals, recipes, today } = useStore()

const days = computed(() => groupMeals(meals.value, today.value))
const sortedRecipes = computed(() => [...recipes.value].sort((a, b) => a.name.localeCompare(b.name, 'fr')))
</script>

<template>
  <h1>Repas</h1>

  <p v-if="days.upcoming.length === 0" class="empty">
    Aucun repas prévu. Importe ta semaine depuis Claude, avec le choix «&nbsp;Repas de la semaine&nbsp;».
  </p>
  <MealDayCard v-for="day in days.upcoming" :key="day.day" :day="day" />

  <section v-if="sortedRecipes.length > 0" class="aisle">
    <h2>Mes recettes</h2>
    <ul class="list">
      <li v-for="recipe in sortedRecipes" :key="recipe.id" class="row">
        <a class="row-main row-link" :href="recipePath(recipe.id)">
          <span class="row-title">{{ recipe.name }}</span>
        </a>
      </li>
    </ul>
  </section>

  <details v-if="days.past.length > 0">
    <summary>Jours passés ({{ days.past.length }})</summary>
    <MealDayCard v-for="day in days.past" :key="day.day" :day="day" />
  </details>

  <div class="actions">
    <a class="button" :href="paths.import">Importer depuis Claude</a>
  </div>
</template>
