<script setup lang="ts">
import { computed } from 'vue'
import AppEmoji from '../components/AppEmoji.vue'
import MealDayCard from '../components/MealDayCard.vue'
import PageHeader from '../components/PageHeader.vue'
import { useStore } from '../composables/useStore'
import { groupMeals } from '../domain/meals'
import { paths, recipePath } from '../router'

const { meals, recipes, today } = useStore()

const days = computed(() => groupMeals(meals.value, today.value))
const sortedRecipes = computed(() => [...recipes.value].sort((a, b) => a.name.localeCompare(b.name, 'fr')))
</script>

<template>
  <PageHeader title="Repas" />

  <p v-if="days.upcoming.length === 0" class="empty">
    Aucun repas prévu. Demande une semaine de repas à ton IA.
  </p>
  <MealDayCard v-for="day in days.upcoming" :key="day.day" :day="day" />

  <section v-if="sortedRecipes.length > 0" class="aisle">
    <h2><AppEmoji icon="📖" />Mes recettes</h2>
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
    <a class="button" :href="paths.importWeek">Demander à mon IA</a>
  </div>
</template>
