export const PORTAL_DEFAULT_BANNER_ILLUSTRATION = "/illustrations/audience_large_v1.svg"

export function AuthBannerPanel({ bannerUrl, schoolName }: { bannerUrl: string | null; schoolName: string }) {
  return (
    <div className="relative hidden bg-muted lg:block">
      {bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bannerUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-muted via-muted to-muted-foreground/10 p-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={PORTAL_DEFAULT_BANNER_ILLUSTRATION}
            alt=""
            className="max-h-[min(28rem,55vh)] w-auto max-w-[min(100%,32rem)] object-contain"
          />
        </div>
      )}
      <span className="sr-only">{schoolName} banner</span>
    </div>
  )
}