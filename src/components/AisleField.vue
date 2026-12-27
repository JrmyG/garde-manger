<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../composables/useStore'
import type { AisleChoice } from '../data/repository'

const NEW_AISLE = 'new'
const { aisles } = useStore()
const choice = defineModel<AisleChoice>({ required: true })

// Traduit le choix en valeur de <select>, et inversement.
const selected = computed({
  get: () => (choice.value === null ? '' : 'id' in choice.value ? choice.value.id : NEW_AISLE),
  set: (value) => {
    choice.value = value === '' ? null : value === NEW_AISLE ? { newName: '' } : { id: value }
  },
})
const newName = computed({
  get: () => (choice.value && 'newName' in choice.value ? choice.value.newName : ''),
  set: (value) => (choice.value = { newName: value }),
})
</script>

<template>
  <label class="field">
    Rayon
    <select v-model="selected">
      <option value="">Sans rayon</option>
      <option v-for="aisle in aisles" :key="aisle.id" :value="aisle.id">{{ aisle.name }}</option>
      <option :value="NEW_AISLE">Nouveau rayon…</option>
    </select>
  </label>
  <label v-if="selected === NEW_AISLE" class="field">
    Nom du nouveau rayon
    <input v-model="newName" autocomplete="off" autocapitalize="sentences" required />
  </label>
</template>
