"use client"

import { IconMessage, IconSend } from "@tabler/icons-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Separator } from "@/components/ui/separator"

type PortalParentTeacherChatProps = {
  role: "parent" | "teacher"
}

const copy = {
  parent: {
    subtitle: "Message your child’s teachers. Conversations are not available yet.",
    listEmpty: "No conversations with teachers yet.",
    threadEmpty: "Select a conversation to view messages. Parent–teacher chat access rules will be enabled by your school.",
  },
  teacher: {
    subtitle: "Message parents of students in your classes. Conversations are not available yet.",
    listEmpty: "No conversations with parents yet.",
    threadEmpty: "Select a conversation to view messages. Parent–teacher chat access rules will be configured by your school.",
  },
} as const

export function PortalParentTeacherChat({ role }: PortalParentTeacherChatProps) {
  const text = copy[role]

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Communication</h1>
        <p className="mt-1 text-sm text-muted-foreground">{text.subtitle}</p>
      </div>

      <Card className="flex min-h-[32rem] flex-col overflow-hidden py-0">
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside className="flex w-full shrink-0 flex-col border-b lg:w-72 lg:border-b-0 lg:border-e">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-base">Conversations</CardTitle>
              <CardDescription>Parent and teacher messages</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 items-center justify-center p-4">
              <Empty className="border-0 p-4">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <IconMessage />
                  </EmptyMedia>
                  <EmptyTitle>No conversations</EmptyTitle>
                  <EmptyDescription>{text.listEmpty}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </CardContent>
          </aside>

          <section className="flex min-h-80 min-w-0 flex-1 flex-col">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-base">Messages</CardTitle>
              <CardDescription>{text.threadEmpty}</CardDescription>
            </CardHeader>

            <div className="flex min-h-0 flex-1 flex-col">
              <MessageScrollerProvider autoScroll={false}>
                <MessageScroller className="min-h-0 flex-1">
                  <MessageScrollerViewport className="p-4">
                    <MessageScrollerContent>
                      <Empty className="my-auto min-h-48 border border-dashed">
                        <EmptyHeader>
                          <EmptyMedia variant="icon">
                            <IconMessage />
                          </EmptyMedia>
                          <EmptyTitle>Nothing to show yet</EmptyTitle>
                          <EmptyDescription>
                            When a conversation is available, message history will appear here in real time.
                          </EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    </MessageScrollerContent>
                  </MessageScrollerViewport>
                  <MessageScrollerButton />
                </MessageScroller>
              </MessageScrollerProvider>

              <Separator />

              <div className="p-4">
                <InputGroup className="h-auto min-h-10 items-end">
                  <InputGroupTextarea
                    rows={2}
                    placeholder="Write a message…"
                    disabled
                    aria-disabled
                    className="min-h-10 max-h-32"
                  />
                  <InputGroupAddon align="inline-end" className="pb-2">
                    <InputGroupButton disabled aria-label="Send message" size="icon-sm" variant="secondary">
                      <IconSend data-icon="inline" />
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <p className="mt-2 text-xs text-muted-foreground">
                  Sending is disabled until conversation access is configured.
                </p>
              </div>
            </div>
          </section>
        </div>
      </Card>
    </div>
  )
}