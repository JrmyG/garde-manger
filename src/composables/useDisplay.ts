import { reactive, watch } from 'vue'

export const textSizes = ['normal', 'large', 'huge'] as const

export interface Display {
  text: (typeof textSizes)[number]
  contrast: 'normal' | 'high'
  emojis: 'on' | 'off'
}

// localStorage et non la base : lu avant le premier affichage, et propre à ce téléphone.
const STORAGE_KEY = 'garde-manger-display'

function load(): Display {
  let saved: Partial<Record<keyof Display, unknown>> = {}
  try {
    const content: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (typeof content === 'object' && content !== null) saved = content
  } catch {
    // Réglage illisible : l'affichage normal suffit.
  }
  return {
    text: textSizes.find((size) => size === saved.text) ?? 'normal',
    contrast: saved.contrast === 'high' ? 'high' : 'normal',
    emojis: saved.emojis === 'off' ? 'off' : 'on',
  }
}

const display = reactive(load())

// style.css réagit à ces attributs posés sur <html> : data-text, data-contrast, data-emojis.
watch(display, () => Object.assign(document.documentElement.dataset, display), { immediate: true })
watch(display, () => localStorage.setItem(STORAGE_KEY, JSON.stringify(display)))

export function useDisplay() {
  return display
}
