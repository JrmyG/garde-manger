<script lang="ts">
import { reactive } from 'vue'

// Hors de `setup` : les corrections survivent à un appui sur Retour, jusqu'à l'enregistrement.
const typed = reactive<Record<string, string>>({})
</script>

<script setup lang="ts">
import { computed } from 'vue'
import BackLink from '../components/BackLink.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { UserError } from '../domain/errors'
import { formatQuantity, parseQuantity, toInput, unitLabels } from '../domain/quantity'
import { groupByAisle } from '../domain/shopping'
import { totalQuantity } from '../domain/stock'
import type { Product } from '../domain/types'
import { goBack, paths } from '../router'

const { products, aisles, saveStocktake } = useStore()
const { error, busy, run } = useAction()

const groups = computed(() => groupByAisle(products.value, aisles.value))
const valueOf = (product: Product) => typed[product.id] ?? toInput(totalQuantity(product.lots))
const isChanged = (product: Product) => parseQuantity(valueOf(product)) !== totalQuantity(product.lots)
const changed = computed(() => products.value.filter(isChanged))

function type(product: Product, event: Event) {
  typed[product.id] = (event.target as HTMLInputElement).value
  error.value = ''
}

async function save() {
  const saved = await run(async () => {
    const counts = changed.value.map((product) => {
      const quantity = parseQuantity(valueOf(product))
      if (quantity === null) throw new UserError(`« ${product.name} » : indique un nombre, 0 s’il n’y en a plus.`)
      return { productId: product.id, quantity }
    })
    await saveStocktake(counts)
  })
  if (!saved) return
  for (const id of Object.keys(typed)) delete typed[id]
  goBack(paths.pantry)
}
</script>

<template>
  <BackLink :to="paths.pantry" label="Placard" />
  <h1>Corriger mes quantités</h1>

  <p v-if="products.length === 0" class="empty">Aucun produit à vérifier.</p>
  <form v-else novalidate @submit.prevent="save">
    <p class="help intro">Corrige seulement ce qui a changé. Écris 0 s’il n’y en a plus.</p>
    <section v-for="group in groups" :key="group.id ?? ''" class="aisle">
      <h2>{{ group.name }}</h2>
      <ul class="list">
        <li v-for="product in group.lines" :key="product.id">
          <label class="row">
            <span class="row-main">
              <span class="row-title">{{ product.name }}</span>
              <span v-if="isChanged(product)" class="row-details changed">
                Avant : {{ formatQuantity(totalQuantity(product.lots), product.unit) }}
              </span>
            </span>
            <input
              class="count"
              :value="valueOf(product)"
              inputmode="decimal"
              autocomplete="off"
              @input="type(product, $event)"
              @focus="($event.target as HTMLInputElement).select()"
            />
            <span class="count-unit">{{ unitLabels[product.unit] }}</span>
          </label>
        </li>
      </ul>
    </section>
    <div class="actions">
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy || changed.length === 0">
        {{ changed.length === 0 ? 'Rien à corriger' : `Enregistrer (${changed.length})` }}
      </button>
    </div>
  </form>
</template>
