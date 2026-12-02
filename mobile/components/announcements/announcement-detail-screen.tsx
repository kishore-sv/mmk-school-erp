import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Linking, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useLocalSearchParams } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { usePortalInboxOptional } from "../../hooks/use-portal-inbox"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import {
  downloadInboxAttachment,
  getInboxAnnouncement,
  markInboxRead,
} from "../../services/portal/announcements-api"
import type { AnnouncementInboxDto } from "../../types/announcements"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { AnnouncementMessageDetail } from "./announcement-message-detail"
import { AnnouncementsEmptyState } from "./announcements-empty-state"

export function AnnouncementDetailScreen({
  showBack = true,
}: {
  showBack?: boolean
}) {
  const insets = useSafeAreaInsets()
  const { inboxId } = useLocalSearchParams<{ inboxId: string }>()
  const { user, getAccessToken, ready } = useAuth()
  const portalInbox = usePortalInboxOptional()
  const [item, setItem] = useState<AnnouncementInboxDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const id = typeof inboxId === "string" ? inboxId : null
    if (!user || !id) {
      setLoading(false)
      return
    }
    const token = getAccessToken()
    if (!token) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const { item: row } = await getInboxAnnouncement(user.schoolCode, token, id)
      setItem(row)
      await markInboxRead(user.schoolCode, token, id).catch(() => undefined)
      void portalInbox?.reconcileAnnouncements()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Announcement could not be opened.")
      setItem(null)
    } finally {
      setLoading(false)
    }
  }, [user, getAccessToken, inboxId])

  useEffect(() => {
    if (!ready) return
    void load()
  }, [load, ready])

  async function onDownload(attachmentId: string) {
    if (!item || !user) return
    const token = getAccessToken()
    if (!token) return
    try {
      const link = await downloadInboxAttachment(user.schoolCode, token, item.announcementId, attachmentId)
      await Linking.openURL(link.url)
    } catch {
      /* user can retry */
    }
  }

  const showChildSwitcher = user?.role === "parent"

  return (
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      <ScreenHeader title="Message" showBack={showBack} right={showChildSwitcher ? undefined : null} />
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={PRIMARY_COLOR} />
        </View>
      ) : error ? (
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="Could not open"
          description={error}
          actionLabel="Try again"
          onAction={() => void load()}
        />
      ) : item ? (
        <AnnouncementMessageDetail item={item} onDownload={(id) => void onDownload(id)} />
      ) : (
        <AnnouncementsEmptyState
          compact
          title="Select an announcement"
          description="Choose one from the list to read the full message here."
        />
      )}
    </View>
  )
}