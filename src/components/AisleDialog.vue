<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import type { Aisle } from '../domain/types'

const { renameAisle, deleteAisle } = useStore()
const { error, busy, run } = useAction()

const dialog = useTemplateRef('dialog')
const aisle = ref<Aisle | null>(null)
const name = ref('')

function open(target: Aisle) {
  aisle.value = target
  name.value = target.name
  error.value = ''
  dialog.value?.showModal()
}
defineExpose({ open })

async function save() {
  const id = aisle.value?.id
  if (id !== undefined && (await run(() => renameAisle(id, name.value)))) dialog.value?.close()
}

async function remove() {
  const target = aisle.value
  if (!target || !confirm(`Supprimer « ${target.name} » ? Ses produits passeront en « Sans rayon ».`)) return
  if (await run(() => deleteAisle(target.id))) dialog.value?.close()
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="aisle-title">
    <form class="form" @submit.prevent="save">
      <h2 id="aisle-title">Modifier le rayon</h2>
      <label class="field">
        Nom
        <input v-model="name" autocomplete="off" autocapitalize="sentences" required />
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Enregistrer</button>
      <button type="button" class="button danger" :disabled="busy" @click="remove">Supprimer le rayon</button>
      <button type="button" class="button secondary" @click="dialog?.close()">Annuler</button>
    </form>
  </dialog>
</template>
