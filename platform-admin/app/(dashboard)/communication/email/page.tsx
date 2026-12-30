import { PlatformEmailCentrePage } from "@/features/communication/platform-email-centre-page"

export default function EmailCentrePage() {
  return (
    <div className="flex h-[calc(100svh-3.5rem-2rem)] max-h-[calc(100svh-3.5rem-2rem)] min-h-[28rem] flex-col overflow-hidden md:h-[calc(100svh-3.5rem-3rem)] md:max-h-[calc(100svh-3.5rem-3rem)]">
      <PlatformEmailCentrePage />
    </div>
  )
}