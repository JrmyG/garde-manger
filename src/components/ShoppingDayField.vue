<script setup lang="ts">
import { weekdays } from '../domain/profile'
import type { Profile } from '../domain/types'
import ChoiceChip from './ChoiceChip.vue'

const day = defineModel<Profile['shoppingDay']>({ required: true })
</script>

<template>
  <div class="chips" role="group" aria-label="Jour des courses">
    <ChoiceChip v-for="{ value, label } in weekdays" :key="value" :label="label" :pressed="day === value" @click="day = value" />
    <ChoiceChip label="Ça dépend" :pressed="day === 'varies'" @click="day = 'varies'" />
  </div>
</template>
