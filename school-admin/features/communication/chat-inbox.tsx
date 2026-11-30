"use client"

import { useCallback, useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { fetchConversations, fetchMessages, sendMessage, type ConversationSummary } from "@/lib/realtime/chat-api"
import { connectRealtime, getRealtimeSocket } from "@/lib/realtime/socket-client"
import { RealtimeEvents, type ChatMessageDto } from "@/lib/realtime/protocol"

export function ChatInbox() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [draft, setDraft] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  const loadConversations = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await fetchConversations()
      setConversations(result.items)
      if (!selectedId && result.items[0]) {
        setSelectedId(result.items[0].id)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load conversations.")
    } finally {
      setLoading(false)
    }
  }, [selectedId])

  useEffect(() => {
    void loadConversations()
    connectRealtime("school_admin")
  }, [loadConversations])

  useEffect(() => {
    if (!selectedId) {
      setMessages([])
      return
    }
    void fetchMessages(selectedId)
      .then((result) => setMessages(result.items))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load messages."))
    const socket = getRealtimeSocket()
    if (!socket) {
      return
    }
    const onNew = (envelope: { payload?: ChatMessageDto }) => {
      if (envelope.payload?.conversationId === selectedId) {
        setMessages((prev) => [...prev, envelope.payload])
      }
    }
    socket.on(RealtimeEvents.chatMessageNew, onNew)
    socket.emit("chat:conversation:join", { conversationId: selectedId })
    return () => {
      socket.off(RealtimeEvents.chatMessageNew, onNew)
    }
  }, [selectedId])

  const onSend = async () => {
    if (!selectedId || !draft.trim()) {
      return
    }
    setSending(true)
    try {
      const idempotencyKey = crypto.randomUUID()
      const result = await sendMessage(selectedId, draft.trim(), idempotencyKey, idempotencyKey)
      setDraft("")
      setMessages((prev) => (prev.some((m) => m.id === result.message.id) ? prev : [...prev, result.message]))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Send failed.")
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading conversations…</p>
  }

  if (error) {
    return <p className="text-sm text-destructive">{error}</p>
  }

  if (conversations.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
        There are no conversations yet. Chat access rules and recipient discovery will be defined in a later task.
      </div>
    )
  }

  const selected = conversations.find((c) => c.id === selectedId)

  return (
    <div className="flex min-h-[28rem] flex-col gap-4 lg:flex-row">
      <aside className="w-full shrink-0 space-y-1 rounded-lg border p-2 lg:w-64">
        {conversations.map((conversation) => (
          <button
            key={conversation.id}
            type="button"
            className={`w-full rounded-md px-2 py-2 text-left text-sm hover:bg-muted ${conversation.id === selectedId ? "bg-muted font-medium" : ""}`}
            onClick={() => setSelectedId(conversation.id)}
          >
            {conversation.title ?? "Conversation"}
          </button>
        ))}
      </aside>
      <section className="flex min-h-96 flex-1 flex-col rounded-lg border">
        <header className="border-b px-4 py-3 text-sm font-medium">{selected?.title ?? "Conversation"}</header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((message) => (
            <div key={message.id} className="max-w-[85%] rounded-lg bg-muted px-3 py-2 text-sm">
              <p>{message.body}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">{new Date(message.createdAt).toLocaleString()}</p>
            </div>
          ))}
        </div>
        <footer className="flex gap-2 border-t p-3">
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" onKeyDown={(e) => e.key === "Enter" && void onSend()} />
          <Button type="button" disabled={sending || !draft.trim()} onClick={() => void onSend()}>
            Send
          </Button>
        </footer>
      </section>
    </div>
  )
}