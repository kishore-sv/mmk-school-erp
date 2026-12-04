import { Pressable } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { useState } from "react"

import { TextField } from "../ui/text-field"

type PasswordInputFieldProps = {
  label: string
  value: string
  onChangeText: (value: string) => void
  placeholder?: string
  error?: string
}

export function PasswordInputField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
}: PasswordInputFieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <TextField
      label={label}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      secureTextEntry={!visible}
      autoCapitalize="none"
      error={error}
      rightAccessory={
        <Pressable accessibilityRole="button" onPress={() => setVisible((current) => !current)} className="p-2">
          <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={20} color="#737373" />
        </Pressable>
      }
    />
  )
}