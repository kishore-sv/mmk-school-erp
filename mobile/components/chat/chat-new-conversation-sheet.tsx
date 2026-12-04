import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"

import { useAuth } from "../../hooks/use-auth"
import { searchContacts } from "../../services/chat/chat-api"
import { ChatConversationAvatar } from "./chat-conversation-avatar"

export type ChatCandidateUser = {
  id: string
  displayName: string
  subtitle?: string | null
  studentId: string
  parentAccountId: string
  parentProfileId: string
  conversationId?: string | null
}

const copy = {
  parent: {
    title: "New chat",
    description: "Search for a teacher to start a conversation.",
    searchPlaceholder: "Search teachers",
    emptyTitle: "No people to show yet",
    emptyDescription: "When your school enables messaging, teachers you can contact will appear here.",
  },
  teacher: {
    title: "New chat",
    description: "Search for a parent to start a conversation.",
    searchPlaceholder: "Search parents",
    emptyTitle: "No people to show yet",
    emptyDescription: "When your school enables messaging, parents you can contact will appear here.",
  },
} as const

type ChatNewConversationSheetProps = {
  sheetRef: RefObject<BottomSheetModal | null>
  role: "parent" | "teacher"
  onSelectUser?: (user: ChatCandidateUser) => void
}

export function ChatNewConversationSheet({ sheetRef, role, onSelectUser }: ChatNewConversationSheetProps) {
  const text = copy[role]
  const snapPoints = useMemo(() => ["72%"], [])
  const { user, getAccessToken } = useAuth()

  const [query, setQuery] = useState("")
  const [users, setUsers] = useState<ChatCandidateUser[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    [],
  )

  const loadContacts = useCallback(
    async (searchQuery: string) => {
      if (role !== "teacher" || !user) {
        setUsers([])
        return
      }
      const token = getAccessToken()
      if (!token) {
        return
      }
      setLoading(true)
      setLoadError(null)
      try {
        const result = await searchContacts(user.schoolCode, token, searchQuery)
        setUsers(
          result.items.map((item) => ({
            id: item.parentAccountId,
            displayName: item.parentName,
            subtitle: `${item.studentName} · ${item.gradeName} ${item.sectionName}`,
            studentId: item.studentId,
            parentAccountId: item.parentAccountId,
            parentProfileId: item.parentProfileId,
            conversationId: item.conversationId,
          })),
        )
      } catch (e) {
        setUsers([])
        setLoadError(e instanceof Error ? e.message : "Could not load contacts.")
      } finally {
        setLoading(false)
      }
    },
    [getAccessToken, role, user],
  )

  useEffect(() => {
    if (!sheetOpen || role !== "teacher") {
      return
    }
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }
    debounceRef.current = setTimeout(() => {
      void loadContacts(query)
    }, 300)
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }
    }
  }, [loadContacts, query, role, sheetOpen])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle || role === "teacher") {
      return users
    }
    return users.filter(
      (user) => user.displayName.toLowerCase().includes(needle) || user.subtitle?.toLowerCase().includes(needle),
    )
  }, [query, role, users])

  function dismiss() {
    sheetRef.current?.dismiss()
    setQuery("")
    setSheetOpen(false)
    setLoadError(null)
  }

  function pick(user: ChatCandidateUser) {
    onSelectUser?.(user)
    dismiss()
  }

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      onChange={(index) => {
        const open = index >= 0
        setSheetOpen(open)
        if (open) {
          void loadContacts("")
        }
      }}
      onDismiss={() => {
        setQuery("")
        setSheetOpen(false)
        setLoadError(null)
      }}
      backgroundStyle={{ backgroundColor: "#ffffff" }}
      handleIndicatorStyle={{ backgroundColor: "rgba(115, 115, 115, 0.4)" }}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
    >
      <View className="border-b border-border px-4 pb-4">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1">
            <Text className="text-lg font-semibold text-foreground">{text.title}</Text>
            <Text className="mt-1 text-sm text-muted-foreground">{text.description}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={dismiss}
            className="h-9 w-9 items-center justify-center rounded-full bg-muted"
          >
            <Ionicons name="close" size={19} color="#737373" />
          </Pressable>
        </View>

        <View className="mt-4 flex-row items-center gap-2 rounded-full border border-border bg-muted/30 px-3 py-2.5">
          <Ionicons name="search" size={18} color="#737373" />
          <BottomSheetTextInput
            value={query}
            onChangeText={setQuery}
            placeholder={text.searchPlaceholder}
            placeholderTextColor="#a3a3a3"
            className="flex-1 text-base text-foreground"
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel={text.searchPlaceholder}
          />
        </View>
      </View>

      <BottomSheetScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <View className="items-center py-10">
            <ActivityIndicator color="#625DF2" />
          </View>
        ) : null}
        {!loading && loadError ? (
          <View className="items-center px-4 py-10">
            <Text className="text-center text-sm text-destructive">{loadError}</Text>
            <Pressable onPress={() => void loadContacts(query)} className="mt-3 rounded-full bg-muted px-4 py-2">
              <Text className="text-sm text-foreground">Try again</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !loadError && filtered.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Ionicons name="people-outline" size={40} color="#a3a3a3" />
            <Text className="mt-3 text-center text-base font-semibold text-foreground">{text.emptyTitle}</Text>
            <Text className="mt-2 text-center text-sm leading-5 text-muted-foreground">
              {query.trim() ? "No results match your search." : text.emptyDescription}
            </Text>
          </View>
        ) : null}
        {!loading && !loadError
          ? filtered.map((user) => (
              <Pressable
                key={`${user.parentAccountId}:${user.studentId}`}
                accessibilityRole="button"
                onPress={() => pick(user)}
                className="mb-2 flex-row items-center gap-3 rounded-xl border border-border bg-background px-3 py-3.5 active:bg-muted/40"
              >
                <ChatConversationAvatar
                  avatar={{
                    kind: "parent",
                    photoUrl: null,
                    seed: user.parentProfileId,
                    displayName: user.displayName,
                  }}
                  size={44}
                />
                <View className="min-w-0 flex-1">
                  <Text className="text-base font-medium text-foreground" numberOfLines={1}>
                    {user.displayName}
                  </Text>
                  {user.subtitle ? (
                    <Text className="mt-0.5 text-sm text-muted-foreground" numberOfLines={1}>
                      {user.subtitle}
                    </Text>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color="#a3a3a3" />
              </Pressable>
            ))
          : null}
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
}