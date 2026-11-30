import { recipientKindForPrincipal } from "../../features/realtime/recipient"
import type { SocketPrincipal } from "../socket-types"

export function recipientKindForSocket(principal: SocketPrincipal) {
  return recipientKindForPrincipal(principal)
}