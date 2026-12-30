<script setup lang="ts">
import { ref, shallowRef, useTemplateRef } from 'vue'
import { useAction } from '../composables/useAction'
import { useBackup } from '../composables/useBackup'
import { useStore } from '../composables/useStore'
import { parseBackup, type AppData, type Backup } from '../domain/backup'
import { formatDay, toDay } from '../domain/dates'
import { UserError } from '../domain/errors'

const { products, shoppingItems, aisles, recipes, meals, profile, replaceAll } = useStore()
const { canShare, download, markSaved } = useBackup()
const { error, busy, run } = useAction()

const dialog = useTemplateRef('dialog')
const fileInput = useTemplateRef('fileInput')
const backup = shallowRef<Backup | null>(null)
const message = ref('')

const dayOf = (date: string) => formatDay(toDay(new Date(date)))
const count = (value: number, word: string) => `${value} ${word}${value >= 2 ? 's' : ''}`
const summary = (data: AppData) =>
  [
    count(data.products.length, 'produit'),
    count(data.shoppingItems.length, 'article') + ' de courses',
    count(data.aisles.length, 'rayon'),
    count(data.recipes.length, 'recette'),
    `${data.meals.length} repas`,
  ].join(', ')

function save(action: () => Promise<void>) {
  message.value = ''
  return run(action)
}

async function choose(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  message.value = ''
  const valid = await run(async () => {
    let text: string
    try {
      text = await file.text()
    } catch {
      // Fichier choisi dans Drive sans réseau, ou supprimé entre-temps.
      throw new UserError('Impossible de lire ce fichier. S’il est dans Drive, vérifie ta connexion, puis choisis-le de nouveau.')
    }
    backup.value = parseBackup(text)
  })
  // Vidé pour pouvoir choisir de nouveau le même fichier.
  input.value = ''
  if (valid) dialog.value?.showModal()
}

async function replace() {
  const data = backup.value
  if (!data || !(await run(() => replaceAll(data)))) return
  // Les données actuelles sont désormais celles de ce fichier : sa date fait foi pour le rappel.
  markSaved(data.exportedAt)
  dialog.value?.close()
  message.value = `Données du ${dayOf(data.exportedAt)} récupérées.`
}
</script>

<template>
  <section class="card" aria-labelledby="files-title">
    <h2 id="files-title">Fichier de sauvegarde</h2>
    <button v-if="canShare" type="button" class="button secondary" :disabled="busy" @click="save(download)">Télécharger le fichier</button>
    <button type="button" class="button secondary" :disabled="busy" @click="fileInput?.click()">Récupérer une sauvegarde…</button>
    <input ref="fileInput" type="file" accept=".txt,.json,text/plain,application/json" aria-label="Fichier de sauvegarde" hidden @change="choose" />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="text" role="status">{{ message }}</p>
  </section>

  <dialog ref="dialog" aria-labelledby="import-title">
    <div v-if="backup" class="form">
      <h2 id="import-title">Remplacer tes données ?</h2>
      <p class="text"><strong>Sauvegarde du {{ dayOf(backup.exportedAt) }}</strong><br />{{ summary(backup) }}</p>
      <p class="text">
        <strong>Seront effacés de ce téléphone</strong><br />{{ summary({ products, shoppingItems, aisles, recipes, meals, profile }) }}
        <template v-if="backup.profile"><br />Ton profil sera aussi remplacé, avec tes aliments à éviter.</template>
      </p>
      <button type="button" class="button secondary" :disabled="busy" @click="save(download)">Télécharger d’abord mes données actuelles</button>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="button" class="button danger" :disabled="busy" @click="replace">Remplacer mes données</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </div>
  </dialog>
</template>
