import { useState } from "react"
import { Modal, Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"

import type { PortalRole } from "../../types/portal"

const ROLES: { value: PortalRole; label: string }[] = [
  { value: "teacher", label: "Teacher" },
  { value: "student", label: "Student" },
  { value: "parent", label: "Parent" },
]

type RoleSelectProps = {
  value: PortalRole | null
  onChange: (role: PortalRole) => void
  error?: string
}

export function RoleSelect({ value, onChange, error }: RoleSelectProps) {
  const [open, setOpen] = useState(false)
  const label = ROLES.find((role) => role.value === value)?.label ?? "Select role"

  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-foreground">User Type</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        className="min-h-12 flex-row items-center justify-between rounded-xl border border-input bg-card px-3"
      >
        <Text className={`text-base ${value ? "text-foreground" : "text-muted-foreground"}`}>{label}</Text>
        <Ionicons name="chevron-down" size={18} color="#737373" />
      </Pressable>
      {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 justify-end bg-black/40" onPress={() => setOpen(false)}>
          <Pressable onPress={(event) => event.stopPropagation()} className="rounded-t-2xl bg-background px-4 pb-8 pt-4">
            {ROLES.map((role) => (
              <Pressable
                key={role.value}
                onPress={() => {
                  onChange(role.value)
                  setOpen(false)
                }}
                className="border-b border-border py-4"
              >
                <Text className="text-base text-foreground">{role.label}</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}