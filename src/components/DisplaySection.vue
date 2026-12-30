<script setup lang="ts">
import { useDisplay, type Display } from '../composables/useDisplay'
import AppEmoji from './AppEmoji.vue'
import ChoiceChip from './ChoiceChip.vue'

const display = useDisplay()
const sizes: Record<Display['text'], string> = { normal: 'Normal', large: 'Grand', huge: 'Très grand' }
</script>

<template>
  <section class="card" aria-labelledby="display-title">
    <h2 id="display-title"><AppEmoji icon="👁️" />Affichage</h2>
    <div class="choice-group" role="group" aria-label="Taille du texte">
      <strong>Taille du texte</strong>
      <div class="chips">
        <ChoiceChip v-for="(label, size) in sizes" :key="size" :label="label" :pressed="display.text === size" @click="display.text = size" />
      </div>
    </div>
    <div class="choice-group" role="group" aria-label="Contraste">
      <strong>Contraste</strong>
      <div class="chips">
        <ChoiceChip label="Normal" :pressed="display.contrast === 'normal'" @click="display.contrast = 'normal'" />
        <ChoiceChip label="Renforcé" :pressed="display.contrast === 'high'" @click="display.contrast = 'high'" />
      </div>
    </div>
    <div class="choice-group" role="group" aria-label="Emojis">
      <strong>Emojis</strong>
      <div class="chips">
        <ChoiceChip label="Affichés" :pressed="display.emojis === 'on'" @click="display.emojis = 'on'" />
        <ChoiceChip label="Masqués" :pressed="display.emojis === 'off'" @click="display.emojis = 'off'" />
      </div>
    </div>
  </section>
</template>
