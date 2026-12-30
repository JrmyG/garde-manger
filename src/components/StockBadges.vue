<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from '../composables/useStore'
import { expiryBadge, isLow, nextExpiry } from '../domain/stock'
import type { Product } from '../domain/types'

const props = defineProps<{ product: Product; hideExpiry?: boolean }>()
const { today } = useStore()

const expiry = computed(() => expiryBadge(nextExpiry(props.product), today.value))
</script>

<template>
  <span v-if="expiry && !hideExpiry" class="badge" :class="expiry.level">{{ expiry.label }}</span>
  <span v-if="product.lots.length === 0" class="badge">Épuisé</span>
  <span v-else-if="isLow(product)" class="badge">Presque épuisé</span>
</template>
