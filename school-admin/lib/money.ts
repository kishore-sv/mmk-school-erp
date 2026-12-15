export function formatInr(paise: number): string {
  const absolute = Math.abs(paise)
  const rupees = absolute / 100
  const formatted = rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return paise < 0 ? `-₹${formatted}` : `₹${formatted}`
}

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

export function feePaiseToRupeesInput(paise: unknown): string {
  if (paise === null || paise === undefined || paise === "") {
    return ""
  }
  const n = Number(paise)
  if (!Number.isFinite(n) || n < 0) {
    return ""
  }
  if (n === 0) {
    return "0"
  }
  return paiseToRupees(n)
}