import type { PublicSitePublishedWebsite } from "@/lib/public-site"

import { PageSection, ProseBlock } from "@/features/public-site/pages/page-section"

function field(title: string, body: string) {
  if (!body.trim()) {
    return null
  }
  return (
    <div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <ProseBlock>{body}</ProseBlock>
    </div>
  )
}

export function AcademicsPage({ website }: { website: PublicSitePublishedWebsite }) {
  const academics = website.academics
  const board = academics.boardNote.trim() || website.erpSnapshot.board || ""
  const classes =
    academics.classesOfferedNote.trim() ||
    (website.erpSnapshot.classNames.length > 0 ? website.erpSnapshot.classNames.join(", ") : "")

  return (
    <PageSection title="Academics">
      {board ? field("Academic board", board) : null}
      {field("Curriculum", academics.curriculum)}
      {classes ? field("Classes offered", classes) : null}
      {field("Teaching methodology", academics.methodology)}
      {field("Academic approach", academics.approach)}
      {field("Co-curricular activities", academics.coCurricular)}
      {field("Assessment approach", academics.assessment)}
    </PageSection>
  )
}