"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconPaperclip, IconPlus, IconRefresh } from "@tabler/icons-react"

import { AnnouncementFooterSettingsButton } from "@/features/announcements/announcement-footer-settings-sheet"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api"
import {
  archivePlatformAnnouncement,
  createPlatformAnnouncement,
  getPlatformAnnouncement,
  listPlatformAnnouncements,
  previewPlatformRecipients,
  publishPlatformAnnouncement,
  removeAnnouncementAttachment,
  schedulePlatformAnnouncement,
  updatePlatformAnnouncement,
} from "@/lib/announcements/api"
import { AUDIENCE_LABELS, formatAudienceSummary, formatSchoolTargeting } from "@/lib/announcements/labels"
import type { AnnouncementAudience, AnnouncementManagementDto } from "@/lib/announcements/types"
import { friendlyUploadError, uploadAnnouncementAttachment } from "@/lib/announcements/upload-attachment"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import type { SchoolSummary } from "@/types/platform"

const AUDIENCES: AnnouncementAudience[] = ["school_admin", "portal_teacher", "portal_parent", "portal_student"]

type EditorMode = "create" | "edit" | "view"

function toIstIso(scheduleDate: string, scheduleTime: string): string | null {
  if (!scheduleDate || !scheduleTime) {
    return null
  }
  const stamp = `${scheduleDate}T${scheduleTime}:00+05:30`
  const parsed = new Date(stamp)
  if (Number.isNaN(parsed.getTime())) {
    return null
  }
  return parsed.toISOString()
}

