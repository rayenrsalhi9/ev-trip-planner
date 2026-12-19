export function formatKm(km: number): string {
  return `${Math.round(km)} km`
}

export function formatPercent(soc: number): string {
  return `${Math.round(soc)} %`
}

export function formatMinutes(minutes: number): string {
  const total = Math.round(minutes)
  if (total < 60) return `${total} min`
  const hours = Math.floor(total / 60)
  const mins = total % 60
  return mins === 0 ? `${hours} h` : `${hours} h ${String(mins).padStart(2, '0')}`
}
