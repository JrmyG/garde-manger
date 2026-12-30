<script setup lang="ts">
import type { Household } from '../domain/types'

/** null : pas encore répondu, affiché « 0 » jusqu'au premier appui. */
const household = defineModel<Household | null>({ required: true })

const MAX = 20
const rows = [
  { key: 'adults', label: 'Adultes', one: 'un adulte', min: 1 },
  { key: 'children', label: 'Enfants', one: 'un enfant', min: 0 },
] as const

function change(key: keyof Household, step: number, min: number) {
  const current = household.value ?? { adults: key === 'adults' ? 0 : 1, children: 0 }
  household.value = { ...current, [key]: Math.min(MAX, Math.max(min, current[key] + step)) }
}
</script>

<template>
  <div v-for="{ key, label, one, min } in rows" :key="key" class="stepper" role="group" :aria-label="label">
    <strong>{{ label }}</strong>
    <span class="stepper-controls">
      <button type="button" class="button secondary square" :aria-label="`Retirer ${one}`" @click="change(key, -1, min)">−</button>
      <span class="stepper-value" aria-live="polite">{{ household?.[key] ?? 0 }}</span>
      <button type="button" class="button secondary square" :aria-label="`Ajouter ${one}`" @click="change(key, 1, min)">+</button>
    </span>
  </div>
</template>
