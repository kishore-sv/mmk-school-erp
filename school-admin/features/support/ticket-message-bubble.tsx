import { formatDisplayDateTime } from "@/lib/format-display-date"
import { cn } from "@/lib/utils"

type SchoolTicketMessage = {
  id: string
  senderRole: string
  message: string
  createdAt: string
}

export function SchoolTicketMessageBubble({ msg }: { msg: SchoolTicketMessage }) {
  const fromSchool = msg.senderRole === "school_admin"
  const label = fromSchool ? "You" : "MMK Support"

  return (
    <li className={cn("flex px-1", fromSchool ? "justify-end" : "justify-start")}>
      <div className={cn("flex max-w-[88%] flex-col gap-1", fromSchool ? "items-end" : "items-start")}>
        <span className="text-muted-foreground px-1 text-[11px] font-medium">{label}</span>
        <div
          className={cn(
            "rounded-2xl px-3 py-2 text-sm shadow-sm",
            fromSchool
              ? "bg-primary text-primary-foreground rounded-br-md"
              : "bg-background border-border/60 rounded-bl-md border",
          )}
        >
          <p className="break-words whitespace-pre-wrap">{msg.message}</p>
          <p
            className={cn(
              "mt-1 text-[10px]",
              fromSchool ? "text-primary-foreground/80 text-right" : "text-muted-foreground",
            )}
          >
            {formatDisplayDateTime(msg.createdAt)}
          </p>
        </div>
      </div>
    </li>
  )
}