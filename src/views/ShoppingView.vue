<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import AppEmoji from '../components/AppEmoji.vue'
import PageHeader from '../components/PageHeader.vue'
import ShoppingItemDialog from '../components/ShoppingItemDialog.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { aisleEmoji } from '../domain/emojis'
import { formatQuantity } from '../domain/quantity'
import { estimateTotal, formatPrice, groupByAisle, suggestProducts, suggestRestock, toLines } from '../domain/shopping'
import { totalQuantity } from '../domain/stock'
import { paths } from '../router'

const { products, aisles, shoppingItems, addShoppingItem, setItemChecked, removeShoppingItems } = useStore()
const { error, busy, run, fail } = useAction()

const name = ref('')
const nameInput = useTemplateRef('nameInput')
const itemDialog = useTemplateRef('itemDialog')

const lines = computed(() => toLines(shoppingItems.value, products.value))
const groups = computed(() => groupByAisle(lines.value, aisles.value))
const suggestions = computed(() => suggestProducts(name.value, products.value, lines.value))
const restock = computed(() => suggestRestock(products.value, lines.value))
const checkedIds = computed(() => shoppingItems.value.filter((item) => item.checked).map(({ id }) => id))
const estimate = computed(() => estimateTotal(shoppingItems.value))

async function add(value: string) {
  if (await run(() => addShoppingItem(value))) name.value = ''
  // Le clavier reste ouvert pour enchaîner les articles.
  nameInput.value?.focus()
}

// Pas de focus sur le champ ici : le clavier s'ouvrirait pour rien.
const addKnown = (known: string) => run(() => addShoppingItem(known))

// Sans passer par `run`, qui ignore un appui pendant une action : cocher deux articles
// coup sur coup doit marcher.
async function toggle(id: string, event: Event) {
  const box = event.target as HTMLInputElement
  const checked = box.checked
  try {
    await setItemChecked(id, checked)
  } catch (cause) {
    box.checked = !checked
    fail(cause)
  }
}

function removeChecked() {
  const count = checkedIds.value.length
  const label = count > 1 ? `les ${count} articles cochés` : 'l’article coché'
  if (confirm(`Retirer ${label} de la liste ?`)) void run(() => removeShoppingItems(checkedIds.value))
}
</script>

<template>
  <PageHeader title="Courses" />

  <p v-if="lines.length === 0" class="empty">Ta liste est vide. Ajoute un premier article ci-dessous.</p>

  <section v-for="group in groups" :key="group.id ?? ''" class="aisle">
    <h2><AppEmoji :icon="aisleEmoji(group.id)" />{{ group.name }}</h2>
    <ul class="list">
      <li v-for="line in group.lines" :key="line.item.id" class="row" :class="{ checked: line.item.checked }">
        <label class="check-row">
          <input type="checkbox" :checked="line.item.checked" @change="toggle(line.item.id, $event)" />
          <span class="row-main">
            <span class="row-title">{{ line.name }}</span>
            <span v-if="line.item.quantity !== null || line.item.price !== null" class="row-details">
              <span v-if="line.item.quantity !== null">{{ formatQuantity(line.item.quantity, line.unit) }}</span>
              <span v-if="line.item.price !== null">{{ formatPrice(line.item.price) }}</span>
            </span>
          </span>
        </label>
        <button
          type="button"
          class="button secondary"
          :aria-label="`Modifier : ${line.name}`"
          @click="itemDialog?.open(line)"
        >
          Modifier
        </button>
      </li>
    </ul>
  </section>

  <div v-if="checkedIds.length > 0" class="button-pair spaced">
    <a class="button" :href="paths.putAway">Ranger ({{ checkedIds.length }})</a>
    <button type="button" class="button secondary" :disabled="busy" @click="removeChecked">Retirer sans ranger</button>
  </div>

  <section v-if="restock.length > 0" class="aisle">
    <h2><AppEmoji icon="🔁" />À racheter ?</h2>
    <ul class="list">
      <li v-for="product in restock" :key="product.id" class="row">
        <span class="row-main">
          <span class="row-title">{{ product.name }}</span>
          <span class="row-details">
            {{ product.lots.length === 0 ? 'Épuisé' : `Reste ${formatQuantity(totalQuantity(product.lots), product.unit)}` }}
          </span>
        </span>
        <button
          type="button"
          class="button secondary"
          :aria-label="`Ajouter aux courses : ${product.name}`"
          :disabled="busy"
          @click="addKnown(product.name)"
        >
          Ajouter
        </button>
      </li>
    </ul>
  </section>

  <a class="button secondary import-link" :href="paths.import">Me faire aider par mon IA</a>

  <div class="actions">
    <p v-if="lines.length > 0" class="estimate">
      <strong>Total estimé : {{ formatPrice(estimate.total) }}</strong>
      <span v-if="estimate.missing > 0">{{ estimate.missing }} sans prix</span>
    </p>
    <div v-if="suggestions.length > 0" class="suggestions" role="group" aria-label="Produits connus">
      <button v-for="product in suggestions" :key="product.id" type="button" class="button secondary" @click="add(product.name)">
        {{ product.name }}
      </button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <form class="add-form" @submit.prevent="add(name)">
      <input
        ref="nameInput"
        v-model="name"
        placeholder="Ajouter un article"
        aria-label="Article à ajouter"
        autocomplete="off"
        autocapitalize="sentences"
        enterkeyhint="done"
        required
        @input="error = ''"
      />
      <button class="button" :disabled="busy">Ajouter</button>
    </form>
  </div>

  <ShoppingItemDialog ref="itemDialog" />
</template>
