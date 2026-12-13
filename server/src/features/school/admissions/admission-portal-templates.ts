import { defaultPublishedWebsite, type AdmissionPublishedWebsite } from "./admission-portal-defaults"

export type AdmissionTemplateDefinition = {
  id: string
  name: string
  description: string
  thumbnailAccent: string
  build: (schoolName: string) => AdmissionPublishedWebsite
}

export const ADMISSION_WEBSITE_TEMPLATES: AdmissionTemplateDefinition[] = [
  {
    id: "classic",
    name: "Classic",
    description: "Balanced layout with announcement, hero, about, and contact.",
    thumbnailAccent: "oklch(0.45 0.12 250)",
    build: (schoolName) => defaultPublishedWebsite(schoolName),
  },
  {
    id: "modern",
    name: "Modern",
    description: "Emphasizes hero and call-to-action with a compact about block.",
    thumbnailAccent: "oklch(0.42 0.14 200)",
    build: (schoolName) => {
      const base = defaultPublishedWebsite(schoolName)
      return {
        ...base,
        templateId: "modern",
        theme: {
          ...base.theme,
          primary: "oklch(0.42 0.14 200)",
        },
        sections: base.sections.map((section) =>
          section.type === "hero"
            ? {
                ...section,
                variant: "split-image",
                headline: `Admissions at ${schoolName}`,
                subheadline: "A focused introduction with quick access to application details.",
              }
            : section,
        ),
      }
    },
  },
  {
    id: "community",
    name: "Community",
    description: "Highlights testimonials, gallery, and parent voices.",
    thumbnailAccent: "oklch(0.5 0.1 140)",
    build: (schoolName) => {
      const base = defaultPublishedWebsite(schoolName)
      return {
        ...base,
        templateId: "community",
        sections: [
          ...base.sections,
          {
            type: "gallery" as const,
            enabled: true,
            variant: "grid",
            title: "School gallery",
            imageKeys: [] as string[],
          },
          {
            type: "testimonials" as const,
            enabled: true,
            variant: "cards",
            title: "Parent voices",
            items: [] as { quote: string; author: string }[],
          },
        ],
      }
    },
  },
]

export function templateById(id: string): AdmissionTemplateDefinition | null {
  return ADMISSION_WEBSITE_TEMPLATES.find((t) => t.id === id) ?? null
}