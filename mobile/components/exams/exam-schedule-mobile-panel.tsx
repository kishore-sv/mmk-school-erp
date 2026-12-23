import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"

import { formatDisplayDate } from "../../lib/format-display-date"
import { formatTime12h } from "../../lib/format-time"
import { shareExamPdfFromArrayBuffer } from "../../lib/exams/share-exam-pdf"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import {
  fetchPortalExamHallTickets,
  fetchPortalExamPdfBytes,
  fetchPortalExamTimetable,
  fetchPortalExamTimetables,
} from "../../services/portal/exams-api"
import { ScreenState } from "../states/screen-state"

type Mode = "timetable" | "hall-ticket"

export function ExamScheduleMobilePanel({
  mode,
  schoolCode,
  accessToken,
  initialExaminationId,
}: {
  mode: Mode
  schoolCode: string
  accessToken: string
  initialExaminationId?: string
}) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [items, setItems] = useState<Array<{ examinationId: string; examinationName: string }>>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [timetableRows, setTimetableRows] = useState<
    Array<{ subjectName: string; examDate: string | null; examStartTime: string | null; examEndTime: string | null }>
  >([])
  const [pdfPending, setPdfPending] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (mode === "timetable") {
        const list = await fetchPortalExamTimetables(schoolCode, accessToken)
        setItems(list.items)
        const preferred = initialExaminationId?.trim()
        const id =
          preferred && list.items.some((item) => item.examinationId === preferred)
            ? preferred
            : list.items[0]?.examinationId ?? null
        setSelectedId(id)
        if (id) {
          const detail = await fetchPortalExamTimetable(schoolCode, accessToken, id)
          setTimetableRows(detail.rows)
        } else {
          setTimetableRows([])
        }
      } else {
        const list = await fetchPortalExamHallTickets(schoolCode, accessToken)
        setItems(list.items)
        const preferred = initialExaminationId?.trim()
        setSelectedId(
          preferred && list.items.some((item) => item.examinationId === preferred)
            ? preferred
            : list.items[0]?.examinationId ?? null,
        )
        setTimetableRows([])
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load examination documents.")
      setItems([])
      setSelectedId(null)
    } finally {
      setLoading(false)
    }
  }, [accessToken, initialExaminationId, mode, schoolCode])

  useEffect(() => {
    void load()
  }, [load])

  async function selectExamination(id: string) {
    setSelectedId(id)
    if (mode !== "timetable") {
      return
    }
    try {
      const detail = await fetchPortalExamTimetable(schoolCode, accessToken, id)
      setTimetableRows(detail.rows)
    } catch {
      setTimetableRows([])
    }
  }

  async function downloadPdf() {
    if (!selectedId) {
      return
    }
    setPdfPending(true)
    try {
      const bytes = await fetchPortalExamPdfBytes(schoolCode, accessToken, mode === "timetable" ? "timetable" : "hall-ticket", selectedId)
      const label = items.find((item) => item.examinationId === selectedId)?.examinationName ?? "exam"
      const slug = label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "exam"
      const name = mode === "timetable" ? `${slug}-timetable.pdf` : `${slug}-hall-ticket.pdf`
      await shareExamPdfFromArrayBuffer(bytes, name)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "PDF download failed.")
    } finally {
      setPdfPending(false)
    }
  }

  if (loading) {
    return (
      <View className="items-center py-12">
        <ActivityIndicator color={PRIMARY_COLOR} />
      </View>
    )
  }

  if (error) {
    return <Text className="text-center text-sm text-destructive">{error}</Text>
  }

  if (items.length === 0) {
    return (
      <ScreenState
        illustration={require("../../assets/illustrations/no-content.png")}
        title={mode === "timetable" ? "No published timetable" : "No hall ticket yet"}
        description={
          mode === "timetable"
            ? "Published exam timetables for your class will appear here."
            : "When the school publishes your hall ticket, you can download it here."
        }
      />
    )
  }

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <Pressable
            key={item.examinationId}
            onPress={() => void selectExamination(item.examinationId)}
            className={`rounded-full border px-3 py-1.5 ${selectedId === item.examinationId ? "border-primary bg-primary/10" : "border-border bg-card"}`}
          >
            <Text className="text-xs font-medium text-foreground">{item.examinationName}</Text>
          </Pressable>
        ))}
      </View>
      {mode === "timetable" ? (
        <View className="gap-2 rounded-2xl border border-border bg-card p-3">
          {timetableRows.map((row) => (
            <View key={`${row.subjectName}-${row.examDate}`} className="border-b border-border py-2 last:border-b-0">
              <Text className="text-sm font-semibold text-foreground">{row.subjectName}</Text>
              <Text className="text-xs text-muted-foreground">
                {row.examDate ? formatDisplayDate(row.examDate) : "-"} ·{" "}
                {row.examStartTime && row.examEndTime
                  ? `${formatTime12h(row.examStartTime)} – ${formatTime12h(row.examEndTime)}`
                  : "-"}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <Pressable
        onPress={() => void downloadPdf()}
        disabled={pdfPending || !selectedId}
        className="items-center rounded-xl bg-primary px-4 py-3 disabled:opacity-60"
      >
        <Text className="text-sm font-semibold text-primary-foreground">
          {pdfPending ? "Preparing PDF…" : mode === "timetable" ? "Download timetable PDF" : "Download hall ticket PDF"}
        </Text>
      </Pressable>
    </View>
  )
}