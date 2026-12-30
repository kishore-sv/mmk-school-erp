import { convert } from "html-to-text"
import sanitizeHtml from "sanitize-html"

import { ApiError } from "../errors"

const sanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "h1",
    "h2",
    "h3",
    "h4",
    "ul",
    "ol",
    "li",
    "a",
    "blockquote",
    "span",
    "div",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    span: ["style"],
    div: ["style"],
    p: ["style"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer", target: "_blank" }),
  },
}

export function sanitizeEmailHtml(html: string): string {
  return sanitizeHtml(html, sanitizeOptions).trim()
}

export function htmlToPlainText(html: string): string {
  return convert(sanitizeEmailHtml(html), {
    wordwrap: 80,
    selectors: [{ selector: "a", options: { hideLinkHrefIfSameAsText: true } }],
  }).trim()
}

export function assertNoHeaderInjection(value: string, field: string): void {
  if (/[\r\n]/.test(value)) {
    throw new ApiError(400, "VALIDATION_ERROR", `${field} must not contain line breaks.`)
  }
}