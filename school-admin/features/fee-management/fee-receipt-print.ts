import { formatInr } from "@/lib/money"

type PrintSnapshot = {
  school: { name: string; code: string; logoUrl?: string | null }
  receiptNumber: string
  student: { name: string } | null
  assignment: { structureName: string } | null
  payment: {
    amountFormatted: string
    method: string
    reference: string | null
    date: string
  }
  lineItems: Array<{ code: string; name: string; amountPaise: number }>
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

export function buildFeeReceiptPrintHtml(snapshot: PrintSnapshot, generatedAt: string): string {
  const paymentDate = snapshot.payment.date ?? generatedAt
  const logo = snapshot.school.logoUrl
    ? `<img src="${escapeHtml(snapshot.school.logoUrl)}" alt="" width="64" height="64" style="object-fit:contain;border:1px solid #e5e7eb;border-radius:8px" />`
    : ""
  const rows = snapshot.lineItems
    .map(
      (line) =>
        `<tr><td style="padding:8px 4px;border-bottom:1px solid #e5e7eb">${escapeHtml(line.name)}</td>` +
        `<td style="padding:8px 4px;border-bottom:1px solid #e5e7eb;text-align:right">${escapeHtml(formatInr(line.amountPaise))}</td></tr>`,
    )
    .join("")
  const table =
    rows.length > 0
      ? `<table style="width:100%;border-collapse:collapse;margin-top:16px"><thead><tr>` +
        `<th style="text-align:left;padding:8px 4px;border-bottom:1px solid #d1d5db">Fee head</th>` +
        `<th style="text-align:right;padding:8px 4px;border-bottom:1px solid #d1d5db">Amount</th></tr></thead><tbody>${rows}</tbody></table>`
      : ""

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(snapshot.receiptNumber)}</title>
<style>
  @page { margin: 16mm; }
  body { font-family: system-ui, -apple-system, sans-serif; color: #111; font-size: 14px; line-height: 1.45; margin: 0; padding: 24px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  .muted { color: #6b7280; font-size: 12px; }
  .header { display: flex; gap: 16px; align-items: flex-start; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb; margin-bottom: 20px; }
  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 0; }
  dt { font-size: 11px; text-transform: uppercase; color: #6b7280; margin: 0; }
  dd { margin: 4px 0 0; font-weight: 500; }
  .amount { font-size: 20px; font-weight: 700; }
</style></head><body>
<div class="header">${logo}<div>
<h1>${escapeHtml(snapshot.school.name)}</h1>
<p class="muted">School code: ${escapeHtml(snapshot.school.code)}</p>
<p style="margin:12px 0 4px;font-weight:600">Fee receipt</p>
<p class="muted" style="font-family:ui-monospace,monospace">${escapeHtml(snapshot.receiptNumber)}</p>
</div></div>
<dl>
<div><dt>Student</dt><dd>${escapeHtml(snapshot.student?.name ?? "—")}</dd></div>
<div><dt>Payment date</dt><dd>${escapeHtml(new Date(paymentDate).toLocaleDateString("en-IN"))}</dd></div>
<div><dt>Amount received</dt><dd class="amount">${escapeHtml(snapshot.payment.amountFormatted)}</dd></div>
<div><dt>Payment mode</dt><dd style="text-transform:capitalize">${escapeHtml(snapshot.payment.method.replaceAll("_", " "))}</dd></div>
${
  snapshot.payment.reference
    ? `<div style="grid-column:1/-1"><dt>Reference</dt><dd>${escapeHtml(snapshot.payment.reference)}</dd></div>`
    : ""
}
${
  snapshot.assignment
    ? `<div style="grid-column:1/-1"><dt>Fee structure</dt><dd>${escapeHtml(snapshot.assignment.structureName)}</dd></div>`
    : ""
}
</dl>
${table}
<p class="muted" style="margin-top:24px">Generated ${escapeHtml(new Date(generatedAt).toLocaleString("en-IN"))}. This is a computer-generated receipt.</p>
</body></html>`
}

export function printFeeReceipt(snapshot: PrintSnapshot, generatedAt: string): boolean {
  const html = buildFeeReceiptPrintHtml(snapshot, generatedAt)
  const iframe = document.createElement("iframe")
  iframe.setAttribute("aria-hidden", "true")
  iframe.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none"
  document.body.appendChild(iframe)

  const win = iframe.contentWindow
  const doc = iframe.contentDocument ?? win?.document
  if (!win || !doc) {
    iframe.remove()
    return false
  }

  doc.open()
  doc.write(html)
  doc.close()

  const cleanup = () => iframe.remove()
  win.addEventListener("afterprint", cleanup, { once: true })
  setTimeout(cleanup, 60_000)

  const triggerPrint = () => {
    win.focus()
    win.print()
  }

  const images = Array.from(doc.images)
  if (images.length === 0) {
    triggerPrint()
    return true
  }

  let settled = 0
  const onImageSettled = () => {
    settled += 1
    if (settled >= images.length) {
      triggerPrint()
    }
  }
  for (const image of images) {
    if (image.complete) {
      onImageSettled()
    } else {
      image.addEventListener("load", onImageSettled, { once: true })
      image.addEventListener("error", onImageSettled, { once: true })
    }
  }

  return true
}