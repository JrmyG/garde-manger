<script setup lang="ts">
import { computed } from 'vue'
import AppEmoji from '../components/AppEmoji.vue'
import PageHeader from '../components/PageHeader.vue'
import StockBadges from '../components/StockBadges.vue'
import { useStore } from '../composables/useStore'
import { formatWeekday } from '../domain/dates'
import { foodEmoji } from '../domain/emojis'
import { momentLabels } from '../domain/meals'
import { cookbook } from '../domain/cookbook'
import { isExcluded } from '../domain/recipeSafety'
import { matchRecipes } from '../domain/recipeStock'
import { suggestRestock, toLines } from '../domain/shopping'
import { isShoppingDay, needsPlanning, notesForTomorrow, pickMeals, shoppingTitle, watchExpiry } from '../domain/today'
import { importPath, paths, productPath, recipePath } from '../router'

const MAX_PRODUCTS = 4
const { products, shoppingItems, recipes, meals, profile, today } = useStore()

const isNew = computed(
  () => products.value.length + shoppingItems.value.length + recipes.value.length + meals.value.length === 0,
)

// L'heure est relue à chaque rechargement des données, donc au retour sur l'app.
const picked = computed(() => pickMeals(meals.value, today.value, new Date().getHours()))
const tomorrow = computed(() => notesForTomorrow(meals.value, today.value))
const planning = computed(() => needsPlanning(meals.value, today.value))
const expiry = computed(() => {
  const { soon, expired } = watchExpiry(products.value, today.value)
  return [
    { title: 'À manger vite', icon: '⏰', products: soon, cook: canCookSoon.value },
    { title: 'Date dépassée', icon: '⚠️', products: expired, cook: false },
  ].filter((group) => group.products.length > 0)
})

const canCookSoon = computed(() =>
  matchRecipes([...recipes.value, ...cookbook], products.value, today.value).some(
    ({ recipe, uses }) => uses.length > 0 && !isExcluded(recipe.ingredients, profile.value?.avoid ?? null),
  ),
)

const shoppingDay = computed(() => profile.value?.shoppingDay ?? null)
const toBuy = computed(() => shoppingItems.value.filter(({ checked }) => !checked).length)
const toPutAway = computed(() => shoppingItems.value.length - toBuy.value)
const restock = computed(() => suggestRestock(products.value, toLines(shoppingItems.value, products.value)))
const shoppingText = computed(() => {
  if (toBuy.value > 0) return `${toBuy.value} ${toBuy.value >= 2 ? 'articles' : 'article'} sur ta liste`
  return toPutAway.value > 0 ? 'Tout est coché' : 'Ta liste est vide'
})

type Card = 'shopping' | 'meal' | 'expiry' | 'plan'
// La première carte porte la seule action en vert plein : une chose à faire à la fois.
const main = computed<Card | null>(() => {
  if (isShoppingDay(shoppingDay.value, today.value) && shoppingItems.value.length > 0) return 'shopping'
  const meal = picked.value.next
  return meal?.recipeId && !meal.cooked ? 'meal' : null
})
const cards = computed(() => {
  const shown: Card[] = []
  if (picked.value.next || tomorrow.value.length > 0) shown.push('meal')
  if (expiry.value.length > 0) shown.push('expiry')
  shown.push('shopping')
  if (planning.value) shown.push('plan')
  // Tri stable : seule la carte principale remonte.
  return shown.sort((a, b) => Number(b === main.value) - Number(a === main.value))
})
const listNames = (list: { name: string }[]) =>
  list.slice(0, 3).map(({ name }) => name).join(', ') + (list.length > 3 ? '…' : '')
</script>

