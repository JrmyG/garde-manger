<script setup lang="ts">
import { computed } from 'vue'
import MealDayCard from '../components/MealDayCard.vue'
import PageHeader from '../components/PageHeader.vue'
import { useStore } from '../composables/useStore'
import { groupMeals } from '../domain/meals'
import { importPath, paths } from '../router'

const { meals, today } = useStore()

const days = computed(() => groupMeals(meals.value, today.value))
</script>

<template>
  <PageHeader title="Repas" />

  <p v-if="days.upcoming.length === 0" class="empty">
    Aucun repas prévu. Choisis une recette, ou demande une semaine de repas à ton IA.
  </p>
  <MealDayCard v-for="day in days.upcoming" :key="day.day" :day="day" />

  <details v-if="days.past.length > 0">
    <summary>Jours passés ({{ days.past.length }})</summary>
    <MealDayCard v-for="day in days.past" :key="day.day" :day="day" />
  </details>

  <div class="actions">
    <a class="button" :href="paths.cookbook">Voir les recettes</a>
    <a class="button secondary" :href="importPath('week')">Demander à mon IA</a>
  </div>
</template>
