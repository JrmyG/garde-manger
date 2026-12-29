<script setup lang="ts">
import { computed, ref } from 'vue'
import { toggleChoice, type Choice } from '../domain/profile'
import { cleanName, normalizeName } from '../domain/text'
import ChoiceChip from './ChoiceChip.vue'

/** `more` : choix derrière « Plus… ». `other` : libellé du champ pour en taper un autre, facultatif. */
const props = defineProps<{ title: string; choices: readonly Choice[]; more?: readonly Choice[]; other?: string }>()
const selected = defineModel<readonly string[]>({ required: true })
const showAll = ref(false)
const typed = ref('')

const known = computed(() => [...props.choices, ...(props.more ?? [])])
const isSelected = (label: string) => selected.value.some((name) => normalizeName(name) === normalizeName(label))
const findKnown = (label: string) => known.value.find((choice) => normalizeName(choice.label) === normalizeName(label))

// Un choix fait reste visible, qu'il soit derrière « Plus… » ou tapé à la main.
const visible = computed(() => [
  ...props.choices,
  ...(props.more ?? []).filter(({ label }) => showAll.value || isSelected(label)),
  ...(props.other ? selected.value.filter((name) => !findKnown(name)).map((label): Choice => ({ label })) : []),
])

function add() {
  const name = cleanName(typed.value)
  typed.value = ''
  if (name !== '' && !isSelected(name)) selected.value = toggleChoice(selected.value, findKnown(name)?.label ?? name)
}
</script>

<template>
  <div class="choice-group" role="group" :aria-label="title">
    <strong>{{ title }}</strong>
    <div class="chips">
      <ChoiceChip
        v-for="{ label, emoji } in visible"
        :key="label"
        :label="label"
        :emoji="emoji"
        :pressed="isSelected(label)"
        @click="selected = toggleChoice(selected, label)"
      />
      <button v-if="more && !showAll" type="button" class="chip" @click="showAll = true">Plus…</button>
    </div>
    <!-- change : ajouté aussi en quittant le champ. Une allergie tapée ne doit pas se perdre. -->
    <label v-if="other" class="field">
      {{ other }}
      <span class="add-form">
        <input v-model="typed" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" maxlength="60" @change="add" @keydown.enter.prevent="add" />
        <button type="button" class="button secondary" :aria-label="`Ajouter : ${other.toLowerCase()}`" @click="add">Ajouter</button>
      </span>
    </label>
  </div>
</template>
