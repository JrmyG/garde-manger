<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../composables/useStore'
import { avoidsNothing } from '../domain/profile'
import { findConflicts, listAllergens, safetyNotes } from '../domain/recipeSafety'
import type { Ingredient } from '../domain/types'

/** `own` : recette importée ou saisie, dont l'app ne connaît pas forcément tous les ingrédients. */
const props = defineProps<{ ingredients: readonly Ingredient[]; own: boolean }>()
const { profile } = useStore()

const avoid = computed(() => profile.value?.avoid ?? null)
const conflicts = computed(() => findConflicts(props.ingredients, avoid.value))
const certain = computed(() => conflicts.value.filter((conflict) => conflict.certain))
const possible = computed(() => conflicts.value.filter((conflict) => !conflict.certain))
const notes = computed(() => safetyNotes(avoid.value))
const allergens = computed(() => listAllergens(props.ingredients))
const avoidsSomething = computed(() => avoid.value !== null && !avoidsNothing(avoid.value))
</script>

<template>
  <div v-if="certain.length > 0" class="danger-note">
    <strong>Attention, tu évites :</strong>
    <ul class="notes">
      <li v-for="conflict in certain" :key="conflict.avoided">{{ conflict.avoided }} : {{ conflict.ingredients.join(', ') }}</li>
    </ul>
  </div>
  <div v-if="possible.length > 0 || notes.length > 0 || (own && avoidsSomething)" class="warning-note">
    <template v-if="possible.length > 0">
      <strong>Lis l’étiquette, selon la marque :</strong>
      <ul class="notes">
        <li v-for="conflict in possible" :key="conflict.avoided">{{ conflict.avoided }} : {{ conflict.ingredients.join(', ') }}</li>
      </ul>
    </template>
    <p v-for="note in notes" :key="note" class="text">{{ note }}</p>
    <p v-if="own && avoidsSomething" class="text">L’app ne reconnaît pas tous les ingrédients : vérifie toi-même cette recette.</p>
  </div>
  <p v-if="allergens.length > 0" class="help intro">Allergènes repérés : {{ allergens.join(', ') }}.</p>
</template>
