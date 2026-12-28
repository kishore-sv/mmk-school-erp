import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator,
  FlatList,
  type LayoutChangeEvent,
  Image,
  Platform,
  Pressable,
  Text,
  TextInput,
  type ScrollViewProps,
  View,
} from "react-native"
import {
  KeyboardGestureArea,
  KeyboardStickyView,
  type KeyboardChatScrollViewRef,
} from "react-native-keyboard-controller"
import { useSharedValue, withTiming } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { router, useFocusEffect, useLocalSearchParams } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { mergePeerLastReadAt } from "../../lib/chat/message-read-receipt"
import { formatMessageTime } from "../../lib/format-chat-time"
import {
  fetchConversationMeta,
  fetchMessages,
  markConversationRead,
  sendMessage,
  type ChatMessage,
} from "../../services/chat/chat-api"
import type { ConversationAvatar } from "../../types/chat-avatar"
import { ChatMessageWallpaper, CHAT_THREAD_PLAIN_BG } from "./chat-message-wallpaper"
import { ChatKeyboardScrollView } from "./chat-keyboard-scroll-view"
import { ChatConversationAvatar } from "./chat-conversation-avatar"
import { ChatDateSeparator } from "./chat-date-separator"
import { ChatMessageReceipt } from "./chat-message-receipt"
import { buildChatThreadListItems, type ChatThreadListItem } from "./chat-thread-list-items"
import {
  joinChatConversation,
  onRealtimeSocketConnect,
  subscribeChatMessageNew,
  subscribeChatReadUpdate,
} from "../../services/chat/chat-realtime"
import { ScreenState } from "../states/screen-state"

type ChatThreadScreenProps = {
  role: "parent" | "teacher"
}

const NEAR_BOTTOM_THRESHOLD_PX = 96

