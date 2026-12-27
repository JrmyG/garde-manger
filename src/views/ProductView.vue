<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import LotDialog from '../components/LotDialog.vue'
import QuantityField from '../components/QuantityField.vue'
import StockBadges from '../components/StockBadges.vue'
import { useAction } from '../composables/useAction'
import { useStore } from '../composables/useStore'
import type { ProductDetails } from '../data/repository'
import { suggestAisle } from '../domain/aisles'
import { formatDay } from '../domain/dates'
import { UserError } from '../domain/errors'
import { convertQuantity, formatQuantity, parseQuantity, toInput, unitLabels } from '../domain/quantity'
import { consume, expiryBadge, sortLots, totalQuantity } from '../domain/stock'
import { units, type Unit } from '../domain/types'
import { goBack, paths } from '../router'

const props = defineProps<{ id: string | null }>()

const NEW_AISLE = 'new'
const { products, aisles, today, saveProduct, changeLots, deleteProduct } = useStore()
const { error, busy, run } = useAction()
const { error: stockError, busy: stockBusy, run: runStock } = useAction()

const product = computed(() => products.value.find(({ id }) => id === props.id))
const lotDialog = useTemplateRef('lotDialog')

// Copie de travail : rien ne change en base avant « Enregistrer ».
const form = reactive({
  name: product.value?.name ?? '',
  unit: product.value?.unit ?? ('piece' as Unit),
  aisleId: product.value?.aisleId ?? '',
  newAisle: '',
  lowThreshold: toInput(product.value?.lowThreshold ?? 0),
  quantity: '1',
  expiresOn: '',
})

// Le rayon est proposé pendant la saisie du nom, jusqu'à ce que l'utilisateur choisisse.
const aisleChosen = ref(props.id !== null)
watch(
  () => form.name,
  (name) => {
    if (!aisleChosen.value) form.aisleId = suggestAisle(name, aisles.value) ?? ''
  },
)

// Fiche existante : le seuil suit l'unité, comme les lots à l'enregistrement.
// À la création, on ne touche pas au nombre : il vient d'être tapé pour la nouvelle unité.
watch(
  () => form.unit,
  (unit, previous) => {
    const threshold = parseQuantity(form.lowThreshold)
    if (props.id === null || threshold === null) return
    form.lowThreshold = toInput(convertQuantity(threshold, previous, unit) ?? threshold)
  },
)

function readQuantity(input: string, label: string): number {
  const value = parseQuantity(input)
  if (value === null) throw new UserError(`${label} : indique un nombre, par exemple 1,5.`)
  return value
}

function readAisle(): ProductDetails['aisle'] {
  if (form.aisleId === NEW_AISLE) return { newName: form.newAisle }
  return form.aisleId === '' ? null : { id: form.aisleId }
}

async function save() {
  const stock = product.value && product.value.lots.length > 0 ? product.value : null
  if (stock && convertQuantity(1, stock.unit, form.unit) === null) {
    const total = totalQuantity(stock.lots)
    const message = `Pas de conversion possible : ${formatQuantity(total, stock.unit)} deviendra ${formatQuantity(total, form.unit)}. Continuer ?`
    if (!confirm(message)) return
  }

  const saved = await run(async () => {
    const details = {
      name: form.name,
      unit: form.unit,
      aisle: readAisle(),
      lowThreshold: readQuantity(form.lowThreshold, 'Seuil'),
    }
    const quantity = props.id === null ? readQuantity(form.quantity, 'Quantité') : 0
    const firstLot = quantity > 0 ? { quantity, expiresOn: form.expiresOn || null } : null
    await saveProduct(props.id, details, firstLot)
  })
  if (saved) goBack(paths.pantry)
}

async function remove() {
  const id = props.id
  if (id === null || !confirm(`Supprimer « ${product.value?.name} » et tous ses lots ?`)) return
  if (await run(() => deleteProduct(id))) goBack(paths.pantry)
}

const consumed = ref(product.value?.unit === 'piece' ? '1' : '')
const consumedUnit = ref(product.value?.unit ?? ('piece' as Unit))
async function takeSome() {
  const current = product.value
  if (!current) return
  const done = await runStock(async () => {
    const typed = readQuantity(consumed.value, 'Quantité')
    const quantity = convertQuantity(typed, consumedUnit.value, current.unit)
    if (quantity === null) throw new UserError('Cette unité ne convient pas au produit.')
    await changeLots(current.id, (lots) => consume(lots, quantity))
  })
  if (done && current.unit !== 'piece') consumed.value = ''
}
</script>

