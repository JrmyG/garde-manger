const DAY = 24 * 60 * 60 * 1000

/** Jour courant en heure locale. toISOString() donnerait le jour UTC, faux après minuit. */
export function toDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** Vrai pour un jour AAAA-MM-JJ qui existe : « 2027-02-30 » a la bonne forme, mais pas la bonne valeur. */
export function isDay(text: string): boolean {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(text) ? Date.parse(text) : NaN
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text
}

/** 0 = dimanche … 6 = samedi. */
export function weekdayOf(day: string): number {
  return new Date(day).getUTCDay()
}

export function addDays(day: string, count: number): string {
  // Ici toISOString() est juste : le jour a été lu en UTC.
  return new Date(Date.parse(day) + count * DAY).toISOString().slice(0, 10)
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

const weekdayFormat = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

/** « samedi 2 janvier » */
export function formatWeekday(day: string): string {
  return weekdayFormat.format(new Date(day))
}

export function formatDay(day: string): string {
  return dayFormat.format(new Date(day))
}
