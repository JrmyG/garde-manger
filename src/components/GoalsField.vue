<script setup lang="ts">
import { computed } from 'vue'
import { dailyGoals, healthGoals } from '../domain/profile'
import { normalizeName } from '../domain/text'
import ChoiceChip from './ChoiceChip.vue'
import ChoiceGroup from './ChoiceGroup.vue'

/** `withNone` : affiche « Pas d'objectif », quand l'écran n'a pas de bouton pour le dire. */
defineProps<{ withNone?: boolean }>()
const goals = defineModel<string[] | null>({ required: true })

// Une seule liste enregistrée, montrée en deux groupes. Un objectif tapé à la main va dans le second.
const healthNames = new Set(healthGoals.map(({ label }) => normalizeName(label)))
const isHealth = (name: string) => healthNames.has(normalizeName(name))
const health = computed({
  get: () => (goals.value ?? []).filter(isHealth),
  set: (names) => (goals.value = [...names, ...daily.value]),
})
const daily = computed({
  get: () => (goals.value ?? []).filter((name) => !isHealth(name)),
  set: (names) => (goals.value = [...new Set([...health.value, ...names])]),
})
</script>

<template>
  <ChoiceChip
    v-if="withNone"
    label="Pas d’objectif particulier"
    :pressed="goals?.length === 0"
    @click="goals = goals?.length === 0 ? null : []"
  />
  <ChoiceGroup v-model="health" title="Santé et forme" :choices="healthGoals" />
  <ChoiceGroup v-model="daily" title="Au quotidien" other="Autre objectif" :choices="dailyGoals" />
</template>