<template>
  <PageHeader title="Aujourd’hui" />

  <template v-if="isNew">
    <p class="text intro">Par quoi veux-tu commencer ?</p>
    <section class="card main-card">
      <h2><AppEmoji icon="🛒" />Faire ma liste de courses</h2>
      <p class="text">Écris ce qu’il te faut, coche en magasin.</p>
      <a class="button" :href="paths.shopping">Commencer ma liste</a>
    </section>
    <section class="card">
      <h2><AppEmoji icon="🥫" />Noter ce que j’ai déjà</h2>
      <p class="text">Pour savoir quoi manger en premier.</p>
      <a class="button secondary" :href="paths.pantry">Remplir mon placard</a>
    </section>
    <section class="card">
      <h2><AppEmoji icon="🍳" />Prévoir mes repas</h2>
      <p class="text">Choisis dans le carnet de recettes, avec ou sans IA.</p>
      <a class="button secondary" :href="paths.cookbook">Voir les recettes</a>
    </section>
  </template>

  <template v-else>
    <p class="help date">{{ formatWeekday(today) }}</p>
    <section v-for="card in cards" :key="card" class="card" :class="{ 'main-card': card === main }">
      <template v-if="card === 'meal'">
        <template v-if="picked.next">
          <h2>
            <span class="kicker"><AppEmoji :icon="picked.next.moment === 'lunch' ? '☀️' : '🌙'" />Ce {{ momentLabels[picked.next.moment].toLowerCase() }}</span>
            {{ picked.next.title }}
          </h2>
          <p v-if="picked.next.note" class="text">{{ picked.next.note }}</p>
          <p v-if="picked.next.cooked" class="text"><span class="badge">Cuisiné</span></p>
          <a
            v-if="picked.next.recipeId"
            class="button"
            :class="{ secondary: main !== 'meal' }"
            :href="recipePath(picked.next.recipeId, picked.next.id)"
          >
            Voir la recette
          </a>
          <p v-if="picked.later" class="text">Ce soir : <strong>{{ picked.later.title }}</strong></p>
        </template>
        <h2 v-else><AppEmoji icon="🌙" />À prévoir</h2>
        <p v-for="meal in tomorrow" :key="meal.id" class="text">
          Pour demain {{ momentLabels[meal.moment].toLowerCase() }}, <strong>{{ meal.title }}</strong> : {{ meal.note }}
        </p>
      </template>

      <template v-else-if="card === 'expiry'">
        <div v-for="group in expiry" :key="group.title">
          <h2><AppEmoji :icon="group.icon" />{{ group.title }}</h2>
          <ul class="list">
            <li v-for="product in group.products.slice(0, MAX_PRODUCTS)" :key="product.id" class="row">
              <a class="row-main row-link" :href="productPath(product.id)">
                <span><AppEmoji :icon="foodEmoji(product.name, product.aisleId)" />{{ product.name }}</span>
                <StockBadges :product="product" />
              </a>
            </li>
          </ul>
          <a v-if="group.products.length > MAX_PRODUCTS" class="more-link" :href="paths.pantry">
            Voir les {{ group.products.length - MAX_PRODUCTS }} autres
          </a>
          <a v-if="group.cook" class="button secondary spaced" :href="paths.cookbookSoon">Que cuisiner avec ?</a>
        </div>
      </template>

      <template v-else-if="card === 'shopping'">
        <h2><AppEmoji icon="🛒" />{{ shoppingTitle(shoppingDay, today) }}</h2>
        <p class="text">{{ shoppingText }}</p>
        <p v-if="restock.length > 0" class="text">À racheter ? {{ listNames(restock) }}</p>
        <a v-if="toBuy === 0 && toPutAway > 0" class="button" :class="{ secondary: main !== 'shopping' }" :href="paths.putAway">
          Ranger mes courses
        </a>
        <a v-else class="button" :class="{ secondary: main !== 'shopping' }" :href="paths.shopping">Ouvrir ma liste</a>
      </template>

      <template v-else>
        <h2><AppEmoji icon="🍳" />Prochains repas</h2>
        <p class="text">Rien de prévu à partir de demain.</p>
        <a class="button secondary" :href="paths.cookbook">Voir les recettes</a>
        <a class="button secondary" :href="importPath('week')">Demander à mon IA</a>
      </template>
    </section>
  </template>
</template>
