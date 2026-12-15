import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import type { BottomSheetModal } from "@gorhom/bottom-sheet"
import { router, useFocusEffect } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import {
  fetchConversations,
  openPrivateConversation,
  type ConversationSummary,
} from "../../services/chat/chat-api"
import { subscribeChatListInvalidated } from "../../services/chat/chat-realtime"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { ChatListRow } from "./chat-list-row"
import {
  ChatListCategoryChips,
  matchesChatListCategory,
  type ChatListCategoryFilter,
} from "./chat-list-category-chips"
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
  const [categoryFilter, setCategoryFilter] = useState<ChatListCategoryFilter>("all")
  const [openingChat, setOpeningChat] = useState(false)
  const newChatSheetRef = useRef<BottomSheetModal>(null)

  const refreshConversations = useCallback(
    async (options?: { showSpinner?: boolean }) => {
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
      if (options?.showSpinner) {
        setLoading(true)
      }
      setError(null)
      try {
        const result = await fetchConversations(user.schoolCode, token)
        setItems(result.items)
      } catch (e) {
        if (options?.showSpinner) {
          setError(e instanceof Error ? e.message : "Could not load conversations.")
          setItems([])
        }
      } finally {
        if (options?.showSpinner) {
          setLoading(false)
        }
      }
    },
    [getAccessToken, session, user],
  )

  useEffect(() => {
    if (!ready) {
      return
    }
    void refreshConversations({ showSpinner: true })
  }, [ready, refreshConversations])

  useFocusEffect(
    useCallback(() => {
      if (!ready) {
        return
      }
      void refreshConversations()
    }, [ready, refreshConversations]),
  )

  useEffect(() => {
    if (!ready) {
      return
    }
    return subscribeChatListInvalidated(() => {
      void refreshConversations()
    })
  }, [ready, refreshConversations])

  const unreadByCategory = useMemo(() => {
    const counts: Partial<Record<ChatListCategoryFilter, number>> = { all: 0, group: 0, direct: 0 }
    for (const item of items) {
      counts.all = (counts.all ?? 0) + item.unreadCount
      if (item.conversationType === "CLASS_GROUP") {
        counts.group = (counts.group ?? 0) + item.unreadCount
      } else if (item.conversationType === "PRIVATE") {
        counts.direct = (counts.direct ?? 0) + item.unreadCount
      }
    }
    return counts
  }, [items])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matched = items.filter((item) => {
      if (!matchesChatListCategory(item.conversationType, categoryFilter)) {
        return false
      }
      if (!q) {
        return true
      }
      return (item.title ?? "Conversation").toLowerCase().includes(q)
    })
    return [...matched].sort((a, b) => {
      const byActivity = Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
      if (byActivity !== 0) {
        return byActivity
      }
      if (b.unreadCount !== a.unreadCount) {
        return b.unreadCount - a.unreadCount
      }
      return a.id.localeCompare(b.id)
    })
  }, [categoryFilter, items, query])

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
      void refreshConversations()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the conversation.")
    } finally {
      setOpeningChat(false)
    }
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={text.title} showBack />
      <View className="border-b border-[#e9edef] bg-background px-4 pb-3 pt-1">
        <View className="flex-row items-center gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2 rounded-full bg-[#f0f2f5] px-3 py-2.5">
            <Ionicons name="search" size={18} color="#667781" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={text.searchPlaceholder}
              placeholderTextColor="#8696a0"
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
        <View className="-mx-4 mt-2">
          <ChatListCategoryChips
            role={role}
            value={categoryFilter}
            onChange={setCategoryFilter}
            unreadCounts={unreadByCategory}
          />
        </View>
      </View>

      <View className="min-h-0 flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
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
                onAction={() => void refreshConversations({ showSpinner: true })}
              />
            </View>
          ) : null}
          {!loading && !error && filtered.length === 0 ? (
            <View className="flex-1 px-4 py-10">
              <ScreenState
                illustration={require("../../assets/illustrations/no-content.png")}
                title={text.emptyTitle}
                description={
                  query.trim()
                    ? "No chats match your search."
                    : categoryFilter !== "all"
                      ? "No chats in this category yet."
                      : text.emptyDescription
                }
              />
            </View>
          ) : null}
          {!loading && !error && filtered.length > 0 ? (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={() => <View className="ml-[4.25rem] h-px bg-[#e9edef]" />}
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