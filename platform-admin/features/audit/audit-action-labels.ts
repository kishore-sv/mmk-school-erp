const ACTION_LABELS: Record<string, string> = {
  "platform_admin.login": "Signed in",
  "platform_admin.logout": "Signed out",
  "platform_admin.password_changed": "Password changed",
  "platform_admin.session_reuse_detected": "Session reuse detected",
  "school.created": "School created",
  "school.updated": "School updated",
  "school.suspend": "School suspended",
  "school.activate": "School activated",
  "school.archive": "School archived",
  "announcement.publish": "Announcement published",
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