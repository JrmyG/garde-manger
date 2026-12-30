<script setup lang="ts">
import AppEmoji from '../components/AppEmoji.vue'
import { importLabels, useImport } from '../composables/useImport'
import type { ImportType } from '../domain/aiImport'
import { goBack, importPath, paths } from '../router'

const { reply } = useImport()
const choices: readonly ImportType[] = ['week', 'stock', 'receipt', 'shopping']
</script>

<template>
  <a class="back" :href="paths.shopping" @click.prevent="goBack(paths.shopping)">‹ Retour</a>
  <h1>Me faire aider par mon IA</h1>
  <p class="text intro">Avec ChatGPT, Claude, Gemini ou une autre. Que veux-tu faire ?</p>

  <div v-if="reply" class="warning-note recipe-notes">
    <p class="text">Une réponse attend ta vérification.</p>
    <a class="button secondary" :href="paths.importPreview">Reprendre</a>
  </div>

  <a v-for="type in choices" :key="type" class="card choice-card" :href="importPath(type)">
    <strong><AppEmoji :icon="importLabels[type].icon" />{{ importLabels[type].choice }}</strong>
    <span class="help">{{ importLabels[type].hint }}</span>
  </a>
</template>
