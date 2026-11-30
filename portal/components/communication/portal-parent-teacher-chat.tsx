"use client"

import { IconMessage, IconPlus, IconSend } from "@tabler/icons-react"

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
import { Button } from "../ui/button"
import Image from "next/image"
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar"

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
    <div className="flex flex-col h-full">
      <Card className="flex size-full flex-col overflow-hidden py-0 shadow-md">
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside className="flex w-full shrink-0 flex-col border-b lg:w-72 lg:border-b-0 lg:border-e">
            <CardHeader className="border-b py-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Conversations</CardTitle>
                <Button className="cursor-pointer" size="icon"><IconPlus /></Button>
              </div>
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
              <div className="flex items-center gap-2">
                <Avatar className="size-13 rounded-full overflow-hidden border border-border">
                  <AvatarImage src="https://github.com/shadcn.png" />
                  <AvatarFallback>CN</AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle className="text-base">John Doe</CardTitle>
                  <CardDescription className="text-sm text-muted-foreground">{text.threadEmpty}</CardDescription>
                </div>
              </div>
            </CardHeader>

            <div className="flex min-h-0 flex-1 flex-col">
              <MessageScrollerProvider autoScroll={false}>
                <MessageScroller className="min-h-0 flex-1">
                  <MessageScrollerViewport className="p-2">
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


              <div className="p-4">
                <InputGroup className="h-auto min-h-10 items-end rounded-4xl">
                  <InputGroupTextarea
                    rows={2}
                    placeholder="Write a message…"
                    // disabled
                    // aria-disabled
                    className="min-h-10 max-h-32 ml-1"
                  />
                  <InputGroupAddon align="inline-end" className="pb-2">
                    <InputGroupButton
                      // disabled={true}
                      // aria-disabled={true}
                      className="cursor-pointer rounded-full mr-1 hover:bg-primary hover:text-primary-foreground ring ring-border transition-all ease-in-out duration-300"
                      aria-label="Send message" size="icon-sm" variant="secondary">
                      <IconSend data-icon="inline" />
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            </div>
          </section>
        </div>
      </Card>
    </div>
  )
}