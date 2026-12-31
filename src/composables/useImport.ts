import { reactive, shallowRef } from 'vue'
import { isPrompt, parseReply, startingQuantity, type AiReply, type ImportType } from '../domain/aiImport'
import { UserError } from '../domain/errors'
import { toInput } from '../domain/quantity'
import type { Unit } from '../domain/types'
import { useStore } from './useStore'

/** Ligne de l'aperçu, avec les champs tels qu'ils sont saisis. */
export interface ImportDraft {
  id: number
  included: boolean
  open: boolean
  name: string
  quantity: string
  unit: Unit
  /** Contenu imprimé, avec son unité d'origine. */
  label: { quantity: number; unit: Unit } | null
  aisleId: string | null
  price: string
  expiresOn: string
}

export const importLabels: Record<ImportType, { icon: string; choice: string; hint: string; send: string; save: string }> = {
  week: {
    icon: '🍳',
    choice: 'Prévoir mes repas',
    hint: 'Une semaine de recettes et la liste de courses.',
    send: 'Envoie-le, puis échange avec ton IA jusqu’à ce que le planning te plaise.',
    save: 'Enregistrer la semaine',
  },
  stock: {
    icon: '📷',
    choice: 'Remplir mon placard en photo',
    hint: 'Placards, frigo ou congélateur.',
    send: 'Ajoute les photos de tes placards ou de ton frigo, puis envoie.',
    save: 'Mettre à jour mon placard',
  },
  receipt: {
    icon: '🧾',
    choice: 'Ranger avec le ticket',
    hint: 'Une photo du ticket de caisse suffit.',
    send: 'Ajoute la photo du ticket, puis envoie.',
    save: 'Ranger les achats',
  },
  shopping: {
    icon: '🛒',
    choice: 'Faire ma liste de courses',
    hint: 'Depuis une photo ou une liste écrite.',
    send: 'Ajoute une photo ou écris ce qu’il te faut, puis envoie.',
    save: 'Ajouter aux courses',
  },
}

// Hors de la fonction : la réponse et l'aperçu survivent à un appui sur Retour, jusqu'à l'enregistrement.
const reply = shallowRef<AiReply | null>(null)
const state = reactive({ text: '', drafts: [] as ImportDraft[], incomplete: [] as number[] })

export function useImport() {
  const { aisles, products } = useStore()

  /** Lit la réponse collée et prépare l'aperçu. Rien n'est encore enregistré. */
  function read() {
    if (isPrompt(state.text)) {
      throw new UserError('C’est le message pour ton IA, pas sa réponse. Envoie-le à ton IA, puis copie ce qu’elle répond.')
    }
    const result = parseReply(state.text, aisles.value)
    state.drafts = result.items.map((item, id) => {
      const { quantity, labelQuantity, unit } = startingQuantity(item, products.value)
      const missing = quantity === null && (result.type === 'stock' || result.type === 'receipt')
      return {
        id,
        included: true,
        open: missing,
        name: item.name,
        quantity: quantity === null ? '' : toInput(quantity),
        unit,
        label: labelQuantity === null ? null : { quantity: labelQuantity, unit },
        aisleId: item.aisleId,
        price: item.price === null ? '' : toInput(item.price),
        expiresOn: item.expiresOn ?? '',
      }
    })
    state.incomplete = state.drafts.filter(({ open }) => open).map(({ id }) => id)
    reply.value = result
  }

  function reset() {
    reply.value = null
    state.text = ''
    state.drafts = []
    state.incomplete = []
  }

  return { reply, state, read, reset }
}
