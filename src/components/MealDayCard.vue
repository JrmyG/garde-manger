<script setup lang="ts">
import { useStore } from '../composables/useStore'
import { formatWeekday } from '../domain/dates'
import { momentEmojis, momentLabels, type MealDay } from '../domain/meals'
import { recipePath } from '../router'
import AppEmoji from './AppEmoji.vue'

defineProps<{ day: MealDay }>()
const { today } = useStore()
</script>

<template>
  <section class="card meal-day" :class="{ today: day.day === today }">
    <h2>{{ day.day === today ? 'Aujourd’hui' : formatWeekday(day.day) }}</h2>
    <div v-for="meal in day.meals" :key="meal.id">
      <p class="help"><AppEmoji :icon="momentEmojis[meal.moment]" />{{ momentLabels[meal.moment] }} <span v-if="meal.cooked" class="badge">Cuisiné</span></p>
      <a v-if="meal.recipeId" class="meal-link" :href="recipePath(meal.recipeId, meal.id)">{{ meal.title }} ›</a>
      <p v-else class="text"><strong>{{ meal.title }}</strong></p>
      <p v-if="meal.note" class="text">{{ meal.note }}</p>
    </div>
  </section>
</template>
