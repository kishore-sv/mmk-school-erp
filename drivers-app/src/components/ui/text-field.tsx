import type { ReactNode } from "react"
import { StyleSheet, Text, TextInput, View } from "react-native"

import { APP_THEME } from "@/lib/theme-colors"

type TextFieldProps = {
  label: string
  value: string
  onChangeText: (value: string) => void
  placeholder?: string
  secureTextEntry?: boolean
  autoCapitalize?: "none" | "sentences" | "words" | "characters"
  keyboardType?: "default" | "email-address" | "phone-pad" | "numeric"
  helperText?: string
  error?: string
  rightAccessory?: ReactNode
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  autoCapitalize = "none",
  keyboardType = "default",
  helperText,
  error,
  rightAccessory,
}: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text className="text-sm font-medium text-foreground" style={styles.label}>
        {label}
      </Text>
      <View className="flex-row items-center rounded-xl border border-input bg-background px-3" style={styles.inputWrap}>
        <TextInput
          className="min-h-12 flex-1 text-base text-foreground"
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={APP_THEME.mutedForeground}
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          keyboardType={keyboardType}
        />
        {rightAccessory}
      </View>
      {error ? (
        <Text className="text-sm text-destructive" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {!error && helperText ? (
        <Text className="text-sm text-muted-foreground" style={styles.helper}>
          {helperText}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    color: APP_THEME.foreground,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: APP_THEME.border,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    minHeight: 48,
    fontSize: 16,
    color: APP_THEME.foreground,
  },
  error: {
    fontSize: 14,
    color: APP_THEME.destructive,
  },
  helper: {
    fontSize: 14,
    color: APP_THEME.mutedForeground,
  },
})