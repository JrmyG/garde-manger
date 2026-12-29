<script setup lang="ts">
import { paths } from '../router'
import AppEmoji from './AppEmoji.vue'

defineProps<{ title: string }>()
</script>

<template>
  <header class="page-header">
    <h1>{{ title }}</h1>
    <a class="settings-link" :href="paths.settings"><AppEmoji icon="⚙️" />Réglages</a>
  </header>
</template>
