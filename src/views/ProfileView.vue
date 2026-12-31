<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import AvoidField from '../components/AvoidField.vue'
import BackLink from '../components/BackLink.vue'
import GoalsField from '../components/GoalsField.vue'
import HouseholdField from '../components/HouseholdField.vue'
import ShoppingDayField from '../components/ShoppingDayField.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { emptyProfile } from '../domain/profile'
import { goBack, paths } from '../router'

const { profile, saveProfile } = useStore()
const { error, busy, run } = useAction()

const initial = profile.value ?? emptyProfile
const household = shallowRef(initial.household)
const avoid = shallowRef(initial.avoid)
const goals = shallowRef(initial.goals)
const shoppingDay = ref(initial.shoppingDay)
const preferences = ref(initial.preferences)

async function save() {
  const saved = await run(() =>
    saveProfile({
      household: household.value,
      avoid: avoid.value,
      goals: goals.value,
      shoppingDay: shoppingDay.value,
      preferences: preferences.value,
    }),
  )
  if (saved) goBack(paths.settings)
}
</script>

<template>
  <BackLink :to="paths.settings" label="Réglages" />
  <h1>Mon profil</h1>
  <p class="help intro">Il sert à préparer les demandes que tu envoies à ton IA. Il reste sur ton téléphone et dans tes sauvegardes.</p>

  <form novalidate @submit.prevent="save">
    <section class="card" aria-labelledby="household-title">
      <h2 id="household-title">Je cuisine pour</h2>
      <HouseholdField v-model="household" />
      <p v-if="!household" class="help">Pas encore indiqué.</p>
    </section>
    <section class="card" aria-labelledby="avoid-title">
      <h2 id="avoid-title">À éviter</h2>
      <AvoidField v-model="avoid" with-none />
      <p v-if="!avoid" class="help">Pas encore indiqué : ton IA te posera la question.</p>
    </section>
    <section class="card" aria-labelledby="goals-title">
      <h2 id="goals-title">Mes objectifs</h2>
      <GoalsField v-model="goals" with-none />
      <p class="help">Ils orientent les idées de repas, sans remplacer un avis médical.</p>
    </section>
    <section class="card" aria-labelledby="day-title">
      <h2 id="day-title">Jour des courses</h2>
      <ShoppingDayField v-model="shoppingDay" />
    </section>
    <section class="card" aria-labelledby="preferences-title">
      <h2 id="preferences-title">Autres précisions</h2>
      <label class="field">
        Goûts, budget, temps de cuisine…
        <textarea v-model="preferences" rows="3" maxlength="500" placeholder="Exemple : 60 € par semaine, 30 minutes le soir"></textarea>
      </label>
    </section>
    <div class="actions">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Enregistrer</button>
    </div>
  </form>
</template>
