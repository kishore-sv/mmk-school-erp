import { Linking, Pressable, ScrollView, Text, View } from "react-native"
import { Image } from "expo-image"
import { Ionicons } from "@expo/vector-icons"

import { formatAnnouncementInboxDateTime } from "../../lib/format-display-date"
import type { AnnouncementInboxDto } from "../../types/announcements"
import { resolveAssetUrl } from "../../utils/resolve-asset-url"

export function AnnouncementMessageDetail({
  item,
  onDownload,
}: {
  item: AnnouncementInboxDto
  onDownload: (attachmentId: string) => void
}) {
  const attachmentCount = item.attachments?.length ?? item.attachmentCount ?? 0
  const fromName = item.fromName ?? (item.scope === "platform" ? "MMK Platform" : "School")
  const footerImage = resolveAssetUrl(item.footer?.imageUrl)

  return (
    <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
      <Text className="text-xl font-semibold leading-snug text-foreground">{item.title}</Text>
      <View className="mt-4 flex-row flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
        <View>
          <Text className="text-sm font-medium text-foreground">{fromName}</Text>
          <Text className="text-xs text-muted-foreground">to me</Text>
        </View>
        <Text className="shrink-0 text-xs text-muted-foreground sm:text-sm">
          {formatAnnouncementInboxDateTime(item.publishedAt)}
        </Text>
      </View>
      <Text className="mt-4 text-sm leading-relaxed text-foreground" style={{ flexShrink: 1 }}>
        {item.body}
      </Text>
      {attachmentCount > 0 ? (
        <View className="mt-6 gap-2">
          <Text className="text-sm font-medium text-foreground">Attachments ({attachmentCount})</Text>
          {(item.attachments ?? []).map((file) => (
            <Pressable
              key={file.id}
              accessibilityRole="button"
              onPress={() => onDownload(file.id)}
              className="flex-row items-center gap-2 py-1"
            >
              <Ionicons name="attach-outline" size={18} color="#1447e6" />
              <Text className="flex-1 text-sm text-primary">{file.displayName}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {item.footer?.enabled ? (
        <View className="mt-6 border-t border-border pt-4">
          {item.footer.bodyText?.trim() ? (
            <Text className="text-sm leading-relaxed text-muted-foreground">{item.footer.bodyText}</Text>
          ) : null}
          {footerImage ? (
            <Image
              source={{ uri: footerImage }}
              style={{ marginTop: item.footer.bodyText?.trim() ? 16 : 0, height: 80, width: "100%", maxWidth: 280 }}
              contentFit="contain"
              accessibilityIgnoresInvertColors
            />
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  )
}