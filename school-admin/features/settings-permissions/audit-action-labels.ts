const ACTION_LABELS: Record<string, string> = {
  "school_admin.login": "Signed in",
  "school_admin.logout": "Signed out",
  "school_admin.password_changed": "Password changed",
  "school_admin.password_reset": "Password reset",
  "school_admin.session_revoked": "Session signed out",
  "school_admin.account.created": "Administrator created",
  "school_admin.account.updated": "Administrator updated",
  "school_admin.role.created": "Role created",
  "school_admin.role.updated": "Role updated",
}

export function labelAuditAction(action: string): string {
  const known = ACTION_LABELS[action]
  if (known) {
    return known
  }
  return action
    .split(".")
    .map((part) => part.replaceAll("_", " "))
    .join(" · ")
}

export function labelAuditEntityType(entityType: string): string {
  return entityType.replaceAll("_", " ")
}