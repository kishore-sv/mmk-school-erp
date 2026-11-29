import { ActivityIndicator, Pressable, Text } from "react-native"

type PrimaryButtonProps = {
  label: string
  onPress?: () => void
  disabled?: boolean
  loading?: boolean
}

export function PrimaryButton({ label, onPress, disabled, loading }: PrimaryButtonProps) {
  const isDisabled = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={isDisabled}
      className={`min-h-12 w-full items-center justify-center rounded-xl px-4 ${isDisabled ? "bg-primary/50" : "bg-primary"}`}
    >
      {loading ? (
        <ActivityIndicator color="#F8FAFC" />
      ) : (
        <Text className="text-base font-semibold text-primary-foreground">{label}</Text>
      )}
    </Pressable>
  )
}