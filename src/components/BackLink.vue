<script setup lang="ts">
import { goBack } from '../router'

/** `to` : écran ouvert si l'app a démarré ici, sans rien avant dans l'historique. */
withDefaults(defineProps<{ to: string; label?: string }>(), { label: 'Retour' })
</script>

<template>
  <a class="back" :href="to" @click.prevent="goBack(to)">‹ {{ label }}</a>
</template>
