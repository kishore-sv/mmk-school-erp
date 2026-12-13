import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export default function HostNotFoundPage() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle>School admissions site not found</CardTitle>
          <CardDescription>
            Open this portal using your school&apos;s admissions address, for example{" "}
            <span className="font-mono text-foreground">school-code.localhost:3003</span> during local development.
          </CardDescription>
        </CardHeader>
      </Card>
    </main>
  )
}