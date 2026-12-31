<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { addDays, formatWeekday } from '../domain/dates'
import { mealId, momentEmojis, momentLabels, moments } from '../domain/meals'
import type { Moment } from '../domain/types'
import ChoiceChip from './ChoiceChip.vue'

const DAYS = 14
const props = defineProps<{ recipeId: string; title: string }>()
const emit = defineEmits<{ planned: [message: string] }>()

const { meals, today, planMeal } = useStore()
const { error, busy, run } = useAction()
const dialog = useTemplateRef('dialog')
const day = ref('')
const moment = ref<Moment>('dinner')

const days = computed(() => Array.from({ length: DAYS }, (_, index) => addDays(today.value, index)))
const dayLabel = (value: string) => (value === today.value ? 'Aujourd’hui' : formatWeekday(value))
const mealAt = (value: string, when: Moment) => meals.value.find(({ id }) => id === mealId(value, when))
const replaced = computed(() => mealAt(day.value, moment.value))

function open() {
  // Premier soir libre, à partir d'aujourd'hui.
  day.value = days.value.find((value) => !mealAt(value, 'dinner')) ?? today.value
  moment.value = 'dinner'
  error.value = ''
  dialog.value?.showModal()
}
defineExpose({ open })

async function save() {
  const message = `C’est prévu : ${dayLabel(day.value).toLowerCase()}, ${momentLabels[moment.value].toLowerCase()}.`
  const saved = await run(() =>
    planMeal({ day: day.value, moment: moment.value, title: props.title, recipeId: props.recipeId }),
  )
  if (!saved) return
  dialog.value?.close()
  emit('planned', message)
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="plan-title">
    <form class="form" @submit.prevent="save">
      <h2 id="plan-title">Prévoir ce repas</h2>
      <label class="field">
        Jour
        <select v-model="day">
          <option v-for="value in days" :key="value" :value="value">{{ dayLabel(value) }}</option>
        </select>
      </label>
      <div class="chips" role="group" aria-label="Moment">
        <ChoiceChip
          v-for="value in moments"
          :key="value"
          :label="momentLabels[value]"
          :emoji="momentEmojis[value]"
          :pressed="moment === value"
          @click="moment = value"
        />
      </div>
      <p v-if="replaced" class="warning-note" role="status">Remplace « {{ replaced.title }} ».</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Prévoir</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </form>
  </dialog>
</template>
