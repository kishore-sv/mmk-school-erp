"use client"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
} from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"

const demoMessages = [
  {
    id: "m1",
    align: "start" as const,
    name: "Priya Sharma",
    initials: "PS",
    text: "Ananya did well in today's maths test. I've shared the class worksheet in the diary.",
    time: "9:12 AM",
    bubbleVariant: "muted" as const,
  },
  {
    id: "m2",
    align: "end" as const,
    name: "Sunita Mehta",
    initials: "SM",
    text: "Thank you. We'll go through the worksheet this evening.",
    time: "9:18 AM",
    bubbleVariant: "default" as const,
  },
  {
    id: "m3",
    align: "start" as const,
    name: "Priya Sharma",
    initials: "PS",
    text: "Please submit the parent–teacher meet RSVP by Friday.",
    time: "9:20 AM",
    bubbleVariant: "muted" as const,
  },
]

export function CommunicationChatPreview() {
  return (
    <Card className="shadow-none">
      <CardHeader className="border-b">
        <CardTitle className="text-base">Parent–teacher messaging</CardTitle>
        <CardDescription>
          Illustrative thread in the school portal. Real conversations follow the rules your school enables.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <MessageScrollerProvider autoScroll={false}>
          <MessageScroller className="h-80">
            <MessageScrollerViewport className="p-4">
              <MessageScrollerContent>
                {demoMessages.map((message) => (
                  <MessageScrollerItem key={message.id} messageId={message.id}>
                    <MessageGroup className="mb-4 last:mb-0">
                      <Message align={message.align}>
                        {message.align === "start" ? (
                          <MessageAvatar>
                            <Avatar size="sm">
                              <AvatarFallback>{message.initials}</AvatarFallback>
                            </Avatar>
                          </MessageAvatar>
                        ) : null}
                        <MessageContent>
                          {message.align === "start" ? <MessageHeader>{message.name}</MessageHeader> : null}
                          <Bubble variant={message.bubbleVariant} align={message.align}>
                            <BubbleContent>{message.text}</BubbleContent>
                          </Bubble>
                          <MessageFooter>{message.time}</MessageFooter>
                        </MessageContent>
                      </Message>
                    </MessageGroup>
                  </MessageScrollerItem>
                ))}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      </CardContent>
    </Card>
  )
}