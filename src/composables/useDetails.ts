import { reactive } from 'vue'

// Retient les « Plus de détails » laissés ouverts : qui s'en sert souvent ne les rouvre pas à
// chaque fois. Propre à ce téléphone, comme les réglages d'affichage.
const STORAGE_KEY = 'garde-manger-details'

function load(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((name) => typeof name === 'string') : []
  } catch {
    return []
  }
}

const opened = reactive(new Set(load()))

export function useDetails() {
  function setOpen(name: string, open: boolean) {
    if (opened.has(name) === open) return
    if (open) opened.add(name)
    else opened.delete(name)
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...opened]))
  }
  return { isOpen: (name: string) => opened.has(name), setOpen }
}
