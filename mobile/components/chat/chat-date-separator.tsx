import { Text, View } from "react-native"

type ChatDateSeparatorProps = {
  label: string
}

export function ChatDateSeparator({ label }: ChatDateSeparatorProps) {
  if (!label) {
    return null
  }
  return (
    <View className="items-center py-2">
      <View className="rounded-full bg-white/80 px-3 py-1">
        <Text className="text-[11px] font-medium text-muted-foreground">{label}</Text>
      </View>
    </View>
  )
}