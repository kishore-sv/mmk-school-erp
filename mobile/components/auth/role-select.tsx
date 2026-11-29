import { Platform, Text, View } from "react-native"
import { Picker } from "@react-native-picker/picker"

import type { PortalRole } from "../../types/portal"

const ROLES: { value: PortalRole; label: string }[] = [
  { value: "teacher", label: "Teacher" },
  { value: "student", label: "Student" },
  { value: "parent", label: "Parent" },
]

const PLACEHOLDER_VALUE = ""

type RoleSelectProps = {
  value: PortalRole | null
  onChange: (role: PortalRole) => void
  error?: string
}

export function RoleSelect({ value, onChange, error }: RoleSelectProps) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-foreground">User Type</Text>
      <View className="overflow-hidden rounded-xl border border-input bg-background">
        <Picker
          mode="dropdown"
          selectedValue={value ?? PLACEHOLDER_VALUE}
          onValueChange={(itemValue) => {
            if (itemValue === PLACEHOLDER_VALUE) return
            onChange(itemValue as PortalRole)
          }}
          dropdownIconColor="#737373"
          style={
            Platform.OS === "ios"
              ? { height: 48 }
              : { height: 48, color: "#0a0a0a" }
          }
        >
          <Picker.Item label="Select role" value={PLACEHOLDER_VALUE} color="#737373" />
          {ROLES.map((role) => (
            <Picker.Item key={role.value} label={role.label} value={role.value} color="#0a0a0a" />
          ))}
        </Picker>
      </View>
      {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
    </View>
  )
}