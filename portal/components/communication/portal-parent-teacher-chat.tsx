"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  IconArrowLeft,
  IconLoader2,
  IconMessage,
  IconPlus,
  IconSearch,
  IconSend,
} from "@tabler/icons-react"

import "@/components/chat/chat-conversation-wallpaper.css"

import { ChatConversationAvatar } from "@/components/chat/chat-conversation-avatar"
import {
  ChatListCategoryChips,
  matchesChatListCategory,
  type ChatListCategoryFilter,
} from "@/components/chat/chat-list-category-chips"
import { ChatGroupInfoPanel } from "@/components/chat/chat-group-info-panel"
import { ChatDateSeparator } from "@/components/chat/chat-date-separator"
import { ChatMessageReceipt } from "@/components/chat/chat-message-receipt"
import { PortalEmptyState } from "@/components/portal-empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import { Input } from "@/components/ui/input"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Skeleton } from "@/components/ui/skeleton"
import { usePortalSession } from "@/components/portal-session-provider"
import {
  fetchConversationMessages,
  fetchConversations,
  markConversationRead,
  openPrivateConversation,
  searchTeacherChatContacts,
  sendConversationMessage,
  type ConversationListItem,
  type TeacherChatContact,
} from "@/lib/chat/api"
import { buildChatThreadListItems } from "@/lib/chat/chat-thread-list-items"
import { mergePeerLastReadAt } from "@/lib/chat/message-read-receipt"
import {
  CHAT_CHANGED_EVENT,
  CHAT_MESSAGE_NEW_EVENT,
  CHAT_READ_UPDATE_EVENT,
  useChatRealtime,
} from "@/lib/chat/use-chat-realtime"
import { homeForRole } from "@/lib/navigation"
import type { ApiFailure } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { RealtimeEvents, type ChatMessageDto, type ChatReadUpdatePayload } from "@/lib/realtime/protocol"
import { getRealtimeSocket } from "@/lib/realtime/socket-client"
import { cn } from "@/lib/utils"

type PortalParentTeacherChatProps = {
  role: "parent" | "teacher"
}

function conversationTitle(item: ConversationListItem): string {
  if (item.title?.trim()) {
    return item.title.trim()
  }
  const classLabel =
    item.gradeName && item.sectionName
      ? `${item.gradeName} · ${item.sectionName}`
      : item.gradeName ?? item.sectionName ?? null
  if (item.studentName && classLabel) {
    return `${item.studentName} (${classLabel})`
  }
  return item.studentName ?? classLabel ?? "Conversation"
}

function conversationSubtitle(item: ConversationListItem): string | null {
  if (item.conversationType === "CLASS_GROUP") {
    return "Class group"
  }
  if (item.conversationType === "PRIVATE") {
    return "Private chat"
  }
  return null
}

function isOwnMessage(message: ChatMessageDto, accountId: string, role: "parent" | "teacher"): boolean {
  const kind = role === "teacher" ? "portal_teacher" : "portal_parent"
  return message.senderKind === kind && message.senderId === accountId
}

function formatListTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ""
  }
  const now = new Date()
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  if (sameDay) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(date)
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
  }).format(date)
}

