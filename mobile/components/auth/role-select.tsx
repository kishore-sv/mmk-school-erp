import { useCallback, useMemo, useRef } from "react"
import { Keyboard, Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"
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
  const insets = useSafeAreaInsets()
  const sheetRef = useRef<BottomSheetModal>(null)
  const snapPoints = useMemo(() => ["38%"], [])

  const selectedLabel = value ? (ROLES.find((role) => role.value === value)?.label ?? "Select role") : "Select role"

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    [],
  )

  function openSheet() {
    Keyboard.dismiss()
    sheetRef.current?.present()
  }

  function pick(role: PortalRole) {
    onChange(role)
    sheetRef.current?.dismiss()
  }

  return (
    <>
      <View className="gap-1.5">
        <Text className="text-sm font-medium text-foreground">User Type</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="User type"
          accessibilityHint="Opens a list of roles"
          onPress={openSheet}
          className="min-h-12 flex-row items-center justify-between rounded-xl border border-input bg-background px-3"
        >
          <Text className={`flex-1 text-base ${value ? "text-foreground" : "text-muted-foreground"}`}>
            {selectedLabel}
          </Text>
          <Ionicons name="chevron-down" size={18} color="#737373" />
        </Pressable>
        {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
      </View>

      <BottomSheetModal
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: "#ffffff" }}
        handleIndicatorStyle={{ backgroundColor: "rgba(115, 115, 115, 0.4)" }}
      >
        <BottomSheetView style={{ paddingBottom: insets.bottom + 16 }}>
          <View className="border-b border-border px-4 pb-3">
            <Text className="text-lg font-semibold text-foreground">User type</Text>
            <Text className="mt-0.5 text-sm text-muted-foreground">Choose how you sign in to this school</Text>
          </View>
          {ROLES.map((role) => {
            const selected = value === role.value
            return (
              <Pressable
                key={role.value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => pick(role.value)}
                className="flex-row items-center justify-between border-b border-border px-4 py-4"
              >
                <Text className="text-base text-foreground">{role.label}</Text>
                {selected ? <Ionicons name="checkmark" size={22} color="#2463EB" /> : null}
              </Pressable>
            )
          })}
        </BottomSheetView>
      </BottomSheetModal>
    </>
  )
}