export function formatDurationSeconds(totalSeconds: number): string {
  if (totalSeconds < 60) {
    return `${totalSeconds} seconds`
  }
  const minutes = Math.floor(totalSeconds / 60)
  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? "" : "s"}`
  }
  const hours = Math.floor(minutes / 60)
  const remainderMinutes = minutes % 60
  if (hours < 24) {
    return remainderMinutes > 0 ? `${hours} h ${remainderMinutes} m` : `${hours} hour${hours === 1 ? "" : "s"}`
  }
  const days = Math.floor(hours / 24)
  const remainderHours = hours % 24
  return remainderHours > 0 ? `${days} d ${remainderHours} h` : `${days} day${days === 1 ? "" : "s"}`
}