export function PortalParentTeacherChat({ role }: PortalParentTeacherChatProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const conversationIdFromUrl = searchParams.get("conversationId")?.trim() || null

  const { user, ready } = usePortalSession()
  useChatRealtime()

  const [conversations, setConversations] = useState<ConversationListItem[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [listQuery, setListQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<ChatListCategoryFilter>("all")

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messagesError, setMessagesError] = useState<string | null>(null)
  const [olderBefore, setOlderBefore] = useState<string | null>(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [peerLastReadAt, setPeerLastReadAt] = useState<string | null>(null)

  const [draft, setDraft] = useState("")
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [groupInfoOpen, setGroupInfoOpen] = useState(false)

  const [contactOpen, setContactOpen] = useState(false)
  const [contactQuery, setContactQuery] = useState("")
  const [contacts, setContacts] = useState<TeacherChatContact[]>([])
  const [contactsLoading, setContactsLoading] = useState(false)
  const [contactsError, setContactsError] = useState<string | null>(null)
  const [openingContact, setOpeningContact] = useState(false)

  const joinedRoomRef = useRef<string | null>(null)
  const joinedSocketIdRef = useRef<string | null>(null)
  const selectedIdRef = useRef<string | null>(null)
  const accountIdRef = useRef("")

  const selectConversation = useCallback(
    (conversationId: string, options?: { syncUrl?: boolean }) => {
      setSelectedId(conversationId)
      if (options?.syncUrl === false) {
        return
      }
      const params = new URLSearchParams(searchParams.toString())
      params.set("conversationId", conversationId)
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    },
    [pathname, router, searchParams],
  )

  const clearConversation = useCallback(() => {
    setSelectedId(null)
    setGroupInfoOpen(false)
    const params = new URLSearchParams(searchParams.toString())
    params.delete("conversationId")
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [pathname, router, searchParams])

  const selected = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId],
  )

  const messageListItems = useMemo(() => buildChatThreadListItems(messages), [messages])

  const unreadByCategory = useMemo(() => {
    const counts: Partial<Record<ChatListCategoryFilter, number>> = { all: 0, group: 0, direct: 0 }
    for (const item of conversations) {
      counts.all = (counts.all ?? 0) + item.unreadCount
      if (item.conversationType === "CLASS_GROUP") {
        counts.group = (counts.group ?? 0) + item.unreadCount
      } else if (item.conversationType === "PRIVATE") {
        counts.direct = (counts.direct ?? 0) + item.unreadCount
      }
    }
    return counts
  }, [conversations])

  const filteredConversations = useMemo(() => {
    const q = listQuery.trim().toLowerCase()
    const matched = conversations.filter((item) => {
      if (!matchesChatListCategory(item.conversationType, categoryFilter)) {
        return false
      }
      if (!q) {
        return true
      }
      const haystack = [
        conversationTitle(item),
        item.lastMessagePreview ?? "",
        item.studentName ?? "",
        item.gradeName ?? "",
        item.sectionName ?? "",
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(q)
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
  }, [categoryFilter, conversations, listQuery])

  const refreshConversationList = useCallback(async (preferId?: string | null) => {
    setListError(null)
    try {
      const result = await fetchConversations()
      setConversations(result.items)
      if (preferId) {
        setSelectedId(preferId)
      } else {
        const current = selectedIdRef.current
        if (current && !result.items.some((c) => c.id === current)) {
          setSelectedId(result.items[0]?.id ?? null)
        }
      }
    } catch (e) {
      const failure = e as ApiFailure
      if (failure?.code === "FEATURE_NOT_ENABLED") {
        router.replace(homeForRole(role))
        return
      }
      setListError(e instanceof Error ? e.message : "Could not load conversations.")
    } finally {
      setListLoading(false)
    }
  }, [])

  const joinConversationRoom = useCallback((conversationId: string) => {
    const socket = getRealtimeSocket()
    if (!socket) {
      return
    }
    const alreadyJoined =
      joinedRoomRef.current === conversationId && joinedSocketIdRef.current === socket.id
    if (alreadyJoined) {
      return
    }
    joinedRoomRef.current = conversationId
    joinedSocketIdRef.current = socket.id ?? null
    socket.emit("chat:conversation:join", { conversationId })
  }, [])

  useEffect(() => {
    const socket = getRealtimeSocket()
    if (!socket || !selectedId) {
      return
    }
    const rejoinActiveConversation = () => {
      joinedSocketIdRef.current = null
      joinConversationRoom(selectedId)
    }
    socket.on("connect", rejoinActiveConversation)
    socket.on(RealtimeEvents.connectionReady, rejoinActiveConversation)
    return () => {
      socket.off("connect", rejoinActiveConversation)
      socket.off(RealtimeEvents.connectionReady, rejoinActiveConversation)
    }
  }, [joinConversationRoom, selectedId])

  const loadMessages = useCallback(async (conversationId: string) => {
    setMessagesLoading(true)
    setMessagesError(null)
    setOlderBefore(null)
    setPeerLastReadAt(null)
    try {
      const result = await fetchConversationMessages(conversationId)
      setMessages(result.items)
      setOlderBefore(result.nextBefore)
      setPeerLastReadAt(result.peerLastReadAt ?? null)
      await markConversationRead(conversationId)
      joinConversationRoom(conversationId)
      void refreshConversationList()
    } catch (e) {
      setMessagesError(e instanceof Error ? e.message : "Could not load messages.")
      setMessages([])
      setPeerLastReadAt(null)
    } finally {
      setMessagesLoading(false)
    }
  }, [joinConversationRoom, refreshConversationList])

  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  useEffect(() => {
    if (!ready) {
      return
    }
    void refreshConversationList(conversationIdFromUrl)
    const onChange = () => void refreshConversationList()
    window.addEventListener(CHAT_CHANGED_EVENT, onChange)
    return () => window.removeEventListener(CHAT_CHANGED_EVENT, onChange)
  }, [ready, refreshConversationList, conversationIdFromUrl])

  useEffect(() => {
    if (conversationIdFromUrl) {
      if (conversationIdFromUrl !== selectedId) {
        setSelectedId(conversationIdFromUrl)
      }
      return
    }
    if (selectedId) {
      setSelectedId(null)
    }
  }, [conversationIdFromUrl, selectedId])

  useEffect(() => {
    if (!selectedId) {
      setMessages([])
      setPeerLastReadAt(null)
      return
    }
    void loadMessages(selectedId)
  }, [selectedId, loadMessages])

  useEffect(() => {
    const onNew = (event: Event) => {
      const detail = (event as CustomEvent<ChatMessageDto>).detail
      if (!detail?.conversationId) {
        return
      }
      if (detail.conversationId === selectedIdRef.current) {
        setMessages((prev) => (prev.some((m) => m.id === detail.id) ? prev : [...prev, detail]))
        void markConversationRead(detail.conversationId).then(() => refreshConversationList())
      } else {
        void refreshConversationList()
      }
    }
    window.addEventListener(CHAT_MESSAGE_NEW_EVENT, onNew)
    return () => window.removeEventListener(CHAT_MESSAGE_NEW_EVENT, onNew)
  }, [refreshConversationList])

  useEffect(() => {
    const onRead = (event: Event) => {
      const detail = (event as CustomEvent<ChatReadUpdatePayload>).detail
      if (!detail?.conversationId || detail.conversationId !== selectedIdRef.current) {
        return
      }
      if (detail.readerId === accountIdRef.current) {
        return
      }
      setPeerLastReadAt((prev) => mergePeerLastReadAt(prev, detail.readAt))
    }
    window.addEventListener(CHAT_READ_UPDATE_EVENT, onRead)
    return () => window.removeEventListener(CHAT_READ_UPDATE_EVENT, onRead)
  }, [])

  const loadOlder = useCallback(async () => {
    if (!selectedId || !olderBefore || loadingOlder) {
      return
    }
    setLoadingOlder(true)
    try {
      const result = await fetchConversationMessages(selectedId, olderBefore)
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id))
        const merged = [...result.items.filter((m) => !seen.has(m.id)), ...prev]
        return merged
      })
      setPeerLastReadAt((prev) => mergePeerLastReadAt(prev, result.peerLastReadAt ?? null))
      setOlderBefore(result.nextBefore)
    } catch {
      /* keep existing messages */
    } finally {
      setLoadingOlder(false)
    }
  }, [selectedId, olderBefore, loadingOlder])

  const handleSend = useCallback(async () => {
    if (!selectedId || !selected?.canSend || !draft.trim() || sending) {
      return
    }
    setSending(true)
    setSendError(null)
    const body = draft.trim()
    const idempotencyKey = crypto.randomUUID()
    try {
      const result = await sendConversationMessage(selectedId, body, idempotencyKey)
      setDraft("")
      setMessages((prev) => (prev.some((m) => m.id === result.message.id) ? prev : [...prev, result.message]))
      void refreshConversationList()
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Message could not be sent.")
    } finally {
      setSending(false)
    }
  }, [selectedId, selected?.canSend, draft, sending, refreshConversationList])

  useEffect(() => {
    if (!contactOpen || role !== "teacher") {
      return
    }
    const timer = window.setTimeout(() => {
      setContactsLoading(true)
      setContactsError(null)
      void searchTeacherChatContacts(contactQuery)
        .then((result) => setContacts(result.items))
        .catch((e) => setContactsError(e instanceof Error ? e.message : "Could not search contacts."))
        .finally(() => setContactsLoading(false))
    }, 300)
    return () => window.clearTimeout(timer)
  }, [contactOpen, contactQuery, role])

  const openContactChat = useCallback(
    async (contact: TeacherChatContact) => {
      setOpeningContact(true)
      setContactsError(null)
      try {
        let conversationId = contact.conversationId
        if (!conversationId) {
          const result = await openPrivateConversation(contact.studentId, contact.parentAccountId)
          conversationId = result.conversation.id
        }
        setContactOpen(false)
        setContactQuery("")
        await refreshConversationList(conversationId)
        selectConversation(conversationId)
      } catch (e) {
        setContactsError(e instanceof Error ? e.message : "Could not open conversation.")
      } finally {
        setOpeningContact(false)
      }
    },
    [refreshConversationList],
  )

  const accountId = user?.accountId ?? ""

  useEffect(() => {
    accountIdRef.current = accountId
  }, [accountId])

  const showPrivateReceipts = selected?.conversationType === "PRIVATE"
  const mobileThreadOpen = Boolean(selected)

  return (
    <div className="flex min-h-0 flex-1 flex-col max-lg:-mx-4 max-lg:-mb-4">
      <Card className="flex min-h-0 flex-1 flex-col overflow-hidden py-0 shadow-md max-lg:rounded-none max-lg:border-0 max-lg:shadow-none">
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside
            className={cn(
              "flex min-h-0 w-full shrink-0 flex-col border-b lg:w-80 lg:border-b-0 lg:border-e",
              mobileThreadOpen ? "max-lg:hidden" : "max-lg:flex-1",
            )}
          >
            <CardHeader className="shrink-0 space-y-3 border-b py-4">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">Conversations</CardTitle>
                {role === "teacher" ? (
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    aria-label="Start private chat"
                    onClick={() => setContactOpen(true)}
                  >
                    <IconPlus />
                  </Button>
                ) : null}
              </div>
              <CardDescription className="max-lg:hidden">
                {role === "teacher"
                  ? "Message parents of students in your classes."
                  : "Message your child’s teachers."}
              </CardDescription>
              <div className="relative">
                <IconSearch className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
                <Input
                  value={listQuery}
                  onChange={(e) => setListQuery(e.target.value)}
                  placeholder="Search conversations…"
                  className="pl-8"
                />
              </div>
              <ChatListCategoryChips
                role={role}
                value={categoryFilter}
                onChange={setCategoryFilter}
                unreadCounts={unreadByCategory}
              />
            </CardHeader>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {listLoading ? (
                <div className="space-y-2 overflow-y-auto p-4">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : listError ? (
                <div className="text-destructive overflow-y-auto p-4 text-sm">{listError}</div>
              ) : filteredConversations.length === 0 ? (
                <div className="flex min-h-0 flex-1 overflow-y-auto p-4">
                  <PortalEmptyState
                    className="w-full border-0 py-8"
                    title={
                      conversations.length === 0
                        ? "No conversations yet"
                        : categoryFilter !== "all"
                          ? "No chats in this category"
                          : "No matches"
                    }
                    description={
                      conversations.length === 0
                        ? role === "teacher"
                          ? "Class groups and parent chats appear here once your school enables messaging."
                          : "When your school enables parent–teacher chat, conversations will show up here."
                        : categoryFilter !== "all"
                          ? "Switch to All or pick another category."
                          : "Try a different search term."
                    }
                    illustrationSrc="/illustrations/list_empty_dark.svg"
                  />
                </div>
              ) : (
                <ul className="divide-y min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  {filteredConversations.map((item) => {
                    const active = item.id === selectedId
                    const typeLabel = conversationSubtitle(item)
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => selectConversation(item.id)}
                          className={cn(
                            "hover:bg-muted/60 flex w-full gap-3 px-4 py-3 text-left transition-colors",
                            active && "bg-muted",
                          )}
                        >
                          <ChatConversationAvatar
                            avatar={item.avatar}
                            size="lg"
                            className="mt-0.5"
                            gradeName={item.gradeName}
                            sectionName={item.sectionName}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium">{conversationTitle(item)}</span>
                                {typeLabel ? (
                                  <p className="text-muted-foreground mt-0.5 text-xs">{typeLabel}</p>
                                ) : null}
                              </div>
                              <div className="flex shrink-0 flex-col items-end gap-1">
                                <span className="text-muted-foreground text-[10px]">{formatListTime(item.updatedAt)}</span>
                                {item.unreadCount > 0 ? (
                                  <Badge variant="destructive" className="h-5 min-w-5 justify-center px-1 text-[10px]">
                                    {item.unreadCount > 99 ? "99+" : item.unreadCount}
                                  </Badge>
                                ) : null}
                              </div>
                            </div>
                            {item.lastMessagePreview ? (
                              <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">{item.lastMessagePreview}</p>
                            ) : null}
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </aside>

          <section
            className={cn(
              "min-h-0 min-w-0 flex-1 flex-col",
              mobileThreadOpen ? "flex" : "hidden lg:flex",
            )}
          >
            {!selected ? (
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6 max-lg:hidden">
                <PortalEmptyState
                  className="max-w-md border-0"
                  title="Select a conversation"
                  description={
                    role === "teacher"
                      ? "Pick a thread from the list, or start a private chat with a parent."
                      : "Pick a conversation from the list to read and reply to messages."
                  }
                  illustrationSrc="/illustrations/list_empty_dark.svg"
                />
              </div>
            ) : (
              <>
                <CardHeader className="shrink-0 space-y-0 border-b py-3">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0 lg:hidden"
                      aria-label="Back to conversations"
                      onClick={clearConversation}
                    >
                      <IconArrowLeft className="size-5" />
                    </Button>
                    <button
                      type="button"
                      className={cn(
                        "flex min-w-0 flex-1 items-center gap-3 text-left",
                        selected.conversationType === "CLASS_GROUP" && "rounded-lg transition-colors hover:bg-muted/50",
                      )}
                      disabled={selected.conversationType !== "CLASS_GROUP"}
                      onClick={() => {
                        if (selected.conversationType === "CLASS_GROUP") {
                          setGroupInfoOpen(true)
                        }
                      }}
                    >
                      <ChatConversationAvatar
                        avatar={selected.avatar}
                        size="lg"
                        className="shrink-0"
                        gradeName={selected.gradeName}
                        sectionName={selected.sectionName}
                      />
                      <div className="min-w-0">
                        <CardTitle className="truncate text-base">{conversationTitle(selected)}</CardTitle>
                        <CardDescription className="truncate text-sm">
                          {[selected.studentName, selected.gradeName, selected.sectionName].filter(Boolean).join(" · ") ||
                            conversationSubtitle(selected) ||
                            "Messages"}
                        </CardDescription>
                      </div>
                    </button>
                  </div>
                </CardHeader>
                {selected.conversationType === "CLASS_GROUP" ? (
                  <ChatGroupInfoPanel
                    conversationId={selected.id}
                    open={groupInfoOpen}
                    onOpenChange={setGroupInfoOpen}
                  />
                ) : null}

                <div className="flex min-h-0 flex-1 flex-col">
                  {messagesLoading ? (
                    <div className="flex flex-1 items-center justify-center p-6">
                      <IconLoader2 className="text-muted-foreground size-6 animate-spin" />
                    </div>
                  ) : messagesError ? (
                    <div className="text-destructive flex flex-1 items-center justify-center p-6 text-sm">{messagesError}</div>
                  ) : (
                    <MessageScrollerProvider autoScroll>
                      <MessageScroller
                        className={cn(
                          "min-h-0 flex-1 bg-transparent",
                          messages.length > 0 && "portal-chat-conversation-wallpaper",
                        )}
                      >
                        <MessageScrollerViewport className="bg-transparent p-4">
                          <MessageScrollerContent className="gap-3">
                            {olderBefore ? (
                              <div className="flex justify-center pb-2">
                                <Button type="button" variant="ghost" size="sm" disabled={loadingOlder} onClick={() => void loadOlder()}>
                                  {loadingOlder ? <IconLoader2 className="size-4 animate-spin" /> : "Load earlier messages"}
                                </Button>
                              </div>
                            ) : null}
                            {messages.length === 0 ? (
                              <PortalEmptyState
                                className="my-auto min-h-40 border border-dashed py-8"
                                title="No messages yet"
                                description={
                                  selected.conversationType === "CLASS_GROUP" && !selected.canSend
                                    ? "When admins send updates, they will show up here."
                                    : "Send a message to start the conversation."
                                }
                                illustrationSrc="/illustrations/list_empty_dark.svg"
                              />
                            ) : (
                              messageListItems.map((item) => {
                                if (item.kind === "date") {
                                  return <ChatDateSeparator key={item.id} label={item.label} />
                                }
                                const message = item.message
                                const own = isOwnMessage(message, accountId, role)
                                const showPeerAvatar =
                                  !own && selected.conversationType === "PRIVATE" && selected.avatar.kind !== "class_group"
                                return (
                                  <MessageScrollerItem
                                    key={message.id}
                                    className={cn("flex items-end gap-2", own ? "justify-end" : "justify-start")}
                                  >
                                    {showPeerAvatar ? (
                                      <ChatConversationAvatar
                                        avatar={selected.avatar}
                                        size="sm"
                                        className="mb-0.5"
                                        gradeName={selected.gradeName}
                                        sectionName={selected.sectionName}
                                      />
                                    ) : null}
                                    <div
                                      className={cn(
                                        "max-w-[min(100%,28rem)] rounded-2xl px-3 py-2 text-sm shadow-sm",
                                        own
                                          ? "bg-primary text-primary-foreground rounded-br-md"
                                          : "rounded-bl-md border border-border/60 bg-white text-foreground",
                                      )}
                                    >
                                      <p className="whitespace-pre-wrap break-words">{message.body}</p>
                                      <div
                                        className={cn(
                                          "mt-1 flex items-center gap-1 text-[10px] opacity-80",
                                          own ? "justify-end text-primary-foreground/80" : "text-muted-foreground",
                                        )}
                                      >
                                        <span>{formatDisplayDateTime(message.createdAt)}</span>
                                        {own && showPrivateReceipts ? (
                                          <ChatMessageReceipt
                                            messageCreatedAt={message.createdAt}
                                            peerLastReadAt={peerLastReadAt}
                                          />
                                        ) : null}
                                      </div>
                                    </div>
                                  </MessageScrollerItem>
                                )
                              })
                            )}
                          </MessageScrollerContent>
                        </MessageScrollerViewport>
                        <MessageScrollerButton />
                      </MessageScroller>
                    </MessageScrollerProvider>
                  )}

                  <div className="shrink-0 border-t p-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:p-4">
                    {selected.conversationType === "CLASS_GROUP" && !selected.canSend ? (
                      <p className="text-muted-foreground py-2 text-center text-sm">
                        {selected.readOnlyReason ?? "Only teachers can send messages"}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {!selected.canSend && selected.readOnlyReason ? (
                          <p className="text-muted-foreground text-xs">{selected.readOnlyReason}</p>
                        ) : null}
                        {sendError ? <p className="text-destructive text-xs">{sendError}</p> : null}
                        <InputGroup className="h-auto min-h-10 items-end rounded-4xl">
                          <InputGroupTextarea
                            rows={2}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault()
                                void handleSend()
                              }
                            }}
                            placeholder="Write a message…"
                            disabled={!selected.canSend || sending}
                            className="min-h-10 max-h-32 ml-1"
                          />
                          <InputGroupAddon align="inline-end" className="pb-2">
                            <InputGroupButton
                              type="button"
                              disabled={!selected.canSend || sending || !draft.trim()}
                              onClick={() => void handleSend()}
                              className="mr-1 rounded-full ring ring-border transition-all duration-300 ease-in-out hover:bg-primary hover:text-primary-foreground"
                              aria-label="Send message"
                              size="icon-sm"
                              variant="secondary"
                            >
                              {sending ? (
                                <IconLoader2 className="size-4 animate-spin" data-icon="inline" />
                              ) : (
                                <IconSend data-icon="inline" />
                              )}
                            </InputGroupButton>
                          </InputGroupAddon>
                        </InputGroup>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </Card>

      {role === "teacher" ? (
        <Dialog open={contactOpen} onOpenChange={setContactOpen}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Message a parent</DialogTitle>
              <DialogDescription>Search students in your class sections to start or open a private chat.</DialogDescription>
            </DialogHeader>
            <ContactSearchInput
              value={contactQuery}
              onChange={setContactQuery}
              placeholder="Search by student or parent name…"
            />
            <div className="max-h-80 overflow-y-auto rounded-lg border">
              {contactsLoading ? (
                <div className="text-muted-foreground flex items-center justify-center gap-2 p-6 text-sm">
                  <IconLoader2 className="size-4 animate-spin" />
                  Searching…
                </div>
              ) : contactsError ? (
                <p className="text-destructive p-4 text-sm">{contactsError}</p>
              ) : contacts.length === 0 ? (
                <p className="text-muted-foreground flex items-center gap-2 p-4 text-sm">
                  <IconMessage className="size-4 shrink-0" />
                  No contacts found. Try another search.
                </p>
              ) : (
                <ul className="divide-y">
                  {contacts.map((contact) => (
                    <li key={`${contact.studentId}-${contact.parentAccountId}`}>
                      <button
                        type="button"
                        disabled={openingContact}
                        className="hover:bg-muted/60 flex w-full gap-3 px-4 py-3 text-left disabled:opacity-60"
                        onClick={() => void openContactChat(contact)}
                      >
                        <ChatConversationAvatar
                          avatar={{
                            kind: "parent",
                            photoUrl: null,
                            seed: contact.parentProfileId,
                            displayName: contact.parentName,
                          }}
                          size="lg"
                        />
                        <div className="min-w-0 flex flex-1 flex-col gap-0.5">
                        <span className="text-sm font-medium">{contact.parentName}</span>
                        <span className="text-muted-foreground text-xs">
                          {contact.studentName}
                          {contact.studentNumber ? ` (${contact.studentNumber})` : ""} · {contact.gradeName} {contact.sectionName}
                        </span>
                        {contact.relationshipType ? (
                          <span className="text-muted-foreground text-[10px] capitalize">{contact.relationshipType}</span>
                        ) : null}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  )
}

function ContactSearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <div className="relative">
      <IconSearch className="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-8" />
    </div>
  )
}