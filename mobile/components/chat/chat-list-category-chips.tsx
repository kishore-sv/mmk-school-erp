import { Pressable, ScrollView, Text, View } from "react-native"

export type ChatListCategoryFilter = "all" | "group" | "direct"

type ChatListCategoryChipsProps = {
  role: "parent" | "teacher"
  value: ChatListCategoryFilter
  onChange: (value: ChatListCategoryFilter) => void
  unreadCounts?: Partial<Record<ChatListCategoryFilter, number>>
}

const chipOrder: ChatListCategoryFilter[] = ["all", "group", "direct"]

function chipLabel(filter: ChatListCategoryFilter, role: "parent" | "teacher"): string {
  if (filter === "all") {
    return "All"
  }
  if (filter === "group") {
    return "Group"
  }
  return role === "teacher" ? "Parents" : "Teacher"
}

export function matchesChatListCategory(
  conversationType: "PRIVATE" | "CLASS_GROUP" | null,
  filter: ChatListCategoryFilter,
): boolean {
  if (filter === "all") {
    return true
  }
  if (filter === "group") {
    return conversationType === "CLASS_GROUP"
  }
  return conversationType === "PRIVATE"
}

export function ChatListCategoryChips({ role, value, onChange, unreadCounts }: ChatListCategoryChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 10 }}
      keyboardShouldPersistTaps="handled"
    >
      {chipOrder.map((filter) => {
        const active = value === filter
        const unread = unreadCounts?.[filter] ?? 0
        return (
          <Pressable
            key={filter}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(filter)}
            className={`flex-row items-center rounded-full border px-3.5 py-1.5 ${
              active ? "border-primary bg-primary" : "border-[#e9edef] bg-white"
            }`}
          >
            <Text
              className={`text-sm font-medium ${active ? "text-white" : "text-[#54656f]"}`}
            >
              {chipLabel(filter, role)}
            </Text>
            {unread > 0 ? (
              <View
                className={`ml-1.5 min-h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 ${
                  active ? "bg-white/25" : "bg-[#25d366]"
                }`}
              >
                <Text className={`text-[11px] font-semibold ${active ? "text-white" : "text-white"}`}>
                  {unread > 99 ? "99+" : unread}
                </Text>
              </View>
            ) : null}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}