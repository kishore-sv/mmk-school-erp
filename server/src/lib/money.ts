/** Monetary amounts are stored and computed in integer paise (1 INR = 100 paise). */

export function rupeesToPaise(value: string | number): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Invalid amount.")
    }
    return Math.round(value * 100)
  }
  const trimmed = value.trim().replace(/,/g, "")
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error("Amount must be a valid rupee value with up to two decimal places.")
  }
  const [whole, frac = ""] = trimmed.split(".")
  const fracPadded = (frac + "00").slice(0, 2)
  return Number(whole) * 100 + Number(fracPadded)
}

export function paiseToRupees(paise: number): string {
  if (!Number.isInteger(paise)) {
    throw new Error("Paise must be an integer.")
  }
  const negative = paise < 0
  const absolute = Math.abs(paise)
  const rupees = Math.floor(absolute / 100)
  const remainder = absolute % 100
  const formatted = `${rupees}.${remainder.toString().padStart(2, "0")}`
  return negative ? `-${formatted}` : formatted
}

export function formatInr(paise: number): string {
  return `₹${paiseToRupees(paise)}`
}

export function sumPaise(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0)
}