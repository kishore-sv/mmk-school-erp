import Link from "next/link"
import { demoSteps } from "@/config/contact"
import { siteConfig } from "@/config/site"
import { CompanyContactBlock, FormStepsBlock } from "@/components/marketing/company-contact-block"

export function DemoPanel() {
  return (
    <section aria-labelledby="demo-intro-heading" className="flex flex-col gap-8">
      <p className="text-sm font-medium text-muted-foreground">Book a demo</p>
      <div className="flex flex-col gap-3">
        <h1 id="demo-intro-heading" className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
          See MMK School ERP in action.
        </h1>
        <p className="max-w-md text-sm leading-7 text-muted-foreground">
          Request a guided walkthrough for your school. There is no live calendar on this page - we will reach out using
          your preferred contact method to agree a time. Want a PDF first?{" "}
          <Link className="font-medium underline-offset-4 hover:underline" href={siteConfig.brochure.pagePath}>
            Read the MMK School ERP brochure
          </Link>
          .
        </p>
      </div>

      <div className="flex flex-col gap-6 border-t border-border pt-8">
        <CompanyContactBlock />
        <FormStepsBlock title="What happens next" steps={demoSteps} />
      </div>
    </section>
  )
}