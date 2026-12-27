<script setup lang="ts">
import { computed, watchEffect, type Component } from 'vue'
import { useAppUpdate } from './composables/useAppUpdate'
import { paths, useRoute, type Route } from './router'
import PantryView from './views/PantryView.vue'
import SettingsView from './views/SettingsView.vue'
import ShoppingView from './views/ShoppingView.vue'

interface Tab {
  label: string
  icon: string
  view: Component
}

// Record<Route, Tab> : ajouter une route sans son onglet devient une erreur de compilation.
const tabs: Record<Route, Tab> = {
  shopping: { label: 'Courses', icon: '🛒', view: ShoppingView },
  pantry: { label: 'Garde-manger', icon: '🥫', view: PantryView },
  settings: { label: 'Réglages', icon: '⚙️', view: SettingsView },
}

const route = useRoute()
const { updateReady, applyUpdate } = useAppUpdate()
const current = computed(() => tabs[route.value])

watchEffect(() => {
  document.title = current.value.label
})
</script>

<template>
  <main class="screen">
    <h1>{{ current.label }}</h1>
    <component :is="current.view" />
  </main>

  <div v-if="updateReady" class="update" role="status">
    <span>Nouvelle version disponible</span>
    <button type="button" class="button" @click="applyUpdate">Recharger</button>
  </div>

  <nav class="tabs" aria-label="Navigation principale">
    <a
      v-for="(tab, name) in tabs"
      :key="name"
      class="tab"
      :href="paths[name]"
      :aria-current="route === name ? 'page' : undefined"
    >
      <span class="tab-icon" aria-hidden="true">{{ tab.icon }}</span>
      {{ tab.label }}
    </a>
  </nav>
</template>
