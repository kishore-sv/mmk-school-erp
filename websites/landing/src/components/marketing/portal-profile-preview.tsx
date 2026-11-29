import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const samples = {
  teacher: [
    { label: "Name", value: "Priya Sharma" },
    { label: "Designation", value: "Senior Mathematics Teacher" },
    { label: "Department", value: "Science & Mathematics" },
    { label: "Work email", value: "priya.sharma@school.edu.in" },
  ],
  student: [
    { label: "Name", value: "Arjun Mehta" },
    { label: "Class", value: "Grade 8 · Section A" },
    { label: "Roll number", value: "12" },
    { label: "Portal sign-in", value: "VPHS-000142" },
  ],
  parent: [
    { label: "Guardian", value: "Sunita Mehta" },
    { label: "Linked child", value: "Arjun Mehta · Grade 8 A" },
    { label: "Roll number", value: "12" },
    { label: "Parent sign-in", value: "VPHS-000287" },
  ],
} as const

export function PortalProfilePreview({ role }: { role: keyof typeof samples }) {
  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="text-base">Profile screen</CardTitle>
        <CardDescription>Each role sees only the fields the school publishes to that portal.</CardDescription>
      </CardHeader>
      <CardContent className="divide-y">
        {samples[role].map((row) => (
          <div className="flex items-center justify-between gap-3 py-2 text-sm" key={row.label}>
            <span className="text-muted-foreground">{row.label}</span>
            <span className="font-medium text-right">{row.value}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}