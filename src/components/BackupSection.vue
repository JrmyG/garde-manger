<script setup lang="ts">
import { useAction } from '../composables/useAction'
import { useBackup } from '../composables/useBackup'
import { formatDay, toDay } from '../domain/dates'
import AppEmoji from './AppEmoji.vue'

const { lastBackup, canShare, share, download } = useBackup()
const { error, busy, run } = useAction()
</script>

<template>
  <section class="card" aria-labelledby="backup-title">
    <h2 id="backup-title"><AppEmoji icon="💾" />Sauvegarde</h2>
    <p class="text">
      {{ lastBackup ? `Dernière : ${formatDay(toDay(new Date(lastBackup)))}.` : 'Aucune sauvegarde pour l’instant.' }}
    </p>
    <button type="button" class="button" :disabled="busy" @click="run(canShare ? share : download)">Sauvegarder mes données</button>
    <p class="help">
      Tes données sont seulement sur ce téléphone.
      {{ canShare ? 'Choisis Drive dans la fenêtre qui s’ouvre' : 'Dépose ensuite le fichier téléchargé dans Drive' }} : l’app ne peut pas vérifier que la copie y est arrivée.
    </p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>
