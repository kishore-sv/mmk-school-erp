import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

function label(value: string) {
  return value.replaceAll("_", " ")
}

export function DependencyHealthBadge({ value }: { value: string }) {
  const normalized = value.trim().toLowerCase()
  const up = normalized === "up" || normalized === "ok" || normalized === "ready"
  const down = normalized === "down" || normalized === "degraded" || normalized === "stopped"
  return (
    <Badge
      variant="outline"
      className={cn(
        up && "border-green-500 bg-green-500/10 text-green-700",
        down && "border-red-500 bg-red-500/10 text-red-700",
        !up && !down && "text-muted-foreground",
      )}
    >
      {label(value)}
    </Badge>
  )
}