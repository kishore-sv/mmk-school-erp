import React, { forwardRef } from "react"
import type { ScrollViewProps } from "react-native"
import {
  KeyboardChatScrollView,
  type KeyboardChatScrollViewProps,
  type KeyboardChatScrollViewRef,
} from "react-native-keyboard-controller"

export type ChatKeyboardScrollViewProps = ScrollViewProps & KeyboardChatScrollViewProps

/**
 * FlatList scroll shell for chat threads (lifts latest messages with the keyboard).
 * Auth forms use `KeyboardAwareScrollView`; chat lists need `KeyboardChatScrollView` lift behavior.
 * @see https://kirillzyusko.github.io/react-native-keyboard-controller/docs/guides/building-chat-app
 */
export const ChatKeyboardScrollView = forwardRef<KeyboardChatScrollViewRef, ChatKeyboardScrollViewProps>(
  ({ inverted, style, ...props }, ref) => (
    <KeyboardChatScrollView
      ref={ref}
      inverted={inverted}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode="interactive"
      keyboardLiftBehavior="always"
      style={[{ flex: 1, backgroundColor: "transparent" }, style]}
      {...props}
    />
  ),
)

ChatKeyboardScrollView.displayName = "ChatKeyboardScrollView"