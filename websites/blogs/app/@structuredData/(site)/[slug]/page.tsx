import { BlogPostingHead } from "@/lib/seo/blog-posting-head"

export default async function BlogPostStructuredDataRoute(props: PageProps<"/[slug]">) {
  const { slug } = await props.params
  return <BlogPostingHead slug={slug} />
}