<script setup lang="ts">
import { computed } from 'vue'
import ImportRow, { type ImportDraft } from '../components/ImportRow.vue'
import WeekPreview from '../components/WeekPreview.vue'
import { useAction } from '../composables/useAction'
import { importLabels, useImport } from '../composables/useImport'
import { useStore } from '../composables/useStore'
import type { ImportEntry } from '../data/repository'
import type { ImportType } from '../domain/aiImport'
import { UserError } from '../domain/errors'
import { parseQuantity } from '../domain/quantity'
import { estimateTotal, formatPrice, parsePrice } from '../domain/shopping'
import { goBack, leaveFlow, paths } from '../router'

const { importEntries } = useStore()
const { reply, state, reset } = useImport()
const { error, busy, run } = useAction()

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

function abandon() {
  reset()
  return leaveFlow(paths.import, paths.import)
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
  await leaveFlow(paths.import, { stock: paths.pantry, receipt: paths.pantry, shopping: paths.shopping, week: paths.meals }[type])
}
</script>

<template>
  <a class="back" :href="paths.import" @click.prevent="goBack(paths.import)">‹ Retour</a>
  <h1>Vérifie avant d’enregistrer</h1>

  <p v-if="!reply" class="empty">Rien à vérifier. <a :href="paths.import">Me faire aider par mon IA</a></p>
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

    <button type="button" class="button secondary import-link" :disabled="busy" @click="abandon">Abandonner</button>

    <div class="actions">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy || (included.length === 0 && !reply.week)">
        {{ importLabels[reply.type].save }}{{ reply.week ? '' : ` (${included.length})` }}
      </button>
    </div>
  </form>
</template>
