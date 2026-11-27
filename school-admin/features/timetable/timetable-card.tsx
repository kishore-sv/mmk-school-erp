"use client"

import { useRef, useState } from "react"
import { IconDotsVertical, IconGripVertical } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "cn"
import type { TimetableCard } from "./types"
import { reasonLabel } from "./types"

export type TimetableCardActions = {
  onView: () => void
  onEdit: () => void
  onMove: () => void
  onSuspend: () => void
  onRestore?: () => void
  onHistory?: () => void
}

export function TimetableCardView({
  card,
  draggable,
  onDragStart,
  onDragEnd,
  actions,
}: {
  card: TimetableCard
  draggable?: boolean
  onDragStart?: (card: TimetableCard, event: React.DragEvent) => void
  onDragEnd?: () => void
  actions: TimetableCardActions
}) {
  const canDrag = Boolean(draggable && !card.suspended)
  const cardRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)

  function handleDragStart(event: React.DragEvent) {
    if (!canDrag) {
      event.preventDefault()
      return
    }
    event.dataTransfer.effectAllowed = "move"
    event.dataTransfer.dropEffect = "move"
    event.dataTransfer.setData("text/plain", card.entryId)
    event.dataTransfer.setData("application/x-timetable-entry", card.entryId)

    const cardEl = cardRef.current
    if (cardEl) {
      const rect = cardEl.getBoundingClientRect()
      const clone = cardEl.cloneNode(true) as HTMLElement
      clone.style.position = "fixed"
      clone.style.top = "0"
      clone.style.left = "0"
      clone.style.width = `${rect.width}px`
      clone.style.pointerEvents = "none"
      clone.style.opacity = "0.92"
      clone.style.boxShadow = "0 8px 24px rgba(0, 0, 0, 0.15)"
      document.body.appendChild(clone)
      const offsetX = Math.min(Math.max(event.clientX - rect.left, 16), rect.width - 16)
      const offsetY = Math.min(Math.max(event.clientY - rect.top, 16), Math.max(rect.height - 16, 16))
      event.dataTransfer.setDragImage(clone, offsetX, offsetY)
      requestAnimationFrame(() => {
        clone.remove()
      })
    }

    setDragging(true)
    onDragStart?.(card, event)
  }

  function handleDragEnd() {
    setDragging(false)
    onDragEnd?.()
  }

  return (
    <div
      ref={cardRef}
      className={cn(
        "flex w-full flex-col gap-0.5 rounded-md border p-2 text-left text-xs leading-snug",
        card.suspended
          ? "border-border bg-muted text-muted-foreground"
          : "border-primary/20 bg-primary/10 text-foreground",
        dragging && "opacity-40",
      )}
    >
      <div className="flex items-start gap-1">
        {canDrag ? (
          <button
            type="button"
            draggable
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            className="mt-0.5 shrink-0 cursor-grab touch-none rounded-sm p-0.5 text-muted-foreground hover:bg-background/70 active:cursor-grabbing"
            aria-label={`Drag ${card.subjectName} to another period or day`}
          >
            <IconGripVertical className="size-4" aria-hidden />
          </button>
        ) : null}
        <button type="button" className="flex min-w-0 flex-1 flex-col gap-0.5 text-left" onClick={actions.onView}>
          <span className="font-medium">{card.subjectName}</span>
          <span>{card.teacherName}</span>
          <span>{card.classLabel}</span>
          <span>
            {card.startTime} - {card.endTime}
          </span>
          <span className="text-[11px] opacity-80">Classroom: {card.roomName}</span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-7 shrink-0"
                aria-label={`Actions for ${card.subjectName}`}
              />
            }
          >
            <IconDotsVertical className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={actions.onView}>View details</DropdownMenuItem>
            <DropdownMenuItem onClick={actions.onEdit}>Edit</DropdownMenuItem>
            <DropdownMenuItem onClick={actions.onMove}>Move</DropdownMenuItem>
            {card.suspended && actions.onRestore ? (
              <DropdownMenuItem onClick={actions.onRestore}>Restore</DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={actions.onSuspend}>Suspend</DropdownMenuItem>
            )}
            {actions.onHistory ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={actions.onHistory}>View history</DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {card.suspended ? (
        <Badge variant="secondary" className="mt-1 w-fit">
          Suspended
        </Badge>
      ) : null}
      {card.suspended && card.suspensionReason ? (
        <span className="text-[11px]">{reasonLabel(card.suspensionReason)}</span>
      ) : null}
    </div>
  )
}