<script lang="ts">
import { reactive } from 'vue'
import type { Unit } from '../domain/types'

interface Draft {
  store: boolean
  /** Champs dépliés. */
  open: boolean
  quantity: string
  unit: Unit
  expiresOn: string
}

// Hors de `setup` : créé une fois pour toute l'app. Un appui sur Retour ne perd donc pas
// les dates déjà saisies ; seul un rechargement les efface.
// Map ordinaire, brouillons réactifs : en ajouter un pendant un `computed` ne le relance pas.
const drafts = new Map<string, Draft>()
</script>

<script setup lang="ts">
import { computed } from 'vue'
import AmountField from '../components/AmountField.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import type { PurchasedItem } from '../data/repository'
import { formatDay } from '../domain/dates'
import { UserError } from '../domain/errors'
import { compatibleUnits, parseQuantity, formatQuantity, toInput } from '../domain/quantity'
import { findProduct, toLines, type ShoppingLine } from '../domain/shopping'
import { units } from '../domain/types'
import { goBack, paths } from '../router'

const { products, shoppingItems, putAway } = useStore()
const { error, busy, run } = useAction()

function draftOf({ item, unit }: ShoppingLine): Draft {
  // La clé contient la quantité et l'unité : si l'article change dans la liste, on repart de lui.
  const key = [item.id, item.quantity, unit].join('|')
  const existing = drafts.get(key)
  if (existing) return existing
  const draft = reactive<Draft>({
    store: true,
    open: false,
    quantity: item.quantity !== null ? toInput(item.quantity) : unit === 'piece' ? '1' : '',
    unit,
    expiresOn: '',
  })
  drafts.set(key, draft)
  return draft
}

const entries = computed(() =>
  toLines(shoppingItems.value, products.value)
    .filter(({ item }) => item.checked)
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    .map((line) => {
      const product = findProduct(products.value, line.name)
      return { line, product, draft: draftOf(line), units: product ? compatibleUnits(product.unit) : units }
    }),
)

const stored = computed(() => entries.value.filter(({ draft }) => draft.store).length)
const saveLabel = computed(() => {
  if (stored.value === 0) return 'Retirer de ma liste'
  return `${stored.value === entries.value.length ? 'Tout ranger' : 'Ranger'} (${stored.value})`
})

function buttonLabel({ open, quantity, expiresOn }: Draft): string {
  if (open) return 'Fermer'
  if (!parseQuantity(quantity)) return 'Préciser'
  return expiresOn === '' ? 'Date' : 'Modifier'
}

function toPurchase({ line, draft }: (typeof entries.value)[number]): PurchasedItem {
  if (!draft.store) return { itemId: line.item.id, lot: null, lowThreshold: 0 }
  const quantity = parseQuantity(draft.quantity)
  if (!quantity) {
    draft.open = true
    throw new UserError(`« ${line.name} » : combien en as-tu acheté ? Sinon, décoche-le.`)
  }
  return {
    itemId: line.item.id,
    lot: { quantity, unit: draft.unit, expiresOn: draft.expiresOn || null },
    // 0 : signalé quand il n'y en a plus. Se change ensuite dans la fiche du produit.
    lowThreshold: 0,
  }
}

async function save() {
  if (!(await run(async () => putAway(entries.value.map(toPurchase))))) return
  drafts.clear()
  goBack(paths.shopping)
}
</script>

<template>
  <a class="back" :href="paths.shopping" @click.prevent="goBack(paths.shopping)">‹ Courses</a>
  <h1>Ranger mes courses</h1>

  <p v-if="entries.length === 0" class="empty">Coche d’abord des articles dans tes courses.</p>
  <!-- novalidate : nos messages nomment l'article concerné, ceux du navigateur non -->
  <form v-else novalidate @submit.prevent="save">
    <p class="help intro">Décoche ce qui ne va pas dans ton placard : l’article quittera seulement la liste.</p>
    <ul class="list">
      <li v-for="{ line, product, draft, units: choices } in entries" :key="line.item.id" class="import-row">
        <div class="row">
          <label class="check-row">
            <input v-model="draft.store" type="checkbox" />
            <span class="row-main">
              <span class="row-title">{{ line.name }}</span>
              <span class="row-details">
                <template v-if="draft.store">
                  <span v-if="parseQuantity(draft.quantity)">{{ formatQuantity(parseQuantity(draft.quantity) ?? 0, draft.unit) }}</span>
                  <span v-else class="badge soon">Combien ?</span>
                  <span v-if="draft.expiresOn">{{ formatDay(draft.expiresOn) }}</span>
                  <span v-if="!product">Nouveau dans ton placard</span>
                </template>
                <span v-else>Ne sera pas rangé</span>
              </span>
            </span>
          </label>
          <button
            v-if="draft.store"
            type="button"
            class="button secondary"
            :aria-expanded="draft.open"
            :aria-label="`${buttonLabel(draft)} : ${line.name}`"
            @click="draft.open = !draft.open"
          >
            {{ buttonLabel(draft) }}
          </button>
        </div>
        <div v-if="draft.store && draft.open" class="form import-fields">
          <AmountField v-model:quantity="draft.quantity" v-model:unit="draft.unit" label="Combien en as-tu acheté ?" :units="choices" />
          <label class="field">
            Date sur l’emballage (facultatif)
            <input v-model="draft.expiresOn" type="date" />
          </label>
        </div>
      </li>
    </ul>
    <div class="actions">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">{{ saveLabel }}</button>
    </div>
  </form>
</template>
