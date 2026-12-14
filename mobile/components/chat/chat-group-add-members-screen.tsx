import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, FlatList, Image, Pressable, Text, TextInput, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { router, useLocalSearchParams } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { useAuth } from "../../hooks/use-auth"
import {
  addClassGroupMembers,
  searchEligibleGroupMembers,
  type EligibleGroupParent,
} from "../../services/chat/chat-api"
import { parentAvatarGradientColors } from "../../utils/parent-avatar-gradient"
import { ActionConfirmModal } from "../ui/action-confirm-modal"
import { ErrorState } from "../states/screen-state"

export function ChatGroupAddMembersScreen() {
  const insets = useSafeAreaInsets()
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>()
  const { user, ready, getAccessToken } = useAuth()
  const [query, setQuery] = useState("")
  const [items, setItems] = useState<EligibleGroupParent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [addConfirmOpen, setAddConfirmOpen] = useState(false)
  const [addSubmitting, setAddSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user || !conversationId) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await searchEligibleGroupMembers(user.schoolCode, token, conversationId, query)
      setItems(result.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load parents.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [conversationId, getAccessToken, query, user])

  useEffect(() => {
    if (!ready) {
      return
    }
    const timer = setTimeout(() => {
      void load()
    }, 300)
    return () => clearTimeout(timer)
  }, [load, ready])

  const toggle = (parentAccountId: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(parentAccountId)) {
        next.delete(parentAccountId)
      } else {
        next.add(parentAccountId)
      }
      return next
    })
  }

  const openAddConfirm = () => {
    if (selected.size === 0) {
      return
    }
    setAddConfirmOpen(true)
  }

  const handleAddMembers = async () => {
    if (!user || !conversationId || selected.size === 0) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    setAddSubmitting(true)
    try {
      await addClassGroupMembers(user.schoolCode, token, conversationId, [...selected])
      setAddConfirmOpen(false)
      router.back()
    } catch (e) {
      setAddConfirmOpen(false)
      setActionError(e instanceof Error ? e.message : "Please try again.")
    } finally {
      setAddSubmitting(false)
    }
  }

  const addMessage = `${selected.size} parent${selected.size === 1 ? "" : "s"} will join this group and can read class messages.`

  return (
    <View className="flex-1 bg-background">
      <View className="border-b border-border bg-card px-3 pb-3" style={{ paddingTop: insets.top + 8 }}>
        <View className="min-h-12 flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Pressable onPress={() => router.back()} className="h-11 w-11 items-center justify-center">
              <Ionicons name="chevron-back" size={26} color="#000" />
            </Pressable>
            <Text className="text-lg font-semibold">Add members</Text>
          </View>
          <Pressable
            disabled={selected.size === 0 || addSubmitting}
            onPress={openAddConfirm}
            className="rounded-lg px-3 py-2"
          >
            {addSubmitting ? (
              <ActivityIndicator size="small" />
            ) : (
              <Text className={`font-semibold ${selected.size === 0 ? "text-muted-foreground" : "text-primary"}`}>
                Add {selected.size > 0 ? `(${selected.size})` : ""}
              </Text>
            )}
          </Pressable>
        </View>
        <View className="mt-2 flex-row items-center rounded-xl border border-border bg-card px-3">
          <Ionicons name="search" size={18} color="#6b7280" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search parents or students"
            className="ml-2 flex-1 py-3 text-base"
          />
        </View>
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.parentAccountId}
          ListEmptyComponent={
            <Text className="text-muted-foreground py-12 text-center text-sm">No eligible parents to add.</Text>
          }
          renderItem={({ item }) => {
            const checked = selected.has(item.parentAccountId)
            const [from] = parentAvatarGradientColors(item.avatarSeed)
            return (
              <Pressable
                onPress={() => toggle(item.parentAccountId)}
                className={`flex-row items-center gap-3 border-b border-border/60 px-4 py-3 ${checked ? "bg-muted/40" : ""}`}
              >
                <Ionicons
                  name={checked ? "checkbox" : "square-outline"}
                  size={22}
                  color={checked ? "#1447e6" : "#9ca3af"}
                />
                {item.photoUrl ? (
                  <Image source={{ uri: item.photoUrl }} className="h-10 w-10 rounded-full" />
                ) : (
                  <View
                    className="h-10 w-10 items-center justify-center rounded-full"
                    style={{ backgroundColor: from }}
                  >
                    <Text className="text-sm font-semibold text-white">
                      {item.parentName.trim().charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View className="min-w-0 flex-1">
                  <Text className="text-base font-medium">{item.parentName}</Text>
                  <Text className="text-muted-foreground text-xs">{item.studentNames.join(", ")}</Text>
                </View>
              </Pressable>
            )
          }}
        />
      )}

      <ActionConfirmModal
        visible={addConfirmOpen}
        title="Add members?"
        message={addMessage}
        confirmLabel="Add"
        confirmTone="primary"
        loading={addSubmitting}
        onCancel={() => {
          if (!addSubmitting) {
            setAddConfirmOpen(false)
          }
        }}
        onConfirm={() => void handleAddMembers()}
      />

      <ActionConfirmModal
        visible={actionError !== null}
        title="Could not add"
        message={actionError ?? ""}
        confirmLabel="OK"
        confirmTone="primary"
        acknowledgeOnly
        onConfirm={() => setActionError(null)}
        onCancel={() => setActionError(null)}
      />
    </View>
  )
}