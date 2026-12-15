import * as Print from "expo-print"
import * as Sharing from "expo-sharing"

import { buildFeeReceiptPrintHtml } from "./fee-receipt-html"
import type { FeeReceiptSnapshot } from "../../services/portal/fees-api"

/** Renders receipt HTML to a PDF and opens the system save/share sheet so the user can download it. */
export async function downloadFeeReceiptPdf(
  snapshot: FeeReceiptSnapshot,
  generatedAt: string,
): Promise<void> {
  const html = buildFeeReceiptPrintHtml(snapshot, generatedAt)
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  })

  const canShare = await Sharing.isAvailableAsync()
  if (!canShare) {
    throw new Error("Saving receipts is not available on this device.")
  }

  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: "Download receipt",
  })
}