const CHAT_INPUT_PLACEHOLDER = "#8696a0"
const CHAT_INPUT_NATIVE_ID = "chat-thread-input"
const COMPOSER_ROW_MIN_HEIGHT = 48
const COMPOSER_MARGIN = 8
/** Input row + composer top padding (`pt-2`); used for keyboard gesture hit area. */
const COMPOSER_CHROME_HEIGHT = COMPOSER_ROW_MIN_HEIGHT + 8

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
  const [threadAvatar, setThreadAvatar] = useState<ConversationAvatar | null>(null)
  const [conversationType, setConversationType] = useState<"PRIVATE" | "CLASS_GROUP" | null>(null)
  const [peerLastReadAt, setPeerLastReadAt] = useState<string | null>(null)
  const markedReadRef = useRef(false)
  const stickToBottomRef = useRef(true)
  const chatScrollRef = useRef<KeyboardChatScrollViewRef>(null)
  const flatListRef = useRef<FlatList<ChatThreadListItem>>(null)
  const userRef = useRef(user)
  const getAccessTokenRef = useRef(getAccessToken)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)
  const [composerHeight, setComposerHeight] = useState(72)
  const extraContentPadding = useSharedValue(0)

  const scrollToBottom = useCallback((animated: boolean) => {
    const run = () => {
      chatScrollRef.current?.scrollToEnd({ animated })
      flatListRef.current?.scrollToEnd({ animated })
    }
    requestAnimationFrame(run)
    setTimeout(run, 50)
    if (!animated) {
      setTimeout(run, 150)
      setTimeout(run, 320)
    }
  }, [])

  const onComposerLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextHeight = Math.ceil(event.nativeEvent.layout.height)
      if (nextHeight > 0 && nextHeight !== composerHeight) {
        setComposerHeight(nextHeight)
      }
    },
    [composerHeight],
  )

  const onComposerRowLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const rowHeight = event.nativeEvent.layout.height
      extraContentPadding.value = withTiming(Math.max(rowHeight - COMPOSER_ROW_MIN_HEIGHT, 0), {
        duration: 200,
      })
    },
    [extraContentPadding],
  )

  const chatScrollBottomOffset = useMemo(
    () => Math.max(insets.bottom - COMPOSER_MARGIN, 0),
    [insets.bottom],
  )

  const renderScrollComponent = useCallback(
    (props: ScrollViewProps) => {
      const { ref: flatListScrollRef, ...scrollProps } = props as ScrollViewProps & {
        ref?: React.Ref<KeyboardChatScrollViewRef>
      }
      return (
        <ChatKeyboardScrollView
          {...scrollProps}
          ref={(node) => {
            chatScrollRef.current = node
            if (typeof flatListScrollRef === "function") {
              flatListScrollRef(node)
            } else if (flatListScrollRef) {
              flatListScrollRef.current = node
            }
          }}
          offset={chatScrollBottomOffset}
          extraContentPadding={extraContentPadding}
        />
      )
    },
    [chatScrollBottomOffset, extraContentPadding],
  )

  const stickyComposerOffset = useMemo(
    () => ({ closed: 0, opened: Math.max(insets.bottom - COMPOSER_MARGIN, 0) }),
    [insets.bottom],
  )

  useEffect(() => {
    userRef.current = user
    getAccessTokenRef.current = getAccessToken
  }, [user, getAccessToken])

  const headerTitle = typeof title === "string" && title.trim() ? title : "Chat"
  const listItems = useMemo(() => buildChatThreadListItems(messages), [messages])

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
    stickToBottomRef.current = true
    setShowScrollToBottom(false)
    setPeerLastReadAt(null)
    try {
      const [meta, result] = await Promise.all([
        fetchConversationMeta(user.schoolCode, token, conversationId),
        fetchMessages(user.schoolCode, token, conversationId),
      ])
      setCanSend(meta.conversation.canSend)
      setReadOnlyReason(meta.conversation.readOnlyReason)
      setThreadAvatar(meta.conversation.avatar)
      setConversationType(meta.conversation.conversationType)
      setPeerLastReadAt(
        mergePeerLastReadAt(meta.conversation.peerLastReadAt ?? null, result.peerLastReadAt ?? null),
      )
      setMessages(result.items)
      setNextBefore(result.nextBefore)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load messages.")
      setMessages([])
      setNextBefore(null)
      setPeerLastReadAt(null)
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
      setPeerLastReadAt((prev) => mergePeerLastReadAt(prev, result.peerLastReadAt ?? null))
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

  useFocusEffect(
    useCallback(() => {
      if (!conversationId || !ready) {
        return
      }
      void joinChatConversation(conversationId)
      if (messages.length > 0) {
        stickToBottomRef.current = true
        setShowScrollToBottom(false)
        scrollToBottom(false)
      }
    }, [conversationId, messages.length, ready, scrollToBottom]),
  )

  useEffect(() => {
    if (!conversationId || !ready) {
      return
    }
    void joinChatConversation(conversationId)

    const markOpenThreadRead = () => {
      const currentUser = userRef.current
      const token = getAccessTokenRef.current()
      if (!currentUser || !token) {
        return
      }
      void markConversationRead(currentUser.schoolCode, token, conversationId)
    }

    const unsubscribeMessage = subscribeChatMessageNew(conversationId, (message) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) {
          return prev
        }
        return [...prev, message]
      })
      if (stickToBottomRef.current) {
        scrollToBottom(true)
      } else {
        setShowScrollToBottom(true)
      }
      markOpenThreadRead()
    })
    const unsubscribeConnect = onRealtimeSocketConnect(() => {
      void joinChatConversation(conversationId)
    })
    const selfAccountId = user?.accountId ?? ""
    const unsubscribeRead = subscribeChatReadUpdate(conversationId, (update) => {
      if (update.readerId === selfAccountId) {
        return
      }
      setPeerLastReadAt((prev) => mergePeerLastReadAt(prev, update.readAt))
    })
    return () => {
      unsubscribeMessage()
      unsubscribeConnect()
      unsubscribeRead()
    }
  }, [conversationId, ready, scrollToBottom, user?.accountId])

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
  const showPrivateReceipts = conversationType === "PRIVATE"

  useEffect(() => {
    if (loading || messages.length === 0 || loadingOlder) {
      return
    }
    stickToBottomRef.current = true
    setShowScrollToBottom(false)
    scrollToBottom(false)
  }, [loading, loadingOlder, conversationId, messages.length, scrollToBottom])

  useEffect(() => {
    if (loading || messages.length === 0 || loadingOlder || !stickToBottomRef.current) {
      return
    }
    scrollToBottom(true)
  }, [listItems.length, loading, loadingOlder, messages.length, scrollToBottom])

  const handlePressScrollToBottom = useCallback(() => {
    stickToBottomRef.current = true
    setShowScrollToBottom(false)
    scrollToBottom(true)
  }, [scrollToBottom])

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
      stickToBottomRef.current = true
      setShowScrollToBottom(false)
      setMessages((prev) => {
        if (prev.some((m) => m.id === result.message.id)) {
          return prev
        }
        return [...prev, result.message]
      })
      scrollToBottom(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Message could not be sent.")
    } finally {
      setSending(false)
    }
  }

  const composerEnabled = canSend && !sending
  const hasDraft = draft.trim().length > 0
  const sendActive = composerEnabled && hasDraft

  const composerBottomInset = Math.max(insets.bottom, COMPOSER_MARGIN)

  const renderMessageItem = useCallback(
    ({ item }: { item: ChatThreadListItem }) => {
      if (item.kind === "date") {
        return <ChatDateSeparator label={item.label} />
      }
      const message = item.message
      const outgoing = message.senderId === selfId
      const showPeerAvatar =
        !outgoing && conversationType === "PRIVATE" && threadAvatar && threadAvatar.kind !== "class_group"
      return (
        <View className={`max-w-[88%] flex-row items-end gap-1.5 ${outgoing ? "self-end" : "self-start"}`}>
          {showPeerAvatar ? <ChatConversationAvatar avatar={threadAvatar} size={28} /> : null}
          <View
            className={`max-w-full rounded-2xl px-3 py-2 shadow-sm ${
              outgoing
                ? "rounded-br-sm bg-primary"
                : "rounded-bl-sm border border-border/50 bg-white"
            }`}
            style={outgoing ? undefined : { backgroundColor: "#ffffff" }}
          >
            <Text className={`text-base ${outgoing ? "text-primary-foreground" : "text-foreground"}`}>
              {message.body}
            </Text>
            <View className={`mt-1 flex-row items-center gap-1 ${outgoing ? "justify-end" : "justify-start"}`}>
              <Text
                className={`text-[10px] ${outgoing ? "text-primary-foreground/80" : "text-muted-foreground"}`}
              >
                {formatMessageTime(message.createdAt)}
              </Text>
              {outgoing && showPrivateReceipts ? (
                <ChatMessageReceipt messageCreatedAt={message.createdAt} peerLastReadAt={peerLastReadAt} />
              ) : null}
            </View>
          </View>
        </View>
      )
    },
    [conversationType, peerLastReadAt, selfId, showPrivateReceipts, threadAvatar],
  )

  const classGroupReadOnly = conversationType === "CLASS_GROUP" && !canSend

  const composer = (
    <View
      onLayout={onComposerLayout}
      style={{ backgroundColor: "transparent", paddingBottom: composerBottomInset }}
      className="px-3 pt-2"
    >
      {classGroupReadOnly ? (
        <View className="items-center justify-center py-3" onLayout={onComposerRowLayout}>
          <Text className="text-center text-sm text-[#8696a0]">
            {readOnlyReason ?? "Only teachers can send messages"}
          </Text>
        </View>
      ) : (
        <>
          {!canSend && readOnlyReason ? (
            <Text className="mb-2 text-center text-xs text-muted-foreground">{readOnlyReason}</Text>
          ) : null}
          <View className="flex-row items-end gap-2" onLayout={onComposerRowLayout}>
            <View className="min-h-[48px] max-h-32 flex-1 justify-center rounded-full border border-[#c8c5bf]  bg-primary-foreground/95 px-4 py-1">
              <TextInput
                nativeID={CHAT_INPUT_NATIVE_ID}
                value={draft}
                onChangeText={setDraft}
                onFocus={() => {
                  stickToBottomRef.current = true
                  setShowScrollToBottom(false)
                  requestAnimationFrame(() => scrollToBottom(true))
                }}
                placeholder="Message"
                placeholderTextColor={CHAT_INPUT_PLACEHOLDER}
                multiline
                editable={composerEnabled}
                underlineColorAndroid="transparent"
                className="max-h-28 bg-transparent text-base leading-5 text-[#111b21]"
                style={{
                  backgroundColor: "transparent",
                  paddingTop: Platform.OS === "ios" ? 8 : 4,
                  paddingBottom: Platform.OS === "ios" ? 8 : 4,
                  paddingHorizontal: 0,
                }}
                textAlignVertical="center"
              />
            </View>
            <Pressable
              disabled={!sendActive}
              onPress={() => void handleSend()}
              accessibilityLabel="Send message"
              className={`h-12 w-12 items-center justify-center rounded-full border bg-primary-foreground/95 active:opacity-90 ${
                composerEnabled ? "border-primary-foreground" : "border-primary-foreground/35"
              }`}
            >
              {sending ? (
                <ActivityIndicator color="#1447e6" size="small" />
              ) : (
                <Ionicons
                  name="send"
                  size={20}
                  color={sendActive ? "#1447e6" : "#1447e655"}
                  style={{ marginLeft: 2 }}
                />
              )}
            </Pressable>
          </View>
        </>
      )}
    </View>
  )

  return (
    <View className="flex-1" style={{ flex: 1, backgroundColor: CHAT_THREAD_PLAIN_BG }}>
      <View
        className="border-b border-primary/30 bg-primary-foreground px-3 pb-4"
        style={{ paddingTop: insets.top + 8 }}
      >
        <View className="min-h-14 flex-row items-center gap-2">
          <Pressable
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            className="h-11 w-11 items-center justify-center"
          >
            <Ionicons name="chevron-back" size={26} color="#000" />
          </Pressable>
          <Pressable
            disabled={conversationType !== "CLASS_GROUP"}
            onPress={() => {
              if (conversationType !== "CLASS_GROUP" || !conversationId) {
                return
              }
              const pathname =
                _role === "parent"
                  ? "/(parent)/communication/group-info"
                  : "/(teacher)/communication/group-info"
              router.push({ pathname, params: { conversationId } })
            }}
            className="min-w-0 flex-1 flex-row items-center gap-2"
          >
            <View
              className="h-12 w-12 items-center -ml-2 mt-2 justify-center overflow-hidden rounded-full"
              style={{
                borderWidth: 2,
                borderColor: "rgba(255,255,255,0.35)",
                backgroundColor: threadAvatar ? "transparent" : "rgba(0,0,0,0.2)",
              }}
            >
              {threadAvatar ? (
                <ChatConversationAvatar avatar={threadAvatar} size={44} />
              ) : (
                <Text className="text-base font-semibold text-black">{headerTitle.slice(0, 1).toUpperCase()}</Text>
              )}
            </View>
            <View className="min-w-0 flex-1 mt-1">
              <Text className="text-xl font-semibold text-black" numberOfLines={1}>
                {headerTitle}
              </Text>
              <Text className="mt-0.5 text-sm text-black/85">
                {conversationType === "CLASS_GROUP" ? "Tap for group info" : "Parent–teacher chat"}
              </Text>
            </View>
          </Pressable>
        </View>
      </View>

      <View style={{ flex: 1, minHeight: 0, backgroundColor: CHAT_THREAD_PLAIN_BG }}>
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
          <View className="flex-1 items-center justify-center gap-3 px-8">
            <Image
              source={require("../../assets/illustrations/no-content.png")}
              accessibilityIgnoresInvertColors
              className="h-40 w-56"
              resizeMode="contain"
            />
            <Text className="text-center text-lg font-semibold text-foreground">No messages yet</Text>
            <Text className="text-center text-sm leading-5 text-muted-foreground">
              {classGroupReadOnly
                ? "When admins send updates, they will show up here."
                : "Send a message below to start the conversation."}
            </Text>
          </View>
        ) : null}
        {!loading && messages.length > 0 ? (
          <KeyboardGestureArea
            interpolator="ios"
            offset={COMPOSER_CHROME_HEIGHT}
            style={{ flex: 1, minHeight: 0 }}
            textInputNativeID={CHAT_INPUT_NATIVE_ID}
          >
            <ChatMessageWallpaper enabled style={{ position: "relative" }}>
              <FlatList
                ref={flatListRef}
                style={{ flex: 1, backgroundColor: "transparent" }}
                data={listItems}
                keyExtractor={(item) => item.id}
                renderItem={renderMessageItem}
                renderScrollComponent={renderScrollComponent}
                contentContainerStyle={{
                  flexGrow: 1,
                  justifyContent: "flex-end",
                  padding: 12,
                  gap: 8,
                  paddingBottom: composerHeight + COMPOSER_MARGIN,
                }}
                maintainVisibleContentPosition={
                  loadingOlder && nextBefore
                    ? { minIndexForVisible: 0, autoscrollToTopThreshold: 24 }
                    : undefined
                }
                keyboardShouldPersistTaps="handled"
                onScroll={(event) => {
                  const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
                  const distanceFromEnd = contentSize.height - layoutMeasurement.height - contentOffset.y
                  const nearBottom = distanceFromEnd <= NEAR_BOTTOM_THRESHOLD_PX
                  stickToBottomRef.current = nearBottom
                  setShowScrollToBottom(!nearBottom)
                  if (contentOffset.y < 48 && nextBefore && !loadingOlder) {
                    void loadOlder()
                  }
                }}
                scrollEventThrottle={16}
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
                  if (messages.length > 0 && !loadingOlder && stickToBottomRef.current) {
                    scrollToBottom(false)
                  }
                }}
              />
              {showScrollToBottom ? (
                <Pressable
                  accessibilityLabel="Scroll to latest messages"
                  onPress={handlePressScrollToBottom}
                  className="absolute right-3 h-11 w-11 items-center justify-center rounded-full border border-border bg-white shadow-md active:opacity-90"
                  style={{ bottom: composerHeight + 12 }}
                >
                  <Ionicons name="chevron-down" size={22} color="#1447e6" />
                </Pressable>
              ) : null}
            </ChatMessageWallpaper>
            <KeyboardStickyView
              offset={stickyComposerOffset}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
            >
              {composer}
            </KeyboardStickyView>
          </KeyboardGestureArea>
        ) : (
          <KeyboardStickyView
            offset={stickyComposerOffset}
            style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}
          >
            {composer}
          </KeyboardStickyView>
        )}
      </View>
    </View>
  )
}