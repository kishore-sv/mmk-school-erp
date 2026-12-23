"use client"

import { IconLoader2, IconPlus, IconTrash } from "@tabler/icons-react"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

const MAX_INSTRUCTIONS = 30

export function HallTicketInstructionsDialog({
  open,
  onOpenChange,
  initialLines,
  saving,
  onSave,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialLines: string[]
  saving: boolean
  onSave: (lines: string[]) => void | Promise<void>
}) {
  const [lines, setLines] = useState<string[]>([])

  useEffect(() => {
    if (open) {
      setLines(initialLines.length > 0 ? [...initialLines] : [""])
    }
  }, [open, initialLines])

  function updateLine(index: number, value: string) {
    setLines((current) => current.map((line, i) => (i === index ? value : line)))
  }

  function removeLine(index: number) {
    setLines((current) => (current.length <= 1 ? [""] : current.filter((_, i) => i !== index)))
  }

  function addLine() {
    setLines((current) => (current.length >= MAX_INSTRUCTIONS ? current : [...current, ""]))
  }

  function handleSave() {
    const trimmed = lines.map((line) => line.trim()).filter(Boolean)
    void onSave(trimmed)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(90vh,640px)] overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Examination instructions</DialogTitle>
          <DialogDescription>
            These lines appear on hall ticket PDFs when &quot;Show examination instructions&quot; is enabled. They apply
            to all examinations for this school until you change them.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[min(50vh,360px)] space-y-2 overflow-y-auto pr-1">
          {lines.map((line, index) => (
            <div key={index} className="flex items-start gap-2">
              <span className="text-muted-foreground mt-2 w-6 shrink-0 text-right text-xs tabular-nums">
                {index + 1}.
              </span>
              <Input
                value={line}
                placeholder="Instruction for students"
                onChange={(event) => updateLine(index, event.target.value)}
                disabled={saving}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                disabled={saving}
                onClick={() => removeLine(index)}
                aria-label={`Remove instruction ${index + 1}`}
              >
                <IconTrash className="size-4" />
              </Button>
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          disabled={saving || lines.length >= MAX_INSTRUCTIONS}
          onClick={addLine}
        >
          <IconPlus className="mr-1 size-4" />
          Add instruction
        </Button>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={saving} onClick={handleSave}>
            {saving ? (
              <>
                <IconLoader2 className="mr-2 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save instructions"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}