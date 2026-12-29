<script setup lang="ts">
import { avoidsNothing, commonAllergies, diets, otherAllergies } from '../domain/profile'
import type { Avoid } from '../domain/types'
import ChoiceChip from './ChoiceChip.vue'
import ChoiceGroup from './ChoiceGroup.vue'

/** `withNone` : affiche le choix « Rien à éviter », quand l'écran n'a pas de bouton pour le dire. */
defineProps<{ withNone?: boolean }>()
const avoid = defineModel<Avoid | null>({ required: true })

function change(key: keyof Avoid, names: readonly string[]) {
  avoid.value = { ...(avoid.value ?? { allergies: [], diets: [] }), [key]: names }
}
</script>

<template>
  <ChoiceChip
    v-if="withNone"
    label="Rien à éviter"
    :pressed="avoidsNothing(avoid)"
    @click="avoid = avoidsNothing(avoid) ? null : { allergies: [], diets: [] }"
  />
  <ChoiceGroup
    title="Allergies"
    other="Autre allergie"
    :choices="commonAllergies"
    :more="otherAllergies"
    :model-value="avoid?.allergies ?? []"
    @update:model-value="change('allergies', $event)"
  />
  <ChoiceGroup
    title="Régime ou habitudes"
    other="Autre aliment ou régime"
    :choices="diets"
    :model-value="avoid?.diets ?? []"
    @update:model-value="change('diets', $event)"
  />
</template>
