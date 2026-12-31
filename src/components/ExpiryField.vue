<script setup lang="ts">
/** Date au format AAAA-MM-JJ, ou texte vide. */
const day = defineModel<string>({ required: true })
</script>

<template>
  <label class="field">
    Date sur l’emballage (facultatif)
    <!-- max : sans lui, le navigateur accepte une année à 5 ou 6 chiffres -->
    <input v-model="day" type="date" max="9999-12-31" />
  </label>
</template>
