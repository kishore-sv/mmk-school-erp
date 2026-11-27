import { defineConfig, defineDocs } from "fumadocs-mdx/config"
import { pageSchema } from "fumadocs-core/source/schema"
import { z } from "zod"

export const blog = defineDocs({
  dir: "content/blog",
  docs: {
    schema: pageSchema.extend({
      date: z.coerce.date(),
      author: z.string().default("MMK School ERP"),
    }),
    lastModified: true,
  },
})

export default defineConfig()