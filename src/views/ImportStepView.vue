<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAction } from '../composables/useAction'
import { importLabels, useImport } from '../composables/useImport'
import { useStore } from '../composables/useStore'
import { buildPrompt, type ImportType } from '../domain/aiImport'
import { UserError } from '../domain/errors'
import { toLines } from '../domain/shopping'
import { goBack, IMPORT_STEPS, importPath, paths } from '../router'

const props = defineProps<{ type: ImportType; step: number }>()
const { products, shoppingItems, aisles, profile, today } = useStore()
const { state, read } = useImport()
const { error, busy, run } = useAction()
const { error: copyError, run: runCopy } = useAction()
const showMessage = ref(false)

const message = computed(() =>
  buildPrompt(props.type, {
    aisles: aisles.value,
    products: products.value,
    lines: toLines(shoppingItems.value, products.value),
    profile: profile.value,
    today: today.value,
  }),
)
const usesProfile = computed(() => props.type === 'week' || props.type === 'shopping')

async function copy() {
  const copied = await runCopy(async () => {
    try {
      await navigator.clipboard.writeText(message.value)
    } catch {
      showMessage.value = true
      throw new UserError('Copie refusée par le navigateur. Copie le message ci-dessous à la main, puis continue.')
    }
  })
  if (!copied) return
  state.text = '' // une ancienne réponse ne doit pas passer pour la nouvelle
  location.hash = importPath(props.type, 2)
}

/** Colle et ouvre l'aperçu d'un seul appui. En cas d'erreur, le texte reste dans le champ. */
async function paste() {
  const valid = await run(async () => {
    try {
      state.text = await navigator.clipboard.readText()
    } catch {
      throw new UserError('Collage refusé par le navigateur. Appuie longuement dans le champ, puis « Coller ».')
    }
    read()
  })
  if (valid) location.hash = paths.importPreview
}

async function check() {
  if (await run(async () => read())) location.hash = paths.importPreview
}
</script>

<template>
  <a class="back" :href="paths.import" @click.prevent="goBack(paths.import)">‹ Retour</a>
  <!-- L'étape est dans le titre : c'est lui qu'un lecteur d'écran lit à chaque changement. -->
  <h1><span class="kicker">Étape {{ step }} sur {{ IMPORT_STEPS }}</span> {{ importLabels[type].choice }}</h1>

  <section v-if="step === 1" class="card">
    <p class="text">L’app a préparé un message pour ton IA. Copie-le.</p>
    <p v-if="usesProfile" class="help">
      Il contient ton <a :href="paths.profile">profil</a>, avec tes aliments à éviter{{ type === 'week' ? ' et tes objectifs' : '' }}.
    </p>
    <p v-if="copyError" class="error" role="alert">{{ copyError }}</p>
    <button type="button" class="button" :disabled="busy" @click="copy">Copier le message</button>
    <!-- Sans ce raccourci, « Copier le message » effacerait du presse-papiers une réponse déjà copiée. -->
    <a class="button secondary" :href="importPath(type, 3)">J’ai déjà sa réponse</a>
    <details :open="showMessage" @toggle="showMessage = ($event.target as HTMLDetailsElement).open">
      <summary>Voir le message</summary>
      <pre class="prompt">{{ message }}</pre>
      <a class="button secondary" :href="importPath(type, 2)">Je l’ai copié à la main</a>
    </details>
  </section>

  <section v-else-if="step === 2" class="card">
    <p class="text"><strong>Va maintenant dans ton IA :</strong></p>
    <ol class="notes steps">
      <li>Ouvre une nouvelle conversation et colle le message.</li>
      <li>{{ importLabels[type].send }}</li>
      <li>Copie sa dernière réponse en entier.</li>
      <li>Reviens ici.</li>
    </ol>
    <a class="button" :href="importPath(type, 3)">J’ai copié sa réponse</a>
  </section>

  <form v-else class="card" novalidate @submit.prevent="check">
    <p class="text">Colle la réponse de ton IA. Tu pourras tout vérifier avant d’enregistrer.</p>
    <button type="button" class="button" :class="{ secondary: state.text.trim() !== '' }" :disabled="busy" @click="paste">
      Coller la réponse
    </button>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <label class="field">
      Ou colle-la ici
      <textarea v-model="state.text" rows="4" autocomplete="off" spellcheck="false" @input="error = ''"></textarea>
    </label>
    <button v-if="state.text.trim() !== ''" class="button" :disabled="busy">Continuer</button>
  </form>
</template>
