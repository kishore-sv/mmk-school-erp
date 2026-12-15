type Props = {
  text?: string | null
  textAlign?: "left" | "center" | "right"
}

const alignClass: Record<NonNullable<Props["textAlign"]>, string> = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
}

export function SiteTopBar({ text, textAlign = "center" }: Props) {
  if (!text?.trim()) {
    return null
  }
  return (
    <div className="bg-primary text-primary-foreground border-primary/20 border-b">
      <p
        className={`mx-auto max-w-6xl px-4 py-2 text-xs font-medium tracking-wide md:text-sm ${alignClass[textAlign]}`}
      >
        {text.trim()}
      </p>
    </div>
  )
}