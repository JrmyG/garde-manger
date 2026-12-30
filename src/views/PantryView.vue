<script setup lang="ts">
import { computed, ref } from 'vue'
import AppEmoji from '../components/AppEmoji.vue'
import MoreDetails from '../components/MoreDetails.vue'
import PageHeader from '../components/PageHeader.vue'
import StockBadges from '../components/StockBadges.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { foodEmoji } from '../domain/emojis'
import { formatQuantity } from '../domain/quantity'
import { consume, matchesSearch, sortProducts, totalQuantity } from '../domain/stock'
import { importPath, paths, productPath } from '../router'

const { products, changeLots } = useStore()
const { error, run } = useAction()

const search = ref('')
const visible = computed(() =>
  sortProducts(products.value).filter((product) => matchesSearch(product, search.value)),
)

const takeOne = (id: string) => run(() => changeLots(id, (lots) => consume(lots, 1)))
</script>

<template>
  <PageHeader title="Placard" />

  <p v-if="products.length === 0" class="empty">
    Rien pour l’instant. Commence par un produit que tu rachètes souvent.
  </p>
  <template v-else>
    <input v-model="search" type="search" class="search" placeholder="Rechercher" aria-label="Rechercher un produit" />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="visible.length === 0" class="empty">Aucun produit ne correspond.</p>
    <ul class="list">
      <li v-for="product in visible" :key="product.id" class="row">
        <a class="row-main" :href="productPath(product.id)">
          <span class="row-title"><AppEmoji :icon="foodEmoji(product.name, product.aisleId)" />{{ product.name }}</span>
          <span class="row-details">
            {{ formatQuantity(totalQuantity(product.lots), product.unit) }}
            <StockBadges :product="product" />
          </span>
        </a>
        <button
          v-if="product.unit === 'piece' && totalQuantity(product.lots) >= 1"
          type="button"
          class="button secondary square"
          :aria-label="`Consommer 1 pièce : ${product.name}`"
          @click="takeOne(product.id)"
        >
          −
        </button>
      </li>
    </ul>
  </template>

  <MoreDetails name="pantry" title="Autres façons de le mettre à jour">
    <a v-if="products.length > 0" class="button secondary" :href="paths.stocktake">Corriger toutes les quantités</a>
    <a class="button secondary" :href="importPath('stock')">Prendre des photos pour mon IA</a>
  </MoreDetails>
  <div class="actions">
    <a class="button" :href="productPath(null)">Ajouter un produit</a>
  </div>
</template>
