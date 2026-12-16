function assertPdfBuffer(buffer: ArrayBuffer): void {
  if (buffer.byteLength < 128) {
    const text = new TextDecoder().decode(buffer).trim()
    if (text.startsWith("{") || text.startsWith("<")) {
      try {
        const json = JSON.parse(text) as { error?: { message?: string }; message?: string }
        const message = json.error?.message ?? json.message
        if (message) {
          throw new Error(message)
        }
      } catch (error) {
        if (error instanceof Error && error.message !== text) {
          throw error
        }
      }
    }
    throw new Error("The PDF file was incomplete. Try downloading again.")
  }
  const header = new TextDecoder().decode(buffer.slice(0, 5))
  if (!header.startsWith("%PDF")) {
    throw new Error("The server did not return a valid PDF.")
  }
}

function slugifyFilename(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug || "document"
}

export async function fetchPortalPdf(path: string): Promise<ArrayBuffer> {
  const response = await fetch(path, { credentials: "include" })
  if (!response.ok) {
    throw new Error("The PDF could not be loaded.")
  }
  const buffer = await response.arrayBuffer()
  assertPdfBuffer(buffer)
  return buffer
}

export async function downloadPortalPdf(path: string, filename: string): Promise<void> {
  const buffer = await fetchPortalPdf(path)
  const safeName = filename.endsWith(".pdf") ? filename : `${slugifyFilename(filename)}.pdf`
  const blob = new Blob([buffer], { type: "application/pdf" })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = safeName
  anchor.rel = "noopener"
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function openPortalPdfInNewTab(path: string): Promise<void> {
  const buffer = await fetchPortalPdf(path)
  const blob = new Blob([buffer], { type: "application/pdf" })
  const url = URL.createObjectURL(blob)
  const popup = window.open(url, "_blank", "noopener,noreferrer")
  if (!popup) {
    URL.revokeObjectURL(url)
    throw new Error("Allow pop-ups to view the PDF in a new tab.")
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 120_000)
}

export function hallTicketFilename(examinationName: string): string {
  return `${slugifyFilename(examinationName)}-hall-ticket.pdf`
}