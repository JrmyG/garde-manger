<script lang="ts">
import { reactive } from 'vue'
import type { Unit } from '../domain/types'

interface Draft {
  store: boolean
  quantity: string
  unit: Unit
  expiresOn: string
  lowThreshold: string
}

// Hors de `setup` : créé une fois pour toute l'app. Un appui sur Retour ne perd donc pas
// les dates déjà saisies ; seul un rechargement les efface.
// Map ordinaire, brouillons réactifs : en ajouter un pendant un `computed` ne le relance pas.
const drafts = new Map<string, Draft>()
</script>

<script setup lang="ts">
import { computed } from 'vue'
import QuantityField from '../components/QuantityField.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import type { PurchasedItem } from '../data/repository'
import { UserError } from '../domain/errors'
import { compatibleUnits, parseQuantity, toInput, unitLabels } from '../domain/quantity'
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
    quantity: item.quantity !== null ? toInput(item.quantity) : unit === 'piece' ? '1' : '',
    unit,
    expiresOn: '',
    lowThreshold: '0',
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

function toPurchase({ line, product, draft }: (typeof entries.value)[number]): PurchasedItem {
  if (!draft.store) return { itemId: line.item.id, lot: null, lowThreshold: 0 }
  const quantity = parseQuantity(draft.quantity)
  if (!quantity) throw new UserError(`« ${line.name} » : indique la quantité achetée, ou décoche-le.`)
  const lowThreshold = product ? 0 : parseQuantity(draft.lowThreshold)
  if (lowThreshold === null) throw new UserError(`« ${line.name} » : le seuil doit être un nombre, par exemple 1.`)
  return {
    itemId: line.item.id,
    lot: { quantity, unit: draft.unit, expiresOn: draft.expiresOn || null },
    lowThreshold,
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
  <h1>Ranger les courses</h1>

  <p v-if="entries.length === 0" class="empty">Coche d’abord des articles dans tes courses.</p>
  <!-- novalidate : nos messages nomment l'article concerné, ceux du navigateur non -->
  <form v-else novalidate @submit.prevent="save">
    <p class="help intro">Décoche ce qui ne va pas dans le garde-manger : l’article quittera seulement la liste.</p>
    <section v-for="{ line, product, draft, units: choices } in entries" :key="line.item.id" class="card" :aria-label="line.name">
      <label class="toggle">
        <input v-model="draft.store" type="checkbox" />
        <span>{{ line.name }}</span>
        <span v-if="!product && draft.store" class="badge">Nouveau</span>
      </label>
      <template v-if="draft.store">
        <QuantityField v-model:quantity="draft.quantity" v-model:unit="draft.unit" label="Quantité achetée" :units="choices" />
        <label class="field">
          Date de péremption (facultative)
          <input v-model="draft.expiresOn" type="date" />
        </label>
        <label v-if="!product" class="field">
          Presque épuisé à partir de ({{ unitLabels[draft.unit] }})
          <input v-model="draft.lowThreshold" inputmode="decimal" autocomplete="off" />
        </label>
      </template>
    </section>
    <div class="actions">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Valider</button>
    </div>
  </form>
</template>
