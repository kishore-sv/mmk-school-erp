export function formatInr(paise: number): string {
  const absolute = Math.abs(paise)
  const rupees = absolute / 100
  const formatted = rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return paise < 0 ? `-₹${formatted}` : `₹${formatted}`
}