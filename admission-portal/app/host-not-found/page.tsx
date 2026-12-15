import { AdmissionEmptyState } from "@/components/admission-empty-state"

export default function HostNotFoundPage() {
  return (
    <main className="bg-muted/30 flex min-h-svh w-full items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <AdmissionEmptyState
          title="School admissions site not found"
          description={
            "Use your school's admissions web address—for example school-code.localhost:3003 while developing locally, or the subdomain your school shared with parents."
          }
        />
      </div>
    </main>
  )
}