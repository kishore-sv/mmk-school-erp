import { useCallback, useMemo, useRef } from "react"
import { Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"

import type { LinkedChild } from "../../types/portal"
import { useAuth } from "../../hooks/use-auth"
import { SafeAreaView } from "react-native-safe-area-context"

export function ChildSwitcher() {
  const { user, selectChild } = useAuth()
  const sheetRef = useRef<BottomSheetModal>(null)
  const children = user?.linkedChildren ?? []
  const snapPoints = useMemo(() => ["55%"], [])

  if (user?.role !== "parent" || children.length < 2) {
    return null
  }

  const selected = user.selectedStudent

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    []
  )

  async function onPick(child: LinkedChild) {
    sheetRef.current?.dismiss()
    if (child.studentId !== selected?.studentId) {
      await selectChild(child.studentId)
    }
  }

  return (
  <SafeAreaView edges={["top"]}>
    <Pressable
      accessibilityRole="button"
      onPress={() => sheetRef.current?.present()}
      className="mx-4 mb-2 mt-2 flex-row items-center justify-between rounded-xl border border-border bg-background px-3 py-3"
    >
      <View className="flex-1 pr-2">
        <Text className="text-xs text-muted-foreground">Viewing child</Text>
        <Text className="text-base font-medium text-foreground">{selected?.displayName ?? "Select a child"}</Text>
      </View>
      <Ionicons name="chevron-down" size={18} color="#737373" />
    </Pressable>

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
      <View className="border-b border-border px-4 pb-4">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-lg font-semibold text-foreground">Switch child</Text>
            <Text className="mt-1 text-sm text-muted-foreground">Select a child to view their dashboard</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => sheetRef.current?.dismiss()}
            className="h-9 w-9 items-center justify-center rounded-full bg-muted"
          >
            <Ionicons name="close" size={19} color="#737373" />
          </Pressable>
        </View>
      </View>

      <BottomSheetScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32 }}
      >
        {children.map((child) => {
          const active = child.studentId === selected?.studentId

          return (
            <Pressable
              key={child.studentId}
              onPress={() => void onPick(child)}
              className="mb-2 flex-row items-center rounded-xl border border-border bg-background px-3 py-3.5"
              style={active ? { borderColor: "#1447e6", borderWidth: 1.5 } : undefined}
            >
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-muted">
                <Ionicons name="person-outline" size={20} color="#737373" />
              </View>

              <View className="flex-1">
                <Text className="text-base font-medium text-foreground">{child.displayName}</Text>
                <Text className="mt-1 text-sm text-muted-foreground">
                  {[child.classLabel, child.sectionLabel].filter(Boolean).join(" · ") || "Class not set"}
                </Text>
              </View>

              {active ? <Ionicons name="checkmark-circle" size={22} color="#1447e6" /> : null}
            </Pressable>
          )
        })}
      </BottomSheetScrollView>
    </BottomSheetModal>
  </SafeAreaView>
  )
}