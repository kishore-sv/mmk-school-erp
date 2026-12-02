import { Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import Toast, { type BaseToastProps } from "react-native-toast-message"

import { PRIMARY_COLOR } from "../../lib/theme-colors"

function PortalNotificationToast({ text1, text2, onPress }: BaseToastProps) {
  const insets = useSafeAreaInsets()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ marginTop: insets.top + 8, paddingHorizontal: 16, width: "100%" }}
    >
      <View
        className="flex-row items-start gap-3 rounded-2xl border border-border bg-background px-4 py-3"
        style={{
          shadowColor: "#000",
          shadowOpacity: 0.08,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        }}
      >
        <View
          className="mt-0.5 h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: "rgba(20, 71, 230, 0.1)" }}
        >
          <Ionicons name="notifications" size={20} color={PRIMARY_COLOR} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-semibold text-foreground" numberOfLines={2}>
            {text1}
          </Text>
          {text2 ? (
            <Text className="mt-0.5 text-xs leading-relaxed text-muted-foreground" numberOfLines={3}>
              {text2}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

export const portalToastConfig = {
  portalNotification: (props: BaseToastProps) => <PortalNotificationToast {...props} />,
}

export function PortalToastHost() {
  return <Toast config={portalToastConfig} topOffset={0} />
}