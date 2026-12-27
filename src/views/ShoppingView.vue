<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import ShoppingItemDialog from '../components/ShoppingItemDialog.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { formatQuantity } from '../domain/quantity'
import { estimateTotal, formatPrice, groupByAisle, suggestProducts, toLines } from '../domain/shopping'

const { products, aisles, shoppingItems, addShoppingItem, setItemChecked, removeShoppingItems } = useStore()
const { error, busy, run, fail } = useAction()

const name = ref('')
const nameInput = useTemplateRef('nameInput')
const itemDialog = useTemplateRef('itemDialog')

const lines = computed(() => toLines(shoppingItems.value, products.value))
const groups = computed(() => groupByAisle(lines.value, aisles.value))
const suggestions = computed(() => suggestProducts(name.value, products.value, lines.value))
const checkedIds = computed(() => shoppingItems.value.filter((item) => item.checked).map(({ id }) => id))
const estimate = computed(() => estimateTotal(shoppingItems.value))

async function add(value: string) {
  if (await run(() => addShoppingItem(value))) name.value = ''
  // Le clavier reste ouvert pour enchaîner les articles.
  nameInput.value?.focus()
}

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
  if (confirm(`Retirer ${label} de la liste ?`)) run(() => removeShoppingItems(checkedIds.value))
}
</script>

<template>
  <h1>Courses</h1>

  <p v-if="lines.length === 0" class="empty">Ta liste est vide. Ajoute un premier article ci-dessous.</p>

  <section v-for="group in groups" :key="group.id ?? ''" class="aisle">
    <h2>{{ group.name }}</h2>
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

  <button v-if="checkedIds.length > 0" type="button" class="button secondary clear" :disabled="busy" @click="removeChecked">
    Retirer les articles cochés ({{ checkedIds.length }})
  </button>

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
