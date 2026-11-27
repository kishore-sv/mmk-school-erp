import { blog as blogCollection } from "@/.source/server"
import { loader } from "fumadocs-core/source"

export const source = loader({
  baseUrl: "/",
  source: blogCollection.toFumadocsSource(),
})

export type BlogPage = ReturnType<typeof source.getPages>[number]

export function postsNewestFirst() {
  return source.getPages().sort((a, b) => {
    const aDate = a.data.date ?? a.data.lastModified ?? new Date(0)
    const bDate = b.data.date ?? b.data.lastModified ?? new Date(0)
    return bDate.getTime() - aDate.getTime()
  })
}