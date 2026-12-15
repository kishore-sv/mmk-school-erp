export function PageSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <div className="mt-6 space-y-6">{children}</div>
    </section>
  )
}

export function ProseBlock({ children }: { children: React.ReactNode }) {
  return <div className="text-muted-foreground max-w-3xl leading-relaxed whitespace-pre-line">{children}</div>
}