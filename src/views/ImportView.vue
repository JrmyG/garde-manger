<script lang="ts">
import { reactive, shallowRef } from 'vue'
import type { ImportDraft } from '../components/ImportRow.vue'
import type { AiReply, ImportType } from '../domain/aiImport'

// Hors de `setup` : l'aperçu survit à un appui sur Retour, jusqu'à l'enregistrement.
const reply = shallowRef<AiReply | null>(null)
const state = reactive({ type: 'stock' as ImportType, text: '', drafts: [] as ImportDraft[], incomplete: [] as number[] })
</script>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import WeekPreview from '../components/WeekPreview.vue'
import ImportRow from '../components/ImportRow.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import type { ImportEntry } from '../data/repository'
import { buildPrompt, importTypes, parseReply, startingQuantity } from '../domain/aiImport'
import { UserError } from '../domain/errors'
import { parseQuantity, toInput } from '../domain/quantity'
import { estimateTotal, formatPrice, parsePrice, toLines } from '../domain/shopping'
import { goBack, paths } from '../router'

const props = defineProps<{ week: boolean }>()
const { products, shoppingItems, aisles, profile, today, importEntries } = useStore()
const { error, busy, run } = useAction()
const { error: copyError, run: runCopy } = useAction()
const copied = ref(false)
if (props.week) state.type = 'week'

const labels: Record<ImportType, { choice: string; send: string; save: string }> = {
  stock: { choice: 'Photos de placards ou de frigo', send: 'joins tes photos', save: 'Mettre à jour mon placard' },
  shopping: { choice: 'Liste de courses', send: 'joins une photo ou écris ce qu’il te faut', save: 'Ajouter aux courses' },
  receipt: { choice: 'Ticket de caisse', send: 'joins la photo du ticket', save: 'Ranger les achats' },
  week: { choice: 'Repas de la semaine', send: 'valide le planning avec elle', save: 'Enregistrer la semaine' },
}

const prompt = computed(() =>
  buildPrompt(state.type, {
    aisles: aisles.value,
    products: products.value,
    lines: toLines(shoppingItems.value, products.value),
    profile: profile.value,
    today: today.value,
  }),
)

// L'ordre est fixé à la lecture : une ligne complétée ne saute pas sous le doigt.
const groups = computed(() =>
  [
    { title: 'À compléter', drafts: state.drafts.filter(({ id }) => state.incomplete.includes(id)) },
    { title: reply.value?.type === 'week' ? 'À acheter' : 'À vérifier', drafts: state.drafts.filter(({ id }) => !state.incomplete.includes(id)) },
  ].filter(({ drafts }) => drafts.length > 0),
)
// Les articles d'une semaine sont des articles de courses comme les autres.
const rowType = computed(() => (reply.value?.type === 'week' ? 'shopping' : (reply.value?.type ?? 'stock')))
const included = computed(() => state.drafts.filter((draft) => draft.included))
const readTotal = computed(() => estimateTotal(reply.value?.items ?? []).total)

async function copy() {
  copied.value = false
  copied.value = await runCopy(async () => {
    try {
      await navigator.clipboard.writeText(prompt.value)
    } catch {
      throw new UserError('Copie refusée par le navigateur. Ouvre « Voir la consigne » et copie-la à la main.')
    }
  })
}

async function paste() {
  await run(async () => {
    try {
      state.text = await navigator.clipboard.readText()
    } catch {
      throw new UserError('Collage refusé par le navigateur. Appuie longuement dans le champ, puis « Coller ».')
    }
  })
}

async function read() {
  const valid = await run(async () => {
    const result = parseReply(state.text, aisles.value)
    state.drafts = result.items.map((item, id) => {
      const { quantity, labelQuantity, unit } = startingQuantity(item, products.value)
      const missing = quantity === null && (result.type === 'stock' || result.type === 'receipt')
      return {
        id,
        included: true,
        open: missing,
        name: item.name,
        quantity: quantity === null ? '' : toInput(quantity),
        unit,
        label: labelQuantity === null ? null : { quantity: labelQuantity, unit },
        aisleId: item.aisleId,
        price: item.price === null ? '' : toInput(item.price),
        expiresOn: item.expiresOn ?? '',
      }
    })
    state.incomplete = state.drafts.filter(({ open }) => open).map(({ id }) => id)
    reply.value = result
  })
  if (!valid) return
  await nextTick()
  document.querySelector('.screen')?.scrollTo(0, 0)
}

