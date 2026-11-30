import { useCallback, useEffect, useState } from "react"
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
import { fetchMessages, type ChatMessage } from "../../services/chat/chat-api"
import { ScreenState } from "../states/screen-state"

type ChatThreadScreenProps = {
  role: "parent" | "teacher"
}

export function ChatThreadScreen({ role: _role }: ChatThreadScreenProps) {
  const insets = useSafeAreaInsets()
  const { conversationId, title } = useLocalSearchParams<{ conversationId: string; title?: string }>()
  const { user, ready, getAccessToken } = useAuth()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState("")

  const headerTitle = typeof title === "string" && title.trim() ? title : "Chat"

  const load = useCallback(async () => {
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
    try {
      const result = await fetchMessages(user.schoolCode, token, conversationId)
      setMessages(result.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load messages.")
      setMessages([])
    } finally {
      setLoading(false)
    }
  }, [conversationId, getAccessToken, user])

  useEffect(() => {
    if (!ready) {
      return
    }
    void load()
  }, [load, ready])

  const selfId = user?.accountId ?? user?.entityId ?? ""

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
            <Text className="text-xs text-white/80">Tap for info</Text>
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
          {!loading && error ? (
            <View className="flex-1 px-4">
              <ScreenState
                title="Could not load messages"
                description={error}
                actionLabel="Try again"
                onAction={() => void load()}
              />
            </View>
          ) : null}
          {!loading && !error && messages.length === 0 ? (
            <View className="flex-1 items-center justify-center px-8">
              <View className="rounded-lg bg-[#fff9c4] px-4 py-2">
                <Text className="text-center text-sm text-foreground">
                  Messages are end-to-end ready when your school enables chat. No messages in this conversation yet.
                </Text>
              </View>
            </View>
          ) : null}
          {!loading && !error && messages.length > 0 ? (
            <FlatList
              data={messages}
              inverted={false}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: 12 }}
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
          <View className="flex-row items-end gap-2">
            <View className="min-h-11 max-h-28 flex-1 flex-row items-end rounded-3xl border border-border bg-muted/40 px-4 py-2">
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Message"
                placeholderTextColor="#a3a3a3"
                multiline
                editable={false}
                className="max-h-24 flex-1 text-base text-foreground"
              />
            </View>
            <Pressable
              disabled
              accessibilityLabel="Send message"
              className="mb-0.5 size-11 items-center justify-center rounded-full bg-primary/40"
            >
              <Ionicons name="send" size={20} color="#fff" />
            </Pressable>
          </View>
          <Text className="mt-1 text-center text-[11px] text-muted-foreground">
            Sending is disabled until conversation access is configured.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  )
}