"use client"

import {
  IconAdjustments,
  IconBook2,
  IconBrowser,
  IconCalendar,
  IconCheck,
  IconClock,
  IconFileText,
  IconGlobe,
  IconInbox,
  IconLayout,
  IconPalette,
  IconSchool,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type WorkspaceKind = "applications" | "enquiries" | "enrollment" | "portal"

const copy: Record<WorkspaceKind, { title: string; description: string }> = {
  applications: {
    title: "Admission applications",
    description: "Review applications, request corrections, make admission decisions, and follow each application through enrollment.",
  },
  enquiries: {
    title: "Admission enquiries",
    description: "Respond to parent queries and review contact enquiries received by the school.",
  },
  enrollment: {
    title: "Student enrollment",
    description: "Enroll accepted applicants through the existing student-management workflow.",
  },
  portal: {
    title: "Admissions portal builder",
    description: "Configure the school's public admissions website, application form, domain, and admission settings.",
  },
}

function EmptyPanel({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof IconFileText
  title: string
  description: string
}) {
  return (
    <Card className="border-dashed shadow-none">
      <CardContent className="flex min-h-64 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
        <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Icon className="size-5" aria-hidden />
        </div>
        <div className="max-w-md space-y-1">
          <h3 className="font-medium">{title}</h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Badge variant="outline">Workspace foundation</Badge>
      </CardContent>
    </Card>
  )
}

function SummaryCards({ labels }: { labels: string[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {labels.map((label) => (
        <Card key={label} size="sm">
          <CardContent className="flex items-center justify-between gap-3 pt-4">
            <div>
              <p className="text-muted-foreground text-xs">{label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">—</p>
            </div>
            <div className="size-8 rounded-lg bg-muted" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function ApplicationsWorkspace() {
  const tabs = [
    ["all", "All applications"],
    ["submitted", "Submitted"],
    ["review", "Under review"],
    ["corrections", "Correction required"],
    ["accepted", "Accepted"],
    ["rejected", "Rejected"],
    ["history", "History"],
  ]
  return (
    <Tabs defaultValue="all" className="w-full">
      <TabsList variant="line" className="w-full justify-start">
        {tabs.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
      </TabsList>
      <div className="flex flex-col gap-4 pt-4">
        <SummaryCards labels={["Total applications", "Awaiting review", "Correction required", "Pending enrollment"]} />
        {tabs.map(([value, label]) => (
          <TabsContent key={value} value={value}>
            <EmptyPanel
              icon={IconFileText}
              title={value === "all" ? "Applications will appear here" : `No ${label.toLowerCase()} loaded yet`}
              description="The application list, filters, application review, document verification, correction requests, decisions, and activity history will connect to the admissions API in the next implementation step."
            />
          </TabsContent>
        ))}
      </div>
    </Tabs>
  )
}

function EnquiriesWorkspace() {
  const tabs = [
    ["parent", "Parent queries"],
    ["public", "Public contact enquiries"],
    ["open", "Open"],
    ["progress", "In progress"],
    ["waiting", "Waiting for parent"],
    ["resolved", "Resolved"],
  ]
  return (
    <Tabs defaultValue="parent" className="w-full">
      <TabsList variant="line" className="w-full justify-start">
        {tabs.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
      </TabsList>
      <div className="pt-4">
        {tabs.map(([value, label]) => (
          <TabsContent key={value} value={value}>
            <EmptyPanel
              icon={IconInbox}
              title={`${label} will appear here`}
              description={value === "public"
                ? "Public website contact forms send an email to the school's configured enquiry address. They are not parent-portal conversations."
                : "Authenticated parent queries support threaded replies, attachments, status changes, and email-only notifications."}
            />
          </TabsContent>
        ))}
      </div>
    </Tabs>
  )
}

function EnrollmentWorkspace() {
  const tabs = [
    ["pending", "Pending enrollment"],
    ["enrolled", "Enrolled"],
    ["history", "Enrollment history"],
  ]
  return (
    <Tabs defaultValue="pending" className="w-full">
      <TabsList variant="line" className="w-full justify-start">
        {tabs.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
      </TabsList>
      <div className="flex flex-col gap-4 pt-4">
        <SummaryCards labels={["Awaiting enrollment", "Enrolled this year", "Portal access pending", "Total enrolled"]} />
        {tabs.map(([value, label]) => (
          <TabsContent key={value} value={value}>
            <EmptyPanel
              icon={IconSchool}
              title={`${label} will appear here`}
              description="Accepted applications will be reviewed here, then converted into records through the existing student-management services. Existing student profiles and promotion behaviour will remain unchanged."
            />
          </TabsContent>
        ))}
      </div>
    </Tabs>
  )
}

function PortalBuilderWorkspace() {
  const tabs = [
    ["overview", "Overview"],
    ["templates", "Templates"],
    ["sections", "Sections"],
    ["theme", "Theme"],
    ["form", "Application form"],
    ["workflow", "Admission workflow"],
    ["domains", "Domains"],
    ["seo", "SEO"],
    ["settings", "Settings"],
  ]
  return (
    <Tabs defaultValue="overview" className="w-full">
      <TabsList variant="line" className="w-full justify-start">
        {tabs.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
      </TabsList>
      <div className="pt-4">
        <TabsContent value="overview">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Website status", value: "Not published", icon: IconBrowser },
              { label: "Primary domain", value: "MMK subdomain", icon: IconGlobe },
              { label: "Draft changes", value: "No draft yet", icon: IconLayout },
              { label: "Admission cycle", value: "Not configured", icon: IconCalendar },
            ].map(({ label, value, icon: Icon }) => (
              <Card key={label} size="sm">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardDescription>{label}</CardDescription>
                  <Icon className="size-4 text-muted-foreground" aria-hidden />
                </CardHeader>
                <CardContent><p className="font-medium">{value}</p></CardContent>
              </Card>
            ))}
          </div>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Build your school's admissions website</CardTitle>
              <CardDescription>Choose a template, customize the sections and theme, configure the application form, then preview and publish.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Badge variant="outline"><IconCheck className="mr-1 size-3" /> Draft-first publishing</Badge>
              <Badge variant="outline"><IconPalette className="mr-1 size-3" /> Custom theme</Badge>
              <Badge variant="outline"><IconGlobe className="mr-1 size-3" /> Custom domain</Badge>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="templates">
          <EmptyPanel icon={IconLayout} title="Choose a website template" description="The template gallery will provide responsive previews. Selecting a template will update the draft only; the published website remains unchanged." />
        </TabsContent>
        <TabsContent value="sections">
          <div className="grid gap-4 xl:grid-cols-[minmax(220px,0.8fr)_minmax(0,2fr)]">
            <Card>
              <CardHeader><CardTitle>Website sections</CardTitle><CardDescription>Choose, reorder, and configure the sections shown on the public website.</CardDescription></CardHeader>
              <CardContent className="space-y-2">
                {["Announcement bar", "Navigation", "Hero", "About the school", "Academics and facilities", "Gallery", "Parent testimonials", "Admissions CTA", "Contact", "Footer"].map((section, index) => (
                  <div key={section} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                    <span className="text-muted-foreground tabular-nums">{index + 1}</span>
                    <span>{section}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Live preview</CardTitle><CardDescription>The editor preview will render the same shared section components used by the public admissions website, without an iframe.</CardDescription></CardHeader>
              <CardContent>
                <div className="overflow-hidden rounded-xl border bg-background">
                  <div className="flex items-center gap-2 border-b bg-muted/40 px-3 py-2">
                    <span className="size-2 rounded-full bg-muted-foreground/40" />
                    <span className="size-2 rounded-full bg-muted-foreground/40" />
                    <span className="size-2 rounded-full bg-muted-foreground/40" />
                    <span className="ml-2 text-xs text-muted-foreground">Draft website preview</span>
                  </div>
                  <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
                    <Badge variant="outline">Hero section preview</Badge>
                    <h2 className="max-w-lg text-3xl font-semibold tracking-tight">A place to learn, grow, and belong.</h2>
                    <p className="max-w-md text-sm text-muted-foreground">Your school's published content and selected section variant will appear here.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="theme">
          <EmptyPanel icon={IconPalette} title="Customize the website theme" description="Edit semantic colors, typography, borders, and button styles. The preview will use the same theme tokens as the public website." />
        </TabsContent>
        <TabsContent value="form">
          <EmptyPanel icon={IconAdjustments} title="Configure the admission application form" description="Enable or disable predefined fields, edit labels, set required fields, reorder sections, and configure required document uploads. Published form versions remain attached to existing applications." />
        </TabsContent>
        <TabsContent value="workflow">
          <EmptyPanel icon={IconCalendar} title="Configure admission cycles" description="Create admission academic years, set opening and closing dates, choose eligible classes, configure default and class-specific application fees, and manage correction deadlines." />
        </TabsContent>
        <TabsContent value="domains">
          <EmptyPanel icon={IconGlobe} title="Connect a custom domain" description="Add a school-owned domain, verify DNS ownership, provision HTTPS, and make the verified custom domain primary with redirects from the default MMK domain." />
        </TabsContent>
        <TabsContent value="seo">
          <EmptyPanel icon={IconSearch} title="Search engine optimization" description="Configure page titles, descriptions, social previews, canonical URLs, structured data, sitemap output, and indexing settings for the school's admissions domain." />
        </TabsContent>
        <TabsContent value="settings">
          <EmptyPanel icon={IconSettings} title="Admissions website settings" description="Manage school contact details, public enquiry email, admissions availability messaging, and website-wide preferences." />
        </TabsContent>
      </div>
    </Tabs>
  )
}

export function AdmissionsWorkspace({ kind }: { kind: WorkspaceKind }) {
  const page = copy[kind]
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{page.title}</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{page.description}</p>
      </div>
      {kind === "applications" ? <ApplicationsWorkspace /> : null}
      {kind === "enquiries" ? <EnquiriesWorkspace /> : null}
      {kind === "enrollment" ? <EnrollmentWorkspace /> : null}
      {kind === "portal" ? <PortalBuilderWorkspace /> : null}
    </div>
  )
}
