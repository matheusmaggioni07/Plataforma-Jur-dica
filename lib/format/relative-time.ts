/**
 * Tempo relativo curto em PT-BR. "agora", "há 2 min", "há 1 h", "há 3 d".
 */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime()
  const diff = Math.max(0, now.getTime() - then)
  const sec = Math.floor(diff / 1000)
  if (sec < 30) return "agora"
  if (sec < 60) return `há ${sec} s`
  const min = Math.floor(sec / 60)
  if (min < 60) return `há ${min} min`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `há ${hr} h`
  const day = Math.floor(hr / 24)
  if (day < 30) return `há ${day} d`
  const month = Math.floor(day / 30)
  if (month < 12) return `há ${month} mes${month > 1 ? "es" : ""}`
  const year = Math.floor(day / 365)
  return `há ${year} ano${year > 1 ? "s" : ""}`
}
