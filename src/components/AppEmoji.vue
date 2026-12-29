<script setup lang="ts">
/** Décoratif : ignoré par les lecteurs d'écran et masquable dans Réglages. Un mot l'accompagne toujours. */
defineProps<{ icon: string | null }>()
</script>

<template>
  <span v-if="icon" class="emoji" aria-hidden="true">{{ icon }}&nbsp;</span>
</template>