function toEntry(draft: ImportDraft, type: ImportType): ImportEntry {
  const quantity = parseQuantity(draft.quantity)
  const empty = draft.quantity.trim() === ''
  const optional = type === 'shopping' || type === 'week'
  if (!quantity && !(optional && empty)) {
    throw new UserError(`« ${draft.name} » : indique une quantité, ou décoche-le.`)
  }
  const price = parsePrice(draft.price)
  if (price === null && draft.price.trim() !== '') {
    throw new UserError(`« ${draft.name} » : le prix doit être un montant, par exemple 3,50.`)
  }
  const { name, unit, aisleId } = draft
  return { name, quantity: quantity || null, unit, aisleId, price, expiresOn: draft.expiresOn || null }
}

function reset() {
  reply.value = null
  state.text = ''
  state.drafts = []
  state.incomplete = []
  error.value = ''
}

async function save() {
  if (!reply.value) return
  const { type, week } = reply.value
  const saved = await run(async () => {
    const entries = included.value.map((draft) => toEntry(draft, type))
    await importEntries(type, entries, week)
  })
  if (!saved) return
  reset()
  location.replace({ stock: paths.pantry, receipt: paths.pantry, shopping: paths.shopping, week: paths.meals }[type])
}
</script>

<template>
  <a class="back" :href="paths.shopping" @click.prevent="goBack(paths.shopping)">‹ Retour</a>
  <h1>Importer depuis mon IA</h1>

  <template v-if="!reply">
    <section class="card" aria-labelledby="ask-title">
      <h2 id="ask-title">1. Demander à ton IA</h2>
      <label class="field">
        Ce que tu importes
        <select v-model="state.type" @change="copied = false">
          <option v-for="type in importTypes" :key="type" :value="type">{{ labels[type].choice }}</option>
        </select>
      </label>
      <button type="button" class="button" :disabled="busy" @click="copy">Copier la consigne</button>
      <p v-if="copied" class="text" role="status">Consigne copiée.</p>
      <p v-if="copyError" class="error" role="alert">{{ copyError }}</p>
      <p class="help">Dans ton IA (ChatGPT, Claude, Gemini…), colle la consigne, {{ labels[state.type].send }}, envoie, puis copie sa réponse.</p>
      <p v-if="state.type === 'week' || state.type === 'shopping'" class="help">
        La consigne contient ton <a :href="paths.profile">profil</a>{{ state.type === 'week' ? ', avec tes objectifs et tes aliments à éviter' : ', avec tes aliments à éviter' }}.
      </p>
      <details>
        <summary>Voir la consigne</summary>
        <pre class="prompt">{{ prompt }}</pre>
      </details>
    </section>

    <form class="card" novalidate @submit.prevent="read">
      <h2>2. Coller sa réponse</h2>
      <button type="button" class="button secondary" :disabled="busy" @click="paste">Coller</button>
      <label class="field">
        Réponse de ton IA
        <textarea v-model="state.text" rows="4" autocomplete="off" spellcheck="false" @input="error = ''"></textarea>
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy || state.text.trim() === ''">Voir l’aperçu</button>
    </form>
  </template>

  <form v-else novalidate @submit.prevent="save">
    <p class="help intro">Rien n’est encore enregistré. Une IA peut se tromper : vérifie, et décoche ce que tu ne veux pas.</p>

    <p v-if="reply.type === 'receipt' && reply.total !== null" class="text intro">
      Total du ticket : <strong>{{ formatPrice(reply.total) }}</strong><br />
      Articles lus : <strong>{{ formatPrice(readTotal) }}</strong>
      <template v-if="readTotal !== reply.total">. L’écart peut venir d’une remise ou d’une ligne oubliée.</template>
    </p>

    <section v-if="reply.unread.length > 0" class="card" aria-labelledby="unread-title">
      <h2 id="unread-title">Non reconnus par ton IA</h2>
      <ul class="notes">
        <li v-for="(note, index) in reply.unread" :key="index">{{ note }}</li>
      </ul>
    </section>

    <WeekPreview v-if="reply.week" :week="reply.week" />

    <section v-for="group in groups" :key="group.title" class="aisle">
      <h2>{{ group.title }} ({{ group.drafts.length }})</h2>
      <ul class="list">
        <ImportRow v-for="draft in group.drafts" :key="draft.id" :model-value="draft" :type="rowType" />
      </ul>
    </section>

    <button type="button" class="button secondary import-link" :disabled="busy" @click="reset">Abandonner cet import</button>

    <div class="actions">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy || (included.length === 0 && !reply.week)">
        {{ labels[reply.type].save }}{{ reply.week ? '' : ` (${included.length})` }}
      </button>
    </div>
  </form>
</template>
