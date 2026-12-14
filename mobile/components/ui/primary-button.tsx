import { ActivityIndicator, Pressable, Text } from "react-native"

type PrimaryButtonProps = {
  label: string
  onPress?: () => void
  disabled?: boolean
  loading?: boolean
  className?: string
}

export function PrimaryButton({ label, onPress, disabled, loading, className }: PrimaryButtonProps) {
  const isDisabled = disabled || loading
  const buttonClassName = `min-h-12 w-full items-center justify-center rounded-xl px-4 ${isDisabled ? "bg-primary/50" : "bg-primary"} ${className}`
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={isDisabled}
      className={`min-h-12 w-full items-center justify-center rounded-xl px-4 active:opacity-80 ${isDisabled ? "bg-primary/50" : "bg-primary"} ${className}`}
    >
      {loading ? (
        <ActivityIndicator color="#F8FAFC" />
      ) : (
        <Text className="text-base font-semibold text-primary-foreground">{label}</Text>
      )}
    </Pressable>
  )
}