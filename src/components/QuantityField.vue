<script setup lang="ts">
import { computed } from 'vue'
import { compatibleUnits, unitLabels } from '../domain/quantity'
import type { Unit } from '../domain/types'

const props = defineProps<{ label: string; productUnit: Unit }>()

// Deux v-model sur le même composant : le texte saisi et son unité.
const quantity = defineModel<string>('quantity', { required: true })
const unit = defineModel<Unit>('unit', { required: true })

const choices = computed(() => compatibleUnits(props.productUnit))
</script>

<template>
  <div class="quantity-field">
    <label class="field">
      {{ choices.length > 1 ? label : `${label} (${unitLabels[productUnit]})` }}
      <input v-model="quantity" inputmode="decimal" autocomplete="off" required />
    </label>
    <label v-if="choices.length > 1" class="field">
      Unité
      <select v-model="unit">
        <option v-for="choice in choices" :key="choice" :value="choice">{{ unitLabels[choice] }}</option>
      </select>
    </label>
  </div>
</template>
