<script setup lang="ts">
import { useTemplateRef } from 'vue'
import AisleDialog from '../components/AisleDialog.vue'
import BackupSection from '../components/BackupSection.vue'
import { useStore } from '../composables/useStore'
import { version } from '../../package.json'

const { aisles } = useStore()
const aisleDialog = useTemplateRef('aisleDialog')
</script>

<template>
  <h1>Réglages</h1>

  <BackupSection />

  <section class="card" aria-labelledby="aisles-title">
    <h2 id="aisles-title">Rayons</h2>
    <ul class="list">
      <li v-for="aisle in aisles" :key="aisle.id" class="row aisle-row">
        <span class="row-main">{{ aisle.name }}</span>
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
