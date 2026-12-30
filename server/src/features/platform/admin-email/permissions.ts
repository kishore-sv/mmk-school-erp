export const EMAIL_PERMISSIONS = {
  view: "email.view",
  compose: "email.compose",
  send: "email.send",
  manageSenders: "email.manage_senders",
  viewHistory: "email.view_history",
} as const

export type EmailPermission = (typeof EMAIL_PERMISSIONS)[keyof typeof EMAIL_PERMISSIONS]

/** Placeholder until platform RBAC supports granular email permissions. */
export function assertEmailPermission(_adminId: string, _permission: EmailPermission): void {
  // no-op: all authenticated platform admins may use Email Centre for now
}