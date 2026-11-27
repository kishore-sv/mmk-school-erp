import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import type { ShowcaseUser } from "@/data/showcase-users"

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

export function ShowcaseUserCard({ user }: { user: ShowcaseUser }) {
  return (
    <figure className="flex w-[min(100%,19rem)] shrink-0 flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <Avatar size="lg">
          <AvatarFallback>{initials(user.name)}</AvatarFallback>
        </Avatar>
        <figcaption className="min-w-0">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.role}</p>
        </figcaption>
      </div>
      <blockquote className="text-sm leading-6 text-muted-foreground">&ldquo;{user.quote}&rdquo;</blockquote>
      <p className="text-xs font-medium text-foreground">
        {user.school}
        <span className="font-normal text-muted-foreground"> · {user.city}</span>
      </p>
    </figure>
  )
}