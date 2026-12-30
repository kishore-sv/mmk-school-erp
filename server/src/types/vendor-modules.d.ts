declare module "sanitize-html" {
  interface IOptions {
    allowedTags?: string[]
    allowedAttributes?: Record<string, string[]>
    allowedSchemes?: string[]
    transformTags?: Record<string, unknown>
  }
  function sanitizeHtml(dirty: string, options?: IOptions): string
  namespace sanitizeHtml {
    function simpleTransform(
      tag: string,
      attribs: Record<string, string>,
    ): { tagName: string; attribs: Record<string, string> }
  }
  export = sanitizeHtml
}

declare module "html-to-text" {
  export function convert(html: string, options?: Record<string, unknown>): string
}