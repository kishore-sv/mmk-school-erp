import { Modal, Pressable, ScrollView, Text, View } from "react-native"
import { useState } from "react"
import { Ionicons } from "@expo/vector-icons"

import type { LinkedChild } from "../../types/portal"
import { useAuth } from "../../hooks/use-auth"
import { SafeAreaView } from "react-native-safe-area-context"

export function ChildSwitcher() {
  const { user, selectChild } = useAuth()
  const [open, setOpen] = useState(false)
  const children = user?.linkedChildren ?? []
  if (user?.role !== "parent" || children.length < 2) {
    return null
  }

  const selected = user.selectedStudent

  async function onPick(child: LinkedChild) {
    setOpen(false)
    if (child.studentId !== selected?.studentId) {
      await selectChild(child.studentId)
    }
  }

  return (
    <SafeAreaView>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        className="mx-4 mb-2 mt-2 flex-row items-center justify-between rounded-xl border border-border bg-background px-3 py-3"
      >
        <View className="flex-1 pr-2">
          <Text className="text-xs text-muted-foreground">Viewing child</Text>
          <Text className="text-base font-medium text-foreground">{selected?.displayName ?? "Select a child"}</Text>
        </View>
        <Ionicons name="chevron-down" size={18} color="#737373" />
      </Pressable>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 justify-end bg-black/40" onPress={() => setOpen(false)}>
          <Pressable onPress={(event) => event.stopPropagation()} className="max-h-96 rounded-t-2xl bg-background px-4 pb-8 pt-4">
            <Text className="mb-3 text-lg font-semibold text-foreground">Switch child</Text>
            <ScrollView>
              {children.map((child) => {
                const active = child.studentId === selected?.studentId
                return (
                  <Pressable
                    key={child.studentId}
                    onPress={() => void onPick(child)}
                    className="mb-2 rounded-xl border border-border px-3 py-3"
                    style={active ? { borderColor: "#625DF2" } : undefined}
                  >
                    <Text className="text-base font-medium text-foreground">{child.displayName}</Text>
                    <Text className="text-sm text-muted-foreground">
                      {[child.classLabel, child.sectionLabel].filter(Boolean).join(" · ") || "Class not set"}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  )
}