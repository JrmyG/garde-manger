<script setup lang="ts">
import { ref } from 'vue'
import { stepQuantity, unitNames } from '../domain/quantity'
import type { Unit } from '../domain/types'

/** Quantité avec de gros boutons. Le champ reste modifiable au clavier. */
defineProps<{ label: string; units: readonly Unit[] }>()
const quantity = defineModel<string>('quantity', { required: true })
const unit = defineModel<Unit>('unit', { required: true })

// Un lecteur d'écran ne dit rien quand un champ change tout seul : on annonce la nouvelle valeur.
const announced = ref('')
function change(direction: 1 | -1) {
  // Variable locale : `quantity.value` garde l'ancienne valeur jusqu'à la mise à jour du parent.
  const next = stepQuantity(quantity.value, unit.value, direction)
  quantity.value = next
  announced.value = `${next} ${unitNames[unit.value]}`
}
</script>

<template>
  <div class="amount-field" role="group" :aria-label="label">
    <strong>{{ label }}</strong>
    <div class="amount-controls">
      <button type="button" class="button secondary square" aria-label="Moins" @click="change(-1)">−</button>
      <input v-model="quantity" class="count" inputmode="decimal" autocomplete="off" aria-label="Quantité" />
      <button type="button" class="button secondary square" aria-label="Plus" @click="change(1)">+</button>
      <select v-if="units.length > 1" v-model="unit" aria-label="Unité">
        <option v-for="choice in units" :key="choice" :value="choice">{{ unitNames[choice] }}</option>
      </select>
      <span v-else>{{ unitNames[unit] }}</span>
    </div>
    <span class="visually-hidden" role="status">{{ announced }}</span>
  </div>
</template>
