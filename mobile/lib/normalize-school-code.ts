/** Matches server `resolveSchoolByCode` school-code rules. */
const SCHOOL_CODE_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

export function normalizeSchoolCodeInput(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[.\s]+$/g, "")
    .replace(/^\s+|\s+/g, "")
}

export function isValidSchoolCodeFormat(code: string): boolean {
  return SCHOOL_CODE_PATTERN.test(code)
}