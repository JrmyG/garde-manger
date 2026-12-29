<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useAppUpdate } from './composables/useAppUpdate'
import { useBackup } from './composables/useBackup'
import { useStore } from './composables/useStore'
import { paths, useRoute, type Route, type Tab } from './router'
import ImportView from './views/ImportView.vue'
import MealsView from './views/MealsView.vue'
import PantryView from './views/PantryView.vue'
import ProductView from './views/ProductView.vue'
import PutAwayView from './views/PutAwayView.vue'
import RecipeView from './views/RecipeView.vue'
import SettingsView from './views/SettingsView.vue'
import ShoppingView from './views/ShoppingView.vue'
import StocktakeView from './views/StocktakeView.vue'

// Record<Tab, ...> : ajouter un onglet sans son libellé devient une erreur de compilation.
const tabs: Record<Tab, { label: string; icon: string }> = {
  shopping: { label: 'Courses', icon: '🛒' },
  pantry: { label: 'Garde-manger', icon: '🥫' },
  meals: { label: 'Repas', icon: '🍳' },
  settings: { label: 'Réglages', icon: '⚙️' },
}

const route = useRoute()
const { status, start } = useStore()
const { updateReady, applyUpdate } = useAppUpdate()
const { reminder, postpone } = useBackup()
const screen = useTemplateRef('screen')

// Onglet allumé pour chaque écran.
const tabOf: Record<Route['name'], Tab> = {
  shopping: 'shopping',
  putAway: 'shopping',
  import: 'shopping',
  pantry: 'pantry',
  product: 'pantry',
  stocktake: 'pantry',
  meals: 'meals',
  recipe: 'meals',
  settings: 'settings',
}
const activeTab = computed(() => tabOf[route.value.name])

watch(activeTab, (tab) => (document.title = tabs[tab].label), { immediate: true })
watch(route, async () => {
  await nextTick()
  screen.value?.scrollTo(0, 0)
})

const reload = () => location.reload()
start()
</script>

<template>
  <main ref="screen" class="screen">
    <p v-if="status === 'loading'" class="empty">Chargement…</p>
    <div v-else-if="status !== 'ready'" class="empty" role="alert">
      <p v-if="status === 'outdated'">L’app a été mise à jour dans une autre fenêtre.</p>
      <p v-else>Impossible d’ouvrir tes données. Elles ne sont pas effacées.</p>
      <button type="button" class="button" @click="reload">Recharger</button>
    </div>
    <template v-else>
      <ShoppingView v-if="route.name === 'shopping'" />
      <PutAwayView v-else-if="route.name === 'putAway'" />
      <ImportView v-else-if="route.name === 'import'" />
      <PantryView v-else-if="route.name === 'pantry'" />
      <!-- key : une autre fiche repart d'un formulaire neuf -->
      <ProductView v-else-if="route.name === 'product'" :id="route.id" :key="route.id ?? ''" />
      <StocktakeView v-else-if="route.name === 'stocktake'" />
      <MealsView v-else-if="route.name === 'meals'" />
      <RecipeView v-else-if="route.name === 'recipe'" :id="route.id" :key="route.id" :meal-id="route.mealId" />
      <SettingsView v-else />
    </template>
  </main>

  <div v-if="updateReady" class="update" role="status">
    <span>Nouvelle version disponible</span>
    <button type="button" class="button" @click="applyUpdate">Recharger</button>
  </div>

  <!-- Un seul bandeau à la fois, et pas sur l'écran où l'on sauvegarde -->
  <div v-else-if="status === 'ready' && reminder && route.name !== 'settings'" class="update" role="status">
    <span>{{ reminder }}</span>
    <span class="update-actions">
      <button type="button" class="button secondary" @click="postpone">Plus tard</button>
      <a class="button" :href="paths.settings">Sauvegarder</a>
    </span>
  </div>

  <nav class="tabs" aria-label="Navigation principale">
    <a
      v-for="(tab, name) in tabs"
      :key="name"
      class="tab"
      :href="paths[name]"
      :aria-current="activeTab === name ? 'page' : undefined"
    >
      <span class="tab-icon" aria-hidden="true">{{ tab.icon }}</span>
      {{ tab.label }}
    </a>
  </nav>
</template>
