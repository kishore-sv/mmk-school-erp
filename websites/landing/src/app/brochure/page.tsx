import { CtaBand, PageContainer, PageHero } from "@/components/marketing/page-shell"
import { buttonVariants } from "@/components/ui/button"
import { siteConfig } from "@/config/site"
import type { Metadata } from "next"
import { createMetadata } from "@/lib/seo/create-metadata"
import { breadcrumbJsonLd, brochureDocumentJsonLd, JsonLd } from "@/lib/seo/schema"
import { absoluteUrl } from "@/lib/seo/site-url"
import { cn } from "@/lib/utils"
import { DownloadIcon, FileTextIcon } from "lucide-react"
import Link from "next/link"

const brochureTitle = siteConfig.brochure.title

const baseMetadata = createMetadata({
  title: brochureTitle,
  description:
    "Download the official MMK School ERP brochure (PDF). Overview of school management modules, portals for teachers, students, and parents, and how Indian schools run on one platform.",
  path: siteConfig.brochure.pagePath,
})

export const metadata: Metadata = {
  ...baseMetadata,
  alternates: {
    ...baseMetadata.alternates,
    types: {
      "application/pdf": [{ url: absoluteUrl(siteConfig.brochure.pdfPath), title: brochureTitle }],
    },
  },
}

export default function BrochurePage() {
  const pdfUrl = siteConfig.brochure.pdfPath

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Resources", path: "/resources" },
          { name: brochureTitle, path: siteConfig.brochure.pagePath },
        ])}
      />
      <JsonLd data={brochureDocumentJsonLd()} />
      <PageHero
        eyebrow="Product brochure"
        title={brochureTitle}
        description="A printable overview of MMK School ERP for school leadership and office teams. Share it internally before you book a demo."
        actions={
          <>
            <Link className={cn(buttonVariants(), "group")} download={siteConfig.brochure.downloadFilename} href={pdfUrl}>
              <DownloadIcon className="group-hover:scale-110 ease-in-out transition-all duration-300" data-icon="inline-start" />
              Download PDF
            </Link>
            <Link className={cn(buttonVariants({ variant: "outline" }),"group border-none")} href={pdfUrl} rel="noopener" target="_blank">
              <FileTextIcon className="group-hover:scale-110 ease-in-out transition-transform duration-300" data-icon="inline-start" />
              Open in new tab
            </Link>
          </>
        }
      />
      <PageContainer className="flex max-w-3xl flex-col gap-8 py-12 text-sm leading-7">
        <section>
          <h2 className="text-xl font-semibold">What is in the brochure</h2>
          <p className="mt-3 text-muted-foreground">
            The PDF introduces {siteConfig.name} as school ERP software for India: connected administration, academic
            modules, role-based portals, mobile access, and admissions. It is meant for principals, administrators, and
            trustees who want a concise product picture before a live walkthrough.
          </p>
        </section>
        <section>
          <h2 className="text-xl font-semibold">View online</h2>
          <p className="mt-3 text-muted-foreground">
            You can read the brochure below without downloading. If the preview does not load in your browser, use the
            download button above.
          </p>
          <iframe
            className="mt-6 aspect-[3/4] min-h-[32rem] w-full border border-border bg-muted/30"
            src={`${pdfUrl}#view=FitH`}
            title={`${brochureTitle} PDF preview`}
          />
          <p className="mt-4 text-muted-foreground">
            Direct file link:{" "}
            <Link className="font-medium underline-offset-4 hover:underline" href={pdfUrl}>
              {siteConfig.brochure.downloadFilename}
            </Link>
          </p>
        </section>
      </PageContainer>
      <CtaBand
        title="Ready to see it live?"
        description="The brochure is a summary. A demo lets your team ask questions about your school size, boards, and fee workflows."
        secondaryHref="/resources"
        secondaryLabel="More resources"
      />
    </>
  )
}