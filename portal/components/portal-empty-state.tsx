import Image from "next/image"

export function PortalEmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      <Image alt="" height={140} src="/illustrations/audience_large_v1.svg" width={200} className="opacity-80" />
      <p className="text-base font-medium">{title}</p>
      <p className="text-muted-foreground max-w-md text-sm">{description}</p>
    </div>
  )
}