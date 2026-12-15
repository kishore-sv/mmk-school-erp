import { useCallback, useState } from "react"

export function useAcknowledgeModal() {
  const [payload, setPayload] = useState<{ title: string; message: string } | null>(null)

  const show = useCallback((title: string, message = "") => {
    setPayload({ title, message })
  }, [])

  const dismiss = useCallback(() => {
    setPayload(null)
  }, [])

  return {
    visible: payload !== null,
    title: payload?.title ?? "",
    message: payload?.message ?? "",
    show,
    dismiss,
  }
}