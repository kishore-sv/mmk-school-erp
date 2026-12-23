"use client"

import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

export function HelpMarkdown({ content }: { content: string }) {
  return (
    <div className="prose prose-neutral dark:prose-invert max-w-none text-sm">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  )
}