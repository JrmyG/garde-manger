<script setup lang="ts">
import { useDetails } from '../composables/useDetails'

/** `name` : clé sous laquelle l'app retient si ce bloc est ouvert. */
withDefaults(defineProps<{ name: string; title?: string }>(), { title: 'Plus de détails' })
const { isOpen, setOpen } = useDetails()
</script>

<template>
  <details class="more" :open="isOpen(name)" @toggle="setOpen(name, ($event.target as HTMLDetailsElement).open)">
    <summary>{{ title }}</summary>
    <div class="form more-content"><slot /></div>
  </details>
</template>
