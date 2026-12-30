export function retryAfterAppError(reset: () => void, connectivity: boolean) {
  if (connectivity && typeof window !== "undefined") {
    window.location.reload()
    return
  }
  reset()
}