<script setup lang="ts">
import { unitLabels } from '../domain/quantity'
import type { Unit } from '../domain/types'

defineProps<{ label: string; units: readonly Unit[]; optional?: boolean }>()

// Deux v-model sur le même composant : le texte saisi et son unité.
const quantity = defineModel<string>('quantity', { required: true })
const unit = defineModel<Unit>('unit', { required: true })
</script>

<template>
  <div class="quantity-field">
    <label class="field">
      {{ units.length > 1 ? label : `${label} (${unitLabels[unit]})` }}
      <input v-model="quantity" inputmode="decimal" autocomplete="off" :required="!optional" />
    </label>
    <label v-if="units.length > 1" class="field">
      Unité
      <select v-model="unit">
        <option v-for="choice in units" :key="choice" :value="choice">{{ unitLabels[choice] }}</option>
      </select>
    </label>
  </div>
</template>
