export type ConversationAvatar = {
  kind: "class_group" | "parent" | "teacher"
  photoUrl: string | null
  seed: string
  displayName: string
  colorIndex?: number
  shortLabel?: string
}