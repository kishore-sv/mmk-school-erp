export function mergePeerLastReadAt(current: string | null, incoming: string | null | undefined): string | null {
  if (!incoming) {
    return current
  }
  if (!current) {
    return incoming
  }
  return new Date(incoming).getTime() > new Date(current).getTime() ? incoming : current
}

export function isOutgoingMessageSeenByPeer(messageCreatedAt: string, peerLastReadAt: string | null): boolean {
  if (!peerLastReadAt) {
    return false
  }
  return new Date(messageCreatedAt).getTime() <= new Date(peerLastReadAt).getTime()
}