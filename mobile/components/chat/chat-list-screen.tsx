import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import type { BottomSheetModal } from "@gorhom/bottom-sheet"
import { router } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import {
  fetchConversations,
  openPrivateConversation,
  type ConversationSummary,
} from "../../services/chat/chat-api"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { ChatListRow } from "./chat-list-row"
import { ChatNewConversationSheet, type ChatCandidateUser } from "./chat-new-conversation-sheet"

type ChatListScreenProps = {
  role: "parent" | "teacher"
  /** Expo route group prefix, e.g. `/(parent)/communication` */
  routePrefix: string
}

const copy = {
  parent: {
    title: "Chats",
    searchPlaceholder: "Search teachers",
    emptyTitle: "No chats yet",
    emptyDescription: "When your school enables parent–teacher messaging, teachers you can message will appear here.",
    rowPreview: "Tap to open the conversation",
  },
  teacher: {
    title: "Chats",
    searchPlaceholder: "Search parents",
    emptyTitle: "No chats yet",
    emptyDescription: "When conversations with parents are available, they will appear in this list.",
    rowPreview: "Tap to open the conversation",
  },
} as const

export function ChatListScreen({ role, routePrefix }: ChatListScreenProps) {
  const insets = useSafeAreaInsets()
  const { user, session, ready, getAccessToken } = useAuth()
  const text = copy[role]

  const [items, setItems] = useState<ConversationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [openingChat, setOpeningChat] = useState(false)
  const newChatSheetRef = useRef<BottomSheetModal>(null)

  const load = useCallback(async () => {
    if (!user || !session) {
      setItems([])
      setLoading(false)
      return
    }
    const token = getAccessToken()
    if (!token) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await fetchConversations(user.schoolCode, token)
      setItems(result.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load conversations.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [getAccessToken, session, user])

  useEffect(() => {
    if (!ready) {
      return
    }
    void load()
  }, [load, ready])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      return items
    }
    return items.filter((item) => (item.title ?? "Conversation").toLowerCase().includes(q))
  }, [items, query])

  const openConversation = (item: ConversationSummary) => {
    const label = encodeURIComponent(item.title?.trim() || "Chat")
    router.push(`${routePrefix}/${item.id}?title=${label}`)
  }

  const handleSelectContact = async (contact: ChatCandidateUser) => {
    if (!user || openingChat) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    setOpeningChat(true)
    try {
      let conversationId = contact.conversationId?.trim() || null
      let title = contact.displayName
      if (!conversationId) {
        const opened = await openPrivateConversation(user.schoolCode, token, {
          studentId: contact.studentId,
          parentAccountId: contact.parentAccountId,
        })
        conversationId = opened.conversation.id
        title = opened.conversation.title?.trim() || contact.displayName
      }
      const label = encodeURIComponent(title)
      router.push(`${routePrefix}/${conversationId}?title=${label}`)
      void load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the conversation.")
    } finally {
      setOpeningChat(false)
    }
  }

  return (
    <View className="flex-1 bg-muted/30">
      <ScreenHeader title={text.title} showBack />
      <View className="flex-1 px-4 pt-3" style={{ paddingBottom: insets.bottom }}>
        <View className="flex-row items-center gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2 rounded-full border border-border bg-card px-3 py-2.5">
            <Ionicons name="search" size={20} color="#737373" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={text.searchPlaceholder}
              placeholderTextColor="#a3a3a3"
              className="flex-1 text-base text-foreground"
              autoCorrect={false}
              clearButtonMode="while-editing"
              accessibilityLabel="Search chats"
            />
          </View>

          {role === "teacher" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Start new chat"
              disabled={openingChat}
              onPress={() => newChatSheetRef.current?.present()}
              className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary active:opacity-90"
            >
              {openingChat ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="add" size={24} color="#ffffff" />
              )}
            </Pressable>
          ) : null}
        </View>

        <View className="mt-3 min-h-0 flex-1 overflow-hidden">
          {loading ? (
            <View className="flex-1 items-center justify-center py-16">
              <ActivityIndicator color="#625DF2" />
            </View>
          ) : null}
          {!loading && error ? (
            <View className="flex-1 px-4 py-8">
              <ScreenState
                illustration={require("../../assets/illustrations/no-content.png")}
                title="Could not load chats"
                description={error}
                actionLabel="Try again"
                onAction={() => void load()}
              />
            </View>
          ) : null}
          {!loading && !error && filtered.length === 0 ? (
            <View className="flex-1 px-4 py-10">
              <ScreenState
                illustration={require("../../assets/illustrations/no-content.png")}
                title={text.emptyTitle}
                description={query.trim() ? "No chats match your search." : text.emptyDescription}
              />
            </View>
          ) : null}
          {!loading && !error && filtered.length > 0 ? (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={() => <View className="ml-[4.25rem] h-px bg-border" />}
              renderItem={({ item }) => (
                <ChatListRow
                  item={item}
                  subtitle={item.lastMessagePreview?.trim() || text.rowPreview}
                  onPress={() => openConversation(item)}
                />
              )}
              contentContainerStyle={{ paddingBottom: 8 }}
              style={{ flex: 1 }}
            />
          ) : null}
        </View>
      </View>

      {role === "teacher" ? (
        <ChatNewConversationSheet
          sheetRef={newChatSheetRef}
          role={role}
          onSelectUser={(contact) => void handleSelectContact(contact)}
        />
      ) : null}
    </View>
  )
}