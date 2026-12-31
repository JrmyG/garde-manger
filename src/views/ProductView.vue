<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import BackLink from '../components/BackLink.vue'
import LotDialog from '../components/LotDialog.vue'
import MoreDetails from '../components/MoreDetails.vue'
import ProductForm from '../components/ProductForm.vue'
import StockBadges from '../components/StockBadges.vue'
import UseDialog from '../components/UseDialog.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import { formatDay } from '../domain/dates'
import { formatQuantity } from '../domain/quantity'
import { expiryBadge, sortLots, totalQuantity } from '../domain/stock'
import { goBack, paths } from '../router'

const props = defineProps<{ id: string | null }>()
const { products, today, deleteProduct } = useStore()
const { error, busy, run } = useAction()

const product = computed(() => products.value.find(({ id }) => id === props.id))
const lots = computed(() => sortLots(product.value?.lots ?? []))
const useDialog = useTemplateRef('useDialog')
const lotDialog = useTemplateRef('lotDialog')

async function remove() {
  const id = props.id
  if (id === null || !confirm(`Supprimer « ${product.value?.name} » de ton placard ?`)) return
  if (await run(() => deleteProduct(id))) goBack(paths.pantry)
}
</script>

<template>
  <BackLink :to="paths.pantry" label="Placard" />

  <p v-if="id !== null && !product" class="empty">Ce produit n’existe plus.</p>
  <template v-else-if="!product">
    <h1>Ajouter un produit</h1>
    <ProductForm @saved="goBack(paths.pantry)" />
  </template>
  <template v-else>
    <h1>{{ product.name }}</h1>

    <section class="card" aria-label="Ce qu’il en reste">
      <p class="help">Il t’en reste</p>
      <p class="total">
        {{ formatQuantity(totalQuantity(product.lots), product.unit) }}
        <!-- La date est déjà signalée dans la liste juste en dessous. -->
        <StockBadges :product="product" hide-expiry />
      </p>
      <ul v-if="lots.length > 0" class="list">
        <li v-for="lot in lots" :key="lot.id" class="ingredient-row">
          <span>{{ formatQuantity(lot.quantity, product.unit) }}</span>
          <span>
            {{ lot.expiresOn ? formatDay(lot.expiresOn) : 'Sans date' }}
            <span v-if="expiryBadge(lot.expiresOn, today)" class="badge" :class="expiryBadge(lot.expiresOn, today)?.level">
              {{ expiryBadge(lot.expiresOn, today)?.label }}
            </span>
          </span>
        </li>
      </ul>
    </section>

    <div class="form">
      <button v-if="lots.length > 0" type="button" class="button" @click="useDialog?.open()">J’en ai utilisé</button>
      <button type="button" class="button" :class="{ secondary: lots.length > 0 }" @click="lotDialog?.open()">J’en ai racheté</button>
    </div>
    <UseDialog ref="useDialog" :product="product" />
    <LotDialog ref="lotDialog" :product="product" />

    <MoreDetails name="product">
      <section v-if="lots.length > 0" class="card" aria-labelledby="fix-title">
        <h2 id="fix-title">Corriger une quantité ou une date</h2>
        <ul class="list">
          <li v-for="lot in lots" :key="lot.id" class="row">
            <span class="row-main">
              <span class="row-title">{{ formatQuantity(lot.quantity, product.unit) }}</span>
              <span class="row-details">{{ lot.expiresOn ? formatDay(lot.expiresOn) : 'Sans date' }}</span>
            </span>
            <button
              type="button"
              class="button secondary"
              :aria-label="`Corriger ${formatQuantity(lot.quantity, product.unit)}, ${lot.expiresOn ? formatDay(lot.expiresOn) : 'sans date'}`"
              @click="lotDialog?.open(lot)"
            >
              Corriger
            </button>
          </li>
        </ul>
      </section>
      <ProductForm :product="product" @saved="goBack(paths.pantry)" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="button" class="button danger" :disabled="busy" @click="remove">Supprimer ce produit</button>
    </MoreDetails>
  </template>
</template>
