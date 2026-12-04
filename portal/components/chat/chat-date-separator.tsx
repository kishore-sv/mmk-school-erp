type ChatDateSeparatorProps = {
  label: string
}

export function ChatDateSeparator({ label }: ChatDateSeparatorProps) {
  if (!label) {
    return null
  }
  return (
    <div className="flex justify-center py-1">
      <span className="bg-background/90 text-muted-foreground ring-border/60 rounded-full px-3 py-0.5 text-[11px] font-medium ring-1">
        {label}
      </span>
    </div>
  )
}