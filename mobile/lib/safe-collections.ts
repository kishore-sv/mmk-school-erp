/** Coerce API list fields that may be null/omitted into stable arrays for UI code. */
export function asArray<T>(value: T[] | null | undefined): T[] {
  return Array.isArray(value) ? value : []
}