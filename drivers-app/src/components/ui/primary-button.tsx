import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native"

import { APP_THEME } from "@/lib/theme-colors"

type PrimaryButtonProps = {
  label: string
  onPress?: () => void
  disabled?: boolean
  loading?: boolean
  className?: string
}

export function PrimaryButton({ label, onPress, disabled, loading, className }: PrimaryButtonProps) {
  const isDisabled = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={isDisabled}
      className={`min-h-12 w-full items-center justify-center rounded-xl px-4 active:opacity-80 ${isDisabled ? "bg-primary/50" : "bg-primary"} ${className ?? ""}`}
      style={[styles.button, isDisabled ? styles.buttonDisabled : null]}
    >
      {loading ? (
        <ActivityIndicator color="#ffffff" />
      ) : (
        <Text className="text-base font-semibold text-primary-foreground" style={styles.label}>
          {label}
        </Text>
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
    backgroundColor: APP_THEME.primary,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: APP_THEME.primaryForeground,
  },
})