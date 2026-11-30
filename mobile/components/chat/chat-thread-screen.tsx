import { useCallback, useEffect, useRef, useState } from "react"
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { router, useLocalSearchParams } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { formatMessageTime } from "../../lib/format-chat-time"
import {
  fetchConversationMeta,
  fetchMessages,
  markConversationRead,
  sendMessage,
  type ChatMessage,
} from "../../services/chat/chat-api"
import {
  joinChatConversation,
  onRealtimeSocketConnect,
  subscribeChatMessageNew,
} from "../../services/chat/chat-realtime"
import { ScreenState } from "../states/screen-state"

type ChatThreadScreenProps = {
  role: "parent" | "teacher"
}

function newIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID()
  }
  return `mobile-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

export function ChatThreadScreen({ role: _role }: ChatThreadScreenProps) {
  const insets = useSafeAreaInsets()
  const { conversationId, title } = useLocalSearchParams<{ conversationId: string; title?: string }>()
  const { user, ready, getAccessToken } = useAuth()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [nextBefore, setNextBefore] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const [canSend, setCanSend] = useState(false)
  const [readOnlyReason, setReadOnlyReason] = useState<string | null>(null)
  const markedReadRef = useRef(false)
  const listRef = useRef<FlatList<ChatMessage>>(null)

  const headerTitle = typeof title === "string" && title.trim() ? title : "Chat"

  const loadInitial = useCallback(async () => {
    if (!user || !conversationId) {
      setMessages([])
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
    markedReadRef.current = false
    try {
      const [meta, result] = await Promise.all([
        fetchConversationMeta(user.schoolCode, token, conversationId),
        fetchMessages(user.schoolCode, token, conversationId),
      ])
      setCanSend(meta.conversation.canSend)
      setReadOnlyReason(meta.conversation.readOnlyReason)
      setMessages(result.items)
      setNextBefore(result.nextBefore)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load messages.")
      setMessages([])
      setNextBefore(null)
    } finally {
      setLoading(false)
    }
  }, [conversationId, getAccessToken, user])

  const loadOlder = useCallback(async () => {
    if (!user || !conversationId || !nextBefore || loadingOlder) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    setLoadingOlder(true)
    try {
      const result = await fetchMessages(user.schoolCode, token, conversationId, { before: nextBefore })
      setMessages((prev) => {
        const existing = new Set(prev.map((m) => m.id))
        const older = result.items.filter((m) => !existing.has(m.id))
        return [...older, ...prev]
      })
      setNextBefore(result.nextBefore)
    } catch {
      /* keep current messages */
    } finally {
      setLoadingOlder(false)
    }
  }, [conversationId, getAccessToken, loadingOlder, nextBefore, user])

  useEffect(() => {
    if (!ready) {
      return
    }
    void loadInitial()
  }, [loadInitial, ready])

  useEffect(() => {
    if (!conversationId || !ready) {
      return
    }
    void joinChatConversation(conversationId)
    const unsubscribeMessage = subscribeChatMessageNew(conversationId, (message) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) {
          return prev
        }
        return [...prev, message]
      })
    })
    const unsubscribeConnect = onRealtimeSocketConnect(() => {
      void joinChatConversation(conversationId)
    })
    return () => {
      unsubscribeMessage()
      unsubscribeConnect()
    }
  }, [conversationId, ready])

  useEffect(() => {
    if (!user || !conversationId || loading || markedReadRef.current) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    markedReadRef.current = true
    void markConversationRead(user.schoolCode, token, conversationId).catch(() => {
      markedReadRef.current = false
    })
  }, [conversationId, getAccessToken, loading, user])

  const selfId = user?.accountId ?? user?.entityId ?? ""

  const handleSend = async () => {
    const body = draft.trim()
    if (!body || !user || !conversationId || !canSend || sending) {
      return
    }
    const token = getAccessToken()
    if (!token) {
      return
    }
    setSending(true)
    const clientMessageId = newIdempotencyKey()
    const idempotencyKey = newIdempotencyKey()
    try {
      const result = await sendMessage(user.schoolCode, token, conversationId, {
        body,
        idempotencyKey,
        clientMessageId,
      })
      setDraft("")
      setMessages((prev) => {
        if (prev.some((m) => m.id === result.message.id)) {
          return prev
        }
        return [...prev, result.message]
      })
      requestAnimationFrame(() => {
        listRef.current?.scrollToEnd({ animated: true })
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Message could not be sent.")
    } finally {
      setSending(false)
    }
  }

  const composerEnabled = canSend && !sending

  return (
    <View className="flex-1 bg-[#e8e5df]">
      <View style={{ paddingTop: insets.top }} className="border-b border-border bg-primary px-2 pb-3">
        <View className="min-h-11 flex-row items-center gap-1">
          <Pressable
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            className="h-10 w-10 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </Pressable>
          <View className="size-9 items-center justify-center rounded-full bg-white/20">
            <Text className="text-sm font-semibold text-white">{headerTitle.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-lg font-semibold text-white" numberOfLines={1}>
              {headerTitle}
            </Text>
            <Text className="text-xs text-white/80">Parent–teacher chat</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <View className="flex-1">
          {loading ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator color="#625DF2" />
            </View>
          ) : null}
          {!loading && error && messages.length === 0 ? (
            <View className="flex-1 px-4">
              <ScreenState
                title="Could not load messages"
                description={error}
                actionLabel="Try again"
                onAction={() => void loadInitial()}
              />
            </View>
          ) : null}
          {!loading && !error && messages.length === 0 ? (
            <View className="flex-1 items-center justify-center px-8">
              <View className="rounded-lg bg-[#fff9c4] px-4 py-2">
                <Text className="text-center text-sm text-foreground">No messages in this conversation yet.</Text>
              </View>
            </View>
          ) : null}
          {!loading && messages.length > 0 ? (
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: 12 }}
              onScroll={(event) => {
                if (event.nativeEvent.contentOffset.y < 48 && nextBefore && !loadingOlder) {
                  void loadOlder()
                }
              }}
              scrollEventThrottle={120}
              ListHeaderComponent={
                nextBefore
                  ? () => (
                      <View className="mb-2 items-center py-1">
                        {loadingOlder ? (
                          <ActivityIndicator color="#625DF2" size="small" />
                        ) : (
                          <Pressable onPress={() => void loadOlder()} className="rounded-full bg-white/80 px-3 py-1">
                            <Text className="text-xs text-muted-foreground">Load earlier messages</Text>
                          </Pressable>
                        )}
                      </View>
                    )
                  : undefined
              }
              onContentSizeChange={() => {
                if (messages.length > 0 && !loadingOlder) {
                  listRef.current?.scrollToEnd({ animated: false })
                }
              }}
              renderItem={({ item }) => {
                const outgoing = item.senderId === selfId
                return (
                  <View className={`max-w-[82%] ${outgoing ? "self-end" : "self-start"}`}>
                    <View
                      className={`rounded-2xl px-3 py-2 ${outgoing ? "rounded-br-sm bg-[#dcf8c6]" : "rounded-bl-sm bg-white"}`}
                    >
                      <Text className="text-base text-foreground">{item.body}</Text>
                      <Text className={`mt-1 text-[10px] text-muted-foreground ${outgoing ? "text-right" : "text-left"}`}>
                        {formatMessageTime(item.createdAt)}
                      </Text>
                    </View>
                  </View>
                )
              }}
            />
          ) : null}
        </View>

        <View
          className="border-t border-border bg-background px-2 pt-2"
          style={{ paddingBottom: Math.max(insets.bottom, 8) }}
        >
          {!canSend && readOnlyReason ? (
            <Text className="mb-2 text-center text-xs text-muted-foreground">{readOnlyReason}</Text>
          ) : null}
          <View className="flex-row items-end gap-2">
            <View className="min-h-11 max-h-28 flex-1 flex-row items-end rounded-3xl border border-border bg-muted/40 px-4 py-2">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Message"
                placeholderTextColor="#a3a3a3"
                multiline
                editable={composerEnabled}
                className="max-h-24 flex-1 text-base text-foreground"
              />
            </View>
            <Pressable
              disabled={!composerEnabled || !draft.trim()}
              onPress={() => void handleSend()}
              accessibilityLabel="Send message"
              className={`mb-0.5 size-11 items-center justify-center rounded-full ${composerEnabled && draft.trim() ? "bg-primary" : "bg-primary/40"}`}
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="send" size={20} color="#fff" />
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  )
}