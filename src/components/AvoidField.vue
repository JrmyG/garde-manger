<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { avoidsNothing, commonAllergies, diets, otherAllergies, toggleChoice, type Choice } from '../domain/profile'
import { cleanName, normalizeName } from '../domain/text'
import type { Avoid } from '../domain/types'
import ChoiceChip from './ChoiceChip.vue'

/** `withNone` : affiche le choix « Rien à éviter », quand l'écran n'a pas de bouton pour le dire. */
defineProps<{ withNone?: boolean }>()
const avoid = defineModel<Avoid | null>({ required: true })
const showAll = ref(false)
const typed = reactive({ allergies: '', diets: '' })

const isSelected = (key: keyof Avoid, label: string) =>
  avoid.value?.[key].some((name) => normalizeName(name) === normalizeName(label)) ?? false

// Un choix fait reste visible, qu'il soit derrière « Plus… » ou tapé à la main.
const groups = computed(() => {
  const withSelected = (key: keyof Avoid, shown: readonly Choice[], hidden: readonly Choice[]) => {
    const known = new Set([...shown, ...hidden].map(({ label }) => normalizeName(label)))
    const custom = (avoid.value?.[key] ?? []).filter((name) => !known.has(normalizeName(name)))
    const extra = hidden.filter(({ label }) => showAll.value || isSelected(key, label))
    return [...shown, ...extra, ...custom.map((label): Choice => ({ label }))]
  }
  return [
    { key: 'allergies', title: 'Allergies', other: 'Autre allergie', choices: withSelected('allergies', commonAllergies, otherAllergies) },
    { key: 'diets', title: 'Régime ou habitudes', other: 'Autre aliment ou régime', choices: withSelected('diets', diets, []) },
  ] as const
})

function toggle(key: keyof Avoid, label: string) {
  const current = avoid.value ?? { allergies: [], diets: [] }
  avoid.value = { ...current, [key]: toggleChoice(current[key], label) }
}

function add(key: keyof Avoid) {
  const name = cleanName(typed[key])
  typed[key] = ''
  if (name === '' || isSelected(key, name)) return
  const known = [...commonAllergies, ...otherAllergies, ...diets].find(({ label }) => normalizeName(label) === normalizeName(name))
  toggle(key, known?.label ?? name)
}
</script>

<template>
  <ChoiceChip
    v-if="withNone"
    label="Rien à éviter"
    :pressed="avoidsNothing(avoid)"
    @click="avoid = avoidsNothing(avoid) ? null : { allergies: [], diets: [] }"
  />
  <div v-for="{ key, title, other, choices } in groups" :key="key" class="choice-group" role="group" :aria-label="title">
    <strong>{{ title }}</strong>
    <div class="chips">
      <ChoiceChip
        v-for="{ label, emoji } in choices"
        :key="label"
        :label="label"
        :emoji="emoji"
        :pressed="isSelected(key, label)"
        @click="toggle(key, label)"
      />
      <button v-if="key === 'allergies' && !showAll" type="button" class="chip" @click="showAll = true">Plus…</button>
    </div>
    <!-- change : ajouté aussi en quittant le champ. Une allergie tapée ne doit pas se perdre. -->
    <label class="field">
      {{ other }}
      <span class="add-form">
        <input v-model="typed[key]" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" maxlength="60" @change="add(key)" @keydown.enter.prevent="add(key)" />
        <button type="button" class="button secondary" :aria-label="`Ajouter : ${other.toLowerCase()}`" @click="add(key)">Ajouter</button>
      </span>
    </label>
  </div>
</template>
