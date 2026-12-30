<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useAppUpdate } from './composables/useAppUpdate'
import { useBackup } from './composables/useBackup'
import { useStore } from './composables/useStore'
import { paths, useRoute, type Route, type Tab } from './router'
import CookbookView from './views/CookbookView.vue'
import ImportView from './views/ImportView.vue'
import MealsView from './views/MealsView.vue'
import PantryView from './views/PantryView.vue'
import ProfileView from './views/ProfileView.vue'
import ProductView from './views/ProductView.vue'
import PutAwayView from './views/PutAwayView.vue'
import RecipeEditView from './views/RecipeEditView.vue'
import RecipeView from './views/RecipeView.vue'
import SettingsView from './views/SettingsView.vue'
import ShoppingView from './views/ShoppingView.vue'
import StocktakeView from './views/StocktakeView.vue'
import TodayView from './views/TodayView.vue'
import WelcomeView from './views/WelcomeView.vue'

// Record<Tab, ...> : ajouter un onglet sans son libellé devient une erreur de compilation.
const tabs: Record<Tab, { label: string; icon: string }> = {
  today: { label: 'Aujourd’hui', icon: '☀️' },
  shopping: { label: 'Courses', icon: '🛒' },
  meals: { label: 'Repas', icon: '🍳' },
  pantry: { label: 'Placard', icon: '🥫' },
}

const route = useRoute()
const { status, profile, start } = useStore()
const { updateReady, applyUpdate } = useAppUpdate()
const { reminder, postpone } = useBackup()
const screen = useTemplateRef('screen')

// Onglet allumé pour chaque écran. null : les réglages n'appartiennent à aucun onglet.
const tabOf: Record<Route['name'], Tab | null> = {
  today: 'today',
  shopping: 'shopping',
  putAway: 'shopping',
  import: 'shopping',
  importWeek: 'meals',
  pantry: 'pantry',
  product: 'pantry',
  stocktake: 'pantry',
  meals: 'meals',
  recipe: 'meals',
  recipeEdit: 'meals',
  cookbook: 'meals',
  cookbookSoon: 'meals',
  settings: null,
  profile: null,
  // Une fois les questions passées, leur adresse ramène à l'accueil.
  welcome: 'today',
}
// Aucun profil : premier lancement, ou première ouverture depuis l'ajout des questions.
const welcome = computed(() => status.value === 'ready' && profile.value === null)
const welcomeStep = computed(() => (route.value.name === 'welcome' ? route.value.step : 1))
const activeTab = computed(() => tabOf[route.value.name])

watch(
  [activeTab, welcome],
  () => {
    const tab = activeTab.value
    document.title = welcome.value ? 'Bienvenue' : tab ? tabs[tab].label : 'Réglages'
  },
  { immediate: true },
)
watch(route, async () => {
  await nextTick()
  screen.value?.scrollTo(0, 0)
  // Un lecteur d'écran annonce ainsi le nouvel écran, au lieu de rester sur le lien disparu.
  const title = screen.value?.querySelector('h1')
  title?.setAttribute('tabindex', '-1')
  title?.focus({ preventScroll: true })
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
    <WelcomeView v-else-if="welcome" :step="welcomeStep" />
    <template v-else>
      <TodayView v-if="route.name === 'today' || route.name === 'welcome'" />
      <ShoppingView v-else-if="route.name === 'shopping'" />
      <PutAwayView v-else-if="route.name === 'putAway'" />
      <ImportView v-else-if="route.name === 'import' || route.name === 'importWeek'" :week="route.name === 'importWeek'" />
      <PantryView v-else-if="route.name === 'pantry'" />
      <!-- key : une autre fiche repart d'un formulaire neuf -->
      <ProductView v-else-if="route.name === 'product'" :id="route.id" :key="route.id ?? ''" />
      <StocktakeView v-else-if="route.name === 'stocktake'" />
      <MealsView v-else-if="route.name === 'meals'" />
      <RecipeView v-else-if="route.name === 'recipe'" :id="route.id" :key="route.id" :meal-id="route.mealId" />
      <RecipeEditView v-else-if="route.name === 'recipeEdit'" :id="route.id" :key="route.id ?? ''" />
      <CookbookView
        v-else-if="route.name === 'cookbook' || route.name === 'cookbookSoon'"
        :key="route.name"
        :soon="route.name === 'cookbookSoon'"
      />
      <ProfileView v-else-if="route.name === 'profile'" />
      <SettingsView v-else />
    </template>
  </main>

  <div v-if="updateReady" class="update" role="status">
    <span>Nouvelle version disponible</span>
    <button type="button" class="button" @click="applyUpdate">Recharger</button>
  </div>

  <!-- Un seul bandeau à la fois, et pas sur l'écran où l'on sauvegarde -->
  <div v-else-if="status === 'ready' && !welcome && reminder && route.name !== 'settings'" class="update" role="status">
    <span>{{ reminder }}</span>
    <span class="update-actions">
      <button type="button" class="button secondary" @click="postpone">Plus tard</button>
      <a class="button" :href="paths.settings">Sauvegarder</a>
    </span>
  </div>

  <nav v-if="!welcome" class="tabs" aria-label="Navigation principale">
    <a
      v-for="(tab, name) in tabs"
      :key="name"
      class="tab"
      :href="paths[name]"
      :aria-current="activeTab === name ? 'page' : undefined"
    >
      <span class="tab-icon emoji" aria-hidden="true">{{ tab.icon }}</span>
      {{ tab.label }}
    </a>
  </nav>
</template>
