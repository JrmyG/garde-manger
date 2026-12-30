<script setup lang="ts">
import { computed, ref } from 'vue'
import AppEmoji from '../components/AppEmoji.vue'
import { useStore } from '../composables/useStore'
import { cookbook, cookbookTypes, findCookbookRecipe, type CookbookType } from '../domain/cookbook'
import { foodEmoji } from '../domain/emojis'
import { describeAvoid } from '../domain/profile'
import { findConflicts, isExcluded, safetyNotes } from '../domain/recipeSafety'
import { expiringSoon, householdServings, matchRecipes, scaleRecipe, type RecipeMatch } from '../domain/recipeStock'
import { goBack, paths, recipeEditPath, recipePath } from '../router'

/** `soon` : seulement les recettes qui utilisent un produit à finir vite. */
const props = defineProps<{ soon: boolean }>()
const { products, recipes, profile, today } = useStore()

const MAX_NAMES = 3
const type = ref<CookbookType | 'all' | 'mine'>('all')

const avoid = computed(() => profile.value?.avoid ?? null)
const hasStock = computed(() => products.value.some(({ lots }) => lots.length > 0))
const soonProducts = computed(() => expiringSoon(products.value, today.value))

const allowed = computed(() => cookbook.filter(({ ingredients }) => !isExcluded(ingredients, avoid.value)))
const hiddenCount = computed(() => cookbook.length - allowed.value.length)
const notes = computed(() => safetyNotes(avoid.value))

const matches = computed(() => {
  const servings = householdServings(profile.value?.household ?? null)
  // Les quantités du foyer comptent : quatre œufs suffisent pour deux, pas pour quatre.
  const fromCookbook = allowed.value
    .filter((recipe) => type.value === 'all' || recipe.type === type.value)
    .map((recipe) => scaleRecipe(recipe, servings ?? recipe.servings))
  const mine = type.value === 'all' || type.value === 'mine' ? recipes.value : []
  const all = matchRecipes([...mine, ...(type.value === 'mine' ? [] : fromCookbook)], products.value, today.value)
  return props.soon ? all.filter(({ uses }) => uses.length > 0) : all
})

interface Group {
  title: string
  icon: string
  matches: RecipeMatch[]
}
const groups = computed(() => {
  const list: Group[] = hasStock.value
    ? [
        { title: 'Avec ce que j’ai', icon: '✅', matches: matches.value.filter(({ missing }) => missing.length === 0) },
        {
          title: 'Il manque 1 ou 2 ingrédients',
          icon: '🛒',
          matches: matches.value.filter(({ missing }) => missing.length === 1 || missing.length === 2),
        },
        { title: 'Plus de courses à faire', icon: '📖', matches: matches.value.filter(({ missing }) => missing.length > 2) },
      ]
    : [
        { title: 'Mes recettes', icon: '📖', matches: matches.value.filter(({ recipe }) => !findCookbookRecipe(recipe.id)) },
        ...cookbookTypes.map(({ value, label, emoji }) => ({
          title: label,
          icon: emoji,
          matches: matches.value.filter(({ recipe }) => findCookbookRecipe(recipe.id)?.type === value),
        })),
      ]
  return list.filter((group) => group.matches.length > 0)
})

function describe({ recipe, missing, uses }: RecipeMatch): string {
  const minutes = findCookbookRecipe(recipe.id)?.minutes
  const conflicts = findConflicts(recipe.ingredients, avoid.value).filter(({ certain }) => certain)
  const names = (list: { name: string }[]) =>
    list.slice(0, MAX_NAMES).map(({ name }) => name).join(', ') + (list.length > MAX_NAMES ? '…' : '')
  return [
    minutes ? formatMinutes(minutes) : 'Ma recette',
    // Le carnet masque ces recettes, mais jamais celles de l'utilisateur : on les signale.
    conflicts.length > 0 ? `attention, tu évites : ${[...new Set(conflicts.map(({ avoided }) => avoided))].join(', ')}` : '',
    uses.length > 0 ? `à finir : ${names(uses)}` : '',
    hasStock.value && missing.length > 0 ? `il manque : ${names(missing)}` : '',
  ].filter(Boolean).join(' · ')
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const rest = minutes % 60
  return `${Math.floor(minutes / 60)} h${rest > 0 ? ` ${rest}` : ''}`
}
</script>

<template>
  <a class="back" :href="paths.meals" @click.prevent="goBack(paths.meals)">‹ Retour</a>
  <h1>{{ soon ? 'Que cuisiner avec ?' : 'Recettes' }}</h1>

  <p v-if="soon" class="text intro">
    <template v-if="soonProducts.length > 0">À finir vite : {{ soonProducts.map(({ name }) => name).join(', ') }}.</template>
    <template v-else>Rien à finir vite en ce moment.</template>
  </p>
  <p v-else-if="hasStock" class="help intro">Trié d’après ton placard. On suppose que tu as sel, huile et épices.</p>

  <label class="field">
    Type de recette
    <select v-model="type">
      <option value="all">Toutes</option>
      <option value="mine">Mes recettes</option>
      <option v-for="{ value, label } in cookbookTypes" :key="value" :value="value">{{ label }}</option>
    </select>
  </label>

  <div v-if="hiddenCount > 0 || notes.length > 0" class="warning-note recipe-notes">
    <p v-if="hiddenCount > 0" class="text">
      {{ hiddenCount }} {{ hiddenCount >= 2 ? 'recettes masquées' : 'recette masquée' }} selon ton profil : {{ describeAvoid(avoid) }}.
    </p>
    <p v-for="note in notes" :key="note" class="text">{{ note }}</p>
  </div>
  <p v-else-if="avoid === null" class="help recipe-notes">
    Une allergie ? <a :href="paths.profile">Indique-la dans ton profil</a> pour masquer les recettes concernées.
  </p>

  <p v-if="groups.length === 0" class="empty">
    {{ type === 'mine' ? 'Tu n’as pas encore ajouté de recette.' : 'Aucune recette ne correspond.' }}
  </p>
  <section v-for="group in groups" :key="group.title" class="aisle">
    <h2><AppEmoji :icon="group.icon" />{{ group.title }}</h2>
    <ul class="list">
      <li v-for="match in group.matches" :key="match.recipe.id" class="row">
        <a class="row-main row-link row-stack" :href="recipePath(match.recipe.id)">
          <span class="row-title"><AppEmoji :icon="foodEmoji(match.recipe.name, null)" />{{ match.recipe.name }}</span>
          <span class="row-details">{{ describe(match) }}</span>
        </a>
      </li>
    </ul>
  </section>

  <div class="actions">
    <a class="button secondary" :href="recipeEditPath(null)">Ajouter une recette</a>
  </div>
</template>
