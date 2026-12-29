<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import AvoidField from '../components/AvoidField.vue'
import GoalsField from '../components/GoalsField.vue'
import HouseholdField from '../components/HouseholdField.vue'
import ShoppingDayField from '../components/ShoppingDayField.vue'
import { useAction } from '../composables/useAction'
import { textSizes, useDisplay } from '../composables/useDisplay'
import { useStore } from '../composables/useStore'
import { avoidsNothing, emptyProfile } from '../domain/profile'
import type { Avoid, Household, Profile } from '../domain/types'
import { goBack, paths, WELCOME_STEPS, welcomePath } from '../router'

const props = defineProps<{ step: number }>()
const { saveProfile } = useStore()
const { error, busy, run } = useAction()
const display = useDisplay()

const titles = ['Pour combien de personnes cuisines-tu ?', 'Des aliments à éviter ?', 'As-tu des objectifs pour tes repas ?', 'Quel jour fais-tu tes courses ?']

// Ce qui est coché à l'écran. shallowRef : IndexedDB refuse les objets réactifs de Vue.
const household = shallowRef<Household>({ adults: 1, children: 0 })
const avoid = shallowRef<Avoid | null>(null)
const goals = shallowRef<string[] | null>(null)
const shoppingDay = ref<Profile['shoppingDay']>(null)
// Ce qui a été répondu : passer une question la laisse à null.
let answers: Profile = emptyProfile

const nothingChosen = computed(() => !avoid.value || avoidsNothing(avoid.value))
const nextSize = computed(() => textSizes[textSizes.indexOf(display.text) + 1])

async function next(answer: Partial<Profile>) {
  answers = { ...answers, ...answer }
  if (props.step < WELCOME_STEPS) {
    location.hash = welcomePath(props.step + 1)
    return
  }
  if (await run(() => saveProfile(answers))) location.replace(paths.shopping)
}
</script>

<template>
  <div class="welcome-bar">
    <a v-if="step > 1" class="back" :href="welcomePath(step - 1)" @click.prevent="goBack(welcomePath(step - 1))">‹ Retour</a>
    <button type="button" class="link-button" @click="display.text = nextSize ?? 'normal'">
      {{ nextSize ? 'Texte plus grand' : 'Texte normal' }}
    </button>
  </div>
  <p class="help">Question {{ step }} sur {{ WELCOME_STEPS }}</p>
  <h1>{{ titles[step - 1] }}</h1>

  <template v-if="step === 1">
    <section class="card"><HouseholdField :model-value="household" @update:model-value="household = $event ?? household" /></section>
    <p class="help">Pour adapter les quantités des recettes.</p>
    <div class="actions">
      <button type="button" class="button" @click="next({ household })">Continuer</button>
      <button type="button" class="link-button" @click="next({ household: null })">Passer</button>
    </div>
  </template>

  <template v-else-if="step === 2">
    <AvoidField v-model="avoid" />
    <p class="help">Cette liste reste sur ton téléphone. Elle n’en sort que dans tes sauvegardes et dans les demandes que tu envoies à une IA.</p>
    <div class="actions">
      <!-- La réponse suit ce qui est coché, pas le texte du bouton : une allergie tapée au dernier moment compte. -->
      <button type="button" class="button" @click="next({ avoid: avoid ?? { allergies: [], diets: [] } })">
        {{ nothingChosen ? 'Rien à éviter' : 'Continuer' }}
      </button>
      <button type="button" class="link-button" @click="next({ avoid: null })">Répondre plus tard</button>
    </div>
  </template>

  <template v-else-if="step === 3">
    <GoalsField v-model="goals" />
    <p class="help">Choisis-en autant que tu veux. Ton IA s’en servira pour proposer des repas, sans remplacer un avis médical.</p>
    <div class="actions">
      <button type="button" class="button" @click="next({ goals: goals ?? [] })">
        {{ goals?.length ? 'Continuer' : 'Pas d’objectif particulier' }}
      </button>
      <button type="button" class="link-button" @click="next({ goals: null })">Passer</button>
    </div>
  </template>

  <template v-else>
    <ShoppingDayField v-model="shoppingDay" />
    <p class="help">L’app préparera ta semaine à partir de ce jour. Tu pourras tout changer dans les réglages.</p>
    <div class="actions">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button v-if="shoppingDay !== null" type="button" class="button" :disabled="busy" @click="next({ shoppingDay })">C’est parti</button>
      <button type="button" class="link-button" :disabled="busy" @click="next({ shoppingDay: null })">Passer</button>
    </div>
  </template>
</template>
