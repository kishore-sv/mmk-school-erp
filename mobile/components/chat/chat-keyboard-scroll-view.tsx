import React, { forwardRef } from "react"
import type { ScrollViewProps } from "react-native"
import {
  KeyboardChatScrollView,
  type KeyboardChatScrollViewProps,
  type KeyboardChatScrollViewRef,
} from "react-native-keyboard-controller"

export type ChatKeyboardScrollViewProps = ScrollViewProps & KeyboardChatScrollViewProps

/**
 * FlatList scroll shell used by chat threads (Telegram / WhatsApp-style keyboard lift).
 * @see https://kirillzyusko.github.io/react-native-keyboard-controller/docs/guides/building-chat-app
 */
export const ChatKeyboardScrollView = forwardRef<KeyboardChatScrollViewRef, ChatKeyboardScrollViewProps>(
  ({ inverted, ...props }, ref) => (
    <KeyboardChatScrollView
      ref={ref}
      inverted={inverted}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode="interactive"
      keyboardLiftBehavior="always"
      {...props}
    />
  ),
)

ChatKeyboardScrollView.displayName = "ChatKeyboardScrollView"