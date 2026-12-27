const DAY = 24 * 60 * 60 * 1000

/** Jour courant en heure locale. toISOString() donnerait le jour UTC, faux après minuit. */
export function toDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

// Une chaîne AAAA-MM-JJ est lue en UTC : pas de changement d'heure, tous les jours font 24 h.
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY)
}

const dayFormat = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDay(day: string): string {
  return dayFormat.format(new Date(day))
}