<template>
  <a class="back" :href="paths.pantry" @click.prevent="goBack(paths.pantry)">‹ Garde-manger</a>

  <p v-if="id !== null && !product" class="empty">Ce produit n’existe plus.</p>
  <template v-else>
    <h1>{{ product?.name ?? 'Nouveau produit' }}</h1>

    <section v-if="product" class="card" aria-labelledby="stock-title">
      <h2 id="stock-title">Stock</h2>
      <p class="total">
        {{ formatQuantity(totalQuantity(product.lots), product.unit) }}
        <StockBadges :product="product" />
      </p>

      <ul v-if="product.lots.length > 0" class="list">
        <li v-for="lot in sortLots(product.lots)" :key="lot.id" class="row">
          <span class="row-main">
            <span class="row-title">{{ formatQuantity(lot.quantity, product.unit) }}</span>
            <span class="row-details">
              {{ lot.expiresOn ? `Périme le ${formatDay(lot.expiresOn)}` : 'Sans date' }}
              <span v-if="expiryBadge(lot.expiresOn, today)" class="badge" :class="expiryBadge(lot.expiresOn, today)?.level">
                {{ expiryBadge(lot.expiresOn, today)?.label }}
              </span>
            </span>
          </span>
          <button
            type="button"
            class="button secondary"
            :aria-label="`Modifier le lot de ${formatQuantity(lot.quantity, product.unit)}`"
            @click="lotDialog?.open(lot)"
          >
            Modifier
          </button>
        </li>
      </ul>

      <form v-if="product.lots.length > 0" class="inline-form" @submit.prevent="takeSome">
        <QuantityField
          v-model:quantity="consumed"
          v-model:unit="consumedUnit"
          label="Consommer"
          :product-unit="product.unit"
        />
        <button class="button" :disabled="stockBusy">Retirer</button>
      </form>
      <p v-if="stockError" class="error" role="alert">{{ stockError }}</p>

      <button type="button" class="button secondary" @click="lotDialog?.open()">Ajouter un lot</button>
      <LotDialog ref="lotDialog" :product="product" />
    </section>

    <form class="card form" @submit.prevent="save">
      <h2 v-if="product">Fiche</h2>
      <label class="field">
        Nom
        <input v-model="form.name" autocomplete="off" autocapitalize="sentences" required />
      </label>
      <label class="field">
        Unité
        <select v-model="form.unit">
          <option v-for="unit in units" :key="unit" :value="unit">{{ unitLabels[unit] }}</option>
        </select>
      </label>
      <template v-if="id === null">
        <label class="field">
          Quantité en stock ({{ unitLabels[form.unit] }})
          <input v-model="form.quantity" inputmode="decimal" autocomplete="off" required />
        </label>
        <label class="field">
          Date de péremption (facultative)
          <input v-model="form.expiresOn" type="date" />
        </label>
      </template>
      <label class="field">
        Rayon
        <select v-model="form.aisleId" @change="aisleChosen = true">
          <option value="">Sans rayon</option>
          <option v-for="aisle in aisles" :key="aisle.id" :value="aisle.id">{{ aisle.name }}</option>
          <option :value="NEW_AISLE">Nouveau rayon…</option>
        </select>
      </label>
      <label v-if="form.aisleId === NEW_AISLE" class="field">
        Nom du nouveau rayon
        <input v-model="form.newAisle" autocomplete="off" autocapitalize="sentences" required />
      </label>
      <label class="field">
        Presque épuisé à partir de ({{ unitLabels[form.unit] }})
        <input v-model="form.lowThreshold" inputmode="decimal" autocomplete="off" required aria-describedby="threshold-help" />
      </label>
      <p id="threshold-help" class="help">0 : le produit est signalé seulement quand il n’y en a plus.</p>

      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button" :disabled="busy">Enregistrer</button>
      <button v-if="product" type="button" class="button danger" :disabled="busy" @click="remove">Supprimer le produit</button>
    </form>
  </template>
</template>
