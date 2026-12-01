import { expect, test } from "bun:test"

import type { NotificationDto } from "../../../realtime/protocol"
import { buildMobilePushNavigationData } from "./push-navigation-payload"

test("buildMobilePushNavigationData includes deep link fields for announcements", () => {
  const dto: NotificationDto = {
    id: "00000000-0000-4000-8000-000000000099",
    title: "Holiday notice",
    body: "Open to read the full announcement.",
    readAt: null,
    createdAt: new Date().toISOString(),
    type: "ANNOUNCEMENT_PUBLISHED",
    actionKey: "announcements.detail",
    metadata: {
      actionKey: "announcements.detail",
      actionParams: { announcementId: "00000000-0000-4000-8000-0000000000aa" },
    },
  }
  const data = buildMobilePushNavigationData(dto, "portal_parent")
  expect(data.notificationId).toBe(dto.id)
  expect(data.actionKey).toBe("announcements.detail")
  expect(data.notificationType).toBe("ANNOUNCEMENT_PUBLISHED")
  expect(data.mobileActionHref).toContain("/(parent)/announcements")
  expect(data.mobileActionHref).toContain("announcementId=")
  const params = JSON.parse(data.actionParams!) as { announcementId: string }
  expect(params.announcementId).toBe("00000000-0000-4000-8000-0000000000aa")
})