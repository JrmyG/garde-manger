<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import AppEmoji from '../components/AppEmoji.vue'
import AisleDialog from '../components/AisleDialog.vue'
import DisplaySection from '../components/DisplaySection.vue'
import BackupSection from '../components/BackupSection.vue'
import { useStore } from '../composables/useStore'
import { describeAvoid, describeGoals, describeHousehold, describeShoppingDay, emptyProfile } from '../domain/profile'
import { aisleEmoji } from '../domain/emojis'
import { goBack, paths } from '../router'
import { version } from '../../package.json'

const { aisles, profile } = useStore()
const me = computed(() => profile.value ?? emptyProfile)
const aisleDialog = useTemplateRef('aisleDialog')
</script>

<template>
  <a class="back" :href="paths.today" @click.prevent="goBack(paths.today)">‹ Retour</a>
  <h1>Réglages</h1>

  <section class="card" aria-labelledby="profile-title">
    <h2 id="profile-title"><AppEmoji icon="👤" />Mon profil</h2>
    <ul class="notes">
      <li>Je cuisine pour : {{ describeHousehold(me.household) }}</li>
      <li>À éviter : {{ describeAvoid(me.avoid) }}</li>
      <li>Mes objectifs : {{ describeGoals(me.goals) }}</li>
      <li>Jour des courses : {{ describeShoppingDay(me.shoppingDay) }}</li>
    </ul>
    <a class="button secondary" :href="paths.profile">Modifier mon profil</a>
  </section>

  <DisplaySection />
  <BackupSection />

  <section class="card" aria-labelledby="aisles-title">
    <h2 id="aisles-title"><AppEmoji icon="🏪" />Rayons</h2>
    <ul class="list">
      <li v-for="aisle in aisles" :key="aisle.id" class="row aisle-row">
        <span class="row-main"><AppEmoji :icon="aisleEmoji(aisle.id)" />{{ aisle.name }}</span>
        <button type="button" class="button secondary" :aria-label="`Modifier : ${aisle.name}`" @click="aisleDialog?.open(aisle)">
          Modifier
        </button>
      </li>
    </ul>
    <p class="help">Pour ajouter un rayon, choisis «&nbsp;Nouveau rayon…&nbsp;» dans un produit ou un article.</p>
  </section>
  <AisleDialog ref="aisleDialog" />

  <p class="version">Version {{ version }}</p>
</template>
