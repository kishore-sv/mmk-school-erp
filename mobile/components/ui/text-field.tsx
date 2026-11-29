import type { ReactNode } from "react"
import { Text, TextInput, View } from "react-native"

type TextFieldProps = {
  label: string
  value: string
  onChangeText: (value: string) => void
  placeholder?: string
  secureTextEntry?: boolean
  autoCapitalize?: "none" | "sentences" | "words" | "characters"
  keyboardType?: "default" | "email-address" | "numeric"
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
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <View className="flex-row items-center rounded-xl border border-input bg-background px-3">
        <TextInput
          className="min-h-12 flex-1 text-base text-foreground"
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#737373"
          secureTextEntry={secureTextEntry}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          keyboardType={keyboardType}
        />
        {rightAccessory}
      </View>
      {error ? <Text className="text-sm text-destructive">{error}</Text> : null}
      {!error && helperText ? <Text className="text-sm text-muted-foreground">{helperText}</Text> : null}
    </View>
  )
}