import * as FileSystem from "expo-file-system"
import * as Sharing from "expo-sharing"

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ""
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return globalThis.btoa(binary)
}

export async function shareExamPdfFromArrayBuffer(buffer: ArrayBuffer, filename: string): Promise<void> {
  if (buffer.byteLength < 128) {
    throw new Error("The PDF file was incomplete.")
  }
  const header = String.fromCharCode(...new Uint8Array(buffer.slice(0, 5)))
  if (!header.startsWith("%PDF")) {
    throw new Error("The server did not return a valid PDF.")
  }
  const base64 = arrayBufferToBase64(buffer)
  const uri = `${FileSystem.cacheDirectory}${filename}`
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 })
  const canShare = await Sharing.isAvailableAsync()
  if (!canShare) {
    throw new Error("Saving PDFs is not available on this device.")
  }
  await Sharing.shareAsync(uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: filename,
  })
}