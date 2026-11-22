export function AuthBranding({
  logoUrl,
  welcome,
  description,
}: {
  logoUrl: string | null
  welcome: string
  description: string
}) {
  return (
    <div className="flex flex-col gap-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="mx-auto h-16 w-16 rounded-md border object-contain" />
      ) : null}
      <div className="flex flex-col items-center gap-1 text-center">
        <h1 className="text-2xl font-bold">{welcome}</h1>
        <p className="text-sm text-balance text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}