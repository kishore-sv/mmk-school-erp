"use client"

import type { FeeReceiptSnapshot } from "@/lib/fees/api"
import { formatInr } from "@/lib/money"

function formatPaymentMethod(method: string, provider: string | null | undefined): string {
  const label = method.replaceAll("_", " ")
  if (provider) {
    return `${label} (${provider})`
  }
  return label
}

export function FeeReceiptDocument({
  snapshot,
  generatedAt,
}: {
  snapshot: FeeReceiptSnapshot
  generatedAt: string
}) {
  const paymentDate = snapshot.payment.date ?? generatedAt
  return (
    <div className="fee-receipt-print space-y-6 text-sm text-foreground">
      <div className="border-b border-border pb-4">
        <div className="flex items-start gap-4">
          {snapshot.school.logoUrl ? (
            <img
              src={snapshot.school.logoUrl}
              alt=""
              className="size-16 shrink-0 rounded-md border border-border object-contain"
            />
          ) : null}
          <div>
            <p className="text-lg font-semibold">{snapshot.school.name}</p>
            <p className="text-muted-foreground text-xs">School code: {snapshot.school.code}</p>
          </div>
        </div>
        <p className="mt-3 text-base font-medium">Fee receipt</p>
        <p className="font-mono text-xs">{snapshot.receiptNumber}</p>
      </div>

      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Student</dt>
          <dd className="font-medium">{snapshot.student?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Payment date</dt>
          <dd>{new Date(paymentDate).toLocaleDateString("en-IN")}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Amount received</dt>
          <dd className="text-lg font-semibold tabular-nums">{snapshot.payment.amountFormatted}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Payment mode</dt>
          <dd className="capitalize">{formatPaymentMethod(snapshot.payment.method, null)}</dd>
        </div>
        {snapshot.payment.reference ? (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground text-xs uppercase">Reference</dt>
            <dd>{snapshot.payment.reference}</dd>
          </div>
        ) : null}
        {snapshot.assignment ? (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground text-xs uppercase">Fee structure</dt>
            <dd>{snapshot.assignment.structureName}</dd>
          </div>
        ) : null}
      </dl>

      {snapshot.lineItems.length > 0 ? (
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="py-2 pr-2 font-medium">Fee head</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.lineItems.map((line) => (
              <tr key={line.code} className="border-b border-border/60">
                <td className="py-2 pr-2">{line.name}</td>
                <td className="py-2 text-right tabular-nums">{formatInr(line.amountPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      <p className="text-muted-foreground text-xs">
        Generated {new Date(generatedAt).toLocaleString("en-IN")}. This is a computer-generated receipt.
      </p>
    </div>
  )
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/** Standalone print HTML (inline styles — Tailwind classes do not apply in a new print window). */
export function buildFeeReceiptPrintHtml(snapshot: FeeReceiptSnapshot, generatedAt: string): string {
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

/** Opens print / Save as PDF with receipt content only (not the portal dialog). */
export function printFeeReceipt(snapshot: FeeReceiptSnapshot, generatedAt: string): boolean {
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