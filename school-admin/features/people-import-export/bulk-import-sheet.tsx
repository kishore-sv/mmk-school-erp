"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { downloadSchoolGet, uploadSchoolImport } from "@/lib/download-api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconDownload, IconFileSpreadsheet, IconFileTypeCsv, IconUpload } from "@tabler/icons-react"

type ImportKind = "student" | "teacher"

type PreviewSummary = {
  total: number
  valid: number
  warnings: number
  errors: number
  duplicates: number
}

type PreviewRow = {
  rowNumber: number
  status: string
  previewLabel: string | null
  issues: Array<{ message: string; severity?: string }>
}

type BatchStatus = PreviewSummary & {
  id: string
  status: string
  importedCount: number
  skippedCount: number
  failedCount: number
  parentsCreatedCount?: number
  parentsLinkedCount?: number
  portalAccountsCreated: number
}

const KIND_LABEL: Record<ImportKind, string> = {
  student: "students",
  teacher: "teachers",
}

export function BulkImportSheet({
  kind,
  open,
  onOpenChange,
  onCompleted,
}: {
  kind: ImportKind
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompleted?: () => void
}) {
  const base = kind === "student" ? "/students/import" : "/teachers/import"
  const label = KIND_LABEL[kind]

  const [step, setStep] = useState<"upload" | "preview" | "done">("upload")
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [batchId, setBatchId] = useState<string | null>(null)
  const [summary, setSummary] = useState<PreviewSummary | null>(null)
  const [rows, setRows] = useState<PreviewRow[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [confirming, setConfirming] = useState(false)
  const [finalStatus, setFinalStatus] = useState<BatchStatus | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const idempotencyRef = useRef<string>(crypto.randomUUID())

  const reset = useCallback(() => {
    setStep("upload")
    setFile(null)
    setBatchId(null)
    setSummary(null)
    setRows([])
    setPage(1)
    setFinalStatus(null)
    idempotencyRef.current = crypto.randomUUID()
  }, [])

  useEffect(() => {
    if (!open) {
      reset()
    }
  }, [open, reset])

  const loadPreviewPage = useCallback(
    async (id: string, pageNumber: number) => {
      const data = await api<{ rows: PreviewRow[]; pagination: { totalPages: number } }>(
        `${base}/${id}?page=${pageNumber}&pageSize=20`,
      )
      setRows(data.rows)
      setTotalPages(data.pagination.totalPages)
    },
    [base],
  )

  const pickFile = (next: File | null) => {
    if (!next) {
      setFile(null)
      return
    }
    const lower = next.name.toLowerCase()
    if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx")) {
      notifyApiFailure(new Error("Upload a .csv or .xlsx file."), "File not accepted")
      return
    }
    if (next.size > 5 * 1024 * 1024) {
      notifyApiFailure(new Error("The file exceeds the 5 MB limit."), "File not accepted")
      return
    }
    setFile(next)
  }

  const runPreview = async () => {
    if (!file) {
      return
    }
    setUploading(true)
    try {
      const result = await uploadSchoolImport<{ batchId: string; summary: PreviewSummary }>(
        `${base}/preview`,
        file,
      )
      setBatchId(result.batchId)
      setSummary(result.summary)
      setStep("preview")
      setPage(1)
      await loadPreviewPage(result.batchId, 1)
    } catch (caught) {
      notifyApiFailure(caught, "Import preview failed")
    } finally {
      setUploading(false)
    }
  }

  useEffect(() => {
    if (batchId && step === "preview") {
      void loadPreviewPage(batchId, page).catch((caught) => notifyApiFailure(caught, "Preview could not be loaded"))
    }
  }, [batchId, page, step, loadPreviewPage])

  const pollStatus = async (id: string) => {
    for (let attempt = 0; attempt < 120; attempt++) {
      const status = await api<BatchStatus>(`${base}/${id}/status`)
      if (status.status === "completed" || status.status === "failed") {
        return status
      }
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    throw new Error("Import is taking longer than expected. Check back shortly.")
  }

  const confirmImport = async () => {
    if (!batchId) {
      return
    }
    setConfirming(true)
    try {
      await api(`${base}/${batchId}/confirm`, {
        method: "POST",
        body: JSON.stringify({ idempotencyKey: idempotencyRef.current, importValidRowsOnly: true }),
      })
      const status = await pollStatus(batchId)
      setFinalStatus(status)
      setStep("done")
      notifySuccess("Import finished")
      onCompleted?.()
    } catch (caught) {
      notifyApiFailure(caught, "Import could not be completed")
    } finally {
      setConfirming(false)
    }
  }

  const summaryCards = useMemo(() => {
    if (!summary) {
      return null
    }
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Total", value: summary.total },
          { label: "Valid", value: summary.valid },
          { label: "Warnings", value: summary.warnings },
          { label: "Errors", value: summary.errors },
          { label: "Duplicates", value: summary.duplicates },
        ].map((card) => (
          <Card key={card.label} size="sm">
            <CardContent className="flex flex-col gap-1 py-3">
              <span className="text-xs text-muted-foreground">{card.label}</span>
              <span className="text-lg font-semibold tabular-nums">{card.value}</span>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }, [summary])

  const sheetWidth =
    step === "preview" ? "w-full gap-0 sm:max-w-lg lg:max-w-5xl" : "w-full gap-0 sm:max-w-lg lg:max-w-3xl"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={sheetWidth} showCloseButton={false}>
        <SheetHeader className="shrink-0 border-b px-6 py-4">
          <SheetTitle className="font-heading text-xl font-semibold tracking-tight">
            Bulk import {label}
          </SheetTitle>
          <SheetDescription className="text-pretty">
            Upload a CSV or Excel file to register multiple {label}. Review the preview before confirming.
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-6">
          {step === "upload" ? (
            <>
              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium text-foreground">Download sample template</p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full min-w-0 justify-start gap-3 whitespace-normal px-4 py-3 text-left"
                  onClick={() => void downloadSchoolGet(`${base}/templates/csv`, `${kind}-import-template.csv`)}
                >
                  <IconFileTypeCsv className="size-5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 text-left">
                    <span className="block font-medium">Download CSV template</span>
                    <span className="block text-xs font-normal text-muted-foreground">
                      Column headers and an example row
                    </span>
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full min-w-0 justify-start gap-3 whitespace-normal px-4 py-3 text-left"
                  onClick={() => void downloadSchoolGet(`${base}/templates/xlsx`, `${kind}-import-template.xlsx`)}
                >
                  <IconFileSpreadsheet className="size-5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 text-left">
                    <span className="block font-medium">Download Excel template</span>
                    <span className="block text-xs font-normal text-muted-foreground">
                      Includes an instructions sheet
                    </span>
                  </span>
                </Button>
                <p className="text-sm text-muted-foreground">
                  Fill in the template without changing column headers. Each row is one record. Required fields must be
                  completed. Existing records will not be duplicated. Dates use DD/MM/YYYY.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <p className="text-sm font-medium text-foreground">Upload file</p>
              <div
                className={`flex w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-10 ${dragOver ? "border-primary bg-muted/40" : "border-border"}`}
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault()
                  setDragOver(false)
                  pickFile(event.dataTransfer.files[0] ?? null)
                }}
              >
                <IconUpload className="size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Drag and drop your file here</p>
                <Button type="button" variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
                  Browse file
                </Button>
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                  className="hidden"
                  onChange={(event) => pickFile(event.target.files?.[0] ?? null)}
                />
                {file ? (
                  <p className="text-sm">
                    <span className="font-medium">{file.name}</span>
                    <span className="text-muted-foreground"> · {(file.size / 1024).toFixed(1)} KB</span>
                    <Button type="button" variant="link" className="h-auto px-2" onClick={() => setFile(null)}>
                      Remove
                    </Button>
                  </p>
                ) : null}
              </div>
              </div>

              <div className="rounded-lg border bg-muted/30 px-4 py-3">
                <p className="mb-2 text-sm font-medium text-foreground">Before you import</p>
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                  <li>Use the downloaded template and do not rename column headers.</li>
                  <li>Academic year, grade, and section must match existing school records.</li>
                  {kind === "student" ? <li>Every student must have at least one parent or guardian.</li> : null}
                  <li>Review the preview before confirming. Invalid rows are skipped.</li>
                </ul>
              </div>
            </>
          ) : null}

          {step === "preview" ? (
            <>
              {summaryCards}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Row</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.rowNumber}>
                      <TableCell>{row.rowNumber}</TableCell>
                      <TableCell>{row.previewLabel ?? "-"}</TableCell>
                      <TableCell>
                        <StatusBadge value={row.status} />
                      </TableCell>
                      <TableCell className="max-w-md text-sm text-muted-foreground">
                        {row.issues.map((issue) => issue.message).join("; ") || "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} />
                  </PaginationItem>
                  <PaginationItem>
                    <span className="px-3 text-sm text-muted-foreground">
                      Page {page} of {totalPages}
                    </span>
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </>
          ) : null}

          {step === "done" && finalStatus ? (
            <div className="space-y-4 text-sm">
              <p className="font-medium">Import summary</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                <li>Successfully imported: {finalStatus.importedCount}</li>
                <li>Skipped: {finalStatus.skippedCount}</li>
                <li>Failed: {finalStatus.failedCount}</li>
                {kind === "student" ? (
                  <>
                    <li>Parents created: {finalStatus.parentsCreatedCount ?? 0}</li>
                    <li>Parents linked: {finalStatus.parentsLinkedCount ?? 0}</li>
                  </>
                ) : null}
                <li>Portal accounts created: {finalStatus.portalAccountsCreated}</li>
              </ul>
              {batchId ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void downloadSchoolGet(`${base}/${batchId}/errors.csv`, `${kind}-import-errors.csv`)}
                >
                  <IconDownload data-icon="inline-start" />
                  Download error report
                </Button>
              ) : null}
            </div>
          ) : null}
          </div>

          <SheetFooter className="mt-0 shrink-0 flex-row justify-end gap-2 border-t bg-popover px-6 py-4">
          {step === "upload" ? (
            <>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="button" disabled={!file || uploading} onClick={() => void runPreview()}>
                {uploading ? "Processing…" : "Import and preview"}
              </Button>
            </>
          ) : null}
          {step === "preview" ? (
            <>
              <Button type="button" variant="outline" onClick={() => setStep("upload")}>
                Back
              </Button>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={confirming || !summary || summary.valid + summary.warnings === 0}
                onClick={() => void confirmImport()}
              >
                {confirming ? "Importing…" : "Confirm import"}
              </Button>
            </>
          ) : null}
          {step === "done" ? (
            <Button type="button" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          ) : null}
          </SheetFooter>
        </div>
      </SheetContent>
    </Sheet>
  )
}