export function PlatformAnnouncementsPage() {
  const [items, setItems] = useState<AnnouncementManagementDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorMode, setEditorMode] = useState<EditorMode>("create")
  const [active, setActive] = useState<AnnouncementManagementDto | null>(null)
  const [pending, setPending] = useState(false)
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [schoolMode, setSchoolMode] = useState<"all_active" | "selected">("all_active")
  const [schoolIds, setSchoolIds] = useState<string[]>([])
  const [schoolSearch, setSchoolSearch] = useState("")
  const [schoolOptions, setSchoolOptions] = useState<SchoolSummary[]>([])
  const [schoolSearchLoading, setSchoolSearchLoading] = useState(false)
  const [audiences, setAudiences] = useState<AnnouncementAudience[]>(["school_admin"])
  const [previewCount, setPreviewCount] = useState<number | null>(null)
  const [previewStale, setPreviewStale] = useState(true)
  const [publishOpen, setPublishOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [scheduleDate, setScheduleDate] = useState("")
  const [scheduleTime, setScheduleTime] = useState("09:00")
  const [uploading, setUploading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await listPlatformAnnouncements()
      setItems(result.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load announcements.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter && item.status !== statusFilter) {
        return false
      }
      if (query.trim() && !item.title.toLowerCase().includes(query.trim().toLowerCase())) {
        return false
      }
      return true
    })
  }, [items, query, statusFilter])

  const resetEditor = () => {
    setTitle("")
    setBody("")
    setSchoolMode("all_active")
    setSchoolIds([])
    setAudiences(["school_admin"])
    setPreviewCount(null)
    setPreviewStale(true)
    setScheduleDate("")
    setScheduleTime("09:00")
    setActive(null)
  }

  const openCreate = () => {
    resetEditor()
    setEditorMode("create")
    setEditorOpen(true)
  }

  const openItem = async (id: string, mode: EditorMode) => {
    setPending(true)
    try {
      const { item } = await getPlatformAnnouncement(id)
      setActive(item)
      setTitle(item.title)
      setBody(item.body)
      setSchoolMode(item.targeting.schoolMode ?? "all_active")
      setSchoolIds(item.targeting.schoolIds ?? [])
      setAudiences(item.targeting.audiences)
      setPreviewCount(item.recipientCount ?? null)
      setPreviewStale(false)
      setEditorMode(mode)
      setEditorOpen(true)
    } catch (e) {
      notifyApiFailure(e, "Announcement could not be opened")
    } finally {
      setPending(false)
    }
  }

  const searchSchools = useCallback(async (q: string) => {
    setSchoolSearchLoading(true)
    try {
      const params = new URLSearchParams({ page: "1", pageSize: "20", status: "active" })
      if (q.trim()) {
        params.set("q", q.trim())
      }
      const result = await api<{ data: SchoolSummary[] }>(`/schools?${params.toString()}`)
      setSchoolOptions(result.data)
    } catch {
      setSchoolOptions([])
    } finally {
      setSchoolSearchLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!editorOpen || schoolMode !== "selected") {
      return
    }
    const handle = window.setTimeout(() => void searchSchools(schoolSearch), 300)
    return () => window.clearTimeout(handle)
  }, [editorOpen, schoolMode, schoolSearch, searchSchools])

  const invalidatePreview = () => {
    setPreviewStale(true)
    setPreviewCount(null)
  }

  const toggleAudience = (audience: AnnouncementAudience) => {
    setAudiences((prev) => {
      const next = prev.includes(audience) ? prev.filter((a) => a !== audience) : [...prev, audience]
      return next.length > 0 ? next : prev
    })
    invalidatePreview()
  }

  const saveDraft = async () => {
    if (!title.trim() || !body.trim() || audiences.length === 0) {
      notifyError("Missing fields", "Add a title, body, and at least one audience.")
      return
    }
    if (schoolMode === "selected" && schoolIds.length === 0) {
      notifyError("Select schools", "Choose at least one school or use all active schools.")
      return
    }
    setPending(true)
    try {
      if (editorMode === "create" && !active) {
        const created = await createPlatformAnnouncement({
          title: title.trim(),
          body: body.trim(),
          schoolMode,
          schoolIds: schoolMode === "selected" ? schoolIds : undefined,
          targeting: { audiences },
        })
        setActive(created.item)
        setEditorMode("edit")
        notifySuccess("Draft saved")
        await load()
        return created.item
      }
      if (!active) {
        return null
      }
      const updated = await updatePlatformAnnouncement(active.id, {
        title: title.trim(),
        body: body.trim(),
        schoolMode,
        schoolIds: schoolMode === "selected" ? schoolIds : undefined,
        targeting: { audiences },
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
      const result = await previewPlatformRecipients(draft.id)
      setPreviewCount(result.count)
      setPreviewStale(false)
    } catch (e) {
      notifyApiFailure(e, "Recipient preview failed")
    } finally {
      setPending(false)
    }
  }

  const confirmPublish = async () => {
    if (!active) {
      return
    }
    if (previewStale || previewCount === null) {
      notifyError("Preview required", "Refresh the recipient preview before publishing.")
      return
    }
    setPending(true)
    try {
      await publishPlatformAnnouncement(active.id)
      notifySuccess("Announcement published")
      setPublishOpen(false)
      setEditorOpen(false)
      await load()
    } catch (e) {
      notifyApiFailure(e, "Announcement was not published")
    } finally {
      setPending(false)
    }
  }

  const confirmSchedule = async () => {
    if (!active) {
      return
    }
    const iso = toIstIso(scheduleDate, scheduleTime)
    if (!iso) {
      notifyError("Invalid schedule", "Choose a valid date and time.")
      return
    }
    setPending(true)
    try {
      await schedulePlatformAnnouncement(active.id, iso)
      notifySuccess("Publication scheduled")
      setEditorOpen(false)
      await load()
    } catch (e) {
      notifyApiFailure(e, "Schedule was not saved")
    } finally {
      setPending(false)
    }
  }

  const confirmArchive = async () => {
    if (!active) {
      return
    }
    setPending(true)
    try {
      await archivePlatformAnnouncement(active.id)
      notifySuccess("Announcement archived")
      setArchiveOpen(false)
      setEditorOpen(false)
      await load()
    } catch (e) {
      notifyApiFailure(e, "Announcement was not archived")
    } finally {
      setPending(false)
    }
  }

  const onUpload = async (file: File | undefined) => {
    if (!file || !active) {
      return
    }
    setUploading(true)
    try {
      let draft = active
      if (editorMode === "create") {
        const saved = await saveDraft()
        if (!saved) {
          return
        }
        draft = saved
      }
      await uploadAnnouncementAttachment(draft.id, file)
      const refreshed = await getPlatformAnnouncement(draft.id)
      setActive(refreshed.item)
      notifySuccess("Attachment added")
    } catch (e) {
      notifyError("Upload failed", friendlyUploadError(e))
    } finally {
      setUploading(false)
    }
  }

  const onRemoveAttachment = async (attachmentId: string) => {
    if (!active) {
      return
    }
    try {
      await removeAnnouncementAttachment(active.id, attachmentId)
      const refreshed = await getPlatformAnnouncement(active.id)
      setActive(refreshed.item)
      notifySuccess("Attachment removed")
    } catch (e) {
      notifyApiFailure(e, "Attachment was not removed")
    }
  }

  const canEdit = active ? active.status === "draft" || active.status === "scheduled" : editorMode === "create"
  const readOnly = editorMode === "view" || !canEdit

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Search by title"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-56"
          />
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? "")}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="published">Published</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" size="icon" onClick={() => void load()} aria-label="Refresh">
            <IconRefresh />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AnnouncementFooterSettingsButton />
          <Button type="button" onClick={openCreate}>
            <IconPlus />
            New announcement
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Platform announcements</CardTitle>
        </CardHeader>
        <CardContent className="min-w-0">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : null}
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {!loading && !error && filtered.length === 0 ? (
            <ListEmptyState
              size="md"
              title={items.length === 0 ? "No announcements yet" : "No announcements match your filters"}
              description={
                items.length === 0
                  ? "Create your first platform announcement to reach schools and portal users."
                  : "Try a different status or search term."
              }
              illustrationSrc="/illustrations/announcements_inbox_empty.svg"
            />
          ) : null}
          {!loading && filtered.length > 0 ? (
            <Table className="min-w-[72rem] table-fixed">
              <colgroup>
                <col style={{ width: "17%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "13%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "7%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "14%" }} />
              </colgroup>
              <TableHeader>
                <TableRow>
                  <TableHead className="pr-3">Title</TableHead>
                  <TableHead className="pr-3">Audience</TableHead>
                  <TableHead className="pr-3">Schools</TableHead>
                  <TableHead className="pr-3">Status</TableHead>
                  <TableHead className="pr-3 text-right">Recipients</TableHead>
                  <TableHead className="pr-3">Created</TableHead>
                  <TableHead className="pr-3">Scheduled</TableHead>
                  <TableHead className="pr-3">Published</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="pr-3 font-medium whitespace-normal">
                      {item.title}
                      {(item.attachments?.length ?? 0) > 0 ? (
                        <IconPaperclip className="ml-1 inline size-4 text-muted-foreground" aria-hidden />
                      ) : null}
                    </TableCell>
                    <TableCell className="pr-3 text-sm whitespace-normal">{formatAudienceSummary(item.targeting)}</TableCell>
                    <TableCell className="pr-3 text-sm whitespace-normal">{formatSchoolTargeting(item.targeting)}</TableCell>
                    <TableCell className="pr-3">
                      <StatusBadge value={item.status} />
                    </TableCell>
                    <TableCell className="pr-3 text-right tabular-nums">{item.recipientCount ?? "—"}</TableCell>
                    <TableCell className="pr-3 text-sm">{formatDisplayDateTime(item.createdAt)}</TableCell>
                    <TableCell className="pr-3 text-sm">{formatDisplayDateTime(item.scheduledPublishAt)}</TableCell>
                    <TableCell className="pr-3 text-sm">{formatDisplayDateTime(item.publishedAt)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button type="button" size="sm" variant="ghost" onClick={() => void openItem(item.id, "view")}>
                        View
                      </Button>
                      {item.status === "draft" || item.status === "scheduled" ? (
                        <Button type="button" size="sm" variant="ghost" onClick={() => void openItem(item.id, "edit")}>
                          Edit
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </CardContent>
      </Card>

      <Sheet open={editorOpen} onOpenChange={setEditorOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>
              {editorMode === "create" ? "Create announcement" : editorMode === "edit" ? "Edit announcement" : "Announcement details"}
            </SheetTitle>
            <SheetDescription>
              Platform scope. Recipients are resolved on the server when you preview or publish.
            </SheetDescription>
          </SheetHeader>

          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto px-6 py-5">
            <div className="grid gap-2">
              <Label htmlFor="ann-title">Title</Label>
              <Input id="ann-title" value={title} disabled={readOnly} onChange={(e) => { setTitle(e.target.value); invalidatePreview() }} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ann-body">Body</Label>
              <Textarea id="ann-body" rows={8} value={body} disabled={readOnly} onChange={(e) => { setBody(e.target.value); invalidatePreview() }} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ann-school-mode">School targeting</Label>
              <NativeSelect
                id="ann-school-mode"
                className="w-full"
                value={schoolMode}
                disabled={readOnly}
                onChange={(e) => {
                  const value = e.target.value
                  if (value === "all_active" || value === "selected") {
                    setSchoolMode(value)
                    invalidatePreview()
                  }
                }}
              >
                <NativeSelectOption value="all_active">All active schools</NativeSelectOption>
                <NativeSelectOption value="selected">Selected schools</NativeSelectOption>
              </NativeSelect>
              {schoolMode === "selected" ? (
                <div className="rounded-lg border p-3 space-y-2">
                  <Input
                    placeholder="Search schools by name"
                    value={schoolSearch}
                    disabled={readOnly}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                  />
                  {schoolSearchLoading ? <p className="text-xs text-muted-foreground">Searching…</p> : null}
                  <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
                    {schoolOptions.map((school) => {
                      const checked = schoolIds.includes(school.id)
                      return (
                        <li key={school.id}>
                          <label className="flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              disabled={readOnly}
                              checked={checked}
                              onChange={() => {
                                setSchoolIds((prev) =>
                                  checked ? prev.filter((id) => id !== school.id) : [...prev, school.id],
                                )
                                invalidatePreview()
                              }}
                            />
                            <span>
                              {school.name} ({school.schoolCode})
                            </span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                  {schoolIds.length > 0 ? (
                    <p className="text-xs text-muted-foreground">{schoolIds.length} school(s) selected</p>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="grid gap-2">
              <Label>Audiences</Label>
              <div className="flex flex-wrap gap-2">
                {AUDIENCES.map((audience) => (
                  <label key={audience} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      disabled={readOnly}
                      checked={audiences.includes(audience)}
                      onChange={() => toggleAudience(audience)}
                    />
                    {AUDIENCE_LABELS[audience]}
                  </label>
                ))}
              </div>
            </div>

            {active ? (
              <div className="grid gap-2">
                <Label>Attachments</Label>
                <ul className="space-y-1 text-sm">
                  {(active.attachments ?? []).map((file) => (
                    <li key={file.id} className="flex items-center justify-between gap-2 rounded border px-2 py-1">
                      <span className="truncate">{file.displayName}</span>
                      {canEdit && !readOnly ? (
                        <Button type="button" size="sm" variant="ghost" onClick={() => void onRemoveAttachment(file.id)}>
                          Remove
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {canEdit && !readOnly ? (
                  <Input
                    type="file"
                    disabled={uploading || pending}
                    onChange={(e) => void onUpload(e.target.files?.[0])}
                  />
                ) : null}
              </div>
            ) : null}

            <div className="rounded-lg border border-dashed p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Estimated recipients:{" "}
                  {previewStale ? (
                    <span className="text-muted-foreground">Preview required</span>
                  ) : (
                    <strong>{previewCount ?? "—"}</strong>
                  )}
                </span>
                {canEdit && !readOnly ? (
                  <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void runPreview()}>
                    Preview recipients
                  </Button>
                ) : null}
              </div>
            </div>

            {canEdit && active?.status === "draft" && !readOnly ? (
              <div className="grid gap-2">
                <Label>Schedule publication (optional)</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} />
                  <Input type="time" value={scheduleTime} onChange={(e) => setScheduleTime(e.target.value)} />
                </div>
                <p className="text-xs text-muted-foreground">Times use Asia/Kolkata (IST).</p>
              </div>
            ) : null}
          </div>

          <SheetFooter className="shrink-0 gap-3 border-t px-6 py-5 sm:flex-row sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {canEdit && !readOnly ? (
                <Button type="button" variant="outline" disabled={pending} onClick={() => void saveDraft()}>
                  Save draft
                </Button>
              ) : null}
              {active?.status === "draft" && !readOnly ? (
                <>
                  <Button type="button" disabled={pending || !scheduleDate} variant="secondary" onClick={() => void confirmSchedule()}>
                    Schedule
                  </Button>
                  <Button type="button" disabled={pending} onClick={() => setPublishOpen(true)}>
                    Publish now
                  </Button>
                </>
              ) : null}
              {active && (active.status === "published" || active.status === "scheduled") && editorMode !== "create" ? (
                <Button type="button" variant="destructive" onClick={() => setArchiveOpen(true)}>
                  Archive
                </Button>
              ) : null}
            </div>
            <Button type="button" variant="ghost" onClick={() => setEditorOpen(false)}>
              Close
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={publishOpen}
        onOpenChange={setPublishOpen}
        title="Publish announcement?"
        description={`This will deliver the announcement to approximately ${previewCount ?? "unknown"} recipients.`}
        confirmLabel="Publish"
        destructive={false}
        pending={pending}
        onConfirm={() => void confirmPublish()}
      />
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Archive announcement?"
        description="Recipients will no longer see this announcement in their active inbox."
        confirmLabel="Archive"
        pending={pending}
        onConfirm={() => void confirmArchive()}
      />
    </div>
  )
}