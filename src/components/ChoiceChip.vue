<script setup lang="ts">
defineProps<{ label: string; pressed: boolean; emoji?: string | undefined }>()
</script>

<template>
  <button type="button" class="chip" :aria-pressed="pressed">
    <span v-if="emoji" class="emoji" aria-hidden="true">{{ emoji }}</span> {{ label }}
  </button>
</template>
