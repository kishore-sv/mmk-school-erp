import type { ReactNode } from "react"
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native"

import { APP_THEME } from "@/lib/theme-colors"

type DestructiveButtonProps = {
  label: string
  icon?: ReactNode
  onPress?: () => void
  disabled?: boolean
  loading?: boolean
  className?: string
}

export function DestructiveButton({ label, icon, onPress, disabled, loading, className }: DestructiveButtonProps) {
  const isDisabled = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={isDisabled}
      className={`min-h-12 w-full items-center justify-center rounded-xl px-4 active:opacity-80 ${isDisabled ? "bg-destructive/50" : "bg-destructive"} ${className ?? ""}`}
      style={[styles.button, isDisabled ? styles.buttonDisabled : null]}
    >
      {loading ? (
        <ActivityIndicator color="#ffffff" />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon}
          <Text className="text-base font-semibold text-destructive-foreground" style={styles.label}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: APP_THEME.destructive,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#ffffff",
  },
})