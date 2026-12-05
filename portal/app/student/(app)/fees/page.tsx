import { PortalFeesView } from "@/features/fees/portal-fees-view"

export default function Page() {
  return (
    <PortalFeesView
      role="student"
      title="Fees"
      description="View your fee balances and pay online through the school payment gateway."
    />
  )
}