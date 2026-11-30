"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconPaperclip, IconPlus, IconRefresh } from "@tabler/icons-react"

import { AnnouncementFooterSettingsButton } from "@/features/communication/announcement-footer-settings-sheet"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { useAuthorization } from "@/components/authorization-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api } from "@/lib/api"
import {
  archiveSchoolAnnouncement,
  createSchoolAnnouncement,
  getSchoolAnnouncement,
  listSchoolAnnouncements,
  previewSchoolRecipients,
  publishSchoolAnnouncement,
  removeAnnouncementAttachment,
  scheduleSchoolAnnouncement,
  updateSchoolAnnouncement,
} from "@/lib/announcements/api"
import type { AnnouncementAudience, AnnouncementManagementDto } from "@/lib/announcements/types"
import { uploadAnnouncementAttachment } from "@/lib/announcements/upload-attachment"
import { canWritePage } from "@/lib/authorization"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"

const AUDIENCES: AnnouncementAudience[] = ["portal_teacher", "portal_parent", "portal_student"]
const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  school_admin: "School admins",
  portal_teacher: "Teachers",
  portal_parent: "Parents",
  portal_student: "Students",
}

type Grade = { id: string; name: string; code: string }
type Section = { id: string; gradeId: string; name: string; code: string }

export function SchoolAnnouncementsManager() {
  const { authorization } = useAuthorization()
  const canWrite = canWritePage(authorization, "communication.announcements")

  const [items, setItems] = useState<AnnouncementManagementDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [editorOpen, setEditorOpen] = useState(false)
  const [active, setActive] = useState<AnnouncementManagementDto | null>(null)
  const [pending, setPending] = useState(false)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [audiences, setAudiences] = useState<AnnouncementAudience[]>(["portal_teacher"])
  const [classSections, setClassSections] = useState<Array<{ gradeId: string; sectionId: string }>>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [previewCount, setPreviewCount] = useState<number | null>(null)
  const [previewStale, setPreviewStale] = useState(true)
  const [publishOpen, setPublishOpen] = useState(false)
  const [readOnly, setReadOnly] = useState(false)
  const [scheduleDate, setScheduleDate] = useState("")
  const [scheduleTime, setScheduleTime] = useState("09:00")

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listSchoolAnnouncements()
      setItems(result.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load announcements.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    void Promise.all([api<{ grades: Grade[] }>("/grades"), api<{ sections: Section[] }>("/sections")])
      .then(([g, s]) => {
        setGrades(g.grades)
        setSections(s.sections)
      })
      .catch(() => undefined)
  }, [load])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (item.scope !== "school") {
        return false
      }
      if (statusFilter && item.status !== statusFilter) {
        return false
      }
      if (query.trim() && !item.title.toLowerCase().includes(query.trim().toLowerCase())) {
        return false
      }
      return true
    })
  }, [items, query, statusFilter])

  const openCreate = () => {
    setActive(null)
    setTitle("")
    setBody("")
    setAudiences(["portal_teacher"])
    setClassSections([])
    setPreviewCount(null)
    setPreviewStale(true)
    setReadOnly(false)
    setEditorOpen(true)
  }

  const openItem = async (id: string, viewOnly: boolean) => {
    setPending(true)
    try {
      const { item } = await getSchoolAnnouncement(id)
      setActive(item)
      setTitle(item.title)
      setBody(item.body)
      setAudiences(item.targeting.audiences.filter((a): a is AnnouncementAudience => AUDIENCES.includes(a as AnnouncementAudience)))
      setClassSections(item.targeting.classSections ?? [])
      setPreviewCount(item.recipientCount ?? null)
      setPreviewStale(false)
      setReadOnly(viewOnly || item.status === "published" || item.status === "archived")
      setEditorOpen(true)
    } catch (e) {
      notifyApiFailure(e, "Announcement could not be opened")
    } finally {
      setPending(false)
    }
  }

  const invalidatePreview = () => {
    setPreviewStale(true)
    setPreviewCount(null)
  }

  const saveDraft = async () => {
    if (!title.trim() || !body.trim() || audiences.length === 0) {
      notifyError("Missing fields", "Add a title, body, and at least one audience.")
      return null
    }
    setPending(true)
    try {
      const targeting = {
        audiences,
        classSections: audiences.includes("portal_student") && classSections.length > 0 ? classSections : undefined,
      }
      if (!active) {
        const created = await createSchoolAnnouncement({ title: title.trim(), body: body.trim(), targeting })
        setActive(created.item)
        notifySuccess("Draft saved")
        await load()
        return created.item
      }
      const updated = await updateSchoolAnnouncement(active.id, {
        title: title.trim(),
        body: body.trim(),
        targeting,
      })
      setActive(updated.item)
      notifySuccess("Draft updated")
      await load()
      return updated.item
    } catch (e) {
      notifyApiFailure(e, "Draft was not saved")
      return null
    } finally {
      setPending(false)
    }
  }

  const runPreview = async () => {
    const draft = active ?? (await saveDraft())
    if (!draft) {
      return
    }
    setPending(true)
    try {
      const result = await previewSchoolRecipients(draft.id)
      setPreviewCount(result.count)
      setPreviewStale(false)
    } catch (e) {
      notifyApiFailure(e, "Recipient preview failed")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Input placeholder="Search title" value={query} onChange={(e) => setQuery(e.target.value)} className="w-48" />
          <NativeSelect
            className="w-36"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <NativeSelectOption value="">All statuses</NativeSelectOption>
            <NativeSelectOption value="draft">Draft</NativeSelectOption>
            <NativeSelectOption value="scheduled">Scheduled</NativeSelectOption>
            <NativeSelectOption value="published">Published</NativeSelectOption>
            <NativeSelectOption value="archived">Archived</NativeSelectOption>
          </NativeSelect>
          <Button type="button" variant="outline" size="icon" onClick={() => void load()}>
            <IconRefresh />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AnnouncementFooterSettingsButton />
          {canWrite ? (
            <Button type="button" onClick={openCreate}>
              <IconPlus />
              New announcement
            </Button>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>School announcements</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? <Skeleton className="h-24 w-full" /> : null}
          {error ? <p className="text-destructive text-sm">{error}</p> : null}
          {!loading && filtered.length === 0 ? (
            <ListEmptyState
              size="md"
              title={items.length === 0 ? "No school announcements yet" : "No announcements match your filters"}
              description={
                items.length === 0
                  ? "Publish an announcement to reach teachers, parents, and students in your portal."
                  : "Try a different status or search term."
              }
              illustrationSrc="/illustrations/announcements_inbox_empty.svg"
            />
          ) : null}
          {filtered.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Audience</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Recipients</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {item.title}
                      {(item.attachments?.length ?? 0) > 0 ? <IconPaperclip className="ml-1 inline size-4" /> : null}
                    </TableCell>
                    <TableCell>{item.targeting.audiences.map((a) => AUDIENCE_LABELS[a]).join(", ")}</TableCell>
                    <TableCell>
                      <StatusBadge value={item.status} />
                    </TableCell>
                    <TableCell>{item.recipientCount ?? "—"}</TableCell>
                    <TableCell>{formatDisplayDateTime(item.publishedAt)}</TableCell>
                    <TableCell className="text-right">
                      <Button type="button" size="sm" variant="ghost" onClick={() => void openItem(item.id, !canWrite || item.status === "published")}>
                        {item.status === "draft" && canWrite ? "Edit" : "View"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{readOnly ? "Announcement details" : active ? "Edit announcement" : "Create announcement"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1">
              <Label>Title</Label>
              <Input value={title} disabled={readOnly} onChange={(e) => { setTitle(e.target.value); invalidatePreview() }} />
            </div>
            <div className="grid gap-1">
              <Label>Body</Label>
              <textarea
                className="border-input bg-background min-h-32 w-full rounded-md border px-3 py-2 text-sm"
                rows={7}
                value={body}
                disabled={readOnly}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => { setBody(e.target.value); invalidatePreview() }}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {AUDIENCES.map((audience) => (
                <label key={audience} className="flex items-center gap-2 rounded border px-2 py-1 text-sm">
                  <input
                    type="checkbox"
                    disabled={readOnly}
                    checked={audiences.includes(audience)}
                    onChange={() => {
                      setAudiences((prev) => {
                        const next = prev.includes(audience) ? prev.filter((a) => a !== audience) : [...prev, audience]
                        return next.length ? next : prev
                      })
                      invalidatePreview()
                    }}
                  />
                  {AUDIENCE_LABELS[audience]}
                </label>
              ))}
            </div>
            {audiences.includes("portal_student") ? (
              <div className="rounded border p-2 text-sm">
                <p className="mb-2 font-medium">Class and section targeting (optional)</p>
                <ul className="max-h-40 space-y-1 overflow-y-auto">
                  {sections.map((section) => {
                    const grade = grades.find((g) => g.id === section.gradeId)
                    const checked = classSections.some((c) => c.gradeId === section.gradeId && c.sectionId === section.id)
                    return (
                      <li key={section.id}>
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            disabled={readOnly}
                            checked={checked}
                            onChange={() => {
                              setClassSections((prev) =>
                                checked
                                  ? prev.filter((c) => !(c.gradeId === section.gradeId && c.sectionId === section.id))
                                  : [...prev, { gradeId: section.gradeId, sectionId: section.id }],
                              )
                              invalidatePreview()
                            }}
                          />
                          {grade?.name ?? "Grade"} – {section.name} ({section.code})
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : null}
            {!readOnly ? (
              <div className="flex items-center justify-between rounded border border-dashed p-2 text-sm">
                <span>Recipients: {previewStale ? "Preview required" : (previewCount ?? "—")}</span>
                <Button type="button" size="sm" variant="outline" onClick={() => void runPreview()}>
                  Preview
                </Button>
              </div>
            ) : null}
            {active && !readOnly ? (
              <Input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file || !active) {
                    return
                  }
                  void uploadAnnouncementAttachment(active.id, file)
                    .then(async () => {
                      const refreshed = await getSchoolAnnouncement(active.id)
                      setActive(refreshed.item)
                      notifySuccess("Attachment added")
                    })
                    .catch((err) => notifyApiFailure(err, "Attachment was not uploaded"))
                }}
              />
            ) : null}
            {active?.attachments?.length ? (
              <ul className="text-sm">
                {active.attachments.map((file) => (
                  <li key={file.id} className="flex justify-between gap-2">
                    <span>{file.displayName}</span>
                    {!readOnly ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void removeAnnouncementAttachment(active.id, file.id).then(async () => {
                            const refreshed = await getSchoolAnnouncement(active.id)
                            setActive(refreshed.item)
                          })
                        }
                      >
                        Remove
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {canWrite && active?.status === "draft" && !readOnly ? (
              <div className="grid grid-cols-2 gap-2">
                <Input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
                <Input type="time" value={scheduleTime} onChange={(e) => setScheduleTime(e.target.value)} />
              </div>
            ) : null}
          </div>
          <DialogFooter className="gap-2">
            {!readOnly && canWrite ? (
              <>
                <Button type="button" variant="outline" disabled={pending} onClick={() => void saveDraft()}>
                  Save draft
                </Button>
                {active?.status === "draft" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!scheduleDate}
                      onClick={() => {
                        if (!active) {
                          return
                        }
                        const iso = new Date(`${scheduleDate}T${scheduleTime}:00+05:30`).toISOString()
                        void scheduleSchoolAnnouncement(active.id, iso)
                          .then(() => {
                            notifySuccess("Scheduled")
                            setEditorOpen(false)
                            void load()
                          })
                          .catch((e) => notifyApiFailure(e, "Schedule failed"))
                      }}
                    >
                      Schedule
                    </Button>
                    <Button type="button" onClick={() => setPublishOpen(true)}>
                      Publish
                    </Button>
                  </>
                ) : null}
                {active?.status === "published" ? (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() =>
                      void archiveSchoolAnnouncement(active.id)
                        .then(() => {
                          notifySuccess("Archived")
                          setEditorOpen(false)
                          void load()
                        })
                        .catch((e) => notifyApiFailure(e, "Archive failed"))
                    }
                  >
                    Archive
                  </Button>
                ) : null}
              </>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title="Publish announcement?"
        description={`Approximately ${previewCount ?? "unknown"} recipients will receive this announcement.`}
        confirmLabel="Publish"
        destructive={false}
        pending={pending}
        onConfirm={async () => {
          if (!active || previewStale) {
            notifyError("Preview required", "Preview recipients before publishing.")
            return
          }
          setPending(true)
          try {
            await publishSchoolAnnouncement(active.id)
            notifySuccess("Published")
            setPublishOpen(false)
            setEditorOpen(false)
            await load()
          } catch (e) {
            notifyApiFailure(e, "Publish failed")
          } finally {
            setPending(false)
          }
        }}
      />
    </div>
  )
}